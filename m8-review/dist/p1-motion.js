(() => {
  const mainBoss = 257758;
  const physicalTail = 259555;
  const spectralTail = 267418;
  const coil = 267679;
  const platform = 2610;
  const waveCast = 1298570;
  const tailWave = 1311807;
  const bossWave = 1319282;
  const radians = degrees => degrees * Math.PI / 180;
  // Reports do not store a realm region. Use the October 6 US reset as
  // the boundary for the Mythic tail-wave hotfix.
  const tailWaveHotfix = Date.UTC(2026, 9, 6, 15);
  // Calibrate the visible crest in arena units. The east pair uses the #41
  // overlay, and the other measured directions use public kill #4.
  const echoWave = { step: radians(18), initialRadius: 1000, speed: 1.12, duration: 10000 };
  const echoLaunch = new Map([
    ['5483:155329', { heading: 178, radius: 1250 }],
    // Direct hit positions from two November reports put the center ray near -136°.
    ['3960:159316', { heading: -130, currentHeading: -136, radius: 1250 }],
    ['-5585:155360', { heading: 0 }],
    ['-3972:151380', { heading: 45 }],
    ['-9:160976', { heading: -89 }],
    ['3850:151439', { heading: 141 }],
  ]);
  const front = { wingAngle: radians(22), spacing: 520, innerEdge: 0, outerEdge: 6000,
    repeatDelay: 7800, duration: 10000, entryRadius: 4900 };
  const waveViewRadius = 4100;
  const supported = new Set([mainBoss, physicalTail, spectralTail]);
  const releases = new Set([1304012, 1298367, 1296301, 1299010, 1308927, waveCast, tailWave, bossWave]);
  const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
  const ease = n => { const t = clamp(n); return t * t * (3 - 2 * t); };
  const idOf = actor => Number(actor?.gameID);

  function launchPoint(actor, time) {
    const points = actor.points;
    const index = M8Model.at(points, time);
    let nearest;
    for (const point of [points[index], points[index + 1]]) {
      if (point?.[4] === platform && Math.abs(point[0] - time) <= 750 &&
          (!nearest || Math.abs(point[0] - time) < Math.abs(nearest[0] - time))) nearest = point;
    }
    return nearest;
  }

  function build(fight, reportStartTime) {
    const actors = new Map();
    const waves = [];
    const fronts = [];
    const tailCasts = [];
    const fightOffset = Number.isFinite(fight.startTime) ? fight.startTime : 0;
    const oldTuning = Number.isFinite(reportStartTime) && reportStartTime + fightOffset < tailWaveHotfix;
    const used = new Set();
    const releasesSeen = new Set();
    const pending = new Map();
    for (const e of fight.events) {
      if (!releases.has(e.spellID) || !['cast', 'begincast'].includes(e.type) ||
          Number(M8Model.phaseAt(fight, e.t)?.id) !== 1) continue;
      const actor = fight.actorById.get(e.source);
      const id = idOf(actor);
      const key = e.source + ':' + e.spellID;
      if (e.type === 'begincast') { pending.set(key, e.t); continue; }
      const mark = key + ':' + e.t;
      if (releasesSeen.has(mark)) continue;
      releasesSeen.add(mark);
      const began = pending.get(key);
      pending.delete(key);
      const release = { at: e.t, start: began != null && e.t - began < 10000 ? began : e.t, spellID: e.spellID };
      const physical = id === coil ? fight.mapUnits.find(({ actor: a, role }) => role === 'tail' &&
        M8Model.sampleMapUnit(a, role, e.t)?.map === platform)?.actor : actor;
      if (supported.has(idOf(physical))) {
        if (!actors.has(physical.id)) actors.set(physical.id, []);
        actors.get(physical.id).push(release);
      }
      const isEcho = id === spectralTail && e.spellID === waveCast;
      const isFront = id === mainBoss && e.spellID === bossWave;
      const isTailCast = id === physicalTail && e.spellID === tailWave;
      if (!isEcho && !isFront && !isTailCast) continue;
      const point = launchPoint(actor, e.t);
      if (!point) continue;
      const launch = [e.spellID, e.t, point[1], point[2]].join(':');
      if (used.has(launch)) continue;
      used.add(launch);
      const cue = { ...release, x: point[1], y: point[2], map: platform, hp: point[3], actor: actor.id };
      if (isEcho) waves.push({ ...cue, waveCount: oldTuning ? 7 : 3 });
      else if (isFront) fronts.push(cue);
      else tailCasts.push(cue);
    }
    for (const cue of fronts) {
      // The body and physical tail complete the mechanic together. Accommodate
      // either event order and small logging delays between the two casts.
      const tail = tailCasts.find(cast => Math.abs(cast.at - cue.at) <= 250);
      if (tail) cue.tail = tail;
    }
    return { actors, waves, fronts };
  }

  function unitPoint(motion, actor, role, time) {
    if (!supported.has(idOf(actor))) return null;
    const sampled = M8Model.sampleMapUnit(actor, role, time);
    if (sampled?.map === platform) return sampled;
    const points = actor.points;
    const i = M8Model.at(points, time);
    const before = points[i];
    const after = points[i + 1];
    if (idOf(actor) === mainBoss) {
      const opening = i < 0 && time >= 0 && after?.[0] <= 6000 &&
        Math.hypot(after[1] - 123, after[2] - 159981) < 60;
      const a = opening ? after : before;
      const b = opening ? points[1] : after;
      if (a?.[4] === platform && b?.[4] === platform && a[1] === b[1] && a[2] === b[2]) {
        return { x: a[1], y: a[2], hp: a[3], map: a[4], held: true };
      }
    } else if (idOf(actor) === spectralTail) {
      const cue = motion.waves.find(item => item.actor === actor.id && item.start <= time && time < item.at);
      if (cue) return { ...cue, opacity: .22 + .34 * ease((time - cue.start) / 450) };
    }
    return null;
  }

  function pose(motion, id, time) {
    let charge = 0;
    let swing = 0;
    for (const { start, at } of motion.actors.get(id) || []) {
      if (start <= time && time < at) charge = Math.max(charge, ease((time - start) / Math.max(1, at - start)));
      const dt = (time - at) / 760;
      if (dt >= 0 && dt < 1) swing = Math.max(swing, Math.sin(Math.PI * Math.pow(dt, .6)) * (1 - .32 * dt));
    }
    return { charge, swing, breath: Math.sin(time / 335 + id * .71), time };
  }

  function originalPose(motion, id, role, time) {
    const action = (name, start, loop = false) => ({ name, seconds: Math.max(0, time - start) / 1000, loop });
    const events = motion.actors.get(id) || [];
    for (let i = events.length - 1; i >= 0; i--) {
      const { start, at, spellID } = events[i];
      if (time < start) continue;
      if (role !== 'boss') {
        const tailSlam = spellID === 1296301;
        const wave = spellID === waveCast || spellID === tailWave;
        if (!tailSlam && !wave) continue;
        const strike = Math.max(start, at - (tailSlam ? 1370 : 810));
        if (time < strike) return action('a25', start, true);
        if (time < at + (tailSlam ? 480 : 920)) return action(tailSlam ? 'a213' : 'a16', strike);
      } else if (spellID === 1304012 && time < Math.max(at, start + 4000)) {
        return action('a218', start);
      } else if (spellID === 1298367 && time < at) {
        return time < start + 1600 ? action('a53', start) : action('a51', start + 1600, true);
      } else if (spellID === bossWave) {
        // The lunge is 1.25 seconds into the three-second clip.
        for (const sweep of [at, at + front.repeatDelay]) {
          const strike = sweep - 1250;
          if (time >= strike && time < strike + 3000) return action('a213', strike);
        }
        if (time < Math.min(start + 2250, at - 1250)) return action('a55', start);
      }
    }
    return action(role === 'boss' ? 'a25' : 'a0', 0, true);
  }

  function crestAt(x, y, angle, age, alpha, bounds, viewRadius = waveViewRadius) {
    const distance = Math.max(Math.abs(x - bounds.cx), Math.abs(y - bounds.cy));
    return { x, y, angle: -angle, alpha: alpha * ease((viewRadius - distance) / 250), age: age / 1000 };
  }

  function inward(cue, bounds) {
    return Math.atan2(bounds.cy - cue.y, bounds.cx - cue.x);
  }

  function firstWing(cue, heading) {
    if (!cue.tail) return 1;
    const across = (cue.tail.y - cue.y) * Math.cos(heading) - (cue.tail.x - cue.x) * Math.sin(heading);
    // The first sweep starts on the side away from the active physical tail.
    return across > 0 ? -1 : 1;
  }

  function wavelets(motion, time, bounds) {
    if (!bounds) return [];
    const crests = [];
    for (const cue of motion.waves) {
      const age = time - cue.at;
      if (age < 0 || age > echoWave.duration) continue;
      const profile = echoLaunch.get(cue.x + ':' + cue.y);
      const heading = cue.waveCount === 3 ? profile?.currentHeading ?? profile?.heading : profile?.heading;
      const axis = heading == null ? inward(cue, bounds) : radians(heading);
      const radius = (profile?.radius ?? echoWave.initialRadius) + age * echoWave.speed;
      const alpha = ease(age / 320) * ease((echoWave.duration - age) / 1200);
      const side = cue.waveCount === 7 ? 3 : 1;
      for (let lane = -side; lane <= side; lane++) {
        const angle = axis + lane * echoWave.step;
        crests.push({
          ...crestAt(cue.x + Math.cos(angle) * radius, cue.y + Math.sin(angle) * radius, angle, age, alpha, bounds),
          releasedAt: cue.at,
        });
      }
    }
    return crests;
  }

  function frontWavelets(motion, time, bounds) {
    if (!bounds) return [];
    const crests = [];
    for (const cue of motion.fronts || []) {
      const heading = inward(cue, bounds);
      const first = firstWing(cue, heading);
      // The later wing is estimated from post-hotfix footage and hit timings.
      for (const delay of [0, front.repeatDelay]) {
        const age = time - cue.at - delay;
        if (age < 0 || age > front.duration) continue;
        const wing = delay === 0 ? first : -first;
        const angle = heading - wing * front.wingAngle;
        const dx = Math.cos(angle);
        const dy = Math.sin(angle);
        const travel = age * echoWave.speed;
        const alpha = ease(age / 300) * ease((front.duration - age) / 1200);
        const x = cue.x + dx * travel;
        const y = cue.y + dy * travel;
        // Show the incoming row over the water, including the wing nearest
        // the body anchor. Fade it at the normal arena boundary on exit.
        const viewRadius = (x - bounds.cx) * dx + (y - bounds.cy) * dy < 0 ? front.entryRadius : waveViewRadius;
        for (let across = front.innerEdge; across <= front.outerEdge; across += front.spacing) {
          crests.push({
            ...crestAt(x - dy * across * wing, y + dx * across * wing, angle, age, alpha, bounds, viewRadius),
            releasedAt: cue.at + delay,
          });
        }
      }
    }
    return crests;
  }

  function waveFrame(motion, time, bounds) {
    const tails = wavelets(motion, time, bounds).filter(crest => crest.alpha > 0);
    const walls = frontWavelets(motion, time, bounds).filter(crest => crest.alpha > 0);
    const latest = Math.max(-Infinity, ...tails.map(crest => crest.releasedAt));
    // Both tail casts belong to one fan release even when the log reports a slight time offset.
    const sameVolley = at => Math.abs(at - latest) <= 750;
    return {
      tails: tails.filter(crest => sameVolley(crest.releasedAt)),
      earlierTails: tails.filter(crest => !sameVolley(crest.releasedAt)),
      walls,
      sources: motion.waves.filter(cue => cue.at <= time && sameVolley(cue.at)),
    };
  }

  globalThis.M8P1Motion = { build, unitPoint, pose, originalPose, wavelets, frontWavelets, waveFrame };
})();
