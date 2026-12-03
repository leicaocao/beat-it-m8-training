'use strict';

const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { parseArgs } = require('node:util');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const { values: args } = parseArgs({ options: { out: { type: 'string' }, roster: { type: 'string' }, 'p1-roster': { type: 'string' } } });
assert(!(args.roster && args['p1-roster']), 'Choose either --roster or --p1-roster.');
const out = args.out ? path.resolve(args.out) : path.join(root, 'dist-public');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const write = (file, data) => {
  const dest = path.join(out, file);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, data);
};
const copy = file => write(file, fs.readFileSync(path.join(root, file)));
const replaceOnce = (body, from, to) => {
  assert.equal(body.split(from).length, 2, `Missing or ambiguous source: ${from}`);
  return body.replace(from, () => to);
};
const jsonScript = value => JSON.stringify(value).replaceAll('<', '\\u003c');
const image = /\.(?:jpg|webp|png)$/;

const training = read('index.html');
const embedded = /^window\.M8_LIBRARY = (.+);\r?$/m.exec(training);
assert(embedded, 'Training library missing');
const library = JSON.parse(embedded[1]);
assert.deepEqual(library.clips.map(clip => clip.scene), ['p1carry', 'lanes', 'fangs', 'kicks', 'relay', 'support', 'platform']);
const publishedP1 = args['p1-roster'] ? readPublishedP1(args['p1-roster']) : null;
const published = args.roster ? readPublishedRoster(args.roster) : null;
const rosterScript = published ? `window.M8_PUBLISHED_ROSTER = ${jsonScript(published.roster)};\n` +
  `window.M8_PUBLISHED_ROSTER_SPECS = ${jsonScript(published.specs)};\n` : '';
const revision = rosterScript ? createHash('sha256').update(training).update(rosterScript).digest('hex').slice(0, 12) : 'p1-1';
const publicCode = 'LbHw4cjQX9AK7DZ1';
const sample = `m8-review/dist/data/${publicCode}.json`;
const sourceSample = JSON.parse(read(sample));
assert.equal(sourceSample.code, publicCode);
assert(sourceSample.fights.some(fight => fight.id === 4));

fs.mkdirSync(out);
for (const file of ['coach.css', 'coach.js', 'coach-content.js', 'personal-roster.js', 'personal-tasks.css',
  'personal-tasks.js', 'replay-map.css', 'replay-map-style.js', 'p2-room-map.js', 'p25-p3-room-map.js',
  'p2-egg-overview.css', 'p2-egg-overview.js', 'training-flow.css', 'training-flow.js',
  'workspace.css', 'assets/p2-east.webp', 'assets/p2-west.webp']) copy(file);
for (const dir of ['assets/replay', 'm8-review/dist/assets']) {
  for (const name of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    if (name.isFile() && image.test(name.name)) copy(`${dir}/${name.name}`);
  }
}
for (const file of ['analysis.css', 'analysis.js', 'evidence.js', 'index.html', 'map-geometry.js', 'mechanics.js',
  'model.js', 'p1-mesh.js', 'p1-motion.js', 'p1-original.js', 'p3-evidence.js', 'replay-tools.js',
  'room-evidence.js', 'style.css', 'timeline.css', 'timeline.js', 'assets/original-p1-models.json']) copy(`m8-review/dist/${file}`);
copy(sample);
write('m8-review/dist/data/catalog.json', '[]\n');
write('m8-review/dist/app.js', replaceOnce(read('m8-review/dist/app.js'),
  "const canImportWcl = location.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(location.hostname);",
  'const canImportWcl = false;'));

for (const [id, url] of Object.entries(library.art)) {
  const asset = /^data:image\/(webp|png|jpeg);base64,([\w+/=]+)$/.exec(url);
  assert(asset && /^[a-z0-9-]+$/.test(id), `Unexpected training asset: ${id}`);
  const file = `assets/training/${id}.${asset[1] === 'jpeg' ? 'jpg' : asset[1]}`;
  write(file, Buffer.from(asset[2], 'base64'));
  library.art[id] = file;
}
// Every current scene has a canvas renderer; the old contact sheets are unused.
for (const clip of library.clips) clip.file = null;
let lesson = replaceOnce(training, embedded[0], `window.M8_LIBRARY = ${jsonScript(library)};`);
const draftScript = /<script src="p2-roster-draft\.js\?v=\d+"><\/script>\r?\n/.exec(lesson);
assert(draftScript, 'Local P2 roster script missing');
lesson = replaceOnce(lesson, draftScript[0], published ? `<script src="public-roster.js?v=${revision}"></script>\n` :
  publishedP1 ? '<script src="public-p1-roster.js?v=1"></script>\n' : '');
if (published) write('public-roster.js', rosterScript);
if (publishedP1) write('public-p1-roster.js', `window.M8_PUBLISHED_P1_ROSTER = ${jsonScript(publishedP1)};\n`);
write('training.html', lesson);

let wrapper = replaceOnce(read('workspace.html'), 'data-page="./index.html"', `data-page="./training.html?v=${revision}"`);
wrapper = replaceOnce(wrapper, 'workspace.js?v=2', 'workspace.js?v=public-2')
  .replace('href="?view=review" aria-current="page"', 'href="?view=review"')
  .replace('href="?view=training"', 'href="?view=training" aria-current="page"');
write('index.html', wrapper);
write('workspace.html', wrapper);
const navigation = replaceOnce(read('workspace.js'),
  "const view = requested === 'training' || (requested !== 'review' && lessonHash.test(url.hash)) ? 'training' : 'review';",
  "const view = requested === 'review' ? 'review' : 'training';");
write('workspace.js', replaceOnce(navigation, 'url.search = pane.route.search;',
  "if (view === 'review') url.search = pane.route.search;"));
console.log(out);

function readPublishedP1(filename) {
  const window = {};
  vm.runInNewContext(read('personal-roster.js'), { window });
  const slots = new Map(library.carryLayout.positions.map(position => [position.id, position]));
  const parsed = window.M8PersonalRoster.parseFile(fs.readFileSync(filename, 'utf8'), slots);
  const members = [...parsed.values()].filter(member => member.p1Soak && (!member.slotId || member.role === 'tank'))
    .map(({ name, slotId, role, classKey, p1Soak }, index) => ({
      id: slotId || `published-p1-${index + 1}`, name, slotId, role, classKey, p1Soak
    }));
  return { format: 'beat-it-m8-roster', version: 1, members };
}

function readPublishedRoster(filename) {
  const window = {};
  const scope = vm.createContext({ window });
  vm.runInContext(read('p2-roster-draft.js'), scope);
  vm.runInContext(read('personal-roster.js'), scope);
  const store = window.M8PersonalRoster;
  const slots = new Map(library.carryLayout.positions.map(position => [position.id, position]));
  const members = store.parseFile(fs.readFileSync(filename, 'utf8'), slots);
  assert(members.size, 'Published roster must not be empty.');
  // Ship only current display names and their specializations, not the old draft assignments.
  const specs = Object.fromEntries([...members.values()].flatMap(member => {
    const spec = store.p2SpecFor(member, slots);
    return spec ? [[member.name, spec]] : [];
  }));
  return { roster: JSON.parse(store.serialize(members)), specs };
}
