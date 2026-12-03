'use strict';

const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const builder = path.join(__dirname, 'build-public.cjs');

test('public workbench includes the replay and only the opted-in roster fields', t => {
  const tempRoot = fs.realpathSync(os.tmpdir());
  const temp = fs.mkdtempSync(path.join(tempRoot, 'm8-public-'));
  t.after(() => {
    const target = fs.realpathSync(temp);
    assert.equal(path.dirname(target), tempRoot);
    assert.match(path.basename(target), /^m8-public-/);
    fs.rmSync(target, { recursive: true });
  });
  const out = path.join(temp, 'public');
  const read = file => fs.readFileSync(path.join(out, file), 'utf8');
  execFileSync(process.execPath, [builder, '--out', out]);
  assert.match(read('index.html'), /data-page="\.\/training\.html\?v=p1-1"/);
  assert.match(read('m8-review/dist/app.js'), /const canImportWcl = false/);
  assert.deepEqual(fs.readdirSync(path.join(out, 'm8-review/dist/data')).sort(), ['LbHw4cjQX9AK7DZ1.json', 'catalog.json']);
  assert.equal(fs.existsSync(path.join(out, 'm8-review/data')), false);
  assert.doesNotMatch(read('training.html'), /public-p1-roster/);
  assert.doesNotMatch(read('training.html'), /p2-roster-draft/);
  assert.equal(fs.existsSync(path.join(out, 'p2-roster-draft.js')), false);
  assert.match(read('training.html'), /id="p2-egg-overview-title">P2 搬运批次图</);
  assert.match(read('training.html'), /id="p2-fang-detail-title">P2 带怪细节图</);
  assert.match(read('training.html'), /data-fang-view="west"[^>]*>左侧放大</);
  assert.match(read('training.html'), /id="p2-overview-batches"/);
  assert.match(read('training.html'), /id="p2-overview-canvas" hidden/);
  assert.match(read('training.html'), /id="p2-order-open"[^>]+>调整搬蛋顺序</);
  assert.match(read('training.html'), /id="p2-order-cards"/);
  assert.match(read('training.html'), /id="p2-order-large-editor"/);
  assert.doesNotMatch(read('training.html'), /id="p2-overview-editor"/);
  assert.match(read('training.html'), /src="p2-egg-overview\.js\?v=/);
  assert.doesNotMatch(read('training.html'), /data-p2-overview=/);
  assert.doesNotMatch(read('training.html'), /data:image\/webp;base64/);

  const roster = path.join(temp, 'roster.json');
  fs.writeFileSync(roster, JSON.stringify({ format: 'beat-it-m8-roster', version: 1, members: [
    { id: 'source-id', name: 'Test healer', classKey: 'Priest', role: 'healer', p1Soak: 'soak-1', side: 'west', upper: '3' },
    { id: 'other-player', name: 'Test P2 only', role: 'melee', side: 'east' }
  ] }));
  const seeded = path.join(temp, 'seeded');
  execFileSync(process.execPath, [builder, '--out', seeded, '--p1-roster', roster]);
  const window = {};
  vm.runInNewContext(fs.readFileSync(path.join(seeded, 'public-p1-roster.js'), 'utf8'), { window });
  assert.deepEqual(JSON.parse(JSON.stringify(window.M8_PUBLISHED_P1_ROSTER.members)), [
    { id: 'published-p1-1', name: 'Test healer', slotId: '', role: 'healer', classKey: 'Priest', p1Soak: 'soak-1' }
  ]);

  const release = path.join(temp, 'release');
  const snapshot = path.join(__dirname, '../rosters/2026-12-03.json');
  execFileSync(process.execPath, [builder, '--out', release, '--roster', snapshot]);
  const releaseRead = file => fs.readFileSync(path.join(release, file), 'utf8');
  const storage = new Map();
  const publicScope = vm.createContext({ window: {}, localStorage: {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value)
  } });
  for (const file of ['public-roster.js', 'personal-roster.js']) vm.runInContext(releaseRead(file), publicScope);
  const library = JSON.parse(/^window\.M8_LIBRARY = (.+);$/m.exec(releaseRead('training.html'))[1]);
  const slots = new Map(library.carryLayout.positions.map(position => [position.id, position]));
  const store = publicScope.window.M8PersonalRoster;
  const fresh = store.load(slots);
  assert.equal(fresh.members.size, 22);
  assert.equal(store.serialize(fresh.members), store.serialize(store.parseFile(fs.readFileSync(snapshot, 'utf8'), slots)));
  assert.equal(fresh.members.get('left-mage').side, 'east');
  assert.equal(store.p2SpecFor(fresh.members.get('left-mage'), slots).id, 62);
  assert.equal([...fresh.members.values()].filter(member => member.p2Status === 'bench').length, 2);
  fresh.members.get('front-tank').upper = 'none';
  assert.equal(fresh.save('front-tank'), true);
  assert.equal(store.load(slots).members.get('front-tank').upper, 'none');
  assert.equal(store.publishedRoster(slots).get('front-tank').upper, '2');
  assert.doesNotMatch(releaseRead('public-roster.js'), /M8_P2_ROSTER_DRAFT|仇恨之书|青眼白龙/);
  assert.match(releaseRead('training.html'), /public-roster\.js\?v=[a-f0-9]{12}/);
});
