'use strict';

const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const builder = path.join(__dirname, 'build-public.cjs');

test('public workbench includes the replay and only opt-in P1 roster fields', t => {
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
  assert.match(read('training.html'), /src="p2-egg-overview\.js\?v=/);
  assert.ok(read('p2-egg-overview.js').includes('renderHealers'));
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
});
