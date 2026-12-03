const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const script = fs.readFileSync(path.join(__dirname, 'p2-room-map.js'), 'utf8');

function fixture() {
  const actors = [];
  const actorColors = [];
  const trails = [];
  const zones = [];
  const zonePoints = [];
  const labels = [];
  const window = {
    M8_TACTICAL_REPLAY: {
      colors: {},
      actor(_ctx, _image, point, style) { actors.push([...point]); actorColors.push(style?.color); },
      trail(_ctx, points, options) { trails.push({ points, options }); },
      egg() {}, zone(_ctx, point, radius) { zones.push(radius); zonePoints.push([...point]); }, label(_ctx, text) { labels.push(text); }
    }
  };
  vm.runInNewContext(script, { window });
  function frame(drawer, step, progress, selection) {
    actors.length = actorColors.length = trails.length = zones.length = zonePoints.length = labels.length = 0;
    let ellipses = 0;
    const ctx = {
      globalAlpha: 1, save() {}, restore() {}, translate() {}, rotate() {},
      beginPath() {}, ellipse() { ellipses++; }, fill() {}, stroke() {}, roundRect() {}, fillRect() {}, rect() {}, clip() {}, scale() {},
      fillText() {}, moveTo() {}, lineTo() {}, closePath() {}, bezierCurveTo() {},
      createRadialGradient() { return { addColorStop() {} }; }
    };
    drawer.paint(ctx, step, progress, null, {}, true, selection);
    return { actors: actors.slice(), actorColors: actorColors.slice(), trails: trails.slice(), zones: zones.slice(), zonePoints: zonePoints.slice(), labels: labels.slice(), ellipses };
  }
  return { maps: window.M8_P2_MAPS, overview: window.M8_P2_EGG_OVERVIEW, fangDetail: window.M8_P2_FANG_DETAIL, frame };
}

const project = (sign, x, y) => [295 + sign * (x - 4150) * 452 / 19000, 235 + (155300 - y) * 452 / 19000];
function near(actual, expected) {
  assert.ok(Math.hypot(actual[0] - expected[0], actual[1] - expected[1]) < 1e-8);
}

test('all P2 animations opt into continuous frame updates', () => {
  const { maps } = fixture();
  for (const scene of ['lanes', 'fangs', 'kicks']) assert.equal(maps[scene].continuous, true, scene);
});

test('corridor turns are rounded without moving entry and arrival points', () => {
  const { maps, frame } = fixture();
  const first = frame(maps.lanes, 0, 0);
  const last = frame(maps.lanes, 0, 1);
  for (const [i, sign] of [-1, 1].entries()) {
    near(first.actors[i], project(sign, 7300, 155400));
    near(last.actors[i], project(sign, 8750, 160800));
    const route = first.trails.filter(trail => trail.options.dashed)[i].points;
    assert.ok(route.length > 4);
    const elbow = project(sign, 10550, 157700);
    assert.ok(route.every(point => Math.hypot(point[0] - elbow[0], point[1] - elbow[1]) > 0.1));
    assert.ok(route.some(point => Math.hypot(point[0] - elbow[0], point[1] - elbow[1]) < 9));
  }
  const a = frame(maps.lanes, 0, .411).actors;
  const b = frame(maps.lanes, 0, .413).actors;
  assert.equal(Math.round(.411 * 48), Math.round(.413 * 48));
  assert.notDeepEqual(a, b);
});

test('all six links per side end their dodge at the start of the dome approach', () => {
  const { maps, frame } = fixture();
  const dodged = frame(maps.fangs, 1, 1).actors;
  const starting = frame(maps.fangs, 2, 0).actors;
  const inside = frame(maps.fangs, 2, 1).actors;
  assert.deepEqual(starting, dodged);
  assert.equal(inside.length, 16);
  for (const [i, [sign, distance, yWorld]] of [[-1, 8000, 162050], [1, 7900, 162030]].entries()) {
    const center = project(sign, distance, yWorld);
    for (const point of inside.slice(i * 8 + 2, i * 8 + 8)) {
      assert.ok(Math.hypot(point[0] - center[0], point[1] - center[1]) < 26);
    }
  }
});

test('pre-pull shows the twelve remaining links without a poison ellipse; the next step retains both domes', () => {
  const { maps, frame } = fixture();
  const spacing = frame(maps.fangs, 1, .5);
  assert.equal(spacing.ellipses, 0);
  assert.equal(spacing.trails.filter(({ options }) => options.color === '#f5a3d2').length, 12);
  assert.ok(spacing.zones.every(radius => radius === 3));
  assert.equal(frame(maps.fangs, 2, .5).zones.filter(radius => radius === 26).length, 2);
});

test('both guards stay by the door until the fang setup, then follow their own tanks to the egg side', () => {
  const { maps, frame } = fixture();
  const opening = frame(maps.fangs, 0, 0).actors;
  const beforeLead = frame(maps.fangs, 0, .41).actors;
  const inTransit = frame(maps.fangs, 0, .64).actors;
  const byEggs = frame(maps.fangs, 0, 1).actors;
  const liningUp = frame(maps.fangs, 1, 0).actors;
  assert.deepEqual(beforeLead, opening);
  assert.ok([opening, inTransit, byEggs].every(actors => actors.length === 4));
  assert.equal(liningUp.length, 16);
  for (const [i, [sign, holdX, holdY, eggX, eggY]] of [
    [-1, 8970, 161070, 6550, 162500], [1, 8980, 161020, 6490, 162480]
  ].entries()) {
    const j = i * 2;
    const line = i * 8;
    near(opening[j], project(sign, holdX, holdY));
    near(byEggs[j], project(sign, eggX, eggY));
    assert.ok(Math.abs(inTransit[j][0] - opening[j][0]) > 10);
    for (const positions of [opening, inTransit, byEggs]) {
      near(positions[j + 1], [positions[j][0] + 12 * sign, positions[j][1] + 7]);
    }
    near(liningUp[line], byEggs[j]);
    near(liningUp[line + 1], byEggs[j + 1]);
    for (const [melee, [dx, dy]] of [[11, -15], [19, -2], [12, 12]].entries()) {
      near(liningUp[line + 5 + melee], [byEggs[j][0] - sign * dx, byEggs[j][1] + dy]);
    }
  }
});

test('tank-only playback points to one destination per side and replaces each marker with its tank', () => {
  const { maps, frame } = fixture();
  const melee = { side: 'west', role: 'melee', name: 'Selected melee' };
  const tank = { side: 'west', role: 'tank', name: 'Selected tank' };
  const opening = frame(maps.fangs, 0, .6, melee);
  const arrived = frame(maps.fangs, 0, 1);
  assert.equal(opening.labels.filter(label => label === '坦克停这里').length, 2);
  assert.ok(!opening.labels.some(label => /^(坦克|坦克停点|守卫停点)$|近战|远程|治疗|Selected melee/.test(label)));
  assert.deepEqual(opening.zones, [4.1, 4.1]);
  assert.deepEqual(opening.zonePoints, [arrived.actors[0], arrived.actors[2]]);
  assert.equal(arrived.zones.length, 0);
  assert.equal(opening.trails.filter(({ options }) => options.arrow).length, 2);
  assert.equal(opening.actorColors.filter(color => color === '#ffeb91').length, 0);
  assert.equal(frame(maps.fangs, 0, .6, tank).actorColors.filter(color => color === '#ffeb91').length, 1);
  assert.equal(frame(maps.fangs, 1, .6, melee).actorColors.filter(color => color === '#ffeb91').length, 1);
  assert.ok(opening.labels.includes('顺金线带怪 · 在蓝色标记处停'));
  assert.ok(arrived.labels.includes('坦克已到位 · 守卫跟在身后'));
});

test('single-side fang views preserve each side’s positions and timings at higher rendering resolution', () => {
  const { maps, frame } = fixture();
  const both = maps.fangs;
  for (const [sideIndex, side] of ['west', 'east'].entries()) {
    const single = both.views[side];
    assert.equal(single.renderScale, 4);
    assert.equal(single.continuous, true);
    assert.ok(single.width * 2 >= both.width && single.width < both.width);
    assert.equal(single.height, both.height);
    for (const [step, progress] of [[0, .64], [1, .52], [2, .85]]) {
      const pair = frame(both, step, progress);
      const one = frame(single, step, progress);
      const actors = pair.actors.length / 2;
      assert.deepEqual(one.actors, pair.actors.slice(sideIndex * actors, (sideIndex + 1) * actors));
      assert.equal(one.zones.filter(radius => radius === 26).length, step === 2 ? 1 : 0);
    }
  }
});

test('corridor status is shared except for each side’s own egg pickup batches', () => {
  const { maps, frame } = fixture();
  const entry = frame(maps.lanes, 0, .3).labels;
  assert.equal(entry.filter(label => label === '跟本侧坦克进通道 1').length, 1);
  assert.ok(entry.includes('左拐') && entry.includes('右拐'));
  assert.equal(frame(maps.lanes, 1, 0).labels.filter(label => label.startsWith('第 1 批拾取')).length, 2);
});

test('the fang detail uses the actual demonstration route and separate tank and guard stop markers', () => {
  const { maps, frame, fangDetail } = fixture();
  const actual = frame(maps.fangs, 0, 1).actors;
  for (const [index, { x, y, w, h, header, zoom, route, landmarks }] of fangDetail.layout().entries()) {
    const [door, tank, guard] = landmarks;
    near(door.at, route[0]);
    near(tank.at, route.at(-1));
    const [tankX, tankY] = actual[index * 2];
    const [guardX, guardY] = actual[index * 2 + 1];
    near(guard.at, [tank.at[0] + (guardX - tankX) * zoom, tank.at[1] + (guardY - tankY) * zoom]);
    for (const { at, offset } of landmarks) {
      assert.ok(at[0] + offset[0] > x + 58 && at[0] + offset[0] < x + w - 58);
      assert.ok(at[1] + offset[1] > y + header + 14 && at[1] + offset[1] < y + h - 14);
    }
  }
});

test('after the first interrupts both adds follow the same-side tank to the local portal', () => {
  const { maps, frame } = fixture();
  const start = frame(maps.lanes, 6, 0).actors;
  const end = frame(maps.lanes, 6, 1).actors;
  for (const [i, sign] of [-1, 1].entries()) {
    const j = i * 3;
    near(end[j + 2], project(sign, 7500, 155420));
    for (const [k, dy] of [[0, -13], [1, 13]]) {
      assert.notDeepEqual(end[j + k], start[j + k]);
      assert.ok(Math.hypot(end[j + k][0] - end[j + 2][0], end[j + k][1] - end[j + 2][1]) < 19);
      assert.equal(end[j + k][1] - end[j + 1 - k][1], dy * 2);
    }
  }
});

test('the overview distinguishes 19 pickup spots from the four eggs left to hatch', () => {
  const { overview } = fixture();
  const members = [
    { name: 'West A', side: 'west', upper: '2', lower: 'water' },
    { name: 'West B', side: 'west', upper: '2', lower: 'large' },
    { name: 'East A', side: 'east', upper: '2', lower: 'large' },
    { name: 'East B', side: 'east', upper: 'large', lower: 'wall' },
    { name: 'Pending', side: '', upper: '2' }
  ];
  const [left, right] = overview.groups(members);
  assert.deepEqual(Array.from(left.sections, s => s.rows.length), [7, 2, 2]);
  assert.deepEqual(Array.from(right.sections, s => s.rows.length), [8, 2, 2]);
  assert.deepEqual([...left.sections[0].rows[1].names], ['West A', 'West B']);
  assert.deepEqual([...right.sections[0].rows[1].names], ['East A']);
  assert.equal([left, right].flatMap(side => side.sections.flatMap(section => section.rows)).filter(row => row.assignedSlot).length, 19);
  assert.ok([left, right].every(side => side.sections[1].rows.every(row => !row.assignedSlot && !row.names.length)));
  assert.deepEqual([...right.sections[2].rows[0].names], ['East B']);
  assert.deepEqual([...right.sections[2].rows[1].names], ['East A']);
  assert.equal(left.sections[2].rows[0].names.length, 0);
  members[0].upper = '1';
  assert.deepEqual([...overview.groups(members)[0].sections[0].rows[1].names], ['West B']);
});

test('the batch overview export labels eggs using each side’s current pickup batches', () => {
  const { overview } = fixture();
  const groups = overview.groups([{ name: 'Assigned', side: 'west', upper: '2' }], side =>
    side === 'west' ? [[1], [3, 4], [2, 5, 6, 7]] : [[1, 2], [3, 4], [5, 6, 7, 8]]);
  const secondEgg = group => overview.layout(group).markers.find(item => item.caption.startsWith('02 号'));
  const west2 = secondEgg(groups[0]);
  const east2 = secondEgg(groups[1]);
  assert.equal(west2.caption, '02 号 · 3搬');
  assert.equal(west2.batch, 3);
  assert.equal(west2.names[0], 'Assigned');
  assert.equal(east2.caption, '02 号 · 1搬');
  assert.deepEqual(Array.from(groups, group => Array.from(overview.layout(group).panels[0].markers
    .filter(marker => marker.doorway).map(marker => marker.caption)).sort()), [['07 号 · 3搬'], ['07 号 · 3搬', '08 号 · 3搬']]);
  assert.ok(groups.every(group => overview.layout(group).panels[1].markers.every(marker => !marker.doorway)));
  assert.ok(overview.layout(groups[0]).panels[1].markers.some(item => item.caption === '01 墙边' && !item.batch));
});

test('the overview paints a game egg icon with its order and assignee underneath', () => {
  const calls = [];
  const window = {
    M8_TACTICAL_REPLAY: {
      egg(_ctx, image, [x, y], { kind }) { calls.push({ type: 'egg', image, x, y, kind }); },
      trail() {},
      colors: { Rogue: '#f1dd87' }
    }
  };
  vm.runInNewContext(script, { window });
  const overview = window.M8_P2_EGG_OVERVIEW;
  const texture = { naturalWidth: 12400, naturalHeight: 19000 };
  const egg = { naturalWidth: 32 };
  const ctx = {
    save() {}, restore() {}, beginPath() {}, roundRect() {}, clip() {}, fill() {}, stroke() {}, fillRect() {}, drawImage() {},
    fillText(text, x, y) { calls.push({ type: 'text', text, x, y, color: this.fillStyle }); }
  };
  const groups = overview.groups([
    { name: 'West A', side: 'west', upper: '1', classKey: 'Rogue' },
    { name: '苏老师', side: 'west', upper: '3' },
    { name: '守望', side: 'west', upper: '5' },
    { name: 'East Big', side: 'east', lower: 'large' }
  ]);
  overview.paint(ctx, { 'p2-west': texture, 'p2-east': texture, 'replay-egg': egg }, groups);
  const icons = calls.filter(call => call.type === 'egg');
  const layouts = groups.map(overview.layout);
  const rows = layouts.flatMap(layout => layout.markers);
  assert.equal(icons.length, 23);
  assert.deepEqual(calls.filter(call => call.text?.startsWith('门口组：')).map(call => call.text), ['门口组：7 号', '门口组：7、8 号']);
  icons.forEach((icon, i) => {
    const row = rows[i];
    assert.equal(icon.image, egg);
    assert.equal(icon.kind, row.kind);
    near([icon.x, icon.y], row.icon);
    const { x, y, w } = row.label;
    const caption = calls.find(call => call.type === 'text' && call.x === x + w / 2 && call.y === y + 10);
    const name = calls.find(call => call.type === 'text' && call.x === x + w / 2 && call.y === y + 27);
    assert.equal(caption.text, row.caption);
    assert.equal(name.text, row.assignedSlot ? row.names[0] ?? '待分配' : '留地孵化');
    if (name.text === 'West A') assert.equal(name.color, '#f1dd87');
    assert.ok(caption.y < name.y);
    if (row.labelSide === 'above') assert.ok(name.y < icon.y);
    else if (!['right', 'left-level'].includes(row.labelSide)) assert.ok(icon.y < caption.y);
  });
  const [westNorth] = layouts[0].panels;
  const west1 = westNorth.markers.find(row => row.caption === '01 号');
  const west2 = westNorth.markers.find(row => row.caption === '02 号');
  const west3 = westNorth.markers.find(row => row.caption === '03 号');
  const west5 = westNorth.markers.find(row => row.caption === '05 号');
  const mapScale = 452 * westNorth.zoom / 19000;
  near(west1.icon, [westNorth.mapX + (14200 - 7200) * mapScale, westNorth.mapY + (164800 - 162270) * mapScale]);
  near(west2.icon, [west1.icon[0] + (7200 - 6784) * mapScale, west1.icon[1] + (162270 - 162209) * mapScale]);
  near(west3.icon, [west1.icon[0] - (7292 - 7200) * mapScale, west1.icon[1] - (162684 - 162270) * mapScale]);
  assert.ok(west3.label.x + west3.label.w < west3.icon[0] - west3.radius);
  near(west5.icon, [west1.icon[0] + (7200 - 6174) * mapScale, west1.icon[1] - (162789 - 162270) * mapScale]);
  assert.ok(west5.label.x > west5.icon[0] + west5.radius);
  assert.ok(Math.abs(west5.label.y + west5.label.h / 2 - west5.icon[1]) <= 7);
  assert.deepEqual(Array.from(layouts[0].panels, panel => panel.markers.length), [8, 3]);
  assert.deepEqual(Array.from(layouts[1].panels, panel => panel.markers.length), [9, 3]);
  const [eastNorth] = layouts[1].panels;
  for (const code of ['03 号', '07 号']) {
    const marker = eastNorth.markers.find(row => row.caption === code);
    assert.ok(marker.label.x > marker.icon[0] + marker.radius);
    assert.ok(marker.label.x - marker.icon[0] < 50);
  }
  const east5 = eastNorth.markers.find(row => row.caption === '05 号');
  assert.ok(east5.label.x + east5.label.w < east5.icon[0] - east5.radius);
  assert.ok(layouts.every(layout => layout.panels.every(panel => panel.zoom >= 3.4)));
  for (const { markers } of layouts) {
    const rects = markers.map(row => row.label);
    for (const [i, a] of rects.entries()) {
      assert.ok(rects.slice(i + 1).every(b => a.x + a.w <= b.x || b.x + b.w <= a.x ||
        a.y + a.h <= b.y || b.y + b.h <= a.y));
    }
  }
});
