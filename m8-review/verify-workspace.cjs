const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = __dirname;
const defaultOffline = path.join(root, 'data', '本周M8复盘.html');
const defaultPublicSample = path.join(root, 'dist', 'data', 'LbHw4cjQX9AK7DZ1.json');

// Exercise the built artifact and its real client scripts without opening a desktop
// browser. The canvas witness records drawing calls; it does not validate pixels.
class Element {
  constructor(tagName) {
    this.tagName = tagName.toUpperCase();
    this.children = [];
    this.handlers = new Map();
    this.attributes = new Map();
    this.dataset = {};
    this.value = '';
    this.className = '';
    this.textContent = '';
    this.scrollTop = 0;
    this.scrollLeft = 0;
    this.clientWidth = 640;
    this.offsetLeft = 0;
    if (this.tagName === 'VIDEO') {
      this.paused = true;
      this.currentTime = 0;
      this.playbackRate = 1;
      this.duration = 75;
      this.readyState = 1;
      this.play = async () => { this.paused = false; };
      this.pause = () => { this.paused = true; };
      this.load = () => { this.currentTime = 0; };
    }
    this.style = {
      setProperty(key, value) { this[key] = String(value); },
      getPropertyValue(key) { return this[key] || ''; }
    };
    this.classList = {
      contains: name => this.className.split(/\s+/).includes(name),
      add: (...names) => {
        this.className = [...new Set([...this.className.split(/\s+/).filter(Boolean), ...names])].join(' ');
      },
      remove: (...names) => {
        this.className = this.className.split(/\s+/).filter(name => !names.includes(name)).join(' ');
      },
      toggle: (name, force = !this.classList.contains(name)) => {
        this.classList[force ? 'add' : 'remove'](name);
        return force;
      }
    };
  }

  get firstElementChild() { return this.children[0] || null; }
  get lastElementChild() { return this.children.at(-1) || null; }
  get childElementCount() { return this.children.length; }
  get parentNode() { return this.parentElement || null; }

  append(...items) { this.insert(false, items); }
  prepend(...items) { this.insert(true, items); }
  replaceChildren(...items) {
    for (const child of this.children) child.parentElement = null;
    this.children = [];
    this.append(...items);
  }
  add(item) { this.append(item); }
  insert(before, items) {
    const children = items.flatMap(item => item.tagName === '#FRAGMENT' ? [...item.children] : [item]);
    for (const child of children) {
      child.remove();
      child.parentElement = this;
    }
    this.children[before ? 'unshift' : 'push'](...children);
  }
  remove() {
    if (!this.parentElement) return;
    const siblings = this.parentElement.children;
    siblings.splice(siblings.indexOf(this), 1);
    this.parentElement = null;
  }

  setAttribute(key, value) {
    const text = String(value);
    this.attributes.set(key, text);
    if (key === 'class') this.className = text;
    if (['id', 'src', 'value', 'href', 'title', 'type'].includes(key)) this[key] = text;
    if (key.startsWith('data-')) {
      const property = key.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
      this.dataset[property] = text;
    }
    if (['hidden', 'disabled', 'checked', 'open'].includes(key)) this[key] = true;
    if (['width', 'height'].includes(key)) this[key] = Number(text);
  }
  getAttribute(key) { return this.attributes.get(key) ?? null; }
  removeAttribute(key) {
    this.attributes.delete(key);
    if (['hidden', 'disabled', 'checked', 'open'].includes(key)) this[key] = false;
    else if (['src', 'href', 'title'].includes(key)) delete this[key];
  }
  matches(selector) {
    return selector.split(',').some(part => {
      const query = part.trim();
      if (query.startsWith('.')) return this.classList.contains(query.slice(1));
      if (query.startsWith('#')) return this.id === query.slice(1);
      const attribute = query.match(/^([a-z]*)\[([^=\]]+)(?:="([^"]*)")?\]$/i);
      if (attribute) {
        const [, tag, key, value] = attribute;
        const actual = this.getAttribute(key);
        return (!tag || this.tagName === tag.toUpperCase()) && actual != null &&
          (value === undefined || value === actual);
      }
      return this.tagName === query.toUpperCase();
    });
  }
  closest(selector) {
    for (let node = this; node; node = node.parentElement) {
      if (node.matches(selector)) return node;
    }
    return null;
  }
  querySelectorAll(selector) {
    return this.children.flatMap(child => [
      ...(child.matches(selector) ? [child] : []),
      ...child.querySelectorAll(selector)
    ]);
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }

  addEventListener(type, listener) {
    if (!this.handlers.has(type)) this.handlers.set(type, []);
    this.handlers.get(type).push(listener);
  }
  removeEventListener(type, listener) {
    this.handlers.set(type, (this.handlers.get(type) || []).filter(callback => callback !== listener));
  }
  dispatchEvent(event) {
    event.target ||= this;
    event.preventDefault ||= function () { this.defaultPrevented = true; };
    event.stopPropagation ||= function () { this.stopped = true; };
    const results = [];
    for (let node = this; node; node = event.bubbles && !event.stopped ? node.parentElement : null) {
      event.currentTarget = node;
      for (const callback of node.handlers.get(event.type) || []) results.push(callback.call(node, event));
    }
    return Promise.all(results);
  }
  emit(type, fields = {}) { return this.dispatchEvent({ type, ...fields }); }
  click() { return this.emit('click', { bubbles: true }); }
  focus() {}
  select() { this.selectedText = true; }
  setPointerCapture() {}
  releasePointerCapture() {}
  hasPointerCapture() { return false; }
  scrollIntoView() {}
  getBoundingClientRect() { return { left: 0, top: 0, right: 640, bottom: 420, width: 640, height: 420 }; }
}

function parseMarkedDom(html) {
  const document = new Element('#document');
  const stack = [document];
  const voidTags = new Set(['meta', 'link', 'img', 'input', 'hr', 'br', 'source']);
  const markup = html.slice(0, html.indexOf('<script'));
  for (const match of markup.matchAll(/<\/?([a-z][a-z\d-]*)([^<>]*?)>/gi)) {
    const [source, tag, attributes] = match;
    const name = tag.toLowerCase();
    if (source.startsWith('</')) {
      if (stack.at(-1)?.tagName === name.toUpperCase()) stack.pop();
      continue;
    }
    const node = new Element(name);
    for (const entry of attributes.matchAll(/([^\s=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s]+)))?/g)) {
      node.setAttribute(entry[1], entry[2] ?? entry[3] ?? entry[4] ?? '');
    }
    if (name === 'option' && node.getAttribute('selected') != null && stack.at(-1).tagName === 'SELECT') {
      stack.at(-1).value = node.value;
    }
    stack.at(-1).append(node);
    if (!voidTags.has(name) && !source.endsWith('/>')) stack.push(node);
  }
  document.getElementById = id => document.querySelector('#' + id);
  document.createElement = tag => new Element(tag);
  document.createDocumentFragment = () => new Element('#fragment');
  document.body = document.querySelector('body');
  document.documentElement = document.querySelector('html');
  return document;
}

function canvasWitness() {
  const drawing = { images: new Set(), painted: 0, labels: new Set(), markerOpacities: new Set(), waveRings: [], waveLabels: [] };
  let lastArc;
  const functions = {
    drawImage(image) { if (image.src) drawing.images.add(image.src); },
    arc(x, y, radius) {
      assert([x, y, radius].every(Number.isFinite), 'non-finite canvas marker');
      drawing.painted++;
      drawing.markerOpacities.add(this.globalAlpha);
      lastArc = [x, y];
    },
    stroke() { if (this.strokeStyle === '#d6ff82') drawing.waveRings.push(lastArc); },
    fillText(text, x, y) {
      assert([x, y].every(Number.isFinite), 'non-finite canvas label');
      drawing.labels.add(String(text));
      if (text === '菜') drawing.waveLabels.push([x, y]);
    },
    createRadialGradient() { return { addColorStop() {} }; },
    createLinearGradient() { return { addColorStop() {} }; },
    measureText(text) { return { width: String(text).length * 7 }; }
  };
  drawing.context = new Proxy(functions, {
    get(target, key) { return Reflect.has(target, key) ? Reflect.get(target, key) : () => {}; }
  });
  return drawing;
}

function launch(html, search = '', { publicMode = false, supportMedia = true, supportClipboard = true, defaultReport, publicSample } = {}) {
  const document = parseMarkedDom(html);
  const drawing = canvasWitness();
  const frames = new Map();
  let elapsed = 0;
  let frameId = 0;
  let fetches = 0;
  const media = { downloads: [], stoppedTracks: 0, clipboard: '' };
  const get = id => {
    const node = document.getElementById(id);
    assert(node, 'missing document element #' + id);
    return node;
  };
  document.createElement = tag => {
    const node = new Element(tag);
    if (tag === 'canvas') node.getContext = type => type === '2d' ? drawing.context : null;
    if (tag === 'a') node.addEventListener('click', () => {
      if (node.download) media.downloads.push(node.download);
    });
    return node;
  };
  get('map').getContext = () => drawing.context;
  const stage = document.querySelector('.replay');
  if (supportMedia) {
    get('map').captureStream = () => ({ getTracks: () => [{ stop() { media.stoppedTracks++; } }] });
    if (stage) stage.requestFullscreen = async () => { document.fullscreenElement = stage; };
    document.exitFullscreen = async () => { document.fullscreenElement = null; };
  }
  class MediaRecorder extends Element {
    static isTypeSupported(mime) { return mime === 'video/webm;codecs=vp8'; }
    constructor(stream, options) {
      super('media-recorder');
      this.mimeType = options?.mimeType || 'video/webm';
      this.state = 'inactive';
    }
    start() { this.state = 'recording'; }
    stop() {
      this.state = 'inactive';
      this.emit('dataavailable', { data: new Blob(['recording'], { type: this.mimeType }) });
      this.emit('stop');
    }
  }
  const sandbox = {
    document,
    Image: class {
      constructor() { this.complete = true; this.naturalWidth = this.naturalHeight = 32; }
    },
    Option: class extends Element {
      constructor(label, value) { super('option'); this.textContent = label; this.value = String(value); }
    },
    URL, URLSearchParams, Intl, TextEncoder, TextDecoder, Blob, AbortController,
    matchMedia: () => ({ matches: false }),
    MediaRecorder: supportMedia ? MediaRecorder : undefined,
    setTimeout: callback => { callback(); return 1; },
    clearTimeout() {},
    location: defaultReport ? new URL('http://127.0.0.1:4194/' + search) :
      { search, href: 'file:///m8-review.html' + search, protocol: 'file:' },
    history: { replaceState() {} },
    navigator: { clipboard: supportClipboard ? { writeText: async value => { media.clipboard = value; } } : undefined },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    performance: { now: () => elapsed },
    requestAnimationFrame(callback) { frames.set(++frameId, callback); return frameId; },
    cancelAnimationFrame: id => frames.delete(id),
    addEventListener: (...args) => document.addEventListener(...args),
    fetch: async (input, options) => {
      fetches++;
      if (input === '/api/import-wcl' && defaultReport) {
        assert.equal(options.method, 'POST');
        assert.deepEqual(JSON.parse(options.body), { defaultReport: true });
        return { ok: true, status: 200, json: async () => defaultReport };
      }
      if (input === 'assets/original-p1-models.json' && defaultReport) return { ok: false, status: 404 };
      if (publicSample && input === 'data/' + publicSample.code + '.json') {
        return { ok: true, status: 200, json: async () => publicSample };
      }
      if (publicMode) return { ok: true, json: async () => [] };
      throw new Error('An offline replay attempted a network request');
    },
    console
  };
  sandbox.window = sandbox;
  const context = vm.createContext(sandbox);
  for (const match of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const [, attributes, source] = match;
    const external = attributes.match(/\bsrc="([^"]+)"/);
    if (external) {
      assert(publicMode, 'offline package references an external script');
      const name = external[1].split('?')[0];
      vm.runInContext(fs.readFileSync(path.join(root, 'dist', name), 'utf8'), context, { filename: name });
    } else if (/type="application\/json"/i.test(attributes)) {
      const id = attributes.match(/\bid="([^"]+)"/)?.[1];
      const element = document.createElement('script');
      element.setAttribute('id', id);
      element.textContent = source;
      document.body.append(element);
    } else vm.runInContext(source, context);
  }
  return {
    document, context, drawing, media, get,
    get fetches() { return fetches; },
    advance(ms) {
      elapsed += ms;
      const current = [...frames.values()];
      frames.clear();
      for (const callback of current) callback(elapsed);
    }
  };
}

const change = (control, value, type = 'change') => {
  control.value = String(value);
  return control.emit(type);
};
const read = filename => fs.readFileSync(filename, 'utf8');

function verifyBuildFreshness(html) {
  const index = read(path.join(root, 'dist', 'index.html'));
  const emittedScripts = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter(match => !match[1]).map(match => match[2].trim());
  const emittedStyles = [...html.matchAll(/<style>([\s\S]*?)<\/style>/gi)].map(match => match[1].trim());
  for (const script of index.matchAll(/<script src="([^"]+)"/gi)) {
    const file = script[1].split(/[?#]/, 1)[0];
    assert(emittedScripts.includes(read(path.join(root, 'dist', file)).trim()), 'stale or missing embedded script ' + file);
  }
  for (const sheet of index.matchAll(/<link rel="stylesheet" href="([^"]+)"/gi)) {
    const file = sheet[1].split(/[?#]/, 1)[0];
    const source = read(path.join(root, 'dist', file)).trim();
    // The offline builder rewrites local CSS image URLs into data URIs.
    const withoutUrls = value => value.replace(/url\(\s*(['"]?)(?:assets\/|data:)[^)"']+\1\s*\)/gi, 'url(asset)');
    assert(emittedStyles.some(sheet => withoutUrls(sheet) === withoutUrls(source)), 'stale or missing embedded stylesheet ' + file);
  }
}

function verifyModel(model, report) {
  const normalized = model.normalize(report);
  assert.equal(normalized.fights.length, report.fights.length);
  assert(normalized.fights.every(fight => fight.duration > 0 && model.phaseAt(fight, 0)));
  assert.throws(() => model.normalize({ ...report, encounterID: 0 }), /M8/);
  assert.equal(model.sample([[1000, 4, 9, 80, 1]], 999), null);
  assert.equal(model.sample([[1000, 4, 9, 80, 1]], 4001), null);
  assert.equal(model.sample([[1000, 4, 9, 80, 1], [3000, 18, 25, 90, 1]], 2000).x, 11);
  assert.equal(model.sample([[1000, 4, 9, 80, 1], [3000, 18, 25, 90, 2]], 2000).x, 4);
  assert.equal(model.sample([[1000, 4, 9, 80, 1], [9000, 18, 25, 90, 1]], 6000), null);
  // The weekly attempts do not cover every stage. This synthetic boundary
  // checks time indexing only and never contributes to the user's artifact.
  const transitions = [{ id: 1, t: 0 }, { id: 2, t: 15000 }, { id: 3, t: 24000 }, { id: 4, t: 29000 }];
  assert.equal(model.phaseAt({ phaseTransitions: transitions }, 14999).id, 1);
  assert.equal(model.phaseAt({ phaseTransitions: transitions }, 15000).id, 2);
  assert.equal(model.phaseAt({ phaseTransitions: transitions }, 28888).id, 3);
  assert.equal(model.phaseAt({ phaseTransitions: transitions }, 29000).id, 4);
  for (const fight of normalized.fights) {
    assert(fight.players.length > 0);
    if (model.firstFrame) {
      const initial = model.firstFrame(fight);
      assert(initial >= 0 && initial <= Math.min(1500, fight.duration));
      assert(fight.players.some(actor => model.sample(actor.points, initial)),
        'first playable map has no player markers');
    }
    for (const actor of fight.actors) {
      assert(actor.points.every((point, index, points) =>
        point.slice(0, 3).every(Number.isFinite) && (!index || points[index - 1][0] <= point[0])));
    }
  }
  return normalized;
}

async function verifyReplayTools(app, fresh) {
  const { document, get, media } = app;
  const record = document.getElementById('record-replay');
  if (!record || !app.context.M8ReplayTools) return;
  const select = document.getElementById('local-video');
  if (fresh) assert(!record.disabled, 'recording button did not enable for the loaded fight');
  if (record.disabled) return;
  const videoBar = get('video-bar');
  const video = videoBar.querySelector('video');
  const stage = document.querySelector('.replay');
  const movie = new Blob(['fixture'], { type: 'video/mp4' });
  Object.defineProperty(movie, 'name', { value: 'qa-fixture.mp4' });
  select.files = [movie];
  await change(get('seek'), 9000, 'input');
  await select.emit('change');
  assert(!videoBar.hidden, 'valid local video did not attach');
  assert.match(video.src, /^blob:/);
  assert.equal(video.currentTime, 9);
  await change(get('video-offset'), 1.25, 'input');
  assert.equal(video.currentTime, 10.25);
  await get('play').click();
  app.advance(50);
  assert(!video.paused, 'attached video did not start with replay');
  await get('play').click();
  assert(video.paused, 'attached video did not pause with replay');
  await get('close-video').click();
  assert(videoBar.hidden);
  assert(!video.src);

  const unsupported = new Blob(['not a movie'], { type: 'text/plain' });
  select.files = [unsupported];
  await select.emit('change');
  assert(videoBar.hidden);
  assert.match(get('message').textContent, /视频文件/);

  await record.click();
  assert.equal(record.getAttribute('aria-pressed'), 'true');
  await record.click();
  assert.equal(record.getAttribute('aria-pressed'), 'false');
  assert.equal(media.stoppedTracks, 1);
  assert.equal(media.downloads.length, 1);
  assert.match(media.downloads[0], /\.webm$/);

  const fullscreen = get('replay-fullscreen');
  await fullscreen.click();
  assert.equal(document.fullscreenElement, stage);
  assert.equal(fullscreen.getAttribute('aria-pressed'), 'true');
  await fullscreen.click();
  assert.equal(document.fullscreenElement, null);
  assert.equal(fullscreen.getAttribute('aria-pressed'), 'false');
  console.log('PASS replay tools: local video seek/offset/play/pause, recording lifetime and fullscreen.');
}

async function verifyCapabilityFallback(html) {
  const app = launch(html, '', { supportMedia: false, supportClipboard: false });
  if (!app.context.M8ReplayTools) return;
  const { get } = app;
  assert(get('record-replay').disabled);
  assert(get('replay-fullscreen').disabled);
  assert(!get('play').disabled, 'replay should still work without recording or fullscreen');
  await get('copy-moment').click();
  assert(get('report-url').closest('details').open);
  assert(get('report-url').selectedText);
  assert.match(get('report-url').value, /^https:\/\/cn\.warcraftlogs\.com\/reports\//);
  console.log('PASS capability fallback: normal replay without recording and fullscreen, selectable link without Clipboard API.');
}

async function verifyReportCatalog(html, report, publicReport) {
  const app = launch(html);
  const { get, context, drawing } = app;
  assert.equal(get('catalog').value, report.code, 'offline viewer should open this week’s report by default');
  const weeklyFight = context.M8Model.normalize(report).fights.find(fight => fight.id === Number(get('fight').value));
  assert(weeklyFight);
  assert.equal(Number(get('seek').value), context.M8Model.firstFrame(weeklyFight));

  const reportCount = report.code === publicReport.code ? 1 : 2;
  assert.equal(get('catalog').children.length, reportCount + 1, 'all distinct reports should be selectable');
  await change(get('catalog'), publicReport.code);
  assert.equal(get('catalog').value, publicReport.code);
  assert.match(get('report-title').textContent, /公开击杀样例/);
  assert.equal(get('fight').children.length, 1);
  const sample = verifyModel(context.M8Model, publicReport).fights[0];
  assert(sample.kill);
  assert.equal(get('fight').value, String(sample.id));
  assert.equal(Number(get('seek').value), context.M8Model.firstFrame(sample));
  const sampleEvidence = context.M8Evidence.build(sample);
  const firstEgg = sampleEvidence.eggs[0];
  const firstCarrier = sample.actorById.get(firstEgg.actorId).name;
  assert(!get('names').checked, 'carrier labels should appear without the general names option');
  for (const [time, carrying] of [[firstEgg.start - 1, false], [firstEgg.start, true], [firstEgg.start - 1, false]]) {
    drawing.labels.clear();
    drawing.markerOpacities.clear();
    await change(get('seek'), time, 'input');
    assert.equal(drawing.labels.has(firstCarrier), carrying, 'carrier label should match the exact pickup time');
    assert.equal(drawing.markerOpacities.has(.22), carrying, 'dimming should follow the current seek frame');
  }
  const bands = get('timeline').querySelectorAll('.m8-phase-band');
  assert.equal(bands.length, 4, 'the sample kill should show all four phase bands');
  assert.match(bands.at(-1).title, /P3/);
  const room = context.M8RoomEvidence.build(sample);
  assert.equal(room.sides.west.memberIds.length, 10);
  assert.equal(room.sides.east.memberIds.length, 10);
  assert.equal(room.endReason, 'returned');
  drawing.images.clear();
  await get('timeline').querySelector('.m8-room-period').click();
  assert.equal(get('map-hud-phase').textContent, 'P2');
  assert.match(get('map-note').textContent, /P2 东西走廊/);
  const roomEggs = context.M8Evidence.p2EggMarkers(sampleEvidence, 179000, 2610);
  assert.equal(roomEggs.filter(egg => egg.kind === 'small').length, 20);
  assert.equal(roomEggs.filter(egg => egg.kind === 'large' && egg.estimated && egg.hpPct === null).length, 4);
  const p2Pickups = sampleEvidence.eggs.filter(egg =>
    egg.start >= sample.phaseTransitions[1].t && egg.start < sample.phaseTransitions[2].t);
  for (const [kind, count] of [['small', 19], ['large', 4]]) {
    const pickups = p2Pickups.filter(egg => egg.kind === kind);
    assert.equal(pickups.length, count);
    for (const time of new Set(pickups.map(egg => egg.start))) {
      const pickedEggs = sampleEvidence.p2Eggs.filter(egg => egg.kind === kind && egg.end === time);
      assert.deepEqual(Array.from(pickedEggs, egg => egg.carrierId).sort(),
        Array.from(pickups.filter(egg => egg.start === time), egg => egg.actorId).sort(),
        `ground eggs must identify the logged ${kind} egg carriers at ${time}`);
      for (const { anchor, carrierId } of pickedEggs) {
        const markerAt = at => context.M8Evidence.p2EggMarkers(sampleEvidence, at, anchor.map)
          .find(egg => egg.kind === kind && egg.anchor === anchor);
        assert.equal(markerAt(time - 1)?.carrierId, carrierId, `the carrier label must show until ${time}`);
        assert.equal(markerAt(time), undefined, `the ground egg should clear on the pickup frame at ${time}`);
      }
    }
  }
  for (const [x, y, name] of [[7301, 162640, 'Likl'], [-9363, 161019, 'Thesarian'],
    [-5677, 164081, 'Michaelmann'], [5552, 164096, 'Simpledragon']]) {
    const marker = roomEggs.find(egg => egg.anchor.x === x && egg.anchor.y === y);
    assert.equal(sample.actorById.get(marker?.carrierId)?.name, name, `wrong carrier at ${x}, ${y}`);
  }
  assert.equal(roomEggs.find(egg => egg.anchor.x === 9377 && egg.anchor.y === 160767)?.carrierId, null,
    'an unpicked egg should have no carrier');
  for (const clutch of sampleEvidence.p2Eggs.filter(egg => egg.kind === 'clutch')) {
    const marker = context.M8Evidence.p2EggMarkers(sampleEvidence, clutch.start, clutch.anchor.map)
      .find(egg => egg.kind === 'clutch' && egg.anchor === clutch.anchor);
    assert.equal(marker?.carrierId, null, 'a clutch should have no carrier');
  }
  drawing.labels.clear();
  await change(get('seek'), 179000, 'input');
  assert(!get('names').checked, 'egg labels should be visible with general player names disabled');
  for (const name of ['Likl', 'Michaelmann', 'Simpledragon']) {
    assert(drawing.labels.has(name), `the ground egg should show ${name} before pickup`);
  }
  assert(drawing.labels.has('≈大蛋 —'));
  assert(drawing.labels.has('血 10%'), 'P2 HP should be distinguished from the shield');
  assert([...drawing.labels].some(label => /^盾 \d+%$/.test(label)), 'P2 confirmed shields should be shown');
  drawing.labels.clear();
  await change(get('seek'), 257714, 'input');
  assert(!drawing.labels.has('≈大蛋 —'), 'ground large eggs must clear as the last carrier picks one up');
  const p2Images = ['p2-west', 'p2-east'].map(side => context.M8AssetUrls['assets/' + side + '.webp']);
  assert(p2Images.every(path => path && drawing.images.has(path)), 'P2 must paint both room images');
  assert(!drawing.images.has(context.M8AssetUrls['assets/p1-platform.jpg']), 'P2 should draw only the side corridors');
  assert(!get('room-status').hidden);
  drawing.images.clear();
  get('art').checked = false;
  await get('art').emit('change');
  assert.match(get('map-note').textContent, /WCL 原始坐标/);
  assert(p2Images.every(path => !drawing.images.has(path)), 'raw grid must suppress the P2 artwork');
  get('art').checked = true;
  await get('art').emit('change');
  assert(p2Images.every(path => drawing.images.has(path)), 'turning the artwork back on must restore both rooms');
  get('show-targets').checked = true;
  await change(get('focus'), sample.players[0].id);
  for (const time of [179000, room.end + 1000, sample.phaseTransitions[2].t - 1]) {
    await change(get('seek'), time, 'input');
    assert.match(get('map-note').textContent, /P2 东西走廊/);
  }
  get('show-targets').checked = false;
  await change(get('focus'), '');
  drawing.images.clear();
  await bands[2].click();
  assert.equal(get('map-hud-phase').textContent, 'P2.5');
  assert.match(get('map-note').textContent, /场地锚点/);
  assert(p2Images.every(path => !drawing.images.has(path)), 'P2 artwork must not spill into the intermission');
  assert(get('room-status').hidden);
  const p25Markers = time => context.M8Evidence.p25EggMarkers(sampleEvidence, time, 2610);
  assert.equal(p25Markers(324148).length, 0, 'the intermission eggs need a recorded spawn');
  assert.equal(p25Markers(324871).length, 8);
  const p25Pickups = [
    [331401, 248, 158631, 'Krexonaut'], [332760, -70, 158141, 'Tactyksdk'],
    [335873, -741, 156084, 'Hawwkdh'], [336253, 357, 153226, 'Zaknafdk'],
    [338625, -1024, 155493, 'Likl'], [340658, -3247, 155433, 'Copingway'],
    [343044, -63, 154421, 'Thewagon'], [346063, 2382, 155502, 'Zaknafdk'],
  ];
  for (const [time, x, y, name] of p25Pickups) {
    const markerAt = at => p25Markers(at).find(egg => egg.anchor.x === x && egg.anchor.y === y);
    assert.equal(sample.actorById.get(markerAt(324871)?.carrierId)?.name, name, `wrong P2.5 carrier at ${x}, ${y}`);
    assert.equal(sample.actorById.get(markerAt(time - 1)?.carrierId)?.name, name);
    assert.equal(markerAt(time), undefined, `the P2.5 egg should clear on the pickup frame at ${time}`);
  }
  assert.equal(p25Markers(346063).length, 0);
  assert.equal(p25Markers(sample.phaseTransitions.at(-1).t).length, 0, 'P2.5 eggs must stay out of P3');
  const p25Tails = [
    [327, 332964, 336973, -1745, 151008, 7, ['Zaknafdk']],
    [328, 334995, 338995, 1822, 159887, 7, ['Krexonaut', 'Tactyksdk', 'Hawwkdh']],
    [333, 339100, 343094, -4534, 157245, 6, ['Likl', 'Copingway']],
    [334, 341092, 345106, 4443, 153603, 7, ['Thewagon']],
    [337, 344337, 348346, -1884, 159796, 7, []],
    [339, 346372, 350378, 1989, 150956, 7, ['Zaknafdk']],
    [340, 348795, 352797, -4166, 153405, 6, []],
    [342, 350837, 354842, 4370, 157293, 7, []],
  ];
  assert.equal(sampleEvidence.p25Tails.length, p25Tails.length);
  for (const [i, [source, start, impact, x, y, count, names]] of p25Tails.entries()) {
    const tail = sampleEvidence.p25Tails[i];
    assert.deepEqual([tail.number, tail.source, tail.start, tail.t, tail.anchor.x, tail.anchor.y],
      [i + 1, source, start, impact, x, y]);
    assert.equal(tail.participants.length, count, 'tail participation must use the applied aura');
    assert.deepEqual(Array.from(tail.eggCarriers, id => sample.actorById.get(id)?.name).sort(), names.sort());
    assert(tail.eggCarriers.every(id => tail.participants.includes(id)));
  }
  drawing.labels.clear();
  await change(get('seek'), 324871, 'input');
  for (const name of new Set(p25Pickups.map(pickup => pickup[3]))) {
    assert(drawing.labels.has(name), `the P2.5 ground egg should show ${name} before pickup`);
  }
  for (const [time, label] of [[332964, '尾巴 1 · 4.0 秒'], [336973, '尾巴 1 · 分摊 7 人']]) {
    drawing.labels.clear();
    await change(get('seek'), time, 'input');
    assert(drawing.labels.has(label), `the P2.5 map should show ${label}`);
    assert(drawing.labels.has('用蛋 Zaknafdk'));
  }
  drawing.labels.clear();
  get('show-soaks').checked = false;
  await get('show-soaks').emit('change');
  assert(![...drawing.labels].some(label => /^尾巴 \d+ ·/.test(label)), 'tail layer must toggle off');
  get('show-soaks').checked = true;
  await get('show-soaks').emit('change');
  assert(drawing.labels.has('尾巴 1 · 分摊 7 人'), 'tail layer must toggle back on');
  drawing.labels.clear();
  await bands.at(-1).click();
  assert.equal(Number(get('seek').value), sample.phaseTransitions.at(-1).t);
  assert.equal(get('map-hud-phase').textContent, 'P3');
  assert.match(get('map-note').textContent, /场地锚点/);
  assert(![...drawing.labels].some(label => /^尾巴 \d+ ·/.test(label)), 'P2.5 tail labels must stay out of P3');
  const bites = context.M8P3Evidence.build(sample).filter(item => item.key === 'serpents-bite');
  assert.equal(bites.length, 3);
  assert(bites.every(item => item.count === 3 && item.confidence === 'correlated'));
  await change(get('seek'), bites[0].actorTime, 'input');
  assert(get('rows').querySelectorAll('.event-copy').some(copy =>
    /毒蛇之咬/.test(copy.querySelector('strong')?.textContent || '')));
  const lateHeart = sampleEvidence.hearts.find(heart => heart.start >= sample.phaseTransitions.at(-1).t);
  assert(lateHeart && lateHeart.end < sample.duration, 'public sample should include the terminal P3 Heart window');
  const lateTime = lateHeart.start + 1000;
  await change(get('seek'), lateTime, 'input');
  assert(!get('heart-live').hidden);
  assert.equal(get('heart-live').textContent, '易伤 · ' + Math.ceil((lateHeart.end - lateTime) / 1000) + ' 秒');
  await change(get('seek'), lateHeart.end, 'input');
  assert(get('heart-live').hidden, 'Heart indicator did not clear on the logged remove event');
  const p3Deaths = sample.deaths.filter(event => event.t >= sample.phaseTransitions.at(-1).t);
  assert.equal(sampleEvidence.phases.at(-1).counts.deaths, p3Deaths.length);
  assert(p3Deaths.length > 0);
  const deathIndex = sample.deaths.indexOf(p3Deaths.at(-1));
  await get('death-list').querySelectorAll('.death-row')[deathIndex].click();
  assert.equal(get('focus').value, String(p3Deaths.at(-1).target));
  assert.equal(get('map-hud-phase').textContent, 'P3');

  await verifyAnalysisDeck(app, publicReport, sample.id);
  await change(get('catalog'), report.code);
  assert.equal(get('fight').children.length, report.fights.length);
  assert.equal(app.fetches, 0, 'both reports and all replay controls should remain offline');
  console.log('PASS offline catalog: weekly default, public kill #4, P2.5 egg pickups and tail soaks, P3 Heart timing and death focus.');
}

async function verifyWorkspace(app, report, fight) {
  const { get, drawing, context } = app;
  const seek = time => change(get('seek'), time, 'input');
  const submit = value => {
    get('report-url').value = value;
    return get('location-form').emit('submit');
  };
  const duration = fight.endTime - fight.startTime;
  const date = new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric', timeZone: 'Asia/Shanghai' }).format(report.startTime);
  assert(get('report-title').textContent.includes(date));
  assert.equal(get('fight').children.length, report.fights.length);
  assert.equal(get('fight').value, String(fight.id));
  assert(!get('play').disabled);
  assert(get('source').href.endsWith('?fight=' + fight.id));
  if (context.M8Model.firstFrame) {
    const normalized = context.M8Model.normalize(report).fights.find(item => item.id === fight.id);
    assert.equal(Number(get('seek').value), context.M8Model.firstFrame(normalized), 'initial frame should show available positions');
  }

  const nearStart = Math.min(duration, 15000);
  await seek(nearStart);
  assert.equal(Number(get('seek').value), nearStart);
  assert(drawing.painted > 0, 'real position samples did not reach the canvas');
  const circle = drawing.painted;
  await get('zoom-in').click();
  await get('zoom-reset').click();
  assert(drawing.painted > circle, 'zoom controls did not redraw the map');

  const fighter = fight.actors.find(actor => actor.type === 'Player' && actor.points.length);
  assert(fighter);
  await change(get('focus'), fighter.id);
  assert.equal(get('focus').value, String(fighter.id));

  await change(get('speed'), 2);
  await get('play').click();
  assert.equal(get('play').getAttribute('aria-pressed'), 'true');
  app.advance(50);
  assert.equal(Number(get('seek').value), Math.min(duration, nearStart + 100));
  await get('play').click();
  const paused = Number(get('seek').value);
  app.advance(50);
  assert.equal(Number(get('seek').value), paused);
  await seek(0);
  await get('back').click();
  assert.equal(Number(get('seek').value), 0);
  await get('forward').click();
  assert.equal(Number(get('seek').value), Math.min(duration, 5000));

  const companion = report.fights[report.fights.findIndex(item => item.id === fight.id) + 1];
  if (companion) {
    await get('fight-next').click();
    assert.equal(get('fight').value, String(companion.id));
    await get('fight-prev').click();
    assert.equal(get('fight').value, String(fight.id));
  }

  const time = Math.min(duration, 24000);
  await submit('https://cn.warcraftlogs.com/reports/' + report.code + '?fight=' + fight.id + '&position=' + time);
  assert.equal(Number(get('seek').value), time);
  await submit('https://example.org/reports/' + report.code + '?fight=' + fight.id);
  assert(!get('message').hidden && get('message').textContent.length > 0);
  assert.equal(Number(get('seek').value), time);
  await submit('https://www.warcraftlogs.com/reports/' + report.code + '#fight=' + fight.id + '&position=' + time);
  assert.equal(Number(get('seek').value), time);
  const copy = get('copy-moment');
  if (!copy.disabled && copy.handlers.has('click')) {
    await copy.click();
    const link = new URL(app.media.clipboard);
    assert.equal(link.pathname, '/reports/' + report.code);
    assert.equal(link.searchParams.get('fight'), String(fight.id));
    assert.equal(link.searchParams.get('position'), String(time));
  }

  const phaseBand = get('timeline').querySelector('.m8-phase-band');
  if (phaseBand) {
    await phaseBand.click();
    assert.equal(Number(get('seek').value), 0);
  } else assert(get('timeline').childElementCount > 0);
  for (const button of get('timeline').querySelectorAll('.m8-lane-toggle')) {
    const before = button.getAttribute('aria-pressed');
    await button.click();
    assert.notEqual(button.getAttribute('aria-pressed'), before);
    await button.click();
    assert.equal(button.getAttribute('aria-pressed'), before);
  }

  if (get('follow').getAttribute('aria-pressed') === 'false') await get('follow').click();
  const feed = get('rows');
  const oldRows = feed.children;
  await feed.emit('wheel');
  await seek(Math.min(duration, 90000));
  assert.equal(get('follow').getAttribute('aria-pressed'), 'false');
  assert.equal(feed.children, oldRows, 'manual event reading should stay on its current window');
  await get('follow').click();
  assert.equal(get('follow').getAttribute('aria-pressed'), 'true');
  assert.notEqual(feed.children, oldRows);

  const firstDeath = context.M8Model.normalize(report).fights.find(item => item.id === fight.id).deaths[0];
  const firstRow = get('death-list').querySelector('.death-row');
  if (firstDeath && firstRow) {
    await firstRow.click();
    assert.equal(get('focus').value, String(firstDeath.target));
    assert(Number(get('seek').value) <= firstDeath.t, 'death click seeks to the event or its lead-in');
  }

  const imported = get('import-file');
  const oldFight = get('fight').value;
  imported.files = [{ size: 3, text: async () => '{a:' }];
  await imported.emit('change');
  assert(!get('message').hidden, 'invalid import needs visible feedback');
  assert.equal(get('fight').value, oldFight, 'invalid import should preserve the current log');
}

async function verifyAnalysisDeck(app, rawReport, fightId) {
  const { context, document } = app;
  const normalized = context.M8Model.normalize(rawReport);
  const fight = normalized.fights.find(item => item.id === fightId);
  for (const name of ['evidence', 'analysis']) {
    const source = path.join(root, 'dist', name + '.js');
    const key = name === 'evidence' ? 'M8Evidence' : 'M8Analysis';
    if (!context[key] && fs.existsSync(source)) vm.runInContext(read(source), context, { filename: source });
  }
  if (!context.M8Evidence || !context.M8Analysis) return;
  const evidence = context.M8Evidence.build(fight);
  const deck = document.getElementById('analysis') || document.createElement('section');
  const integrated = Boolean(deck.querySelector('[data-analysis-view]'));
  const selected = { actor: null, time: null, event: null };
  if (!integrated) context.M8Analysis.render(deck, fight, evidence, {
    eventName: event => event.spell || '未注明技能',
    actorName: id => fight.actorById.get(id)?.name || '',
    phaseLabel: phase => 'P' + phase?.id,
    timeLabel: context.M8Model.timeLabel,
    image: () => document.createElement('img'),
    portrait: () => document.createElement('img'),
    jump: time => { selected.time = time; },
    goEvent: event => { selected.event = event; },
    focusMember: actor => { selected.actor = actor; }
  });
  const tabs = deck.querySelectorAll('[data-analysis-view]');
  assert.equal(tabs.length, 4);
  const view = key => deck.querySelector('[data-analysis-view="' + key + '"]').click();
  await view('recap');
  const stats = deck.querySelectorAll('.m8-analysis-stat');
  assert.equal(stats.length, 4);
  assert.equal(Number(stats[2].lastElementChild.textContent),
    evidence.recap.eggPickups.small + evidence.recap.eggPickups.large);
  assert.equal(Number(stats[3].lastElementChild.textContent), evidence.deaths.length);

  await view('players');
  const result = deck.querySelector('tbody');
  assert.equal(result.childElementCount, fight.players.length);
  const search = deck.querySelector('input');
  const member = fight.players[0];
  await change(search, member.name, 'input');
  assert(result.childElementCount > 0 && result.childElementCount < fight.players.length);
  if (integrated && member.specID && context.M8AssetUrls) {
    const icon = context.M8AssetUrls['assets/spec-' + member.specID + '.jpg'];
    assert.match(icon, /^data:image\/jpeg;base64,/);
    assert.equal(result.querySelector('.m8-analysis-player').querySelector('img').src, icon);
  }
  await result.querySelector('.m8-analysis-player').click();
  if (integrated) assert.equal(app.get('focus').value, String(member.id));
  else assert.equal(selected.actor, member.id);
  await change(search, '__missing_member__', 'input');
  assert.equal(result.childElementCount, 0);
  await change(search, '', 'input');

  await view('mechanics');
  const allCards = deck.querySelectorAll('.m8-analysis-card');
  const completeSample = integrated && rawReport.sample && fight.phaseTransitions.some(phase => phase.id === 4);
  assert.equal(allCards.length, completeSample ? 6 : 4);
  if (completeSample) {
    const [rooms, final] = allCards;
    assert.equal(rooms.querySelectorAll('.m8-analysis-player').length, 20);
    assert(final.querySelectorAll('.m8-analysis-item').length > 20);
    await rooms.querySelector('.m8-analysis-player').click();
    assert.equal(app.get('map-hud-phase').textContent, 'P2');
  }
  const cards = allCards.slice(-4);
  assert.equal(cards[0].querySelectorAll('.m8-analysis-item').length, evidence.eggs.length);
  assert.equal(cards[1].querySelectorAll('.m8-analysis-item').length, evidence.hearts.length);
  assert.equal(cards[2].querySelectorAll('.m8-analysis-item').length, evidence.soaks.length);
  if (evidence.eggs.length) {
    await cards[0].querySelector('.m8-analysis-item').click();
    if (integrated) assert.equal(Number(app.get('seek').value), evidence.eggs[0].start);
    else assert.equal(selected.time, evidence.eggs[0].start);
  }
  await view('deaths');
  const deaths = deck.querySelector('.m8-analysis-card').querySelectorAll('.m8-analysis-item');
  assert.equal(deaths.length, evidence.deaths.length);
  if (deaths.length) {
    await deaths[0].click();
    if (integrated) assert.equal(app.get('focus').value, String(evidence.deaths[0].target));
    else assert.equal(selected.event, evidence.deaths[0]);
  }
  console.log('PASS analysis deck: recap counts, member search/focus, mechanic events and death replay.');
}

async function verifyWeeklyWaveContacts(app) {
  const { get, drawing } = app;
  const frame = async time => {
    drawing.waveRings.length = drawing.waveLabels.length = 0;
    await change(get('seek'), time, 'input');
    assert.equal(drawing.waveRings.length, drawing.waveLabels.length);
    assert.equal(get('map-wave-key').children[3].hidden, drawing.waveRings.length === 0);
    return drawing.waveRings.slice();
  };
  await change(get('fight'), 35);
  assert.deepEqual(await frame(123149), [], 'a zero-damage wave event drew a hit marker');
  await change(get('fight'), 36);
  assert.deepEqual(await frame(123982), []);
  const impact = await frame(123983);
  assert.equal(impact.length, 1);
  assert.equal(impact[0][0], drawing.waveLabels[0][0]);
  assert.deepEqual(await frame(124060), impact, 'the wave effect should stay at the impact point');
  assert.equal((await frame(124107)).length, 2);
  await change(get('fight'), 26);
  assert.equal((await frame(42565)).length, 1, 'missing direct hit without a paired aura');
  console.log('PASS weekly wave contacts: direct hits, zero-damage outcome, and fixed impact coordinates.');
}

async function verifyWeeklySpecIcons(app, report) {
  const { get, context, drawing } = app;
  const first = report.fights.find(fight => fight.id === 16);
  const second = report.fights.find(fight => fight.id === 18);
  const switched = first?.actors.find(actor => actor.type === 'Player' && actor.specID === 253 &&
    second?.actors.some(other => other.id === actor.id && other.specID === 254));
  assert(switched, 'the private verification fixture must include a hunter who changes specialization');
  for (const [id, expected] of [[16, 253], [18, 254]]) {
    const actor = report.fights.find(fight => fight.id === id).actors.find(player => player.id === switched.id);
    assert.equal(actor.specID, expected);
    const icon = context.M8AssetUrls['assets/spec-' + expected + '.jpg'];
    assert.match(icon, /^data:image\/jpeg;base64,/);
    await change(get('fight'), id);
    drawing.images.clear();
    await change(get('seek'), actor.points[0][0], 'input');
    assert(drawing.images.has(icon), 'the replay canvas should draw the current pull’s spec icon');
  }
  console.log('PASS Warcraft Logs specializations: Beast Mastery and Marksmanship draw different assets across fights.');
}

async function verifyHexReplay(app, publicReport) {
  const { get, context, drawing } = app;
  const toggle = get('hex-sample');
  const label = get('hex-sample-label');
  assert(!toggle.hidden && !toggle.disabled);
  const sampleAlreadyOpen = label.textContent === '重播 Hex 示例';
  if (!sampleAlreadyOpen) assert.equal(label.textContent, 'Hex 示例回放');
  await change(get('seek'), 7456, 'input');
  const currentPull = get('fight').value;
  const currentTitle = get('report-title').textContent;
  const currentFocus = get('focus').children[1].value;
  await change(get('focus'), currentFocus);
  await get('play').click();
  const framesBefore = drawing.painted;
  await toggle.click();
  const sample = context.M8Model.normalize(publicReport).fights[0];
  assert.equal(get('fight').value, String(sample.id));
  assert.equal(Number(get('seek').value), context.M8Model.firstFrame(sample));
  assert(get('source').href.includes(publicReport.code));
  assert.equal(label.textContent, sampleAlreadyOpen ? '重播 Hex 示例' : '返回原回放');
  assert.equal(get('play').getAttribute('aria-pressed'), 'true');
  assert(drawing.painted > framesBefore);
  app.advance(50);
  assert(Number(get('seek').value) > context.M8Model.firstFrame(sample));
  await change(get('seek'), sample.phaseTransitions.at(-1).t, 'input');
  assert.equal(get('map-hud-phase').textContent, 'P3');
  if (sampleAlreadyOpen) {
    await get('play').click();
    return;
  }
  await toggle.click();
  assert.equal(Number(get('seek').value), 7456);
  assert.equal(get('fight').value, currentPull);
  assert.equal(get('focus').value, currentFocus);
  assert.equal(get('report-title').textContent, currentTitle);
  assert.equal(label.textContent, 'Hex 示例回放');
  assert.equal(get('play').getAttribute('aria-pressed'), 'true');
  await get('play').click();
}

async function main() {
  const args = process.argv.slice(2);
  const fresh = args.includes('--fresh');
  const [offline = defaultOffline, reportPath, publicPath = defaultPublicSample] = args.filter(arg => arg !== '--fresh');
  const html = read(offline);
  if (fresh) verifyBuildFreshness(html);
  assert(/Content-Security-Policy/i.test(html) && /default-src 'none'/.test(html), 'missing restrictive offline policy');
  assert(!/<script[^>]+\bsrc=|<link[^>]+rel="stylesheet"/i.test(html), 'offline build must embed scripts and styles');
  const reports = JSON.parse(html.match(/<script type="application\/json" id="embedded-weekly">([\s\S]*?)<\/script>/i)[1]).reports;
  const report = reportPath ? JSON.parse(read(reportPath)) : reports[0];
  const sample = report.fights.reduce((last, item) => item.endTime - item.startTime > last.endTime - last.startTime ? item : last);
  assert.deepEqual(reports.find(item => item.code === report.code), report, 'embedded report differs from source JSON');
  const app = launch(html, '?r=' + report.code + '&f=' + sample.id);
  verifyModel(app.context.M8Model, report);
  const classes = new Set(report.fights.flatMap(fight => fight.actors.filter(actor => actor.type === 'Player').map(actor => actor.subType)));
  for (const type of classes) {
    const prefix = 'assets/class-' + type.toLowerCase() + '.';
    const image = Object.entries(app.context.M8AssetUrls).find(([name]) => name.startsWith(prefix))?.[1];
    assert.match(image || '', /^data:image\/(?:jpeg|webp|png);base64,/, 'missing embedded icon for ' + type);
  }
  await verifyWorkspace(app, report, sample);
  await verifyAnalysisDeck(app, report, sample.id);
  if (fresh && app.context.M8ReplayTools) assert(/media-src blob:/.test(html), 'offline policy must allow local video playback');
  await verifyReplayTools(app, fresh);
  if (fresh) await verifyCapabilityFallback(html);
  if (fresh && !report.sample && process.env.M8_VERIFY_GUILD_FIXTURE === '1') {
    await verifyWeeklyWaveContacts(app);
    await verifyWeeklySpecIcons(app, report);
  }
  assert.equal(app.fetches, 0, 'the local replay must not fetch');

  const publicReport = fs.existsSync(publicPath) ? JSON.parse(read(publicPath)) : null;
  if (publicReport) {
    const embeddedSample = reports.find(item => item.code === publicReport.code);
    if (fresh || embeddedSample) {
      assert.deepEqual(embeddedSample, publicReport, 'embedded public kill differs from source JSON');
      await verifyReportCatalog(html, report, publicReport);
    }
    if (fresh) {
      const staticSample = JSON.parse(read(path.join(root, 'dist', 'data', publicReport.code + '.json')));
      assert.deepEqual(staticSample, publicReport, 'the viewer and offline export must use the same public sample');
      await verifyHexReplay(app, publicReport);
      assert.equal(app.fetches, 0, 'the embedded sample must play offline');
    }
  }

  const onlineHtml = read(path.join(root, 'dist', 'index.html'));
  const local = launch(onlineHtml, '', { publicMode: true, defaultReport: report, publicSample: publicReport });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(local.get('fight').children.length, report.fights.length, 'the local homepage must load the complete weekly report');
  assert(!local.get('play').disabled);
  if (fresh && publicReport) {
    await verifyHexReplay(local, publicReport);
    console.log('PASS Hexweaver sample replay: map, playback, timeline and return to original fight on web and offline.');
  }
  const online = launch(onlineHtml, '', { publicMode: true, publicSample: publicReport });
  assert(online.get('play').disabled, 'public viewer should wait for import when its catalog is empty');
  if (fresh && publicReport) {
    await online.get('hex-sample').click();
    assert.equal(online.get('fight').value, '4');
    assert.equal(online.get('hex-sample-label').textContent, '重播 Hex 示例');
    assert.equal(online.get('play').getAttribute('aria-pressed'), 'true');
  }
  const picker = online.get('import-file');
  const imported = JSON.stringify(report);
  picker.files = [{ size: Buffer.byteLength(imported), text: async () => imported }];
  await picker.emit('change');
  assert(online.get('message').hidden, 'public JSON import failed: ' + online.get('message').textContent);
  assert.equal(online.get('fight').children.length, report.fights.length);
  assert(!online.get('play').disabled);
  assert.equal(picker.value, '');
  console.log(`PASS ${report.fights.length} real fights: model and offline package; map, transport, timeline, filtering, location and private JSON import.`);
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
