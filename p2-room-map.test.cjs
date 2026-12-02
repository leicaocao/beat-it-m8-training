const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const script = fs.readFileSync(path.join(__dirname, 'p2-room-map.js'), 'utf8');

function fixture() {
  const actors = [];
  const trails = [];
  const window = {
    M8_TACTICAL_REPLAY: {
      colors: {},
      actor(_ctx, _image, point) { actors.push([...point]); },
      trail(_ctx, points, options) { trails.push({ points, options }); },
      egg() {}, zone() {}, label() {}
    }
  };
  vm.runInNewContext(script, { window });
  function frame(drawer, step, progress) {
    actors.length = trails.length = 0;
    const ctx = {
      globalAlpha: 1, save() {}, restore() {}, translate() {}, rotate() {},
      beginPath() {}, ellipse() {}, fill() {}, stroke() {}, roundRect() {}, fillRect() {},
      fillText() {}, moveTo() {}, lineTo() {}, closePath() {}, bezierCurveTo() {},
      createRadialGradient() { return { addColorStop() {} }; }
    };
    drawer.paint(ctx, step, progress, null, {}, true);
    return { actors: actors.slice(), trails: trails.slice() };
  }
  return { maps: window.M8_P2_MAPS, overview: window.M8_P2_EGG_OVERVIEW, frame };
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
  assert.equal(inside.length, 14);
  for (const [i, [sign, distance, yWorld]] of [[-1, 8000, 162050], [1, 7900, 162030]].entries()) {
    const center = project(sign, distance, yWorld);
    for (const point of inside.slice(i * 7 + 1, i * 7 + 7)) {
      assert.ok(Math.hypot(point[0] - center[0], point[1] - center[1]) < 26);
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
