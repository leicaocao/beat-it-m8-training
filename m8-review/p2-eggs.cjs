const roomEggKinds = new Map([[268121, 'small'], [268164, 'large'], [263535, 'clutch']]);
const observationTail = 1500;
const hardening = 1299650;

function completeShield(egg) {
  if (egg.breakAt == null || !egg.absorbs.length) return null;
  const hits = egg.absorbs.sort((a, b) => a[0] - b[0]);
  if (hits.at(-1)[0] > egg.breakAt) return null;
  const max = hits.reduce((sum, hit) => sum + hit[1], 0);
  for (const [time, remaining] of egg.shieldSamples) {
    if (time > egg.breakAt) continue;
    let before = 0;
    let sameTime = 0;
    for (const [t, amount] of hits) {
      if (t > time) break;
      if (t < time) before += amount;
      else sameTime += amount;
    }
    // WCL can timestamp the remaining absorb either before or after a hit in the same millisecond.
    if (max < before + remaining || max > before + sameTime + remaining) return null;
  }
  return { start: hits[0][0], max, hits, brokenAt: egg.breakAt, fadeAt: egg.breakAt };
}

function trackP2Eggs(phaseStart, phaseEnd, actors) {
  const eggs = new Map();

  function add(event, time) {
    if (!Number.isFinite(phaseStart) || time < phaseStart || time >= phaseEnd) return;
    for (const [side, resource] of [['source', 1], ['target', 2]]) {
      const id = event[side + 'ID'];
      const kind = roomEggKinds.get(actors.get(id)?.gameID);
      if (!kind) continue;
      const resourceSample = event.resourceActor === resource && Number.isFinite(event.x) &&
        Number.isFinite(event.y) && Number.isInteger(event.mapID);
      const terminal = side === 'target' && (event.type === 'death' ||
        kind === 'clutch' && event.type === 'removebuff' && event.abilityGameID === 1290990);
      const shell = kind === 'small' && side === 'target' && event.abilityGameID === hardening;
      if (!resourceSample && !terminal && !shell && !(side === 'target' && ['damage', 'absorbed'].includes(event.type))) continue;
      const key = id + ':' + (event[side + 'Instance'] ?? 1);
      if (!eggs.has(key)) eggs.set(key, { kind, first: time, last: time, end: Infinity,
        samples: [], absorbs: [], shieldSamples: [] });
      const egg = eggs.get(key);
      egg.first = Math.min(egg.first, time);
      egg.last = Math.max(egg.last, time);
      if (terminal) egg.end = Math.min(egg.end, time);
      if (shell && event.type === 'absorbed' && Number.isSafeInteger(event.amount) && event.amount > 0) {
        egg.absorbs.push([time, event.amount]);
      } else if (shell && event.type === 'removebuff' && event.absorb === 0) {
        egg.breakAt = Math.min(egg.breakAt ?? Infinity, time);
      } else if (shell && event.type === 'applybuff' && Number.isSafeInteger(event.absorb) && event.absorb > 0) {
        egg.shieldMax = event.absorb;
      }
      if (!resourceSample) continue;
      egg.anchor ??= { x: event.x, y: event.y, map: event.mapID };
      if (kind === 'small' && Number.isSafeInteger(event.absorb) && event.absorb > 0) egg.shieldSamples.push([time, event.absorb]);
      if (Number.isFinite(event.hitPoints) && event.hitPoints >= 0 && event.maxHitPoints > 0) {
        egg.samples.push([time, event.hitPoints, event.maxHitPoints]);
      }
    }
  }

  function finish() {
    const out = [];
    const reconstructed = new Map();
    const totals = new Map();
    for (const egg of eggs.values()) {
      const shield = completeShield(egg);
      if (!shield) continue;
      reconstructed.set(egg, shield);
      totals.set(shield.max, (totals.get(shield.max) ?? 0) + 1);
    }
    const [best, next] = [...totals].sort((a, b) => b[1] - a[1]);
    const commonMax = best?.[1] >= 2 && best[1] > (next?.[1] ?? 0) ? best[0] : null;
    for (const egg of eggs.values()) {
      const { kind, first, last, end, anchor, samples } = egg;
      if (!anchor) continue;
      const hp = [];
      for (const point of samples.sort((a, b) => a[0] - b[0])) {
        const lastPoint = hp.at(-1);
        if (lastPoint?.[0] === point[0]) hp[hp.length - 1] = point;
        else if (!lastPoint || lastPoint[1] !== point[1] || lastPoint[2] !== point[2]) hp.push(point);
      }
      const emptyAt = hp.at(-1)?.[1] === 0 ? hp.at(-1)[0] : Infinity;
      const start = kind === 'clutch' ? first : phaseStart;
      const stop = Math.min(end, emptyAt, phaseEnd, last + observationTail);
      const shield = reconstructed.get(egg);
      const verified = shield && shield.max === (egg.shieldMax ?? commonMax);
      if (stop > start) out.push({ kind, anchor, start, end: stop, hp, ...(verified ? { shield } : {}) });
    }
    return out;
  }

  return { add, finish };
}

module.exports = { roomEggKinds, trackP2Eggs };
