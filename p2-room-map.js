(() => {
  const replay = window.M8_TACTICAL_REPLAY;
  if (!replay) return;
  const { actor, colors, egg, zone, trail, mapLabel: label = replay.label } = replay;
  const width = 590;
  const height = 470;
  const corridorCrop = 42;
  const corridorWidth = width - corridorCrop * 2;
  const corridorHeight = height + 78;
  const fangsHeight = 283;
  const fangRoomZoom = 1.48;
  const roomWidth = 9700;
  const roomHeight = 19000;
  const gap = 700;
  const artWidth = 12400;
  const innerEdge = 4500;
  const centerY = 155300;
  const scale = (height - 18) / roomHeight;
  const rooms = [
    { side: 'west', sign: -1, label: '西侧 · 左 1/2 队', turn: '右拐', color: '#8de5f5', cropX: 0,
      cauldron: [11181, 155387], guardHold: [8970, 161070], guardEggs: [6550, 162500],
      firstCry: [8993, 155683], breakSpot: [8000, 162050] },
    { side: 'east', sign: 1, label: '东侧 · 右 3/4 队', turn: '左拐', color: '#f8a7ba', cropX: 2700,
      cauldron: [11201, 155387], guardHold: [8980, 161020], guardEggs: [6490, 162480],
      firstCry: [7355, 155395], breakSpot: [7900, 162030] }
  ];
  const art = rooms.map(({ side }) => 'p2-' + side);
  const gold = '#f4cf81';
  const purple = '#d3b0ff';
  const fangColor = '#f5a3d2';
  const playerTrail = '#cce9ff';
  const hatchAt = .43;
  const largePickupAt = .84;
  const deliveryAt = .92;
  const larvaColor = '#c3ed93';
  const entry = [[7300, 155400], [9200, 155900], [10550, 157700], [8750, 160800]];
  // Replay sample LbHw4cjQX9AK7DZ1, fight 4, map 2610. Large eggs use pickup positions.
  // North small eggs are ordered by the markers in the M8 assignment sheet at I35 and U35.
  const eggs = {
    west: {
      northSmall: [[-7200, 162270], [-6784, 162209], [-7292, 162684], [-6791, 162758],
        [-6174, 162789], [-6714, 163588], [-9363, 161019]],
      wallSmall: [-6748, 147765], waterSmall: [-6265, 147871],
      large: [[-5677, 164081], [-5286, 146308]],
      clutch: [[-8189, 160886], [-8041, 161252], [-7617, 161274]]
    },
    east: {
      northSmall: [[7120, 162259], [6698, 162292], [7301, 162640], [6736, 162844],
        [6119, 162823], [6178, 163286], [8408, 161862], [8640, 161506]],
      extraSmall: [[9377, 160767]],
      wallSmall: [6851, 147482], waterSmall: [6688, 147949],
      large: [[5552, 164096], [5585, 146712]],
      clutch: [[6851, 147482]]
    }
  };
  // The 12.1 guide separates the clusters into 3/2/2 and 4/2/2 pickups.
  // These are the matching numbers on our rehearsal map.
  const eggPickupGroups = {
    west: [[7, 1, 3], [2, 4], [5, 6]],
    east: [[7, 8, 1, 3], [2, 4], [5, 6]]
  };
  const eggDoorwayGroup = { west: [7], east: [7, 8] };
  const groupColors = ['#82e2d5', '#ffe089', '#bba3fa'];
  const pickAt = [.24, .51, .78];
  function pickupPlan(groups, progress) {
    const byEgg = new Map();
    let order = 0;
    const batches = groups.map((eggs, index) => {
      const batch = { eggs, index, order, time: pickAt[order] };
      if (eggs.length) {
        for (const number of eggs) byEgg.set(number, batch);
        order++;
      }
      return batch;
    });
    const current = batches.find(batch => batch.eggs.length && progress < batch.time);
    return { batches, byEgg, current, count: order };
  }
  const pickupLabels = {
    west: [[-32, 16], [-32, 26], [-32, -6], [-32, -12], [13, 20], [-23, 3], [-20, 21]],
    east: [[21, 18], [26, 26], [16, -11], [27, -12], [-13, 23], [25, -5], [26, -10], [25, 17]]
  };
  // Fixed callouts leave room for every egg when a custom batch spans the whole chamber.
  const expandedPickupLabels = {
    west: [[142, 88], [188, 105], [121, 53], [143, 69], [226, 77], [168, 44], [101, 117]],
    east: [[368, 86], [316, 109], [368, 66], [379, 47], [280, 76], [333, 44], [407, 83], [383, 112]]
  };
  // Each pair overlaps at its first Anguished Cry in the sample. Separate the markers around that point for practice.
  const cryOffsets = [-1200, 1280];
  const roleIcons = { tank: 'role-tank', healer: 'role-healer', melee: 'role-melee', ranged: 'role-ranged' };
  const routeIcons = Object.values(roleIcons);
  const northToCauldron = [[8750, 160800], [9650, 159500], [10900, 156600]];
  const southToCauldron = [[8500, 149500], [10350, 152700], [10900, 154450]];
  // These practice routes are schematic. Only the egg pickup coordinates are taken from the sample replay.
  const healerPlan = Object.fromEntries(rooms.map(room => {
    const world = ([x, y]) => [room.sign * x, y];
    const escort = [[8990, 159640], [10090, 157180], [room.cauldron[0] - 350, room.cauldron[1] - 1900]].map(world);
    return [room.side, {
      doorway: world([9200, 158050]),
      escort,
      returnRoute: [escort.at(-1), ...[...northToCauldron].reverse().map(world), eggs[room.side].large[0]]
    }];
  }));
  const heartPosition = [-3967, 155273];
  const portal = [7500, 155420];
  const clamp = value => Math.max(0, Math.min(1, value));
  const distanceBetween = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const pickupTime = () => window.M8_P2_PLAN?.time('lanes', 5) || '4:11';

  function project(room, [distance, y]) {
    return [width / 2 + room.sign * (distance - innerEdge + gap / 2) * scale, height / 2 + (centerY - y) * scale];
  }

  function worldPoint(room, [x, y]) {
    return project(room, [Math.abs(x), y]);
  }

  function assignedPoint(spots, key, south) {
    if (key === 'large') return spots.large[south ? 1 : 0];
    return south ? undefined : spots.northSmall[Number(key) - 1];
  }

  function paintEggs(ctx, image, room, step, progress, selection, plan) {
    const spots = eggs[room.side];
    const small = spots.northSmall.map(([x, y], index) => [x, y, index + 1]);
    small.push(spots.wallSmall, spots.waterSmall);
    if (step === 2 && progress < hatchAt) {
      for (const [[worldX, worldY], text, offset] of [
        [spots.wallSmall, '1 墙边', 15], [spots.waterSmall, '2 水边', -18]
      ]) {
        const point = worldPoint(room, [worldX, worldY]);
        const [x, y] = point;
        const labelX = x + room.sign * 68;
        const labelY = y + offset;
        zone(ctx, point, 7.8, { color: larvaColor, fill: '#334635', weight: 1.7 });
        trail(ctx, [point, [labelX - room.sign * 23, labelY]], { color: larvaColor, weight: 1.4 });
        label(ctx, text, [labelX, labelY], { color: larvaColor, size: 12, boxed: true });
      }
    }
    for (const [kind, positions] of [['clutch', spots.clutch], ['small', small], ['large', spots.large]]) {
      for (const position of positions) {
        const [, worldY, number] = position;
        const point = worldPoint(room, position);
        const [x, y] = point;
        const south = worldY < centerY;
        const assigned = assignedPoint(spots, south ? selection?.lower : selection?.upper, south);
        const yours = assigned?.[0] === position[0] && assigned[1] === worldY && kind !== 'clutch';
        const highlighted = step === (south ? 2 : 1) || step === 4 && kind === 'large';
        const batch = kind === 'small' ? plan.byEgg.get(number) : undefined;
        const unassignedSmall = kind === 'small' && number && !batch;
        if (step >= 2 && !south && (kind === 'small' || kind === 'clutch') && !(step === 3 && unassignedSmall)) continue;
        if (step === 1 && batch && progress >= batch.time) continue;
        if (step >= 2 && (step !== 2 || progress >= hatchAt) && south && kind !== 'large') continue;
        if (step >= 5 || (step === 4 && kind === 'large' && progress >= largePickupAt)) continue;
        if (yours && highlighted) {
          zone(ctx, point, kind === 'large' ? 13 : 8.5, { color: '#fff4b0', fill: '#f4cf815e', weight: 2 });
        }
        ctx.save();
        ctx.globalAlpha *= step === 0 || highlighted ? 1 : .42;
        if (step === 1 && batch) {
          const color = groupColors[batch.index];
          if (batch !== plan.current && !yours) ctx.globalAlpha *= .56;
          zone(ctx, point, 6.4, { color, weight: 1.8 });
        } else if (step === 1 && unassignedSmall) {
          zone(ctx, point, 6.4, { color: '#b3bed2', weight: 1.3, dashed: true });
        }
        egg(ctx, image, point, {
          kind,
          radius: kind === 'large' ? 8 : kind === 'clutch' ? 6.5 : 4.2,
          estimated: kind === 'large'
        });
        if (kind === 'large' && highlighted) {
          const name = south ? '3 号 · 坦克取' : step === 1 ? `${pickupTime()} 再搬` : '远端大蛋';
          label(ctx, name, [x, Math.max(43, y - 18)], { color: purple, size: 10, boxed: true });
        }
        ctx.restore();
      }
    }
  }

  function preparePath(waypoints) {
    const points = [waypoints[0]];
    for (let index = 1; index < waypoints.length - 1; index++) {
      const [before, corner, after] = waypoints.slice(index - 1, index + 2);
      const incoming = distanceBetween(corner, before);
      const outgoing = distanceBetween(corner, after);
      const trim = Math.min(9, .28 * incoming, .28 * outgoing);
      if (!trim) continue;
      const enter = mix(corner, before, trim / incoming);
      const exit = mix(corner, after, trim / outgoing);
      points.push(enter);
      for (let sample = 1; sample <= 6; sample++) {
        const t = sample / 6;
        points.push(mix(mix(enter, corner, t), mix(corner, exit, t), t));
      }
    }
    if (waypoints.length > 1) points.push(waypoints.at(-1));
    const lengths = points.slice(1).map((point, index) => distanceBetween(points[index], point));
    return { points, lengths, total: lengths.reduce((sum, length) => sum + length, 0) };
  }

  const roomRoutes = new Map(rooms.map(room => [room, new Map()]));
  function roomPath(room, waypoints) {
    const paths = roomRoutes.get(room);
    const key = waypoints.join(';');
    if (!paths.has(key)) paths.set(key, preparePath(waypoints.map(point => worldPoint(room, point))));
    return paths.get(key);
  }

  function traveledPath(path, progress) {
    const { points, lengths, total } = Array.isArray(path) ? preparePath(path) : path;
    const t = clamp(progress);
    if (t === 0) return [points[0]];
    if (t === 1) return points;
    let remaining = t * t * (3 - 2 * t) * total;
    for (let index = 0; index < lengths.length; index++) {
      const length = lengths[index];
      if (length > 0 && remaining <= length) {
        const current = mix(points[index], points[index + 1], remaining / length);
        return [...points.slice(0, index + 1), current];
      }
      remaining -= length;
    }
    return points;
  }

  function drawRoomArt(ctx, room, images, x, y, w, h) {
    const image = images['p2-' + room.side];
    const unit = image.naturalWidth / artWidth;
    ctx.drawImage(image, room.cropX * unit, 0, roomWidth * unit, image.naturalHeight, x, y, w, h);
  }

  function paintBackdrop(ctx, _step, images) {
    ctx.fillStyle = '#0d1420';
    ctx.fillRect(0, 0, width, height);
    for (const room of rooms) {
      const outer = room.sign < 0 ? innerEdge + roomWidth : innerEdge;
      const [x, y] = project(room, [outer, centerY + roomHeight / 2]);
      const w = roomWidth * scale;
      const h = roomHeight * scale;
      drawRoomArt(ctx, room, images, x, y, w, h);
      ctx.fillStyle = '#0f182c38';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#35475c';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + .5, y + .5, w - 1, h - 1);
      label(ctx, room.label, [x + w / 2, y + 16], { color: room.color, size: 10, boxed: true });
    }
  }

  function paintCorridorBackdrop(ctx, step, images) {
    ctx.fillStyle = '#0d1420';
    ctx.fillRect(0, 0, corridorWidth, corridorHeight);
    ctx.save();
    ctx.translate(-corridorCrop, 0);
    paintBackdrop(ctx, step, images);
    ctx.restore();
  }

  function paintPlayer(ctx, images, point, room, selection, kind, name, role = 'melee') {
    const image = images[roleIcons[selection?.role || role]];
    actor(ctx, image, point, {
      color: selection ? '#ffeb91' : room.color,
      radius: 9,
      name: selection?.name ?? name,
      egg: kind,
      eggImage: images['replay-egg']
    });
  }

  function paintRoute(ctx, room, images, points, progress, { selection, kind, name, carrying, role } = {}) {
    const route = roomPath(room, points);
    const visited = traveledPath(route, progress);
    trail(ctx, route.points, {
      color: kind === 'large' ? purple : room.color,
      alpha: selection ? 1 : .75,
      weight: selection ? 2.4 : 1.6,
      dashed: true,
      arrow: true
    });
    trail(ctx, visited, { color: selection ? '#ffeb91' : playerTrail, weight: 2.4, alpha: .86 });
    const point = visited.at(-1);
    paintPlayer(ctx, images, point, room, selection, carrying ? kind : undefined, name, role);
    return point;
  }

  function paintCauldron(ctx, room, active = false, progress = 0) {
    const [x, y] = project(room, room.cauldron);
    const hot = progress >= deliveryAt;
    zone(ctx, [x, y], hot ? 21 : 17, {
      color: hot ? '#fff0a6' : gold, fill: hot ? '#a8924c84' : '#cf9f4436', weight: active ? 2.3 : 1.5
    });
    zone(ctx, [x, y], 11, { color: '#ffde9a86', dashed: true, weight: 1 });
    label(ctx, hot ? '已交蛋' : '交蛋池', [x, y + 27], { color: gold, size: 10, boxed: true });
  }

  function paintFirstSmallGroup(ctx, room, images, step, progress, selection, plan) {
    const spots = eggs[room.side];
    const picking = step === 1;
    const currentOrder = plan.current?.order ?? plan.count;
    const doorwayX = 9800;
    const laneDirection = .9;
    const laneHeight = ([x, y]) => y + Math.abs(x) * laneDirection;
    const ordered = [...spots.northSmall].sort((a, b) => laneHeight(a) - laneHeight(b));
    spots.northSmall.forEach((start, index) => {
      const batch = plan.byEgg.get(index + 1);
      if (!batch) return;
      const selected = selection?.upper === String(index + 1);
      const lane = ordered.indexOf(start) - (ordered.length - 1) / 2;
      const color = selected ? '#ffeb91' : groupColors[batch.index];
      const approachX = Math.abs(start[0]) + 530;
      const approach = [approachX, laneHeight(start) - approachX * laneDirection];
      // The paths stay parallel to the doorway and retain their lateral order towards the pot.
      const doorway = [doorwayX, laneHeight(start) - doorwayX * laneDirection];
      const hallway = [10600, 156800 + lane * 310];
      const stackPoint = [room.cauldron[0], room.cauldron[1] + lane * 170];
      const position = picking
        ? clamp((progress - batch.time + .15) / .15)
        : clamp((progress - batch.order * .075) / .77);
      const points = picking ? [approach, start] : [start, doorway, hallway, stackPoint];
      const route = points.map(point => worldPoint(room, point));
      const visited = traveledPath(route, position);
      const moving = !picking || batch.order === currentOrder || batch.order === currentOrder - 1;
      if (moving || selected) {
        trail(ctx, route, { color, alpha: selected ? 1 : .6, weight: selected ? 2.4 : 1.55, dashed: true, arrow: true });
      }
      if (picking && batch.order > currentOrder && !selected) return;
      const carrying = picking ? progress >= batch.time : progress < deliveryAt;
      const actorPoint = visited.at(-1);
      if (selected) paintPlayer(ctx, images, actorPoint, room, selection, carrying ? 'small' : undefined);
      else if (carrying) egg(ctx, images['replay-egg'], actorPoint, { radius: 4.5, number: index + 1 });
      else if (picking && moving) zone(ctx, actorPoint, 4, { color, fill: '#1b2a39', weight: 1.8 });
    });
    if (!picking || !plan.current) return;
    const color = groupColors[plan.current.index];
    const defaultBatch = eggPickupGroups[room.side][plan.current.index];
    const expanded = plan.current.eggs.some(number => !defaultBatch.includes(number));
    const callouts = plan.current.eggs.map(number => {
      const point = worldPoint(room, spots.northSmall[number - 1]);
      const [dx, dy] = pickupLabels[room.side][number - 1];
      const [x, y] = expandedPickupLabels[room.side][number - 1];
      const callout = expanded ? [x + corridorCrop, y] : [point[0] + dx, point[1] + dy];
      return { number, point, callout };
    });
    for (const { point, callout } of callouts) {
      trail(ctx, [point, callout], { color, weight: 1.2 });
    }
    for (const { number, callout } of callouts) {
      label(ctx, `${number} 号`, callout, { color, size: 11, boxed: true });
    }
  }

  function paintHealer(ctx, room, images, point, members, cue, { selection, station, carrying } = {}) {
    const color = colors[members[0]?.playerClass] || room.color;
    const selected = members.some(member => member.name === selection?.name);
    if (station || selected) {
      zone(ctx, point, 12.5, { color: selected ? '#ffeb91' : color, dashed: station, weight: 1.5 });
    }
    actor(ctx, images[roleIcons.healer], point, {
      color,
      radius: 8.5,
      egg: carrying ? 'large' : undefined,
      eggImage: images['replay-egg']
    });
    const direction = station ? -room.sign : room.sign;
    const [x, y] = point;
    const center = x + direction * 49;
    trail(ctx, [[x + direction * 12, y], [x + direction * 21, y]], { color, alpha: .85, weight: 1.3 });
    label(ctx, cue, [center, y], { color: station ? '#b9f5dc' : '#e8d7ff', size: 9.5, boxed: true });
    if (!members.length) label(ctx, '待分配', [center, y + 14], { color, size: 11 });
    members.forEach((member, index) => {
      label(ctx, member.name, [center, y + 14 + index * 12], { color: colors[member.playerClass] || color, size: 11 });
    });
  }

  function paintHealerRoute(ctx, room, images, path, progress, members, cue, options) {
    const route = path.map(point => worldPoint(room, point));
    const visited = traveledPath(route, progress);
    const color = colors[members[0]?.playerClass] || room.color;
    trail(ctx, route, { color, weight: 2, alpha: .85, dashed: true, arrow: true });
    trail(ctx, visited, { color, weight: 2.5, alpha: .92 });
    paintHealer(ctx, room, images, visited.at(-1), members, cue, options);
  }

  function paintHandoff(ctx, room, images, step, progress, selection, escortHealers, plan) {
    const spots = eggs[room.side];
    const { escort, returnRoute } = healerPlan[room.side];
    if (step === 3) {
      paintFirstSmallGroup(ctx, room, images, step, progress, selection, plan);
      paintHealerRoute(ctx, room, images, escort, clamp(progress / deliveryAt), escortHealers, '护送回锅', { selection });
      return;
    }
    const pickingLarge = step === 4;
    const pickup = progress >= largePickupAt;
    const tank = selection?.role === 'tank' && selection.lower === 'large' && selection.upper !== 'large' ? selection : undefined;
    const tankPath = pickingLarge
      ? [tankPickupStaging, spots.large[1]]
      : [spots.large[1], ...southToCauldron, [room.cauldron[0], room.cauldron[1] - 620]];
    const position = clamp(progress / (pickingLarge ? largePickupAt : deliveryAt));
    const carrying = pickingLarge ? pickup : progress < deliveryAt;
    const tankPoint = paintRoute(ctx, room, images, tankPath, position, {
      selection: tank, kind: 'large', name: pickingLarge ? '坦克 · 近端大蛋' : '坦克 · 带幼体回锅', role: 'tank', carrying
    });
    paintLarvaeByTank(ctx, room, images, tankPoint);
    const healerPath = pickingLarge ? returnRoute : [spots.large[0], ...northToCauldron, [room.cauldron[0], room.cauldron[1] + 620]];
    const cue = pickingLarge ? (pickup ? '已取远端大蛋' : `折返 · ${pickupTime()} 取蛋`) : '回锅交大蛋';
    paintHealerRoute(ctx, room, images, healerPath, position, escortHealers, cue, { selection, carrying });
  }

  const tankPickupStaging = [7260, 148220];

  function paintLarvaeByTank(ctx, room, images, [x, y]) {
    for (const offset of [-6, 7]) {
      actor(ctx, images['replay-add'], [x + room.sign * 14, y + offset], { color: larvaColor, radius: 6 });
    }
  }

  function paintHatching(ctx, room, images, progress, member) {
    const spots = eggs[room.side];
    const starts = [spots.wallSmall, spots.waterSmall];
    const tank = member?.role === 'tank' ? member : undefined;
    const route = [[7900, 149300], tankPickupStaging].map(spot => worldPoint(room, spot));
    const lead = traveledPath(route, clamp((progress - hatchAt) / (1 - hatchAt)));
    trail(ctx, route, { color: '#111a2a', dashed: true, weight: 5.2 });
    trail(ctx, route, { color: larvaColor, dashed: true, arrow: true, weight: 2, alpha: .8 });
    trail(ctx, lead, { color: larvaColor, weight: 2.5 });
    if (progress >= hatchAt) {
      const hatchFlash = clamp((progress - hatchAt) / .14);
      starts.forEach((start, index) => {
        const point = worldPoint(room, start);
        if (hatchFlash < 1) {
          ctx.save();
          ctx.globalAlpha *= 1 - hatchFlash;
          zone(ctx, point, 7 + hatchFlash * 11, { color: larvaColor, fill: '#a4e07b67', weight: 2 });
          ctx.restore();
        }
        const ally = [lead.at(-1)[0] + room.sign * 14, lead.at(-1)[1] + (index === 0 ? -6 : 7)];
        const traveled = traveledPath([point, ally], clamp((progress - .56) / .44));
        actor(ctx, images['replay-add'], traveled.at(-1), { color: larvaColor, radius: 7.2 });
      });
    }
    paintPlayer(ctx, images, lead.at(-1), room, tank, undefined, progress < hatchAt ? '坦克等孵化' : '坦克接两只幼体', 'tank');
  }

  function paintPickupStatus(ctx, room, progress, member, x, plan) {
    const done = batch => batch.eggs.length > 0 && progress >= batch.time;
    const picked = plan.batches.filter(done).reduce((total, batch) => total + batch.eggs.length, 0);
    const total = plan.byEgg.size;
    const unassigned = eggs[room.side].northSmall.length - total;
    const status = plan.current ? `第 ${plan.current.index + 1} 批拾取`
      : plan.count === 3 ? '三批均已拾取' : plan.count ? '小蛋已拾取' : '暂无拾取分工';
    const count = `${picked}/${total}${unassigned ? ` · ${unassigned} 颗待分配` : ''}`;
    label(ctx, `${status} · ${count}`, [x, height + 19], { color: room.color, size: unassigned ? 13 : 15 });
    for (const batch of plan.batches) {
      const { eggs, index } = batch;
      const chipX = x + (index - 1) * 70;
      const color = groupColors[index];
      const active = batch === plan.current;
      const assigned = eggs.includes(Number(member?.upper));
      ctx.beginPath();
      ctx.roundRect(chipX - 32, height + 31, 64, 36, 5);
      ctx.fillStyle = active ? color + '29' : '#142130';
      ctx.fill();
      ctx.strokeStyle = active || assigned ? color : '#34445c';
      ctx.lineWidth = active || assigned ? 1.6 : 1;
      ctx.stroke();
      label(ctx, `${index + 1} 批${done(batch) ? ' ✓' : ''}`, [chipX, height + 39], { color, size: 11 });
      const numbers = [...eggs].sort((a, b) => a - b);
      if (numbers.length > 4) {
        label(ctx, numbers.slice(0, 4).join(' · '), [chipX, height + 51], { color: '#eaf1fa', size: 10 });
        label(ctx, numbers.slice(4).join(' · '), [chipX, height + 61], { color: '#eaf1fa', size: 10 });
      } else {
        label(ctx, numbers.join(' · ') || '空批', [chipX, height + 55], { color: '#b9c8db', size: 11 });
      }
    }
  }

  function paintCorridorSideStatus(ctx, room, progress, member, plan) {
    const [x] = project(room, [innerEdge + roomWidth / 2, centerY]);
    ctx.beginPath();
    ctx.roundRect(x - 112, height + 4, 224, 67, 6);
    ctx.fillStyle = '#101b29';
    ctx.fill();
    ctx.strokeStyle = '#34445c';
    ctx.lineWidth = 1;
    ctx.stroke();
    paintPickupStatus(ctx, room, progress, member, x, plan);
  }

  function paintCorridorStatus(ctx, step, progress) {
    const statuses = [
      ['左右分路', '跟本侧坦克进通道 1'],
      null,
      [progress < hatchAt ? '打破两颗小蛋' : '坦克接两只幼体', '两只跟上再取近端'],
      [progress < deliveryAt ? '按原队列步行回锅' : '小蛋已交', '保持间距，禁位移和加速'],
      [`${pickupTime()} 取大蛋`, progress < largePickupAt ? '治疗取远端 · 坦克取近端' : '坦克带近端大蛋和幼体回锅'],
      ['4:28 同步交大蛋', progress < deliveryAt ? '治疗和坦克到齐后听口令' : '两侧已交 · 下一步一断'],
      ['两只首断后带怪过门', '本侧门前集合 · 回主台准备二断']
    ];
    const [status, cue] = statuses[step];
    const color = step === 2 ? larvaColor : step === 4 || step === 5 ? purple : '#d5e6fa';
    label(ctx, status, [width / 2, height + 26], { color, size: 13, boxed: true });
    label(ctx, cue, [width / 2, height + 49], { color: '#bacbe3', size: 11 });
  }

  function paintLanes(ctx, step, progress, _mode, images, _basePainted, selection, healers, pickupGroups, eggOwners) {
    ctx.save();
    ctx.translate(-corridorCrop, 0);
    for (const room of rooms) {
      const groups = pickupGroups?.(room.side) ?? eggPickupGroups[room.side];
      const assigned = eggOwners ? groups.map(batch => batch.filter(number => eggOwners(room.side, 1, String(number)).length)) : groups;
      const plan = pickupPlan(assigned, progress);
      const heal = healers?.(room.side) ?? { doorway: [], escort: [] };
      const ownSide = selection?.side === room.side;
      const member = ownSide ? selection : undefined;
      ctx.save();
      if (selection?.side && !ownSide) ctx.globalAlpha *= .48;
      if (step === 0) {
        const route = roomPath(room, entry);
        const visited = traveledPath(route, progress);
        const [sx, sy] = route.points[0];
        const [tx, ty] = project(room, entry[2]);
        const [ex, ey] = route.points.at(-1);
        trail(ctx, route.points, { color: room.color, dashed: true, arrow: true, alpha: .72 });
        trail(ctx, visited, { color: playerTrail, weight: 2.4, alpha: .86 });
        zone(ctx, route.points[0], 9, { color: room.color, fill: '#142338eb', weight: 1.7 });
        label(ctx, '楼梯', [sx, sy + 19], { color: room.color, boxed: true });
        label(ctx, room.turn, [tx - room.sign * 35, ty + 17], { color: room.color, boxed: true });
        label(ctx, '进通道', [ex + room.sign * 34, ey + 19], { color: room.color, boxed: true });
        paintPlayer(ctx, images, visited.at(-1), room, member);
      }
      paintEggs(ctx, images['replay-egg'], room, step, progress, member, plan);
      if (step > 0) paintCauldron(ctx, room, step === 3 || step === 5, step === 3 || step === 5 ? progress : 0);
      if (step === 1) paintFirstSmallGroup(ctx, room, images, step, progress, member, plan);
      if (step === 2) {
        paintHatching(ctx, room, images, progress, member);
        const point = worldPoint(room, healerPlan[room.side].escort.at(-1));
        paintHealer(ctx, room, images, point, heal.escort, '准备折返', { selection: member });
      }
      if (step >= 3 && step <= 5) paintHandoff(ctx, room, images, step, progress, member, heal.escort, plan);
      if (step === 1 || step === 3) {
        const point = worldPoint(room, healerPlan[room.side].doorway);
        paintHealer(ctx, room, images, point, heal.doorway, '门口接应', { selection: member, station: true });
      }
      if (step === 6) {
        const point = project(room, portal);
        zone(ctx, point, 12, { color: purple, fill: '#9572eb71', weight: 2 });
        label(ctx, '本侧传送门', [point[0], point[1] + 30], { color: purple, boxed: true, size: 10 });
        const route = roomPath(room, [[room.firstCry[0] + 550, room.firstCry[1]], portal]);
        const visited = traveledPath(route, progress);
        trail(ctx, route.points, { color: purple, dashed: true, arrow: true, weight: 2 });
        const follower = traveledPath(route, clamp(progress - .13)).at(-1);
        for (const offset of [-13, 13]) {
          actor(ctx, images['replay-kick'], [follower[0] + room.sign * 7, follower[1] + offset], { color: gold, radius: 7 });
        }
        paintPlayer(ctx, images, visited.at(-1), room, member?.role === 'tank' ? member : undefined, undefined, '坦克 / 两只厄鳞', 'tank');
      }
      ctx.restore();
      if (step === 1) paintCorridorSideStatus(ctx, room, progress, member, plan);
    }
    if (step !== 1) paintCorridorStatus(ctx, step, progress);
    ctx.restore();
  }

  const fangsRoles = ['ranged', 'healer', 'ranged', 'melee', 'melee', 'melee'];
  const cutAt = .86;
  const fangLeadAt = .42;
  const guardAccent = '#ffc777';
  const panelWidth = 282;
  const singleFangWidth = panelWidth + 16;
  const panelTop = 29;
  const panelHeight = 225;
  const behindTank = (room, [x, y]) => [x + 12 * room.sign, y + 7];
  const fangMeleeOffsets = [[11, -15], [19, -2], [12, 12]];
  const closeToTank = (room, [x, y], index) => {
    const [dx, dy] = fangMeleeOffsets[index];
    return [x - room.sign * dx, y + dy];
  };
  const fangTankRoute = room => roomPath(room, [room.guardHold, [8100, 161900], room.guardEggs]);
  const fangViewOffset = side => side === 'east' ? width - singleFangWidth : 0;
  const fangRooms = side => side ? rooms.filter(room => room.side === side) : rooms;

  function fangPanel(room) {
    const x = room.sign < 0 ? 8 : width - panelWidth - 8;
    const [cx, cy] = project(room, [8070, 161760]);
    return {
      x,
      dx: x + panelWidth / 2 - cx * fangRoomZoom,
      dy: panelTop + panelHeight / 2 - cy * fangRoomZoom
    };
  }

  function withFangRoom(ctx, room, draw) {
    const { x, dx, dy } = fangPanel(room);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, panelTop, panelWidth, panelHeight);
    ctx.clip();
    ctx.translate(dx, dy);
    ctx.scale(fangRoomZoom, fangRoomZoom);
    draw();
    ctx.restore();
  }

  function paintFangsBackdrop(ctx, _step, images, side) {
    const viewWidth = side ? singleFangWidth : width;
    ctx.fillStyle = '#0d1420';
    ctx.fillRect(0, 0, viewWidth, fangsHeight);
    ctx.save();
    ctx.imageSmoothingQuality = 'high';
    ctx.translate(-fangViewOffset(side), 0);
    for (const room of fangRooms(side)) {
      const { x } = fangPanel(room);
      withFangRoom(ctx, room, () => {
        const [left, top] = project(room, [room.sign < 0 ? innerEdge + roomWidth : innerEdge, centerY + roomHeight / 2]);
        drawRoomArt(ctx, room, images, left, top, roomWidth * scale, roomHeight * scale);
      });
      ctx.fillStyle = '#0a142639';
      ctx.fillRect(x, panelTop, panelWidth, panelHeight);
      ctx.strokeStyle = '#35475c';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + .5, panelTop + .5, panelWidth - 1, panelHeight - 1);
      label(ctx, room.label, [x + panelWidth / 2, 15], { color: room.color, size: 10, boxed: true });
    }
    ctx.restore();
  }

  function paintFangsStatus(ctx, step, progress, broken, center) {
    const cue = broken ? '六线已断 · 击杀守卫再取蛋'
      : step === 0 ? progress < fangLeadAt ? '门内接怪 · 等引毒牙倒数'
        : progress < fangLeadAt + .44 ? '顺金线带怪 · 在蓝色标记处停' : '坦克已到位 · 守卫跟在身后'
      : step === 1 ? '两边预拉 · 差一步先别断' : '进同一个罩 · 听口令一起断';
    label(ctx, cue, [center, 269], { color: '#d9e9ff', size: 10, boxed: true });
  }

  function fangDestinationLabel(ctx, room, [x, y]) {
    const { x: left, dx } = fangPanel(room);
    const labelX = Math.max((left + 43 - dx) / fangRoomZoom,
      Math.min((left + panelWidth - 43 - dx) / fangRoomZoom, x - 28 * room.sign));
    const labelY = y + 28;
    const color = '#b6e6ff';
    trail(ctx, [[x, y + 6.5], [labelX, labelY - 7]], { color, weight: 1.25 });
    label(ctx, '坦克停这里', [labelX, labelY], { color, size: 9, boxed: true });
  }

  function paintFangRoom(ctx, room, step, progress, images, member, broken) {
    const [x, y] = room.breakSpot;
    const shield = project(room, room.breakSpot);
    // Door, egg pile and dome are schematic landmarks aligned to the rehearsal map.
    const tankRoute = fangTankRoute(room);
    const tankStop = tankRoute.points.at(-1);
    const moveGuard = step === 0 ? clamp((progress - fangLeadAt) / .44) : 1;
    const traveled = traveledPath(tankRoute, moveGuard);
    const tankPoint = traveled.at(-1);
    const guardPoint = behindTank(room, tankPoint);
    const tankSelected = member?.role === 'tank';
    ctx.save();
    if (step === 0) ctx.globalAlpha *= .58;
    for (const position of eggs[room.side].northSmall) {
      egg(ctx, images['replay-egg'], worldPoint(room, position), { radius: 4.8 });
    }
    egg(ctx, images['replay-egg'], worldPoint(room, eggs[room.side].large[0]), { kind: 'large', radius: 6.3 });
    ctx.restore();
    if (step === 0) {
      trail(ctx, tankRoute.points, { color: '#09101def', weight: 4.4 });
      trail(ctx, tankRoute.points, { color: guardAccent, dashed: true, weight: 1.8 });
      trail(ctx, traveled, { color: '#ffe5a8', weight: 2.05 });
      const arrow = [.73, .84].map(at => traveledPath(tankRoute, at).at(-1));
      trail(ctx, arrow, { color: '#ffe5a8', weight: 1.8, arrow: true });
      if (moveGuard < 1) zone(ctx, tankStop, 4.1, { color: '#b6e6ff', fill: '#101a2c', weight: 1.85 });
    }
    if (step === 2) {
      const glow = ctx.createRadialGradient(shield[0], shield[1], 1, shield[0], shield[1], 26);
      glow.addColorStop(0, broken ? '#f6ffa878' : '#79eaa358');
      glow.addColorStop(.8, broken ? '#5fb48586' : '#34785070');
      glow.addColorStop(1, '#75e88d92');
      zone(ctx, shield, 26, { color: '#93edb6', fill: glow, weight: broken ? 2.6 : 1.8 });
      zone(ctx, shield, 21, { color: '#a9dfd8c9', dashed: true, weight: 1 });
      label(ctx, '③ DK 罩 + 团减', [shield[0], shield[1] - 34], { color: '#b2f5cb', size: 10, boxed: true });
    }
    actor(ctx, images[roleIcons.tank], tankPoint, { color: tankSelected ? '#ffeb91' : room.color, radius: 5.8 });
    actor(ctx, images['replay-add'], guardPoint, { color: '#ffa88e', radius: 6 });
    if (step === 0) {
      fangDestinationLabel(ctx, room, tankStop);
      return;
    }

    const links = fangsRoles.map((role, index) => {
      const melee = index >= 3;
      const offset = (index % 3 - 1) * 440;
      const direction = melee ? -1 : 1;
      const anchor = melee ? closeToTank(room, tankStop, index - 3)
        : project(room, [x + 2070 + offset * .15, y - 1560 + offset]);
      const waiting = project(room, [x + direction * 940, y - direction * 400 + offset]);
      const inside = project(room, [x + direction * 430, y - direction * 190 + offset]);
      return { role, anchor, waiting, inside };
    });
    const active = links.findIndex(({ role }) => role === member?.role);
    links.forEach(({ role, anchor, waiting, inside }, index) => {
      const route = step === 2 ? [waiting, inside] : [anchor, waiting];
      const move = step === 2 ? clamp((progress - .34) / (cutAt - .34)) : progress;
      const point = traveledPath(route, move).at(-1);
      const color = role === 'melee' ? '#f8d18b' : '#88dce7';
      if (!broken) {
        zone(ctx, anchor, 3, { color: fangColor, fill: '#825282ca', weight: 1 });
        trail(ctx, [anchor, point], { color: '#16101f', weight: 3.3 });
        trail(ctx, [anchor, point], { color: fangColor, dashed: true, weight: 1.65 });
      }
      if (step === 2 && !broken) trail(ctx, route, { color, arrow: true, alpha: .68, dashed: true, weight: 1.2 });
      actor(ctx, images[roleIcons[role]], point, { color: index === active ? '#ffeb91' : color, radius: index === active ? 7 : 5.5 });
    });
    label(ctx, '厄鳞守卫', [guardPoint[0] + room.sign * 8, guardPoint[1] - 20], { color: '#ffb9a7', boxed: true, size: 9 });
    label(ctx, '近战侧', project(room, [x - 1740, y + 1880]), { color: '#f8d18b', boxed: true, size: 9 });
    label(ctx, '远程／治疗侧', project(room, [x + 1850, y - 2760]), { color: '#88dce7', boxed: true, size: 9 });
  }

  function paintFangs(ctx, step, progress, images, selection, side) {
    const broken = step === 2 && progress >= cutAt;
    const focus = step === 0 && selection?.role !== 'tank' ? null : selection;
    ctx.save();
    ctx.translate(-fangViewOffset(side), 0);
    for (const room of fangRooms(side)) {
      const ownSide = focus?.side === room.side;
      const member = ownSide ? focus : undefined;
      ctx.save();
      if (!side && focus?.side && !ownSide) ctx.globalAlpha *= .75;
      withFangRoom(ctx, room, () => paintFangRoom(ctx, room, step, progress, images, member, broken));
      ctx.restore();
    }
    const center = side ? fangViewOffset(side) + singleFangWidth / 2 : width / 2;
    paintFangsStatus(ctx, step, progress, broken, center);
    ctx.restore();
  }

  function paintCast(ctx, point, progress, color, text) {
    const [x, y] = point;
    const interrupted = progress >= .86;
    zone(ctx, point, 15 + 6 * progress, { color: color + 'a5', fill: color + '1f', dashed: !interrupted });
    if (interrupted) {
      label(ctx, '已打断', [x, y + 25], { color: '#92e7c8', size: 9, boxed: true });
      return;
    }
    ctx.fillStyle = '#0e1723';
    ctx.fillRect(x - 20, y + 17, 40, 5);
    ctx.fillStyle = color;
    ctx.fillRect(x - 19, y + 18, 38 * progress / .86, 3);
    label(ctx, text, [x, y + 29], { color, size: 9 });
  }

  function paintHeart(ctx, images, heart) {
    zone(ctx, heart, 17, { color: '#ff9e92', fill: '#d9617055', dashed: true, weight: 2 });
    actor(ctx, images['replay-boss'], heart, { color: '#ff9e92', radius: 8 });
    label(ctx, '烈毒之心', [heart[0], heart[1] + 28], { color: '#ffb6a5', boxed: true });
  }

  function paintKicksBackdrop(ctx, step, images) {
    if (step !== 2 && step !== 4) {
      paintBackdrop(ctx, step, images);
      return;
    }
    ctx.fillStyle = '#0d1420';
    ctx.fillRect(0, 0, width, height);
    const image = images['replay-arena'];
    ctx.drawImage(image, (width - height) / 2, 0, height, height);
    ctx.fillStyle = '#0d142043';
    ctx.fillRect(0, 0, width, height);
  }

  function paintHeartWave(ctx, round, progress) {
    const center = width / 2;
    const routes = round === 2 ? [[[center + 80, 388], [center + 80, 276]]]
      : [[[102, 344], [center - 56, 344]], [[width - 102, 344], [center + 56, 344]]];
    for (const route of routes) {
      trail(ctx, route, { color: '#c3e982', alpha: .69, weight: 3.4, dashed: true, arrow: true });
      trail(ctx, traveledPath(route, clamp((progress - .08) / .68)), { color: '#e7ffae', alpha: .85, weight: 2.7 });
    }
    label(ctx, round === 2 ? '背后波来向 · 示意' : '左右波来向 · 示意',
      [round === 2 ? center + 80 : center, 401], { color: '#d9f3aa', size: 10, boxed: true });
  }

  function paintHeartKicks(ctx, images, progress, selection, round) {
    const main = ([x, y]) => [width / 2 + x * .038, height / 2 + (centerY - y) * .038];
    const heart = main(heartPosition);
    paintHeart(ctx, images, heart);
    paintHeartWave(ctx, round, progress);
    for (const room of rooms) {
      const west = room.side === 'west';
      const center = west ? [-3247, 155476] : [-3217, 154830];
      const ownSide = selection?.side === room.side;
      const starts = west ? [1250, 2800] : [-2300, -3700];
      const castProgress = clamp((progress - (west ? .05 : .25)) / .7);
      const accent = ownSide ? '#ffeb91' : room.color;
      ctx.save();
      if (selection?.side && !ownSide) ctx.globalAlpha *= .48;
      starts.forEach((offset, index) => {
        const point = main([center[0] + 170 + index * 1580, center[1] + offset]);
        const name = index === 0 ? '小号' : '大号';
        const yours = ownSide && selection.kick === `${index === 0 ? 'small' : 'large'}-${round}`;
        paintCast(ctx, point, castProgress, yours ? accent : room.color, '痛苦哀嚎');
        actor(ctx, images['replay-kick'], point, { color: yours ? accent : room.color, radius: yours ? 12.5 : 10 });
        label(ctx, `${west ? '西侧' : '东侧'} · ${name}`, [point[0], point[1] - 24],
          { color: yours ? accent : room.color, boxed: true });
      });
      ctx.restore();
    }
    label(ctx, round === 2 ? '心脏出现 · 二断 + 躲背后波' : '易伤剩 5 秒 · 三断 + 躲左右波',
      [width / 2, height - 29], { color: '#e7edf8', boxed: true });
  }

  function paintKicks(ctx, step, progress, _mode, images, _basePainted, selection) {
    if (step === 2 || step === 4) {
      paintHeartKicks(ctx, images, progress, selection, step === 2 ? 2 : 3);
      return;
    }
    for (const room of rooms) {
      const ownSide = selection?.side === room.side;
      ctx.save();
      if (selection?.side && !ownSide) ctx.globalAlpha *= .48;
      if (step === 3) {
        const tankPoint = project(room, room.guardHold);
        const point = behindTank(room, tankPoint);
        paintCast(ctx, point, progress, gold, '恶意');
        paintPlayer(ctx, images, tankPoint, room, ownSide && selection?.role === 'tank' ? selection : undefined, undefined, '坦克稳怪', 'tank');
        actor(ctx, images['replay-add'], point, { color: '#ffa88e', radius: 7.4 });
        label(ctx, '厄鳞守卫', [point[0], point[1] - 24], { color: gold, boxed: true });
        label(ctx, '第二次孵化前击杀', [point[0], point[1] + 54], { color: gold, boxed: true, size: 10 });
        ctx.restore();
        continue;
      }
      paintCauldron(ctx, room);
      cryOffsets.forEach((offset, index) => {
        const [x0, y0] = step === 0 ? room.cauldron : room.firstCry;
        const point = project(room, [x0 - (step === 0 ? 850 : 0), y0 + offset]);
        const [x, y] = point;
        const kind = index === 0 ? 'small' : 'large';
        const yours = ownSide && (step === 0
          ? selection.kick?.startsWith(kind + '-')
          : selection.kick === kind + '-' + step);
        const color = yours ? '#ffeb91' : step === 0 ? room.color : step === 1 ? gold : purple;
        if (yours) zone(ctx, point, 14, { color, fill: '#f4cf8142', weight: 2 });
        if (step > 0) {
          const castProgress = clamp((progress - (room.side === 'west' ? .05 : .25)) / .7);
          paintCast(ctx, point, castProgress, color, '痛苦哀嚎');
        }
        actor(ctx, images['replay-kick'], point, { color, radius: 11 });
        const name = index === 0 ? '小号' : '大号';
        label(ctx, yours ? '我的目标 · ' + name : name, [x, y - 24], { color, boxed: true });
      });
      label(ctx, ['认本侧厄鳞 · 每只排三断', '交大蛋后第一断 · 再点门'][step],
        project(room, [9350, 151300]), { color: room.color, boxed: true });
      ctx.restore();
    }
  }

  const overviewWidth = 1200;
  const overviewHeight = 809;
  const northLabelSides = {
    west: { 3: 'left', 5: 'right' },
    east: { 2: 'left', 3: 'right', 4: 'above', 5: 'left-level', 6: 'above', 7: 'right' }
  };

  function overviewGroups(members, getPickupGroups) {
    const roster = Array.from(members);
    return rooms.map(room => {
      const spots = eggs[room.side];
      const batches = getPickupGroups?.(room.side);
      const row = (field, key, label, caption, spot, kind = 'small') => {
        const assigned = field ? roster.filter(unit => unit.side === room.side && unit[field] === key) : [];
        return {
          label, caption, kind, point: worldPoint(room, spot),
          assignedSlot: Boolean(field),
          names: assigned.map(unit => unit.name),
          nameColor: assigned.length === 1 ? replay.colors?.[assigned[0].classKey] : undefined
        };
      };
      return { room, sections: [
        { title: '通道 1 · 小蛋', rows: spots.northSmall.map((spot, i) => {
          const number = i + 1;
          const batch = batches ? batches.findIndex(eggs => eggs.includes(number)) + 1 : 0;
          const caption = `${String(number).padStart(2, '0')} 号${batch ? ` · ${batch}搬` : ''}`;
          return {
            ...row('upper', String(number), `${number} 号小蛋`, caption, spot), batch,
            doorway: eggDoorwayGroup[room.side].includes(number),
            labelSide: northLabelSides[room.side][number]
          };
        }) },
        { title: '通道 2 · 小蛋留地孵化', rows: [
          row('', '', '1 号墙边小蛋', '01 墙边', spots.wallSmall),
          row('', '', '2 号水边小蛋', '02 水边', spots.waterSmall)
        ] },
        { title: '大蛋 · 同侧一起交', rows: [
          row('upper', 'large', '通道 1 远端大蛋', '远端大蛋 · 后拿', spots.large[0], 'large'),
          row('lower', 'large', '通道 2 近端大蛋', '03 近端', spots.large[1], 'large')
        ] }
      ] };
    });
  }

  function overviewText(ctx, text, x, y, { size = 14, color = '#edf4ff', weight = 650,
    align = 'left', maxWidth = overviewWidth } = {}) {
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px "Segoe UI", "Microsoft YaHei", sans-serif`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y, maxWidth);
  }

  function overviewName(names, assignedSlot) {
    if (!assignedSlot) return '留地孵化';
    return !names.length ? '待分配' : names.length > 1 ? '冲突：' + names.join('、') : names[0];
  }

  const overviewPanelWidth = 565;
  const overviewLabelHeight = 40;

  function overviewLayout({ room, sections }) {
    const x = room.side === 'west' ? 24 : 611;
    const roomStart = project(room, [room.sign < 0 ? innerEdge + roomWidth : innerEdge, centerY + roomHeight / 2]);
    const [north, south, large] = sections;
    const panels = [
      overviewCrop(x, 88, 408, roomStart, 3.55, '通道 1', [...north.rows, large.rows[0]]),
      overviewCrop(x, 508, 263, roomStart, 3.65, '通道 2', [...south.rows, large.rows[1]])
    ];
    return { panels, markers: panels.flatMap(panel => panel.markers) };
  }

  function overviewCrop(x, y, h, roomStart, targetZoom, title, rows) {
    const top = y + 42;
    const bottom = y + h;
    const xs = rows.map(row => row.point[0]);
    const ys = rows.map(row => row.point[1]);
    const xmin = Math.min(...xs), xmax = Math.max(...xs), ymin = Math.min(...ys), ymax = Math.max(...ys);
    const zoom = Math.min(targetZoom, (overviewPanelWidth - 95) / (xmax - xmin), (bottom - top - 93) / (ymax - ymin));
    const mapWidth = roomWidth * scale * zoom;
    const mapHeight = roomHeight * scale * zoom;
    const centeredX = x + overviewPanelWidth / 2 - ((xmin + xmax) / 2 - roomStart[0]) * zoom;
    const mapX = Math.max(x + overviewPanelWidth - mapWidth, Math.min(x, centeredX));
    const mapY = top + 26 - (ymin - roomStart[1]) * zoom;
    const markers = rows.map(row => ({
      ...row,
      icon: [mapX + (row.point[0] - roomStart[0]) * zoom, mapY + (row.point[1] - roomStart[1]) * zoom]
    }));
    const icons = markers.map(marker => {
      const nearest = Math.min(...markers.filter(other => other !== marker).map(other => distanceBetween(marker.icon, other.icon)));
      return { ...marker, radius: Math.min(marker.kind === 'large' ? 17 : 13, nearest * .44) };
    });
    const occupied = icons.map(({ icon: [ix, iy], radius }) => ({
      x: ix - radius - 2, y: iy - radius - 2, w: radius * 2 + 4, h: radius * 2 + 4
    }));
    const hits = (a, b) => a.x - 3 < b.x + b.w && b.x - 3 < a.x + a.w && a.y - 3 < b.y + b.h && b.y - 3 < a.y + a.h;
    // Egg centers stay on the map. Only the captions can move to avoid covering other eggs or names.
    const priority = marker => marker.kind === 'large' ? 2 : marker.labelSide ? 1 : 0;
    const positioned = [...icons].sort((a, b) =>
      priority(b) - priority(a) || b.icon[1] - a.icon[1]
    ).map(marker => {
      const [ix, iy] = marker.icon;
      const w = Math.max(65, Math.min(175, Math.max(overviewName(marker.names, marker.assignedSlot).length * 16, marker.caption.length * 10) + 13));
      const onRight = marker.labelSide === 'right';
      const onLeft = marker.labelSide === 'left' || marker.labelSide === 'left-level';
      const above = marker.labelSide === 'above';
      const firstY = above ? iy - marker.radius - overviewLabelHeight - 4
        : onRight || marker.labelSide === 'left-level' ? Math.max(top + 6, iy - overviewLabelHeight / 2)
          : iy + marker.radius + 4;
      let best;
      for (let dy = 0; !best || dy <= best.cost; dy += 7) {
        const labelY = firstY + (above ? -dy : dy);
        if (labelY < top + 5 || labelY + overviewLabelHeight > bottom - 8) break;
        for (let dx = -210; dx <= 210; dx += 10) {
          const left = Math.max(x + 9, Math.min(x + overviewPanelWidth - w - 9, ix + dx - w / 2));
          const rect = { x: left, y: labelY, w, h: overviewLabelHeight };
          const offSide = onRight ? left < ix + marker.radius + 4
            : onLeft && left + w > ix - marker.radius - 4;
          const cost = Math.hypot(left + w / 2 - ix, dy) + dy * .15 + (offSide ? overviewPanelWidth : 0);
          if ((!best || cost < best.cost) && !occupied.some(other => hits(rect, other))) best = { ...rect, cost };
        }
      }
      const label = best ?? { x: ix - w / 2, y: iy + marker.radius + 4, w, h: overviewLabelHeight };
      occupied.push(label);
      return { ...marker, label };
    });
    return { title, x, y, h, top, bottom, mapX, mapY, mapWidth, mapHeight, zoom, markers: positioned };
  }

  function overviewMarkerLabel(ctx, { caption, kind, names, nameColor, assignedSlot, batch, label: { x, y, w, h } }) {
    const tint = kind === 'large' ? purple : groupColors[batch - 1] ?? gold;
    const centerX = x + w / 2;
    ctx.fillStyle = kind === 'large' ? '#231e35f7' : '#101927fa';
    ctx.strokeStyle = kind === 'large' ? '#826ca5' : '#485974';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 5);
    ctx.fill();
    ctx.stroke();
    const center = { align: 'center', maxWidth: w - 11 };
    overviewText(ctx, caption, centerX, y + 10, { ...center, color: tint, size: 12 });
    overviewText(ctx, overviewName(names, assignedSlot), centerX, y + 27, {
      ...center, size: 17, weight: 780, color: names.length === 1 ? nameColor ?? '#edf4ff' : '#ffb697'
    });
  }

  function paintOverviewCrop(ctx, images, room, panel) {
    const { x, y, h, top, mapX, mapY, mapWidth, mapHeight, markers, title } = panel;
    const panelWidth = overviewPanelWidth;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, panelWidth, h, 11);
    ctx.clip();
    ctx.fillStyle = '#121d2d';
    ctx.fillRect(x, y, panelWidth, h);
    drawRoomArt(ctx, room, images, mapX, mapY, mapWidth, mapHeight);
    ctx.fillStyle = '#0b14252e';
    ctx.fillRect(x, top, panelWidth, h - 42);
    ctx.fillStyle = '#101927';
    ctx.fillRect(x, y, panelWidth, 42);
    ctx.fillStyle = room.color;
    ctx.fillRect(x, y, panelWidth, 3);
    ctx.restore();
    ctx.beginPath();
    ctx.roundRect(x + .5, y + .5, panelWidth - 1, h - 1, 11);
    ctx.strokeStyle = '#3a4b63';
    ctx.lineWidth = 1;
    ctx.stroke();

    overviewText(ctx, `${room.label}  /  ${title}`, x + 14, y + 23, { size: 18, color: room.color, weight: 800 });
    if (markers.some(marker => marker.doorway)) {
      overviewText(ctx, `门口组：${eggDoorwayGroup[room.side].join('、')} 号`, x + panelWidth - 64, y + 23,
        { color: '#adbed7', align: 'right', size: 13 });
    }
    overviewText(ctx, `${markers.length} 颗`, x + panelWidth - 14, y + 23, { color: '#9fb4d0', align: 'right' });
    for (const { icon, radius, label, kind, labelSide } of markers) {
      const [ix, iy] = icon;
      const anchorX = Math.max(label.x + 5, Math.min(label.x + label.w - 5, ix));
      let line = [[ix, iy + radius], [anchorX, label.y]];
      if (labelSide === 'right' && label.x > ix + radius) {
        line = [[ix + radius, iy], [label.x, label.y + label.h / 2]];
      } else if (labelSide === 'left-level' && label.x + label.w < ix - radius) {
        line = [[ix - radius, iy], [label.x + label.w, label.y + label.h / 2]];
      } else if (labelSide === 'above' && label.y + label.h < iy - radius) {
        line = [[ix, iy - radius], [anchorX, label.y + label.h]];
      }
      trail(ctx, line, {
        color: kind === 'large' ? purple : gold, alpha: .68, weight: 1.2
      });
    }
    const image = images['replay-egg'];
    for (const marker of markers) overviewMarkerLabel(ctx, marker);
    for (const { icon, radius, kind } of markers) egg(ctx, image, icon, { kind, radius });
  }

  function paintOverview(ctx, images, groups) {
    ctx.fillStyle = '#0d1421';
    ctx.fillRect(0, 0, overviewWidth, overviewHeight);
    ctx.fillStyle = '#e3bd70';
    ctx.fillRect(24, 20, 4, 29);
    overviewText(ctx, 'M8 乌拉特克  /  P2 搬运批次图', 37, 34, { size: 27, weight: 800 });
    overviewText(ctx, '先交通道 1 的小蛋  →  换通道后折返拿远端大蛋  →  同侧两颗大蛋一起交', 22, 58, {
      color: '#acc3e7', size: 14
    });
    for (const group of groups) {
      for (const panel of overviewLayout(group).panels) paintOverviewCrop(ctx, images, group.room, panel);
    }
    overviewText(ctx, '门口组按原批次拾取。小蛋沿用示例位置，大蛋为拾取点估位。', 24, 790,
      { color: '#8fa3bf', size: 12, weight: 500 });
  }

  const fangDetailWidth = 1200;
  const fangDetailHeight = 620;

  function fangDetailLayout() {
    return rooms.map((room, index) => {
      const x = 24 + index * 587, y = 99, w = 565, h = 408, header = 40;
      const focus = project(room, [7900, 161850]);
      const zoom = 4.3;
      const point = ([px, py]) => [x + w / 2 + (px - focus[0]) * zoom, y + (h + header) / 2 + (py - focus[1]) * zoom];
      const left = room.sign < 0 ? innerEdge + roomWidth : innerEdge;
      const map = point(project(room, [left, centerY + roomHeight / 2]));
      const path = fangTankRoute(room).points;
      const stop = path.at(-1);
      const landmarks = [
        { label: '① 门内接怪', at: point(path[0]), offset: [17 * room.sign, 41], color: '#e4ecf9' },
        { label: '② 坦克停点', at: point(stop), offset: [-69 * room.sign, 43], color: '#a1e2ff' },
        { label: '守卫停点', at: point(behindTank(room, stop)), offset: [92 * room.sign, -37], color: '#ffb29d' }
      ];
      return { room, x, y, w, h, header, map, zoom, route: path.map(point), landmarks,
        eggPoints: eggs[room.side].northSmall.map(world => point(worldPoint(room, world))) };
    });
  }

  function paintFangDetail(ctx, images) {
    ctx.fillStyle = '#0d1421';
    ctx.fillRect(0, 0, fangDetailWidth, fangDetailHeight);
    ctx.fillStyle = '#e8bd77';
    ctx.fillRect(24, 21, 4, 42);
    overviewText(ctx, 'P2  第 03 步  /  厄鳞守卫带位', 38, 34, { size: 29, weight: 800 });
    overviewText(ctx, '通道 1 · 左右两侧局部放大', 38, 66, { size: 17, color: '#b1c7e5' });

    for (const { room, x, y, w, h, header, map, zoom, route, landmarks, eggPoints } of fangDetailLayout()) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 10);
      ctx.clip();
      ctx.fillStyle = '#111b29';
      ctx.fillRect(x, y, w, h);
      drawRoomArt(ctx, room, images, ...map, roomWidth * scale * zoom, roomHeight * scale * zoom);
      ctx.fillStyle = '#0b162b43';
      ctx.fillRect(x, y + header, w, h - header);
      ctx.fillStyle = '#152032';
      ctx.fillRect(x, y, w, header);
      ctx.fillStyle = room.color;
      ctx.fillRect(x, y, w, 2);
      overviewText(ctx, room.label, x + 13, y + 21, { size: 18, weight: 780, color: room.color });
      overviewText(ctx, '通道 1 · 蛋堆侧', x + w - 13, y + 21, { size: 13, align: 'right', color: '#b5c5df' });

      for (const point of eggPoints) egg(ctx, images['replay-egg'], point, { radius: 10 });
      trail(ctx, route, { color: '#151b29', weight: 9 });
      trail(ctx, route, { color: guardAccent, weight: 4.5, arrow: true });
      for (const { at, offset, label: title, color } of landmarks) {
        const [px, py] = at;
        const [tx, ty] = [px + offset[0], py + offset[1]];
        const leaderStart = [px, py + (offset[1] < 0 ? -9 : 9)];
        trail(ctx, [leaderStart, [tx, ty]], { color, weight: 1.4 });
        zone(ctx, at, 5.2, { color, fill: '#111c2c', weight: 2.7 });
        label(ctx, title, [tx, ty], { color, size: 16, boxed: true });
      }
      ctx.restore();
      ctx.beginPath();
      ctx.roundRect(x + .5, y + .5, w - 1, h - 1, 10);
      ctx.strokeStyle = '#3d516c';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    overviewText(ctx, '路线', 24, 542, { size: 17, weight: 780, color: guardAccent });
    overviewText(ctx, '门内接怪 → 引毒牙倒数开始带 → 到蛋堆侧停下，守卫留在坦克身后。', 79, 542, { size: 17 });
    overviewText(ctx, '站位', 24, 573, { size: 17, weight: 780, color: '#a1e2ff' });
    overviewText(ctx, '近战贴坦克一起走；远程和治疗留门口侧。图上的小标记中心就是停点。', 79, 573, { size: 17 });
    overviewText(ctx, '站位沿用战术演练示意，不代表实战精确距离。', 24, 602, { size: 13, color: '#94a9c4', weight: 500 });
  }

  window.M8_P2_EGG_OVERVIEW = { width: overviewWidth, height: overviewHeight, images: [...art, 'replay-egg'],
    groups: overviewGroups, layout: overviewLayout, paint: paintOverview };
  window.M8_P2_FANG_DETAIL = { width: fangDetailWidth, height: fangDetailHeight, images: [...art, 'replay-egg'],
    layout: fangDetailLayout, paint: paintFangDetail };

  function painter(paint, images) {
    return { width, height, images: [...art, ...images], ownsBackdrop: true, continuous: true,
      baseKey: () => 0, paintBase: paintBackdrop, paint };
  }

  function fangPainter(side) {
    const paint = (ctx, step, progress, _mode, images, _basePainted, selection) => paintFangs(ctx, step, progress, images, selection, side);
    return { ...painter(paint, ['replay-egg', 'replay-add', ...routeIcons]), width: side ? singleFangWidth : width,
      height: fangsHeight, renderScale: 4, paintBase: (ctx, step, images) => paintFangsBackdrop(ctx, step, images, side) };
  }

  window.M8_P2_MAPS = {
    eggPositions: eggs,
    eggPickupGroups,
    eggDoorwayGroup,
    healerPlan,
    lanes: { ...painter(paintLanes, ['replay-egg', 'replay-add', 'replay-kick', ...routeIcons]),
      width: corridorWidth, height: corridorHeight, paintBase: paintCorridorBackdrop, showsEggPositions: true },
    fangs: { ...fangPainter(), views: { west: fangPainter('west'), east: fangPainter('east') } },
    kicks: { ...painter(paintKicks, ['replay-kick', 'replay-add', 'replay-arena', 'replay-boss', 'role-tank']),
      paintBase: paintKicksBackdrop, baseKey: step => step === 2 || step === 4 ? 2 : 0 }
  };
})();
