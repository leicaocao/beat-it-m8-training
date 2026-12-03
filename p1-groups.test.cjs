const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const index = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const library = JSON.parse(index.match(/window\.M8_LIBRARY = (.*);/)[1]);
const { carryLayout: layout } = library;
const slots = new Map(layout.positions.map(position => [position.id, position]));

function loadSite(storage = new Map(), published, withDraft = false) {
  const window = { M8_PUBLISHED_P1_ROSTER: published };
  const context = vm.createContext({ window, localStorage: {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value)
  } });
  const files = ['personal-roster.js', 'personal-tasks.js'];
  if (withDraft) files.unshift('p2-roster-draft.js');
  for (const file of files) {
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

function verifyTouchDrag({ selector, source, startingZone, target, canDrop, inDialog = false }) {
  const { tasks } = loadSite();
  const handlers = new Map();
  const badge = {};
  const ghosts = new Set();
  const commits = [];
  let capture;
  let hovered = startingZone;
  const doc = {
    body: { append: ghost => { assert.equal(inDialog, false); ghosts.add(ghost); } },
    elementFromPoint: () => ({ closest(actual) { assert.equal(actual, selector); return hovered; } }),
    createElement: () => ({
      style: {}, setAttribute() {},
      append(child) { assert.equal(child, badge); },
      remove() { ghosts.delete(this); }
    })
  };
  const ghostHost = inDialog ? { append: ghost => ghosts.add(ghost) } : undefined;
  const control = {
    ownerDocument: doc,
    addEventListener: (type, handler) => handlers.set(type, handler),
    setPointerCapture: id => { capture = id; },
    querySelector: () => ({ cloneNode: () => badge })
  };
  tasks.enableRosterDrag(control, source, { contains: el => el === startingZone || el === target }, {
    selector, canDrop, commit: zone => commits.push(zone), ghostHost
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

test('an empty P2 bench accepts a drag from an active group', () => {
  verifyTouchDrag({
    selector: '[data-p2-side]', source: { dataset: {} }, startingZone: { dataset: { p2Side: 'west' } },
    target: { dataset: { p2Side: 'bench' } }, canDrop: zone => zone.dataset.p2Side !== 'west'
  });
});

test('the P2 egg order dialog highlights the target and keeps the drag ghost inside the modal', () => {
  const { tasks } = loadSite();
  const unit = { side: 'west', upper: '' };
  verifyTouchDrag({
    selector: '[data-p2-egg-drop]', source: { dataset: {} }, inDialog: true,
    startingZone: { dataset: { p2EggDrop: 'clear', orderSide: 'west' } },
    target: { dataset: { p2EggDrop: 'spot', orderSide: 'west', orderEgg: '2' } },
    canDrop: zone => Boolean(tasks.p2EggDropPlan(unit, zone.dataset, 0))
  });
});

test('egg drags distinguish swapping a spot, changing only the batch and clearing a small egg', () => {
  const { tasks } = loadSite();
  const unit = { side: 'west', upper: '3', lower: 'large' };
  const drop = (destination, carrier = unit) => tasks.p2EggDropPlan(carrier, { orderSide: 'west', ...destination }, 1);
  const spot = { p2EggDrop: 'spot', orderEgg: '5' };
  const batch = { p2EggDrop: 'batch', orderBatch: '2' };
  const clear = { p2EggDrop: 'clear' };
  assert.deepEqual({ ...drop(spot) }, { egg: '5', batch: null });
  assert.deepEqual({ ...drop(batch) }, { egg: '3', batch: '2' });
  assert.deepEqual({ ...drop(clear) }, { egg: '', batch: '' });
  assert.equal(drop({ ...spot, orderSide: 'east' }), null);
  assert.equal(drop({ ...spot, orderEgg: '3' }), null);
  assert.equal(drop({ ...batch, orderBatch: '1' }), null);
  assert.equal(drop(batch, { ...unit, upper: '' }), null);
  assert.equal(drop(spot, { ...unit, upper: 'large' }), null);
  assert.equal(drop(spot, { ...unit, p2Status: 'bench' }), null);
});

test('the P2 bench persists without losing group, eggs, kick or other phases', () => {
  const storage = new Map();
  const { roster, tasks } = loadSite(storage);
  const { members, save } = roster.load(slots);
  const tank = members.get('front-tank');
  const old = { side: 'west', team: '1', upper: '2', pickupBatch: '3', lower: 'large', kick: 'large-2', p1Soak: 'soak-2', relay: '2' };
  Object.assign(tank, old);
  assert.equal(tasks.moveP2Member(tank, 'bench', members.values()).state, 'benched');
  assert.equal(tasks.moveP2Member(tank, 'bench', members.values()), null);
  assert.equal(tasks.groupP2Roster(members.values()).get('west').length, 0);
  assert.equal(tasks.groupP2Roster(members.values()).get('bench')[0], tank);
  assert.equal(save(tank.id), true);
  const saved = loadSite(storage).roster.load(slots).members;
  const exported = roster.parseFile(roster.serialize(saved), slots);
  const returning = exported.get(tank.id);
  assert.equal(returning.p2Status, 'bench');
  for (const [field, value] of Object.entries(old)) assert.equal(returning[field], value);
  const result = tasks.moveP2Member(returning, 'west', exported.values());
  assert.equal(result.state, 'restored');
  assert.equal(result.conflicts.length, 0);
  assert.equal(returning.p2Status, '');
  for (const [field, value] of Object.entries(old)) assert.equal(returning[field], value);
});

test('returning to the P2 bench member’s side does not take over a replacement assignee', () => {
  const { tasks } = loadSite();
  const member = { id: 'a', p2Status: 'bench', side: 'west', team: '2', upper: '3', lower: 'large', pickupBatch: '2', kick: 'small-1' };
  const replacement = { id: 'b', side: 'west', upper: '3', kick: 'small-1' };
  const anotherBench = { id: 'c', p2Status: 'bench', side: 'west', lower: 'large' };
  const units = [member, replacement, anotherBench];
  const result = tasks.moveP2Member(member, 'west', units);
  assert.deepEqual([...result.conflicts], ['upper', 'kick']);
  assert.equal(member.lower, 'large');
  assert.equal(member.team, '2');
  assert.equal(member.pickupBatch, '');
  assert.equal(member.kick, '');
  assert.equal(replacement.upper, '3');
  assert.equal(replacement.kick, 'small-1');
  tasks.moveP2Member(member, 'bench', units);
  assert.equal(tasks.moveP2Member(member, 'east', units).state, 'reassigned');
  assert.equal(member.side, 'east');
  assert.equal(member.team, '');
  assert.equal(member.lower, '');
  assert.equal(tasks.groupP2Roster(units).get('bench').length, 1);
});

test('P2 order changes are limited to the active member and their own side', () => {
  const { tasks } = loadSite();
  const carrier = { id: 'carrier', side: 'west', upper: '1', lower: 'large', pickupBatch: '2' };
  const replacement = { id: 'replacement', side: 'west', upper: '' };
  const right = { id: 'right', side: 'east', upper: '1' };
  const members = [carrier, replacement, right];
  const lookup = () => tasks.findP2EggOwners(members, 'west', 'upper', '1');

  assert.equal(lookup()[0], carrier);
  tasks.moveP2Member(carrier, 'bench', members);
  assert.equal(lookup().length, 0);
  assert.ok(tasks.editP2EggOrder(members, carrier.id, '1', '').error);
  assert.equal(tasks.editP2EggOrder(members, replacement.id, '1', '').unit, replacement);
  assert.equal(lookup()[0], replacement);
  tasks.moveP2Member(carrier, 'west', members);
  assert.equal(carrier.upper, '');
  assert.equal(carrier.lower, 'large');
  assert.equal(lookup()[0], replacement);
  tasks.moveP2Member(replacement, 'east', members);
  assert.equal(lookup().length, 0);
  assert.equal(tasks.findP2EggOwners(members, 'east', 'upper', '1')[0], right);
});

test('P2 order editing swaps holders without changing squads, near eggs or interrupts', () => {
  const { tasks } = loadSite();
  const first = { id: 'first', side: 'west', team: '1', kick: 'small-1', upper: '1', lower: 'large', pickupBatch: '3' };
  const second = { id: 'second', side: 'west', team: '2', upper: '2', pickupBatch: '1' };
  const members = [first, second];

  assert.equal(tasks.editP2EggOrder(members, 'first', '2', '1').other, second);
  assert.deepEqual([first.upper, first.pickupBatch, second.upper, second.pickupBatch], ['2', '1', '1', '3']);
  assert.deepEqual([first.side, first.team, first.lower, first.kick, second.team], ['west', '1', 'large', 'small-1', '2']);
  assert.ok(tasks.editP2EggOrder(members, 'first', 'large', '').error);
  assert.ok(tasks.editP2EggOrder(members, 'second', '8', '').error);
  assert.ok(tasks.editP2EggOrder(members, 'second', '', '2').error);
  assert.equal(tasks.editP2EggOrder(members, 'second', '1', '2').unit, second);
  assert.deepEqual([first.upper, first.pickupBatch, second.upper, second.pickupBatch], ['2', '1', '1', '2']);
});

test('P2 order rows follow current batches and restart at 01 while keeping map egg IDs', () => {
  const { tasks } = loadSite();
  const tank = { id: 'tank', role: 'tank', upper: '2' };
  const healer = { id: 'healer', role: 'healer', upper: '3' };
  const bench = { id: 'bench', role: 'ranged', upper: '1', p2Status: 'bench' };
  const rows = tasks.p2BatchRows([tank, healer, bench], [[3, 1], [2], []]);
  assert.deepEqual(JSON.parse(JSON.stringify(rows)), [[
    { egg: '3', order: '01', owners: [healer] }, { egg: '1', order: '02', owners: [] }
  ], [{ egg: '2', order: '01', owners: [tank] }], []]);
});

test('doorway spots get their own display row without changing assignees or pickup batches', () => {
  const { tasks } = loadSite();
  const carrier = { id: 'door', side: 'east', upper: '7' };
  const batches = [[8, 1, 3], [2, 7], [4, 5, 6]];
  const display = tasks.p2BatchDisplayRows([carrier], batches, [7, 8]);
  assert.deepEqual(Array.from(display.regular, row => Array.from(row, slot => slot.egg)), [['1', '3'], ['2'], ['4', '5', '6']]);
  assert.deepEqual(Array.from(display.doorway, ({ egg, batch, order }) => [egg, batch, order]), [['7', 2, '01'], ['8', 1, '02']]);
  assert.equal(display.doorway[0].owners[0], carrier);
  assert.deepEqual(batches, [[8, 1, 3], [2, 7], [4, 5, 6]]);
});

test('the two large eggs per side can be assigned independently without silently changing small eggs', () => {
  const { tasks } = loadSite();
  const far = { id: 'far', side: 'west', upper: 'large', lower: '' };
  const near = { id: 'near', side: 'west', upper: '2', lower: 'large', pickupBatch: '3' };
  const small = { id: 'small', side: 'west', upper: '3', lower: '', pickupBatch: '2' };
  const east = { id: 'east', side: 'east', upper: '', lower: '' };
  const bench = { id: 'bench', side: 'west', p2Status: 'bench', upper: '' };
  const members = [far, near, small, east, bench];

  for (const id of ['far', 'east', 'bench']) assert.ok(tasks.editP2LargeEgg(members, 'west', 'lower', id).error);
  assert.ok(tasks.editP2LargeEgg(members, 'west', 'upper', 'near').error);
  assert.equal(tasks.editP2LargeEgg(members, 'west', 'lower', 'small').other, near);
  assert.deepEqual([near.upper, near.pickupBatch, small.upper, small.pickupBatch], ['2', '3', '3', '2']);
  assert.equal(tasks.editP2LargeEgg(members, 'west', 'upper', 'near').other, far);
  assert.deepEqual([near.upper, near.lower, far.upper, far.pickupBatch], ['large', '', '2', '3']);
  assert.equal(tasks.editP2LargeEgg(members, 'west', 'lower', '').unit, small);
  assert.equal(small.lower, '');
  assert.equal(east.lower, '');
});

test('P2 keeps three role rows per side, in tank, healer, DPS order without rewriting the roster', () => {
  const { tasks } = loadSite();
  const members = Object.freeze([
    { id: 'a', role: 'ranged', side: 'west' },
    { id: 'b', role: 'tank', side: 'west' },
    { id: 'c', role: 'melee', side: 'east' },
    { id: 'd', role: 'melee', side: 'west' },
    { id: 'e', role: 'healer', side: 'west' },
    { id: 'f', role: '', side: 'west' }
  ].map(Object.freeze));
  const bySide = tasks.groupP2Roster(members);
  const summarize = rows => Array.from(rows, row => [row.id, ...row.units.map(unit => unit.id)]);
  assert.deepEqual(summarize(tasks.p2RoleRows(bySide.get('west'), unit => unit.id === 'f' ? 'healer' : unit.role)),
    [['tank', 'b'], ['healer', 'e', 'f'], ['dps', 'a', 'd']]);
  assert.deepEqual(summarize(tasks.p2RoleRows(bySide.get('east'))), [['tank'], ['healer'], ['dps', 'c']]);
  assert.equal(tasks.p2RoleRows(bySide.get('west')).at(-1).label, 'DPS / 待登记');
  assert.deepEqual(members.map(unit => unit.id), ['a', 'b', 'c', 'd', 'e', 'f']);
});

test('P2 nameplates have art for the 20 recorded specializations without changing the saved roster', () => {
  const storage = new Map();
  const { roster } = loadSite(storage, undefined, true);
  const { members } = roster.load(slots);
  const before = roster.serialize(members);
  assert.equal(members.size, 20);
  for (const member of members.values()) {
    const spec = roster.p2SpecFor(member, slots);
    assert.ok(spec, member.name);
    assert.equal(spec.playerClass, roster.classFor(member, slots));
    assert.ok(fs.existsSync(path.join(__dirname, 'm8-review/dist/assets', `spec-${spec.id}.jpg`)));
  }
  assert.equal(roster.p2SpecFor(members.get('front-tank'), slots).id, 250);
  assert.equal(roster.p2SpecFor(members.get('front-rogue'), slots).id, 259);
  assert.equal(roster.p2SpecFor({ name: '新团员', classKey: 'Mage', role: 'ranged' }, slots), null);
  assert.equal(roster.p2SpecFor({ ...members.get('front-tank'), classKey: 'DemonHunter' }, slots), null);
  assert.equal(roster.p2SpecFor({ ...members.get('front-tank'), role: 'melee' }, slots), null);
  assert.equal(roster.serialize(members), before);
});

test('renaming the saved warlock keeps the original member, selection and assignments', () => {
  const storage = new Map();
  const key = 'beat-it-m8-personal-tasks-v2';
  const old = { id: 'custom-1', name: '神人', classKey: 'Warlock', role: 'ranged',
    p1Soak: 'soak-1', side: 'east', team: '4', upper: '6', lower: 'none', pickupBatch: '2', kick: 'small-1' };
  const original = { format: 'beat-it-m8-roster', version: 1, members: [old], selected: old.id,
    p2Initialized: true, p2Revision: 3 };
  storage.set(key, JSON.stringify(original));
  const { roster } = loadSite(storage);
  const { members, selected } = roster.load(slots);
  assert.equal(selected, old.id);
  for (const [field, value] of Object.entries({ ...old, name: '小兰' })) assert.equal(members.get(old.id)[field], value);
  assert.equal(JSON.parse(storage.get(key)).members[0].name, '小兰');
  assert.equal(roster.parseFile(JSON.stringify(original), slots).get(old.id).name, '小兰');
  const collision = { ...original, members: [old, { id: 'another', name: '小兰', classKey: 'Mage', role: 'ranged' }] };
  assert.equal(roster.parseFile(JSON.stringify(collision), slots).get(old.id).name, '神人');
});

test('the same member can swap warlock and holy paladin, retain duties and reload in the right role row', () => {
  const storage = new Map();
  const { roster, tasks } = loadSite(storage, undefined, true);
  const { members, save } = roster.load(slots);
  const unit = [...members.values()].find(member => member.name === '小兰');
  assert.ok(unit);
  const old = { ...unit };
  assert.equal(roster.p2SpecFor(unit, slots).id, 266);
  assert.equal(roster.nextFlexSpec({ ...unit, name: '兔子' }, slots), null);
  const next = roster.nextFlexSpec(unit, slots);
  assert.equal(next.id, 65);
  Object.assign(unit, { classKey: next.playerClass, role: next.role });
  assert.ok(save(unit.id));
  const reloaded = roster.load(slots).members.get(unit.id);
  assert.deepEqual({ ...reloaded }, { ...old, classKey: 'Paladin', role: 'healer' });
  assert.equal(roster.p2SpecFor(reloaded, slots).id, 65);
  assert.ok(fs.existsSync(path.join(__dirname, 'm8-review/dist/assets/spec-65.jpg')));
  assert.ok(tasks.p2RoleRows([reloaded]).find(row => row.id === 'healer').units.includes(reloaded));
  const back = roster.nextFlexSpec(reloaded, slots);
  assert.equal(back.id, 266);
  assert.equal(back.role, 'ranged');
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
