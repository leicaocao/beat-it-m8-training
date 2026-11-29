const assert = require('node:assert/strict');
const test = require('node:test');
require('./dist/model.js');
require('./dist/p1-motion.js');

const septemberReport = Date.UTC(2026, 8, 29);
const novemberReport = Date.UTC(2026, 10, 26);

function fixture(reportStartTime = septemberReport) {
  const platform = 2610;
  const actors = [
    { id: 177, type: 'NPC', gameID: 257758, subType: 'Boss', points: [
      [4996, 123, 159981, 99.7, platform], [7222, 123, 159981, 99.6, platform],
      [27060, 123, 159981, 98.2, platform], [55991, 123, 159981, 97.6, platform],
      [62000, -4554, 155283, 95, platform]
    ] },
    { id: 204, type: 'NPC', gameID: 259555, points: [
      [23872, -4082, 155360, 98.3, platform], [48995, -4082, 155360, 96, platform]
    ] },
    { id: 206, type: 'NPC', gameID: 267418, points: [[38119, 5483, 155329, 100, platform]] },
    { id: 237, type: 'NPC', gameID: 267418, points: [[38119, 3960, 159316, 100, platform]] },
    { id: 300, type: 'NPC', gameID: 267418, points: [] },
    { id: 301, type: 'NPC', gameID: 267418, points: [[61000, 100, 200, 90, platform]] },
  ];
  const fight = { duration: 65000, phaseTransitions: [{ t: 0, id: 1 }, { t: 60000, id: 2 }],
    actorById: new Map(actors.map(a => [a.id, a])), mapUnits: actors.map(actor => ({ actor, role: M8Model.mapRole(actor) })),
    events: [
      [22023, 'begincast', 1298367, 177], [27060, 'cast', 1298367, 177],
      [35650, 'begincast', 1298570, 206], [35650, 'begincast', 1298570, 237],
      [38119, 'cast', 1298570, 206], [38119, 'cast', 1298570, 206], [38119, 'cast', 1298570, 237],
      [38119, 'cast', 1298570, 300], [41043, 'damage', 1292403, 177],
      [44993, 'begincast', 1296301, 204], [48995, 'cast', 1296301, 204],
      [61000, 'cast', 1298570, 301],
    ].map(([t, type, spellID, source]) => ({ t, type, spellID, source })) };
  return { actors, motion: M8P1Motion.build(fight, reportStartTime) };
}

test('waves use actual P1 release times and distinct logged origins, not damage ticks', () => {
  const { motion } = fixture();
  assert.deepEqual(motion.waves.map(({ at, x, y }) => [at, x, y]), [
    [38119, 5483, 155329], [38119, 3960, 159316]
  ]);
  const bounds = { cx: -1, cy: 155370 };
  assert.deepEqual(M8P1Motion.wavelets(motion, 38118, bounds), []);
  const a = M8P1Motion.wavelets(motion, 41000, bounds);
  const b = M8P1Motion.wavelets(motion, 41500, bounds);
  assert.equal(a.length, 14);
  assert.ok(a[3].x < 5483 && b[3].x < a[3].x);
  assert.deepEqual(M8P1Motion.wavelets(motion, 41000, bounds), a);
  assert.deepEqual(M8P1Motion.wavelets(motion, 49200, bounds), []);
});

test('each echo releases a symmetric fan from one origin with gaps that widen', () => {
  const { motion } = fixture();
  const bounds = { cx: -1, cy: 155370 };
  const start = M8P1Motion.wavelets(motion, 38119, bounds);
  const later = M8P1Motion.wavelets(motion, 42119, bounds);
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  assert.equal(start.length, 14);
  for (let i = 0; i < 2; i++) {
    const origin = motion.waves[i];
    const fan = later.slice(7 * i, 7 * i + 7);
    for (const crest of fan) {
      assert.ok(Math.abs(distance(origin, crest) - 5730) < 1e-6);
      assert.ok(Math.abs(crest.x - origin.x - 5730 * Math.cos(crest.angle)) < 1e-6);
      assert.ok(Math.abs(crest.y - origin.y + 5730 * Math.sin(crest.angle)) < 1e-6);
    }
    assert.ok(Math.abs(fan[2].angle - fan[3].angle - Math.PI / 10) < 1e-6);
    assert.ok(Math.abs(fan[3].angle - fan[4].angle - Math.PI / 10) < 1e-6);
    assert.ok(distance(fan[3], fan[4]) > 4 * distance(start[7 * i + 3], start[7 * i + 4]));
  }
});

test('each Mythic tail emits seven waves in September and three after the hotfix', () => {
  const bounds = { cx: -1, cy: 155370 };
  const time = 41000;
  const before = M8P1Motion.wavelets(fixture().motion, time, bounds);
  const after = M8P1Motion.wavelets(fixture(novemberReport).motion, time, bounds);
  const unknown = M8P1Motion.wavelets(fixture(null).motion, time, bounds);
  assert.equal(before.length, 14);
  assert.equal(after.length, 6);
  assert.deepEqual(after.slice(0, 3), before.slice(2, 5));
  // Canvas angles invert the world y coordinate.
  const screenDegrees = crest => Math.round(crest.angle * 180 / Math.PI);
  assert.equal(screenDegrees(before[10]), 130);
  assert.deepEqual(after.slice(3).map(screenDegrees), [154, 136, 118]);
  assert.deepEqual(unknown, after);
});

test('east fan middle wave tracks the reference frames in map coordinates', () => {
  const { motion } = fixture();
  const bounds = { cx: -1, cy: 155370 };
  // In the 403px-wide reference arena, the center is at x=359.5.
  for (const [t, x] of [[38200, 580], [39240, 520], [40150, 467], [42410, 330]]) {
    const middle = M8P1Motion.wavelets(motion, t, bounds)[3];
    const projectedX = 359.5 + (middle.x - bounds.cx) * 403 / 7560;
    assert.ok(Math.abs(projectedX - x) < 7, `${t}: ${projectedX} vs ${x}`);
  }
});

test('the wave display distinguishes the boss wall and earlier tail release from the current tails', () => {
  const bounds = { cx: -1, cy: 155370 };
  const waves = [
    [69256, 5483, 155329], [69256, -5585, 155360],
    [126248, 3850, 151439], [126249, -9, 160976],
    [131515, -5585, 155360], [131515, -3954, 159287],
  ].map(([at, x, y]) => ({ at, x, y, waveCount: 3 }));
  const motion = { waves, fronts: [{ at: 55982, x: 123, y: 159981 }] };
  const wall = M8P1Motion.waveFrame(motion, 56050, bounds);
  assert.ok(wall.walls.length > 1);
  assert.equal(wall.tails.length, 0);
  assert.deepEqual(wall.sources, []);
  const mixed = M8P1Motion.waveFrame(motion, 71050, bounds);
  assert.ok(mixed.walls.length > 0);
  assert.equal(mixed.tails.length, 6);
  assert.deepEqual(mixed.sources.map(source => source.waveCount), [3, 3]);
  const overlap = M8P1Motion.waveFrame(motion, 134500, bounds);
  assert.equal(overlap.walls.length, 0);
  assert.equal(overlap.tails.length, 6);
  assert.equal(overlap.earlierTails.length, 1);
  assert.deepEqual(overlap.sources.map(source => source.waveCount), [3, 3]);
});

test('both main rays line up with the two #41 reference frames after rescaling the arena', () => {
  const { motion } = fixture();
  const bounds = { cx: -1, cy: 155370 };
  const waves = motion.waves.map(wave => ({ ...wave, at: 37695 }));
  // Hexweaver's 2D projectile overlay, centered at [359, 492.5] with a 613px-wide platform.
  for (const [t, east, northeast] of [[41017, [403, 483], [421, 480]], [43682, [159, 474], [266, 665]]]) {
    const crests = M8P1Motion.wavelets({ waves }, t, bounds);
    for (const [crest, [x, y]] of [[crests[3], east], [crests[10], northeast]]) {
      const px = 359 + (crest.x - bounds.cx) * 613 / 7560;
      const py = 492.5 - (crest.y - bounds.cy) * 613 / 7560;
      assert.ok(Math.hypot(px - x, py - y) < 6);
    }
  }
});

const referenceBounds = { cx: -1, cy: 155370, map: 2610, source: 'p1-reference-platform' };

function publicReferenceMotion(reportStartTime = septemberReport) {
  const releases = [
    [72, 37706, -5585, 155360], [220, 38082, -3972, 151380],
    [246, 126407, 3850, 151439], [247, 126407, -9, 160976]
  ];
  const actors = [
    ...releases.map(([id, t, x, y]) => ({ id, type: 'NPC', gameID: 267418, points: [[t, x, y, 100, 2610]] })),
    { id: 12, type: 'NPC', gameID: 257758, points: [[56003, 123, 159981, 89.9, 2610]] },
    { id: 65, type: 'NPC', gameID: 259555, points: [[56003, 3986, 155329, 89.9, 2610]] }
  ];
  const fight = {
    duration: 170000,
    phaseTransitions: [{ t: 0, id: 1 }],
    actorById: new Map(actors.map(actor => [actor.id, actor])),
    mapUnits: actors.map(actor => ({ actor, role: M8Model.mapRole(actor) })),
    events: [
      ...releases.map(([source, t]) => ({ t, type: 'cast', spellID: 1298570, source })),
      { t: 50001, type: 'begincast', spellID: 1311807, source: 65 },
      { t: 50002, type: 'begincast', spellID: 1319282, source: 12 },
      { t: 56003, type: 'cast', spellID: 1311807, source: 65 },
      { t: 56003, type: 'cast', spellID: 1319282, source: 12 }
    ].sort((a, b) => a.t - b.t)
  };
  return M8P1Motion.build(fight, reportStartTime);
}

function fanMiddle(cue, time) {
  const crests = M8P1Motion.wavelets({ waves: [cue] }, time, referenceBounds);
  assert.equal(crests.length, 7, 'the view retains all seven fan lanes');
  return crests[3];
}

function polarFrom(origin, point) {
  const x = point.x - origin.x;
  const y = point.y - origin.y;
  return { radius: Math.hypot(x, y), heading: Math.atan2(y, x) * 180 / Math.PI };
}

test('public kill #4 west and southwest waves stay aligned around 40 seconds', () => {
  const { waves: [west, southwest] } = publicReferenceMotion();
  assert.deepEqual([west, southwest].map(({ at, x, y }) => [at, x, y]), [
    [37706, -5585, 155360], [38082, -3972, 151380]
  ]);
  const westMiddle = fanMiddle(west, 40100);
  const southwestMiddle = fanMiddle(southwest, 40100);
  const westPolar = polarFrom(west, westMiddle);
  const southwestPolar = polarFrom(southwest, southwestMiddle);
  assert.ok(westMiddle.alpha > .8 && southwestMiddle.alpha > .8, 'both middle lanes are visible on the platform');
  assert.ok(Math.abs(westPolar.radius - 3730) <= 200, `west wave was ${westPolar.radius.toFixed(0)} units from the cast`);
  assert.ok(Math.abs(westPolar.heading) <= 6, `west wave headed ${westPolar.heading.toFixed(1)}°`);
  assert.ok(southwestPolar.heading >= 35 && southwestPolar.heading <= 55, 'southwest wave moves into the arena diagonally');
});

test('the late north and southeast echoes follow the reference and fade past the arena edge', () => {
  const { waves } = publicReferenceMotion();
  const [southeast, north] = waves.slice(2);
  assert.deepEqual([southeast, north].map(({ at, x, y }) => [at, x, y]), [
    [126407, 3850, 151439], [126407, -9, 160976]
  ]);
  const northMiddle = fanMiddle(north, 128500);
  const southeastMiddle = fanMiddle(southeast, 128500);
  const northPolar = polarFrom(north, northMiddle);
  const southeastPolar = polarFrom(southeast, southeastMiddle);
  assert.ok(northMiddle.alpha > .8 && southeastMiddle.alpha > .8);
  assert.ok(Math.abs(northPolar.radius - 3300) <= 200, `north wave was ${northPolar.radius.toFixed(0)} units from the cast`);
  assert.ok(Math.abs(northPolar.heading + 90) <= 6, `north wave headed ${northPolar.heading.toFixed(1)}°`);
  assert.ok(Math.abs(southeastPolar.heading - 141) <= 4, `southeast wave headed ${southeastPolar.heading.toFixed(1)}°`);

  const west = waves[0];
  const pastEdge = fanMiddle(west, west.at + 9600);
  assert.ok(pastEdge.x > referenceBounds.cx + 4300, 'the crest already passed the opposite edge');
  assert.equal(pastEdge.alpha, 0);
});

test('the primary P1 boss wave is a separate front tied to its recorded release', () => {
  const motion = publicReferenceMotion();
  assert.equal(motion.fronts.length, 1, 'the simultaneous tail cast does not create another front');
  assert.equal(motion.fronts[0].at, 56003);
  assert.equal(motion.fronts[0].tail.x, 3986);
  assert.deepEqual(M8P1Motion.frontWavelets(motion, 56002, referenceBounds), []);
  const front = M8P1Motion.frontWavelets(motion, 58700, referenceBounds);
  assert.deepEqual(M8P1Motion.frontWavelets(publicReferenceMotion(novemberReport), 58700, referenceBounds), front);
  const visible = front.filter(crest => crest.alpha > 0);
  assert.ok(visible.length >= 2, 'several visible crests represent the primary front');
  for (const crest of visible) {
    assert.ok(Number.isFinite(crest.x) && Number.isFinite(crest.y));
    assert.ok(Math.abs(crest.angle * 180 / Math.PI - 70) <= 2, 'east tail sends the first boss wall to the west side');
  }
  const later = M8P1Motion.frontWavelets(motion, 58800, referenceBounds);
  const lane = front.indexOf(visible[0]);
  const movement = polarFrom(front[lane], later[lane]);
  assert.ok(movement.radius > 0 && Math.abs(movement.heading + 70) <= 2, 'the front moves along its world-space heading');
  assert.deepEqual(M8P1Motion.frontWavelets(motion, 58700, referenceBounds), front);
});

test('the boss wall starts near the logged body and the delayed pass switches wings', () => {
  const { fronts: [source] } = publicReferenceMotion(novemberReport);
  const westTail = { ...source, tail: { x: -4082, y: 155360 } };
  const motion = { fronts: [westTail] };
  const beginning = M8P1Motion.frontWavelets(motion, source.at + 500, referenceBounds);
  assert.ok(beginning[0].alpha > 0, 'the inner crest is visible shortly before reaching the rim');
  assert.ok(polarFrom(source, beginning[0]).radius < 600);
  assert.ok(beginning[2].x > beginning[0].x);
  const nextAt = source.at + 7800;
  const before = M8P1Motion.frontWavelets(motion, nextAt - 1, referenceBounds);
  assert.ok(before.every(crest => crest.releasedAt === source.at));
  const next = M8P1Motion.frontWavelets(motion, nextAt + 500, referenceBounds)
    .filter(crest => crest.releasedAt === nextAt);
  assert.ok(next[0].alpha > 0);
  assert.ok(next[2].x < next[0].x);
  assert.ok(beginning[0].angle > next[0].angle);
});

test('boss and tail pose is reproducible after seeking and reacts to a recorded release', () => {
  const { motion } = fixture();
  assert.equal(M8P1Motion.pose(motion, 204, 44800).charge, 0);
  assert.ok(M8P1Motion.pose(motion, 204, 48000).charge > .75);
  assert.ok(M8P1Motion.pose(motion, 204, 49195).swing > .6);
  assert.equal(M8P1Motion.pose(motion, 204, 49900).swing, 0);
  assert.ok(M8P1Motion.pose(motion, 177, 26000).charge > 0);
  const frame = M8P1Motion.pose(motion, 177, 41450);
  assert.notEqual(M8P1Motion.pose(motion, 177, 41550).breath, frame.breath);
  assert.deepEqual(M8P1Motion.pose(motion, 177, 41450), frame);
});

test('original clips seek from logged casts rather than from wall clock or playback history', () => {
  const { motion } = fixture();
  const clip = (id, role, t) => M8P1Motion.originalPose(motion, id, role, t);
  assert.deepEqual(clip(177, 'boss', 25000), { name: 'a51', seconds: 1.377, loop: true });
  assert.deepEqual(clip(204, 'tail', 45000), { name: 'a25', seconds: .007, loop: true });
  assert.deepEqual(clip(204, 'tail', 48995), { name: 'a213', seconds: 1.37, loop: false });
  assert.deepEqual(clip(206, 'tail-echo', 38119), { name: 'a16', seconds: .81, loop: false });
  assert.deepEqual(clip(204, 'tail', 50000), { name: 'a0', seconds: 50, loop: true });
  assert.deepEqual(clip(204, 'tail', 48995), { name: 'a213', seconds: 1.37, loop: false });
  const wall = publicReferenceMotion();
  const sweep = time => M8P1Motion.originalPose(wall, 12, 'boss', time);
  assert.deepEqual(sweep(56003), { name: 'a213', seconds: 1.25, loop: false });
  assert.deepEqual(sweep(63803), { name: 'a213', seconds: 1.25, loop: false });
});

test('animated units keep logged anchors; the boss does not cross a missing movement segment', () => {
  const { actors: [boss, tail, echo], motion } = fixture();
  assert.equal(M8P1Motion.unitPoint(motion, boss, 'boss', 0).x, 123);
  assert.equal(M8P1Motion.unitPoint(motion, boss, 'boss', 41450).x, 123);
  assert.equal(M8P1Motion.unitPoint(motion, boss, 'boss', 61200), null);
  assert.equal(M8P1Motion.unitPoint(motion, tail, 'tail', 41450).x, -4082);
  assert.equal(M8P1Motion.unitPoint(motion, echo, 'tail-echo', 35000), null);
  assert.equal(M8P1Motion.unitPoint(motion, echo, 'tail-echo', 37100).x, 5483);
  assert.equal(M8P1Motion.unitPoint(motion, echo, 'tail-echo', 41450), null);
});
