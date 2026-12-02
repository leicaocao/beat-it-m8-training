const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

function fixture() {
  const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8');
  const { clips } = JSON.parse(read('index.html').match(/window\.M8_LIBRARY = (.*);/)[1]);
  const window = {};
  vm.runInNewContext(read('training-flow.js'), { window });
  vm.runInNewContext(read('personal-tasks.js'), { window });
  const tools = window.M8TrainingFlow;
  return { clips, flow: tools.prepare(clips), tools, tasks: window.M8PersonalTasks };
}

test('the three task sections include all seven lessons without relabeling or reordering P2.5', () => {
  const { clips, flow, tools: { taskSections, sectionTasks } } = fixture();
  assert.deepEqual([...taskSections], ['P1', 'P2', 'P3']);
  const scenes = section => sectionTasks(clips, section).map(clip => clip.scene);
  assert.deepEqual(scenes('P1'), ['p1carry']);
  assert.deepEqual(scenes('P2'), ['lanes', 'fangs', 'kicks', 'relay', 'support']);
  assert.deepEqual(scenes('P3'), ['platform']);
  assert.ok(sectionTasks(clips, 'P2').slice(-2).every(clip => clip.phase === 'P2.5'));

  const distinctScenes = new Set([...taskSections].flatMap(scenes));
  assert.equal(distinctScenes.size, clips.length);
  assert.deepEqual([...new Set(flow.map(({ clip }) => clip.phase))], ['P1', 'P2', 'P2.5', 'P3']);
  const phaseAt = scene => flow.findIndex(({ clip }) => clip.scene === scene);
  assert.ok(phaseAt('kicks') < phaseAt('relay'));
  assert.ok(phaseAt('relay') < phaseAt('support'));
  assert.ok(phaseAt('support') < phaseAt('platform'));
});

test('personal playback skips only the unused P1 steps', () => {
  const { clips, flow, tools: { forPersonalScene, stepInOrder, mergedP1Circle } } = fixture();
  for (const last of [11, 12]) {
    const order = [1, 4, 7, last - 1];
    const cues = order.map(step => ({ step: step + 1, title: String(step) }));
    const filtered = forPersonalScene(flow, 'p1carry', { cues });
    assert.deepEqual(Array.from(filtered.slice(0, 4), item => item.step), order);
    assert.equal(filtered.length - 4, flow.length - 12);
    assert.ok(filtered.slice(4).every((item, index) => item === flow[index + 12]));
    assert.equal(filtered[2].title, '7');
    assert.equal(stepInOrder(order, 3), 4);
    assert.equal(stepInOrder(order, 6), 7);
    assert.equal(stepInOrder(order, 11), last - 1);
  }
  assert.equal(forPersonalScene(flow, 'p1carry', null), flow);
  assert.equal(stepInOrder([3, 4, 0, 1, 2], 0), 0);
  const p1 = clips.find(clip => clip.scene === 'p1carry');
  const first = mergedP1Circle(p1, 0);
  const join = mergedP1Circle(p1, p1.step_motion_ms[6] / first.duration);
  const end = mergedP1Circle(p1, 1);
  assert.deepEqual([first.step, first.progress, join.step, join.progress, end.step, end.progress], [6, 0, 7, 0, 7, 1]);
  const withCast = mergedP1Circle(p1, 1, p1.step_motion_ms[7] + 2800);
  assert.equal(withCast.duration, end.duration + 2800);
  assert.equal(withCast.step, 7);
  assert.equal(withCast.progress, 1);
  assert.match(p1.beats[7][0], /溃烂爆发/);
  assert.match(p1.beats[8][2], /落地后再捡/);
});

test('P2 hands off the first eggs before channel two, and filters pickup by the selected assignment', () => {
  const { clips, flow, tasks: { p2Drill }, tools: { forPersonalScene, stepInOrder } } = fixture();
  const clip = clips.find(item => item.scene === 'lanes');
  assert.deepEqual([...clip.step_order], [0, 1, 3, 2, 4, 5, 6]);
  assert.deepEqual(Array.from(flow.filter(item => item.clip === clip), item => item.step), [...clip.step_order]);
  assert.equal(p2Drill({ side: '' }), null);
  const left = p2Drill({ side: 'west', upper: '2', lower: 'none' }, [[1], [3], [2]]);
  assert.deepEqual([...left.order], [0, 1, 3, 2, 5, 6]);
  assert.match(left.cues[0].title, /左组.*右拐/);
  assert.match(left.cues[2].title, /交2 号小蛋/);
  assert.match(left.cues[1].title, /第 3 组/);
  assert.match(left.cues[3].title, /留地孵化/);
  assert.match(left.cues[4].title, /给大蛋组让路/);
  const right = p2Drill({ side: 'east', upper: 'large', lower: 'none' });
  assert.deepEqual([...right.order], [...clip.step_order]);
  assert.match(right.cues[0].title, /右组.*左拐/);
  assert.match(right.cues[4].title, /折返.*远端大蛋/);
  const close = p2Drill({ side: 'east', upper: '4', lower: 'large' });
  assert.match(close.cues[4].title, /通道 2 近端大蛋/);
  const follower = p2Drill({ side: 'west', upper: 'none', lower: 'none' });
  assert.match(follower.cues[2].title, /转火/);
  assert.match(follower.cues[4].title, /给大蛋组让路/);
  const filtered = forPersonalScene(flow, 'lanes', left);
  assert.deepEqual(filtered.filter(item => item.clip !== clip), flow.filter(item => item.clip !== clip));
  assert.deepEqual(Array.from(filtered.filter(item => item.clip === clip), item => item.step), [...left.order]);
  assert.equal(stepInOrder(left.order, 4), 5);
});

test('the final frame holds for three real seconds at every playback speed', () => {
  const { tools: { advanceStepClock } } = fixture();
  const duration = 4000;
  for (const speed of [0.5, 1, 2]) {
    const clock = { time: 0, endHold: null, speed };
    assert.equal(advanceStepClock(clock, duration / speed - 1, duration), 'motion');
    assert.equal(advanceStepClock(clock, 50, duration), 'hold');
    assert.equal(clock.time, duration);
    assert.equal(clock.endHold, 0);
    assert.equal(advanceStepClock(clock, 2999, duration), 'hold');
    assert.equal(advanceStepClock(clock, 1, duration), 'next');
  }
});

test('a static step also gets the full three-second hold', () => {
  const { tools: { advanceStepClock } } = fixture();
  const clock = { time: 0, endHold: null, speed: 1 };
  assert.equal(advanceStepClock(clock, 0, 0), 'hold');
  assert.equal(clock.endHold, 0);
  assert.equal(advanceStepClock(clock, 2999, 0), 'hold');
  assert.equal(advanceStepClock(clock, 1, 0), 'next');
});
