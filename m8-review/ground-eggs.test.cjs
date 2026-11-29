const assert = require('node:assert/strict');
const test = require('node:test');
const { trackP2Eggs } = require('./p2-eggs.cjs');
require('./dist/evidence.js');

function makeEvidence(points, { gameID = 265644, spellID = 1299650, end, shield } = {}) {
  return M8Evidence.build({
    duration: 10000,
    actors: [{ id: 1, name: 'Egg', type: 'NPC', gameID, points }],
    eggShields: shield ? [{ actorId: 1, start: 1000, max: 100, ...shield }] : [],
    events: [
      { t: 1000, type: 'cast', source: 1, spellID },
      ...(end === undefined ? [] : [{ t: end, type: 'death', target: 1 }]),
    ],
  });
}

const markerAt = (evidence, time, map = 0) => M8Evidence.groundEggMarkers(evidence, time, map)[0];

test('ground egg shields decrease on exact instance hits and flash only after reaching zero', () => {
  const evidence = makeEvidence([[1000, 7, 16, 100]], {
    shield: { hits: [[2300, 36], [3700, 46], [4000, 18]], fadeAt: 4004, brokenAt: 4004 },
  });
  assert.equal(markerAt(evidence, 999), undefined);
  assert.equal(markerAt(evidence, 2299).shieldPct, 100);
  assert.equal(markerAt(evidence, 2300).shieldPct, 64);
  assert.equal(markerAt(evidence, 3999).shieldPct, 18);
  assert.equal(markerAt(evidence, 4000).shieldPct, null);
  assert.equal(markerAt(evidence, 4000).brokenAt, 4000);
  assert.equal(markerAt(evidence, 6399).brokenAt, 4000);
  assert.equal(markerAt(evidence, 6400), undefined);
  assert.equal(markerAt(evidence, 2300, 1), undefined);
});

test('NPC health, including zero health, is never used as a shield proxy', () => {
  const evidence = makeEvidence([[1000, 7, 16, 100], [1300, 7, 16, 0]]);
  assert.equal(markerAt(evidence, 1000).shieldPct, null);
  assert.equal(markerAt(evidence, 1300).brokenAt, null);
});

test('an over-counted absorb stream never displays a fabricated shield', () => {
  const evidence = makeEvidence([[1000, 7, 16, 100]], { shield: { hits: [[1100, 101]] } });
  assert.equal(markerAt(evidence, 1100).shieldPct, null);
  assert.equal(markerAt(evidence, 1100).brokenAt, null);
});

test('egg marker disappears at a logged death even during the short anchor flash', () => {
  const evidence = makeEvidence([[1000, 7, 16, 100]], {
    end: 1500, shield: { hits: [[1300, 100]], fadeAt: 1300, brokenAt: 1300 },
  });
  assert.equal(markerAt(evidence, 1400).brokenAt, 1300);
  assert.equal(markerAt(evidence, 1500), undefined);
});

function evidenceWithPickup(playerX, map = 2610) {
  const eggs = [0, 300].map((x, index) => ({
    id: index + 1, type: 'NPC', gameID: 265644, points: [[1000, x, 0, 100, 2610]],
  }));
  return M8Evidence.build({
    duration: 6000,
    actors: [...eggs, { id: 3, type: 'Player', points: [[4000, playerX, 0, 100, map]] }],
    eggShields: eggs.map(egg => ({
      actorId: egg.id, start: 1000, max: 100, hits: [[3000, 100]], fadeAt: 3000,
    })),
    events: [
      ...eggs.map(egg => ({ t: 1000, source: egg.id, type: 'cast', spellID: 1299650 })),
      { t: 4000, source: 4, target: 3, type: 'applydebuff', spellID: 1307612 },
    ],
  });
}

test('a matched pickup ends only that ground egg marker at the pickup frame', () => {
  const evidence = evidenceWithPickup(30);
  const visible = time => M8Evidence.groundEggMarkers(evidence, time, 2610).map(egg => egg.anchor.x);
  assert.deepEqual(visible(3999), [0, 300]);
  assert.deepEqual(visible(4000), [300]);
  assert.deepEqual(visible(4200), [300]);
  assert.deepEqual(visible(3999), [0, 300]);
});

test('ambiguous or different-map pickups do not hide nearby ground markers', () => {
  for (const evidence of [evidenceWithPickup(150), evidenceWithPickup(30, 2611)]) {
    assert.equal(M8Evidence.groundEggMarkers(evidence, 4000, 2610).length, 2);
  }
});

test('P2 small eggs use exact instance health samples and leave unobserved health blank', () => {
  const tracker = trackP2Eggs(1000, 6000, new Map([[13, { gameID: 268121 }], [98, { gameID: 268164 }]]));
  const damage = (t, instance, x, hp) => tracker.add({ type: 'damage', targetID: 13, targetInstance: instance,
    resourceActor: 2, mapID: 2610, x, y: 155000, hitPoints: hp, maxHitPoints: 100 }, t);
  damage(300, 1, 6000, 100);
  damage(1300, 1, 6000, 90);
  damage(1600, 2, -6500, 95);
  damage(1700, 1, 6000, 42);
  damage(2100, 1, 6000, 0);
  tracker.add({ type: 'damage', targetID: 13, targetInstance: 3, amount: 20 }, 1700);
  const evidence = M8Evidence.build({ duration: 7000, events: [], actors: [], p2Eggs: tracker.finish(),
    phaseTransitions: [{ id: 2, t: 1000 }, { id: 3, t: 6000 }] });
  const markers = time => M8Evidence.p2EggMarkers(evidence, time, 2610).map(egg => [egg.anchor.x, egg.hpPct]);
  assert.deepEqual(markers(999), []);
  assert.deepEqual(markers(1000), [[6000, null], [-6500, null]]);
  assert.deepEqual(markers(1600), [[6000, 90], [-6500, 95]]);
  assert.deepEqual(markers(1800), [[6000, 42], [-6500, 95]]);
  assert.deepEqual(markers(2100), [[-6500, 95]]);
});

function roomEvidenceWithSmallPickups(pickups) {
  return M8Evidence.build({
    duration: 7000,
    phaseTransitions: [{ id: 2, t: 1000 }, { id: 3, t: 6000 }],
    p2Eggs: [-6000, -6540].map(x => ({ kind: 'small', start: 1000, end: 6000, anchor: { x, y: 155000, map: 2610 } })),
    actors: pickups.map(([t, x], index) => ({ id: index + 1, type: 'Player', points: [[t, x, 155000, 100, 2610]] })),
    events: pickups.map(([t], index) => ({ t, type: 'applydebuff', target: index + 1, spellID: 1307612 })),
  });
}

test('P2 small eggs show the paired carrier before pickup and disappear on the pickup frame', () => {
  const evidence = roomEvidenceWithSmallPickups([[3100, -6250], [3400, -6000]]);
  const visible = time => M8Evidence.p2EggMarkers(evidence, time, 2610).map(egg => [egg.anchor.x, egg.carrierId]);
  assert.deepEqual(visible(1000), [[-6000, 2], [-6540, 1]]);
  assert.deepEqual(visible(3099), [[-6000, 2], [-6540, 1]]);
  assert.deepEqual(visible(3100), [[-6000, 2]]);
  assert.deepEqual(visible(3399), [[-6000, 2]]);
  assert.deepEqual(visible(3400), []);
  assert.deepEqual(visible(3099), [[-6000, 2], [-6540, 1]]);
});

test('simultaneous ambiguous P2 pickups clear both small eggs without attributing their carriers', () => {
  const evidence = roomEvidenceWithSmallPickups([[3100, -6270], [3100, -6270]]);
  const markers = time => M8Evidence.p2EggMarkers(evidence, time, 2610);
  assert.deepEqual(markers(3099).map(egg => egg.carrierId), [null, null]);
  assert.deepEqual(markers(3100), []);
});

test('P2 large eggs show their carriers before pickup with recorded or estimated positions', () => {
  const evidence = M8Evidence.build({ duration: 7000,
    phaseTransitions: [{ id: 2, t: 1000 }, { id: 3, t: 6000 }],
    p2Eggs: [{ kind: 'large', start: 1000, end: 6000, anchor: { x: 5400, y: 146500, map: 2610 },
      hp: [[1900, 91, 100]] }],
    actors: [
      { id: 1, type: 'Player', points: [[4000, -5500, 146500, 100, 2610]] },
      { id: 2, type: 'Player', points: [[3900, 5500, 146500, 100, 2610]] },
      { id: 98, type: 'NPC', gameID: 268164, points: [] },
    ],
    events: [{ t: 1000, type: 'begincast', source: 98, spellID: 1306862 },
      { t: 1001, type: 'begincast', source: 98, spellID: 1306862 },
      { t: 3900, type: 'applydebuff', target: 2, spellID: 1300312 },
      { t: 4000, type: 'applydebuff', target: 1, spellID: 1300312 }] });
  const markers = time => M8Evidence.p2EggMarkers(evidence, time, 2610);
  assert.deepEqual(markers(999), []);
  const labels = time => markers(time).map(egg => [egg.kind, egg.anchor.x, egg.hpPct, egg.estimated, egg.carrierId]);
  assert.deepEqual(labels(3899), [['large', 5400, 91, false, 2], ['large', -5500, null, true, 1]]);
  assert.deepEqual(labels(3900), [['large', -5500, null, true, 1]]);
  assert.deepEqual(labels(3999), [['large', -5500, null, true, 1]]);
  assert.deepEqual(markers(4000), []);
  assert.deepEqual(labels(3999), [['large', -5500, null, true, 1]]);
});

test('P2 reconstructs a verified shield separately from its 10 percent egg health', () => {
  const tracker = trackP2Eggs(1000, 6000, new Map([[13, { gameID: 268121 }]]));
  for (const instance of [1, 2, 3]) {
    const row = { targetID: 13, targetInstance: instance };
    tracker.add({ ...row, type: 'damage', resourceActor: 2, mapID: 2610,
      x: 5600 + instance, y: 154000, hitPoints: 10, maxHitPoints: 100, absorb: 100 }, 1300);
    tracker.add({ ...row, type: 'absorbed', abilityGameID: 1299650, amount: 30 }, 1350);
    if (instance !== 3) {
      tracker.add({ ...row, type: 'absorbed', abilityGameID: 1299650, amount: 70 }, 2600);
      tracker.add({ ...row, type: 'removebuff', abilityGameID: 1299650, absorb: 0 }, 2600);
    }
  }
  const evidence = M8Evidence.build({ duration: 7000, events: [], actors: [], p2Eggs: tracker.finish(),
    phaseTransitions: [{ id: 2, t: 1000 }, { id: 3, t: 6000 }] });
  const numbers = time => M8Evidence.p2EggMarkers(evidence, time, 2610).map(egg => [egg.hpPct, egg.shieldPct]);
  assert.deepEqual(numbers(1300), [[10, null], [10, null], [10, null]]);
  assert.deepEqual(numbers(1400), [[10, 70], [10, 70], [10, null]]);
  assert.deepEqual(numbers(2600), [[10, null], [10, null], [10, null]]);
});
