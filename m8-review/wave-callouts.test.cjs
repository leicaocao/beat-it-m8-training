const assert = require('node:assert/strict');
const test = require('node:test');
const { captureReport } = require('./sync.cjs');
require('./dist/model.js');
require('./dist/evidence.js');

const wave = (t, type, target, details = {}) => ({ t, type, target, spellID: 1292403, ...details });
const damage = (t, target, details = {}) => wave(t, 'damage', target, { amount: 10, tick: false, ...details });
const evidence = events => M8Evidence.build({ duration: 10000, events, actors: [
  { id: 1, type: 'Player', points: [[900, 20, 50, 100, 2610], [1300, 420, 50, 90, 2610]] },
  { id: 2, type: 'Player' }, { id: 3, type: 'NPC' },
] });
const contactTimes = result => result.waveContacts.map(({ actorId, t }) => [actorId, t]);

test('a wave contact shows once when hit or stacked, not for aura damage ticks', () => {
  const result = evidence([
    damage(1000, 1, { impact: [60, 50, 2610] }), wave(1001, 'applydebuff', 1), damage(1950, 1, { tick: true }),
    damage(2150, 1, { amount: 0, absorbed: 900 }), wave(2150, 'applydebuffstack', 1, { stack: 2 }),
    wave(2170, 'applydebuffstack', 1, { stack: 2 }), damage(3090, 1, { tick: true }),
    wave(3560, 'removedebuff', 1), damage(3600, 1, { tick: true }),
  ]);
  assert.deepEqual(contactTimes(result), [[1, 1000], [1, 2150]]);
  assert.deepEqual(M8Evidence.waveCallouts(result, 999), []);
  const impact = { x: 60, y: 50, map: 2610 };
  assert.deepEqual(M8Evidence.waveCallouts(result, 1000)[0].point, impact);
  assert.deepEqual(M8Evidence.waveCallouts(result, 1450)[0].point, impact);
  assert.deepEqual(M8Evidence.waveCallouts(result, 1850), []);
});

test('direct contacts survive an existing debuff and a lethal hit, and ignore unsuccessful or unknown damage', () => {
  const result = evidence([
    wave(200, 'cast', 1), damage(300, 3), damage(400, 1, { amount: 0 }),
    wave(800, 'damage', 1, { amount: 20 }), wave(1000, 'applydebuff', 1),
    damage(1050, 1), damage(1050, 1), damage(1120, 1), damage(1980, 1, { tick: true, amount: 0, absorbed: 10 }),
    damage(4150, 2), wave(4151, 'death', 2),
    { t: 4400, spellID: 1298570, type: 'cast', target: 2 },
  ]);
  assert.deepEqual(contactTimes(result), [[1, 1000], [1, 1050], [1, 1120], [2, 4150]]);
  assert.deepEqual(M8Evidence.waveCallouts(result, 4400).map(({ actorId, point }) => [actorId, point]), [[2, null]]);
});

test('older aura-only reports use the position at the event and merge simultaneous refresh evidence', () => {
  const result = evidence([
    wave(1000, 'applydebuff', 1), wave(1001, 'refreshdebuff', 1), wave(1100, 'refreshdebuff', 1),
    wave(1200, 'applydebuffstack', 1, { stack: 2 }), wave(1201, 'refreshdebuff', 1),
  ]);
  assert.deepEqual(contactTimes(result), [[1, 1000], [1, 1100], [1, 1200]]);
  assert.equal(M8Evidence.waveCallouts(result, 1040)[0].point.x, 120);
  assert.equal(M8Evidence.waveCallouts(result, 1150)[0].point.x, 220);
});

test('WCL import keeps direct wave hits even when the ability is missing from master data', async () => {
  const report = {
    code: 'AbCdEfGh12345678', visibility: 'public', zone: { id: 53 },
    masterData: { actors: [{ id: 1, type: 'Player' }, { id: 2, type: 'NPC' }], abilities: [] },
    fights: [{ id: 1, encounterID: 3492, difficulty: 5, startTime: 1000, endTime: 4000,
      friendlyPlayers: [1], enemyNPCs: [{ id: 2 }] }],
  };
  const damageRow = (timestamp, more) => ({ timestamp, type: 'damage', abilityGameID: 1292403,
    targetID: 1, sourceID: 2, amount: 100, ...more });
  const publicClient = { async graphql(query, params) {
    if (!params.ids) return { reportData: { report } };
    assert.match(params.filter, /ability.id IN \(1292403\b/);
    assert.match(params.filter, /'combatantinfo'/);
    const data = [
      { timestamp: 1000, type: 'combatantinfo', sourceID: 1, specID: 254, gear: [{ id: 1 }] },
      damageRow(1200, { tick: true, resourceActor: 2, x: 1, y: 2, mapID: 2610 }),
      damageRow(1300, { resourceActor: 2, x: 3, y: 4, mapID: 2610, hitPoints: 700, maxHitPoints: 1000 }),
      damageRow(1600, { amount: 0, absorbed: 100 }), damageRow(1700, { amount: 0 }),
    ];
    return { reportData: { report: { events: { data } } } };
  } };
  const { fights: [fight] } = await captureReport({ code: report.code, publicClient });
  assert.deepEqual(fight.events.map(({ t, tick, impact, absorbed }) => [t, tick, impact, absorbed]),
    [[300, false, [3, 4, 2610], undefined], [600, false, undefined, 100]]);
  assert.deepEqual(fight.actors[0].points.at(-1), [300, 3, 4, 70, 2610]);
  assert.equal(fight.actors[0].specID, 254);
  assert.equal(fight.actors[0].gear, undefined);
});
