const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const index = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const library = JSON.parse(index.match(/window\.M8_LIBRARY = (.*);/)[1]);
const { carryLayout: layout } = library;
const slots = new Map(layout.positions.map(position => [position.id, position]));

function loadSite(storage = new Map(), published) {
  const window = { M8_PUBLISHED_P1_ROSTER: published };
  const context = vm.createContext({ window, localStorage: {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value)
  } });
  for (const file of ['personal-roster.js', 'personal-tasks.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, file), 'utf8'), context, { filename: file });
  }
  return { roster: window.M8PersonalRoster, tasks: window.M8PersonalTasks };
}

function loadCarryMap(replay = {}) {
  const { roster } = loadSite();
  const window = { M8_LIBRARY: library, M8PersonalRoster: roster };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'replay-map-style.js'), 'utf8'), { window });
  window.M8_TACTICAL_REPLAY = { ...window.M8_TACTICAL_REPLAY, ...replay };
  const start = index.indexOf('(() => {', index.indexOf('window.M8_LIBRARY ='));
  const end = index.indexOf('})();', start) + '})();'.length;
  vm.runInNewContext(index.slice(start, end), { window });
  return window.M8_CARRY_MAP;
}

test('the eight current carriers remain in one group and no other player is auto-assigned', () => {
  const { roster, tasks } = loadSite();
  const members = [...roster.load(slots).members.values()];
  const carriers = members.filter(member => tasks.p1Group(layout, member) === 'carry');
  assert.equal(carriers.length, 8);
  const unsigned = members.filter(member => !tasks.p1Group(layout, member));
  assert.deepEqual(unsigned.map(member => member.slotId), ['front-tank', 'tail-tank']);
  for (const member of carriers) {
    const cards = tasks.p1Tasks(layout, { ...member, p1Soak: 'soak-2' });
    assert.ok(cards.some(card => card.step === 4 && card.title === '第一轮背蛋'));
    const first = layout.followupSoak.firstGroup.some(item => item.id === member.slotId);
    assert.equal(cards.at(-1).step, first ? 11 : 12);
    assert.equal(tasks.p1Group(layout, { ...member, p1Soak: 'soak-2' }), 'carry');
  }
});

test('the two non-carrier groups practice different calls without swapping the tank duties', () => {
  const { tasks } = loadSite();
  const first = tasks.p1Tasks(layout, { p1Soak: 'soak-1', role: 'healer' });
  const second = tasks.p1Tasks(layout, { p1Soak: 'soak-2', role: 'ranged' });
  assert.match(first.at(-1).title, /左上第一圈/);
  assert.equal(first.at(-1).step, 11);
  assert.match(second.at(-1).title, /左下第二圈/);
  assert.match(second.at(-1).detail, /第一圈结束.*等波/);
  assert.equal(second.at(-1).step, 12);
  for (const id of ['front-tank', 'tail-tank']) {
    const old = tasks.p1Tasks(layout, { slotId: id, role: 'tank' });
    const assigned = tasks.p1Tasks(layout, { slotId: id, role: 'tank', p1Soak: 'soak-1' });
    assert.deepEqual(assigned, old);
    assert.equal(assigned.length, 3);
  }
});

test('only non-tank soak members get the four-step P1 route', () => {
  const { tasks } = loadSite();
  for (const [group, last] of [['soak-1', 11], ['soak-2', 12]]) {
    const member = { p1Soak: group, role: 'healer' };
    const drill = tasks.p1Drill(layout, member);
    assert.deepEqual(Array.from(drill.cues, cue => cue.step), [2, 5, 8, last]);
    assert.deepEqual([...drill.order], [1, 4, 7, last - 1]);
    assert.match(drill.cues[1].detail, /回 Boss 处集火小怪/);
    assert.match(drill.cues[2].detail, /先空手进蓝圈/);
    assert.equal(tasks.p1Drill(layout, { ...member, role: 'tank' }), null);
    for (const slotId of ['front-tank', 'tail-tank', 'front-shaman']) {
      assert.equal(tasks.p1Drill(layout, { ...member, slotId }), null);
    }
  }
  assert.equal(tasks.p1Drill(layout, null), null);
  assert.equal(tasks.p1Drill(layout, { role: 'melee' }), null);
});

test('old rosters still import and both soak assignments persist and round-trip', () => {
  const storage = new Map();
  const { roster } = loadSite(storage);
  const old = JSON.stringify({ format: 'beat-it-m8-roster', version: 1, members: [
    { id: 'a', name: '测试甲', role: 'healer', side: 'west', upper: '1' },
    { id: 'b', name: '测试乙', role: 'ranged', side: 'east' }
  ] });
  const imported = roster.parseFile(old, slots);
  assert.equal(imported.get('a').p1Soak, '');
  imported.get('a').p1Soak = 'soak-1';
  imported.get('b').p1Soak = 'soak-2';
  const { members, save } = roster.load(slots);
  members.clear();
  for (const [id, unit] of imported) members.set(id, unit);
  assert.equal(save('b'), true);
  const reloaded = loadSite(storage).roster.load(slots);
  assert.equal(reloaded.members.get('a').upper, '1');
  assert.equal(reloaded.members.get('a').p1Soak, 'soak-1');
  assert.equal(reloaded.selected, 'b');
  assert.equal(roster.parseFile(roster.serialize(reloaded.members), slots).get('b').p1Soak, 'soak-2');
  const invalid = JSON.parse(old);
  invalid.members[0].p1Soak = 'soak-3';
  assert.throws(() => roster.parseFile(JSON.stringify(invalid), slots), /P1 分摊组无效/);
});

const publishedP1 = { format: 'beat-it-m8-roster', version: 1, members: [
  { id: 'front-tank', slotId: 'front-tank', name: 'NB', role: 'tank', p1Soak: 'soak-2' },
  { id: 'published-healer', name: '示例治疗', role: 'healer', classKey: 'Priest', p1Soak: 'soak-1' }
] };

test('published groups seed an empty roster and upgrade old visitors without overwriting P2', () => {
  for (const previousVisit of [false, true]) {
    const storage = new Map();
    if (previousVisit) {
      const old = loadSite(storage).roster.load(slots);
      Object.assign(old.members.get('front-tank'), { side: 'east', upper: '3' });
      old.save('front-tank');
    }
    const { roster, tasks } = loadSite(storage, publishedP1);
    const { members, selected, save } = roster.load(slots);
    assert.equal(tasks.p1Group(layout, members.get('front-tank')), 'soak-2');
    assert.equal(tasks.p1Group(layout, members.get('published-healer')), 'soak-1');
    assert.equal(members.get('front-tank').upper, previousVisit ? '3' : '');
    assert.equal(selected, previousVisit ? 'front-tank' : '');
    members.get('front-tank').p1Soak = '';
    members.delete('published-healer');
    save(selected);
    const reloaded = loadSite(storage, publishedP1).roster.load(slots);
    assert.equal(reloaded.members.get('front-tank').p1Soak, '');
    assert(!reloaded.members.has('published-healer'));
  }
});

test('published groups do not replace a visitor’s existing P1 assignments', () => {
  const storage = new Map();
  const old = loadSite(storage).roster.load(slots);
  old.members.get('front-tank').p1Soak = 'soak-1';
  old.save('front-tank');
  const { members } = loadSite(storage, publishedP1).roster.load(slots);
  assert.equal(members.get('front-tank').p1Soak, 'soak-1');
  assert(!members.has('published-healer'));
});

test('class colors use known slot icons or saved classes without changing the role', () => {
  const { roster } = loadSite();
  const { members } = roster.load(slots);
  assert.equal(roster.classFor(members.get('front-tank'), slots), 'DeathKnight');
  assert.equal(roster.classFor(members.get('tail-tank'), slots), 'DemonHunter');
  assert.equal(roster.classFor(members.get('front-shaman'), slots), 'Shaman');
  assert.ok([...members.values()].every(member => roster.classFor(member, slots)));
  assert.equal(roster.classFor({ role: 'healer' }, slots), '');

  const updatedTank = { ...members.get('front-tank'), classKey: 'Warrior' };
  members.set(updatedTank.id, updatedTank);
  const reloaded = roster.parseFile(roster.serialize(members), slots);
  assert.equal(reloaded.get(updatedTank.id).role, 'tank');
  assert.equal(roster.classFor(reloaded.get(updatedTank.id), slots), 'Warrior');
  updatedTank.classKey = 'invalid';
  assert.throws(() => roster.parseFile(roster.serialize(members), slots), /职业无效/);
});

test('swapping carrier positions transfers P1 routes without swapping identities or other phase duties', () => {
  const storage = new Map();
  const { roster, tasks } = loadSite(storage);
  const { members, save } = roster.load(slots);
  const rogue = members.get('front-rogue');
  const evoker = members.get('rear-evoker');
  const tank = members.get('front-tank');
  rogue.side = 'west';
  evoker.side = 'east';
  const getClass = unit => roster.classFor(unit, slots);
  assert.equal(tasks.swapCarrySlots(layout, members, rogue.slotId, tank.slotId, getClass), null);
  assert.equal(tasks.swapCarrySlots(layout, members, rogue.slotId, rogue.slotId, getClass), null);

  const swap = tasks.swapCarrySlots(layout, members, rogue.slotId, evoker.slotId, getClass);
  assert.equal(swap.source, rogue);
  assert.equal(swap.target, evoker);
  assert.equal(rogue.slotId, 'rear-evoker');
  assert.equal(evoker.slotId, 'front-rogue');
  assert.equal(getClass(rogue), 'Rogue');
  assert.equal(getClass(evoker), 'Evoker');
  assert.equal(rogue.role, 'melee');
  assert.equal(rogue.side, 'west');
  assert.equal(evoker.side, 'east');
  assert.match(tasks.p1Tasks(layout, rogue).find(cue => cue.step === 4).detail, /右区/);
  assert.match(tasks.p1Tasks(layout, evoker).find(cue => cue.step === 4).detail, /左区/);
  assert.equal(tasks.p1Tasks(layout, rogue).at(-1).step, 12);
  assert.equal(tasks.p1Tasks(layout, evoker).at(-1).step, 11);
  assert.equal(tank.slotId, 'front-tank');

  members.delete('left-druid');
  const move = tasks.swapCarrySlots(layout, members, rogue.slotId, 'left-druid', getClass);
  assert.equal(move.target, undefined);
  assert.equal(save(rogue.id), true);
  const reloaded = loadSite(storage).roster.load(slots);
  assert.equal(reloaded.members.get(rogue.id).slotId, 'left-druid');
  assert.equal(reloaded.members.get(rogue.id).classKey, 'Rogue');
  assert.equal(reloaded.selected, rogue.id);
});

test('P2 side editing groups the existing roster and saves moves without changing P1', () => {
  const storage = new Map();
  const { roster, tasks } = loadSite(storage);
  const { members, save } = roster.load(slots);
  const rogue = members.get('front-rogue');
  const tank = members.get('front-tank');
  Object.assign(rogue, { side: 'east', upper: '8', lower: 'wall', kick: 'backup', relay: '2' });
  Object.assign(tank, { side: 'west', p1Soak: 'soak-2' });
  const before = tasks.groupP2Roster(members.values());
  assert.equal(before.get('east')[0], rogue);
  assert.equal(before.get('west')[0], tank);
  assert.equal(before.get('').length, members.size - 2);
  assert.equal(tasks.assignP2Side(rogue, 'invalid'), null);
  assert.equal(rogue.side, 'east');
  assert.equal(tasks.assignP2Side(rogue, 'east').moved, false);
  assert.equal(rogue.upper, '8');
  assert.equal(tasks.assignP2Side(rogue, 'west').moved, true);
  assert.equal(tasks.assignP2Side(tank, '').moved, true);
  assert.equal(save(rogue.id), true);
  const reloaded = loadSite(storage).roster.load(slots);
  const updated = reloaded.members.get(rogue.id);
  assert.equal(updated.side, 'west');
  assert.equal(updated.upper, '');
  assert.equal(updated.lower, '');
  assert.equal(updated.kick, '');
  assert.equal(updated.relay, '2');
  assert.equal(updated.slotId, 'front-rogue');
  assert.equal(reloaded.members.get(tank.id).p1Soak, 'soak-2');
  assert.equal(reloaded.members.get(tank.id).side, '');
  assert.equal(roster.parseFile(roster.serialize(reloaded.members), slots).get(rogue.id).side, 'west');
});

test('saved P1 and P2 roster choices survive migration and legacy floor eggs are backed up', () => {
  const key = 'beat-it-m8-personal-tasks-v2';
  const old = {
    format: 'beat-it-m8-roster', version: 1, selected: 'support',
    members: [{ id: 'support', name: 'Test healer', role: 'healer', classKey: 'Priest', p1Soak: 'soak-2',
      side: 'west', upper: '5', lower: 'water', kick: 'backup', relay: '2' }]
  };
  const raw = JSON.stringify(old);
  const storage = new Map([[key, raw]]);
  const { roster } = loadSite(storage);
  const { members, selected, save } = roster.load(slots);
  const healer = members.get(selected);
  assert.equal(selected, 'support');
  assert.equal(healer.lower, 'none');
  assert.equal(healer.upper, '5');
  assert.equal(healer.p1Soak, 'soak-2');
  assert.equal(healer.kick, 'backup');
  assert.equal(healer.relay, '2');
  assert.equal(storage.get(key + '-before-p2-lineup'), raw);
  Object.assign(healer, { team: '2', pickupBatch: '3' });
  assert.equal(save(selected), true);
  const reloaded = roster.load(slots).members.get(selected);
  assert.equal(reloaded.team, '2');
  assert.equal(reloaded.side, 'west');
  assert.equal(reloaded.pickupBatch, '3');
  assert.equal(storage.get(key + '-before-p2-lineup'), raw);
});

function verifyTouchDrag({ selector, source, startingZone, target, canDrop }) {
  const { tasks } = loadSite();
  const handlers = new Map();
  const badge = {};
  const ghosts = new Set();
  const commits = [];
  let capture;
  let hovered = startingZone;
  const doc = {
    body: { append: ghost => ghosts.add(ghost) },
    elementFromPoint: () => ({ closest(actual) { assert.equal(actual, selector); return hovered; } }),
    createElement: () => ({
      style: {}, setAttribute() {},
      append(child) { assert.equal(child, badge); },
      remove() { ghosts.delete(this); }
    })
  };
  const control = {
    ownerDocument: doc,
    addEventListener: (type, handler) => handlers.set(type, handler),
    setPointerCapture: id => { capture = id; },
    querySelector: () => ({ cloneNode: () => badge })
  };
  tasks.enableRosterDrag(control, source, { contains: el => el === startingZone || el === target }, {
    selector, canDrop, commit: zone => commits.push(zone)
  });
  const pointer = (type, x = 10, y = 10) => handlers.get(type)({
    isPrimary: true, button: 0, pointerId: 7, pointerType: 'touch', clientX: x, clientY: y,
    target: { closest: () => null }
  });

  pointer('pointerdown');
  assert.equal(capture, 7);
  pointer('pointermove', 13);
  assert.equal(ghosts.size, 0);
  hovered = target;
  pointer('pointermove', 35, 90);
  assert.equal(source.dataset.dragging, 'true');
  assert.equal(target.dataset.drop, 'true');
  assert.equal(ghosts.size, 1);
  assert.deepEqual([...ghosts][0].style, { left: '35px', top: '90px' });
  pointer('pointerup', 35, 90);
  pointer('lostpointercapture');
  assert.deepEqual(commits, [target]);
  assert.equal(ghosts.size, 0);
  assert.equal(source.dataset.dragging, undefined);
  assert.equal(target.dataset.drop, undefined);

  pointer('pointerdown');
  pointer('pointermove', 35, 90);
  assert.equal(ghosts.size, 1);
  pointer('pointercancel');
  assert.deepEqual(commits, [target]);
  assert.equal(ghosts.size, 0);
  assert.equal(source.dataset.dragging, undefined);
  assert.equal(target.dataset.drop, undefined);

  hovered = startingZone;
  pointer('pointerdown');
  pointer('pointermove', 35, 90);
  assert.equal(startingZone.dataset.drop, undefined);
  hovered = { dataset: {} };
  pointer('pointerup', 60, 100);
  assert.deepEqual(commits, [target]);
  assert.equal(ghosts.size, 0);
}

test('touching a P1 name can drag and swap, with a ghost that clears on drop or cancel', () => {
  const source = { dataset: { carrySlot: 'front-rogue' } };
  verifyTouchDrag({ selector: '[data-carry-slot]', source, startingZone: source,
    target: { dataset: { carrySlot: 'rear-evoker' } } });
});

test('touching a P2 name can drag into the other group, but not the current group', () => {
  verifyTouchDrag({
    selector: '[data-p2-side]', source: { dataset: {} }, startingZone: { dataset: { p2Side: 'west' } },
    target: { dataset: { p2Side: 'east' } }, canDrop: zone => zone.dataset.p2Side !== 'west'
  });
});

test('rehearsal support follows current groups without taking over tank or carrier positions', () => {
  const { roster, tasks } = loadSite();
  const { members } = roster.load(slots);
  members.get('front-tank').p1Soak = 'soak-2';
  members.get('tail-tank').p1Soak = 'soak-1';
  members.get('front-shaman').p1Soak = 'soak-2';
  members.set('spare', { id: 'spare', name: '不分组' });
  for (let i = 0; i < 10; i++) {
    members.set('extra-' + i, { id: 'extra-' + i, name: '团员' + i, role: 'melee', p1Soak: i < 5 ? 'soak-1' : 'soak-2' });
  }
  const gatherSupport = () => tasks.p1Support(layout, members.values(), unit => roster.classFor(unit, slots));
  const support = gatherSupport();
  assert.equal(support.length, 10);
  assert.ok(support.every(unit => unit.id.startsWith('extra-')));
  assert.equal(tasks.p1Tasks(layout, members.get('extra-0')).find(unit => unit.step === 8).title, '溃烂爆发 · 全员进小怪圈');

  const { supportFrame, gatherFrame } = loadCarryMap();
  const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const inside = (actors, ring, occupied) => {
    assert.ok(actors.every(actor => actor.arrived && gap(actor.point, ring.center) < ring.radius));
    assert.ok(actors.every(actor => occupied.every(point => gap(actor.point, point) > 14)));
    assert.ok(actors.every((actor, i) => actors.slice(i + 1).every(other => gap(actor.point, other.point) > 14)));
  };
  const first = supportFrame(10, 1, support);
  const second = supportFrame(11, 1, support);
  assert.equal(first.length, 5);
  assert.equal(second.length, 5);
  assert.ok(first.every(unit => unit.group === 'soak-1'));
  assert.ok(second.every(unit => unit.group === 'soak-2'));
  inside(first, layout.followupSoak.first, layout.followupSoak.firstGroup.map(unit => unit.spot));
  inside(second, layout.followupSoak.second, layout.followupSoak.secondGroup.map(unit => unit.spot));
  const opening = supportFrame(4, 1, support);
  const openingGroup = opening.filter(unit => unit.group === 'soak-1');
  const waiting = opening.filter(unit => unit.group === 'soak-2');
  const firstRing = layout.gather.tailSoaks.find(ring => ring.round === 1);
  const settled = gatherFrame(1);
  assert.equal(openingGroup.length, 5);
  assert.equal(waiting.length, 5);
  inside(openingGroup, firstRing, [settled.tankPoint, ...settled.carriers.map(actor => actor.actorPoint)]);
  const beforeCall = supportFrame(4, .51, support);
  assert.ok(beforeCall.every(actor => !actor.arrived && gap(actor.point, firstRing.center) > firstRing.radius));
  assert.deepEqual(waiting, beforeCall.filter(unit => unit.group === 'soak-2'));
  assert.ok(waiting.every(actor => layout.gather.tailSoaks.every(ring => gap(actor.point, ring.center) > ring.radius)));
  const circle = supportFrame(7, 1, support);
  assert.equal(circle.length, 10);
  inside(circle, layout.second, [layout.second.center, ...layout.second.support.map(unit => unit.spot), ...layout.second.carriers.map(unit => unit.spot)]);
  assert.ok(supportFrame(11, .23, support).every(unit => !unit.arrived && gap(unit.point, layout.followupSoak.second.center) > layout.followupSoak.second.radius));
  members.get('extra-0').p1Soak = 'soak-2';
  const updated = gatherSupport();
  assert.equal(supportFrame(10, 1, updated).length, 4);
  assert.ok(supportFrame(11, 1, updated).some(unit => unit.id === 'extra-0' && unit.number === 1));
});

test('both soak groups stage in loose clusters without changing arrival timing or rings', () => {
  const { supportFrame } = loadCarryMap();
  const support = Array.from({ length: 10 }, (_, index) => ({
    id: 'support-' + index, group: index < 5 ? 'soak-1' : 'soak-2'
  }));
  for (const [step, beforeMove, ring] of [
    [10, .11, layout.followupSoak.first], [11, .23, layout.followupSoak.second]
  ]) {
    const waiting = supportFrame(step, 0, support);
    const rows = new Set(waiting.map(actor => actor.point[1]));
    assert.equal(waiting.length, 5);
    assert.equal(rows.size, 5);
    assert.ok(Math.max(...rows) - Math.min(...rows) >= 30);
    assert.deepEqual(waiting, supportFrame(step, beforeMove, support));
    assert.deepEqual(waiting, supportFrame(step, 0, [...support]));
    for (const [i, { point }] of waiting.entries()) {
      assert.ok(Math.hypot(point[0] - ring.center[0], point[1] - ring.center[1]) > ring.radius);
      assert.ok(waiting.slice(i + 1).every(other => Math.hypot(point[0] - other.point[0], point[1] - other.point[1]) > 24));
    }
  }
});

test('opening Fester Burst checks both tanks, all carriers, and both soak groups before the tail soak', () => {
  const { roster, tasks } = loadSite();
  const { members } = roster.load(slots);
  const support = tasks.p1Support(layout, Array.from({ length: 10 }, (_, i) => ({
    id: 'support-' + i, name: '团员' + i, role: 'healer', p1Soak: i < 5 ? 'soak-1' : 'soak-2'
  })), () => 'Priest');
  const formation = { slots: members, support };
  const { openingFesterFrame, openingMotion, gatherFrame, killFrame, supportFrame } = loadCarryMap();
  const before = openingFesterFrame(0, formation);
  const motion = library.clips.find(clip => clip.scene === 'p1carry').step_motion_ms[4];
  const castFrame = milliseconds => openingFesterFrame((motion + milliseconds) / openingMotion, formation);
  const approaching = castFrame(-motion * .6);
  const start = castFrame(1);
  const ready = castFrame(3950);
  const landing = castFrame(4100);
  const waitingForFirst = castFrame(5500);
  const firstImpact = castFrame(5750);
  const crossingToSecond = castFrame(6400);
  const after = openingFesterFrame(1, formation);
  const secondGroup = frame => frame.reinforcements.filter(unit => unit.group === 'soak-2');
  assert.equal(approaching.casting, false);
  assert.ok(secondGroup(approaching).every((unit, index) => unit.point[0] > secondGroup(before)[index].point[0]));
  assert.equal(start.casting, true);
  assert.ok(secondGroup(start).every(unit => unit.arrived &&
    Math.hypot(unit.point[0] - start.addPoint[0], unit.point[1] - start.addPoint[1]) < layout.gather.addRadius));
  assert.deepEqual(secondGroup(landing), secondGroup(start));
  assert.equal(ready.casting, true);
  assert.equal(ready.total, 20);
  assert.equal(ready.inside, 20);
  assert.equal(landing.burst, true);
  assert.equal(landing.inside, 20);
  assert.equal(waitingForFirst.firstLanded, false);
  assert.deepEqual(secondGroup(waitingForFirst), secondGroup(landing));
  assert.equal(crossingToSecond.firstLanded, true);
  assert.ok(secondGroup(crossingToSecond).every((unit, index) => unit.point[1] < secondGroup(landing)[index].point[1]));
  const upper = layout.gather.tailSoaks.find(ring => ring.round === 2);
  assert.ok(secondGroup(after).every(unit => unit.secondReady &&
    Math.hypot(unit.point[0] - upper.center[0], unit.point[1] - upper.center[1]) < upper.radius));
  for (const frame of [waitingForFirst, crossingToSecond, after]) {
    assert.ok(secondGroup(frame).every(unit => unit.point[0] >= upper.center[0] - upper.radius));
  }
  assert.notDeepEqual([...ready.frontPoint], [...before.frontPoint]);
  assert.deepEqual([...after.frontPoint], [...before.frontPoint]);
  assert.deepEqual([...after.addPoint], [...gatherFrame(1).addPoint]);
  const next = killFrame(0);
  assert.deepEqual([...after.tankPoint], [...next.tankPoint]);
  const firstGroup = frame => frame.reinforcements.filter(unit => unit.group === 'soak-1');
  assert.deepEqual(firstGroup(waitingForFirst), supportFrame(4, 1, support).filter(unit => unit.group === 'soak-1'));
  assert.deepEqual(firstGroup(firstImpact), firstGroup(waitingForFirst));
  assert.deepEqual(firstImpact.carriers.map(unit => unit.actorPoint), waitingForFirst.carriers.map(unit => unit.actorPoint));
  assert.ok(waitingForFirst.carriers.every(unit => unit.picked));
  assert.ok(firstImpact.carriers.every(unit => !unit.picked));
  assert.ok(firstGroup(crossingToSecond).every((unit, i) => unit.point[0] < firstGroup(firstImpact)[i].point[0]));
  assert.ok(crossingToSecond.carriers.every((unit, i) => unit.actorPoint[0] < firstImpact.carriers[i].actorPoint[0]));
  const middle = (point) => Math.hypot(point[0] - 234.5, point[1] - 234.5) < 76;
  assert.ok(firstGroup(after).every(unit => middle(unit.point)));
  assert.ok(after.carriers.every(unit => middle(unit.actorPoint)));
  assert.deepEqual(after.carriers.map(unit => unit.actorPoint), next.carriers.map(unit => unit.actorPoint));
  assert.ok(after.inside < after.total);
});

test('second add Fester Burst lands with all twenty inside and four eggs still on the floor', () => {
  const { roster } = loadSite();
  const { members } = roster.load(slots);
  const support = Array.from({ length: 10 }, (_, i) => ({
    id: 'support-' + i, group: i < 5 ? 'soak-1' : 'soak-2', number: i + 1
  }));
  const { secondFesterFrame, secondFrame, supportFrame, secondMotion } = loadCarryMap();
  const prep = secondFesterFrame(6, 1, supportFrame(6, 1, support), members);
  const standing = supportFrame(7, 1, support);
  const frames = Array.from({ length: 201 }, (_, i) => secondFesterFrame(7, i / 200, standing, members));
  const casting = frames.filter(frame => frame.casting);
  const impact = frames.find(frame => frame.burst);
  assert.equal(prep.landed, false);
  assert.ok(casting[0].moveTime < 1);
  assert.ok(Math.abs(secondMotion * casting.length / 200 - 4000) < 65);
  assert.equal(casting.at(-1).inside, 20);
  assert.equal(impact.total, 20);
  assert.equal(impact.inside, 20);
  assert.equal(impact.eggs.filter(egg => !egg.picked).length, 4);
  assert.deepEqual(frames.at(-1).carriers, secondFrame(7, 1).carriers);
  assert.deepEqual(frames.at(-1).support, secondFrame(7, 1).support);
});

test('P1 spotlight follows the selected member, not the slot or entire support group', () => {
  const labels = [];
  const trails = [];
  const players = [];
  const { paint, hasActor } = loadCarryMap({
    colors: {}, zone() {}, egg() {},
    actor(_ctx, _image, _point, style) { players.push(style.alpha); },
    label(ctx, name, _point, style) { labels.push({ name, alpha: ctx.globalAlpha, boxed: style.boxed }); },
    trail(_ctx, _points, style) { trails.push(style); }
  });
  const saved = [];
  const ctx = {
    globalAlpha: 1,
    drawImage() {},
    save() { saved.push(this.globalAlpha); },
    restore() { this.globalAlpha = saved.pop(); }
  };
  const { roster } = loadSite();
  const { members } = roster.load(slots);
  const personal = { ...members.get('front-rogue'), id: 'replacement', name: '替补盗贼' };
  const formation = {
    slots: new Map(members).set(personal.slotId, personal),
    support: [
      { id: 'backup-1', group: 'soak-1', name: '分摊甲', number: 1 },
      { id: 'backup-2', group: 'soak-1', name: '分摊乙', number: 2 }
    ]
  };
  const alpha = name => labels.find(label => label.name === name)?.alpha;
  const frame = (step, progress, focus) => {
    labels.length = trails.length = players.length = 0;
    paint(ctx, step, progress, focus, {}, true, formation);
    assert.equal(ctx.globalAlpha, 1);
  };
  assert.equal(hasActor(3, personal.id, formation), true);
  assert.equal(hasActor(3, 'front-rogue', formation), false);
  assert.equal(hasActor(3, 'backup-1', formation), false);
  assert.equal(hasActor(1, 'backup-1', formation), true);
  assert.equal(hasActor(4, 'backup-1', formation), true);
  assert.equal(hasActor(10, 'backup-1', formation), true);

  frame(3, .29, personal.id);
  assert.equal(labels.at(-1).name, personal.name);
  assert.equal(alpha(personal.name), 1);
  assert.equal(labels.at(-1).boxed, true);
  assert.equal(alpha('二花'), 1);
  assert.equal(labels.find(label => label.name === '二花').boxed, false);
  assert.ok(alpha('NB') <= .24);
  assert.equal(players.filter(alpha => alpha === 1).length, 8);
  assert.ok(trails.length > 1 && trails.every(trail => trail.alpha === .7));

  frame(3, .29, 'front-tank');
  assert.ok(alpha('二花') <= .24);
  assert.equal(alpha('NB'), 1);

  frame(3, .29, 'backup-1');
  assert.ok(alpha(personal.name) <= .24);
  assert.ok(trails.every(trail => trail.alpha < .7));
  frame(3, .29, null);
  assert.ok(alpha(personal.name) > .24);

  frame(1, .4, 'backup-1');
  assert.equal(labels.at(-1).name, '分摊甲');
  assert.equal(alpha('分摊甲'), 1);
  assert.equal(alpha('1'), 1);
  assert.equal(alpha('2'), undefined);
  frame(1, .4, null);
  assert.equal(alpha('1'), undefined);

  frame(10, 1, 'backup-1');
  assert.equal(labels.at(-1).name, '分摊甲');
  assert.equal(alpha('1'), 1);
  assert.equal(alpha('2'), .24);
  assert.equal(alpha('乌拉特克'), 1);
});

test('P1 avatars use class art for all players and keep support numbers beside the portrait', () => {
  const window = {};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'replay-map-style.js'), 'utf8'), { window });
  const { classIcon, classImages, art } = window.M8_TACTICAL_REPLAY;
  assert.equal(classImages.length, 13);
  for (const id of classImages) assert.ok(fs.existsSync(path.join(__dirname, art[id])), art[id]);

  const portraits = [];
  const badges = [];
  const map = loadCarryMap({
    actor(_ctx, image, point) { portraits.push({ image, point }); },
    label(_ctx, name, point) { if (name === '1') badges.push(point); },
    zone() {}, trail() {}
  });
  for (const id of classImages) assert.ok(map.images.includes(id));
  const images = Object.fromEntries(map.images.map(id => [id, id]));
  const { roster } = loadSite();
  const { members } = roster.load(slots);
  const tank = members.get('front-tank');
  const support = [
    { id: 'priest', group: 'soak-1', name: '分摊甲', classKey: 'Priest', role: 'healer', number: 1 },
    { id: 'unknown', group: 'soak-1', name: '分摊乙', role: 'ranged', number: 2 }
  ];
  const formation = { slots: members, support };
  const saved = [];
  const ctx = {
    globalAlpha: 1, drawImage() {},
    save() { saved.push(this.globalAlpha); },
    restore() { this.globalAlpha = saved.pop(); }
  };
  map.paint(ctx, 0, 1, null, images, true, formation);
  assert.equal(portraits.length, 10);
  assert.ok(portraits.every(({ image }) => classImages.includes(image)));
  assert.equal(portraits[0].image, classIcon('DeathKnight'));
  tank.classKey = 'Warrior';
  portraits.length = 0;
  map.paint(ctx, 10, 1, 'priest', images, true, formation);
  assert.ok(portraits.some(({ image }) => image === 'replay-boss'));
  assert.ok(portraits.some(({ image }) => image === classIcon('Warrior')));
  assert.ok(portraits.some(({ image }) => image === 'role-ranged'));
  assert.equal(portraits.at(-1).image, classIcon('Priest'));
  assert.deepEqual([...portraits.at(-1).point], [...map.supportFrame(10, 1, support)[0].point]);
  assert.ok(badges[0][0] > portraits.at(-1).point[0] && badges[0][1] > portraits.at(-1).point[1]);
});
