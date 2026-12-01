(() => {
  const replay = window.M8_TACTICAL_REPLAY;
  if (!replay) return;
  const { actor, colors, egg, zone, trail, label } = replay;
  const width = 590;
  const height = 470;
  const corridorCrop = 42;
  const corridorWidth = width - corridorCrop * 2;
  const corridorHeight = height + 78;
  const roomWidth = 9700;
  const roomHeight = 19000;
  const gap = 700;
  const artWidth = 12400;
  const innerEdge = 4500;
  const centerY = 155300;
  const scale = (height - 18) / roomHeight;
  const rooms = [
    { side: 'west', sign: -1, label: '西侧 · 左 1/2 队', turn: '右拐', color: '#8de5f5', cropX: 0,
      cauldron: [11181, 155387], guardian: [8749, 156003], firstCry: [8993, 155683], breakSpot: [8000, 162050] },
    { side: 'east', sign: 1, label: '东侧 · 右 3/4 队', turn: '左拐', color: '#f8a7ba', cropX: 2700,
      cauldron: [11201, 155387], guardian: [8802, 155915], firstCry: [7355, 155395], breakSpot: [7900, 162030] }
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
  const defaultHealers = {
    west: {
      doorway: [{ name: '王图图', playerClass: 'Evoker' }],
      escort: [{ name: '青眼白龙', playerClass: 'Shaman' }]
    },
    east: {
      doorway: [{ name: '抹茶星冰乐', playerClass: 'Priest' }],
      escort: [{ name: '敖兔', playerClass: 'Evoker' }]
    }
  };
  const heartPosition = [-3967, 155273];
  const portal = [5350, 155420];
  const clamp = value => Math.max(0, Math.min(1, value));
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

  function traveledPath(points, progress) {
    const lengths = points.slice(1).map(([x, y], index) => Math.hypot(x - points[index][0], y - points[index][1]));
    let remaining = clamp(progress) * lengths.reduce((sum, length) => sum + length, 0);
    for (let index = 0; index < lengths.length; index++) {
      const length = lengths[index];
      if (length > 0 && remaining <= length) {
        const start = points[index];
        const end = points[index + 1];
        const current = start.map((value, axis) => value + (end[axis] - value) * remaining / length);
        return [...points.slice(0, index + 1), current];
      }
      remaining -= length;
    }
    return points;
  }

  function paintBackdrop(ctx, _step, images) {
    ctx.fillStyle = '#0d1420';
    ctx.fillRect(0, 0, width, height);
    for (const room of rooms) {
      const outer = room.sign < 0 ? innerEdge + roomWidth : innerEdge;
      const [x, y] = project(room, [outer, centerY + roomHeight / 2]);
      const w = roomWidth * scale;
      const h = roomHeight * scale;
      const image = images['p2-' + room.side];
      const unit = image.naturalWidth / artWidth;
      ctx.drawImage(image, room.cropX * unit, 0, roomWidth * unit, image.naturalHeight, x, y, w, h);
      ctx.fillStyle = '#0f182c38';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#526783';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + .5, y + .5, w - 1, h - 1);
      label(ctx, room.label, [x + w / 2, y + 17], { color: room.color, size: 12, boxed: true });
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
    const route = points.map(point => worldPoint(room, point));
    const visited = traveledPath(route, progress);
    trail(ctx, route, {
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
    const tank = selection?.lower === 'large' && selection.upper !== 'large' ? selection : undefined;
    const tankPath = pickingLarge
      ? [tankPickupStaging, spots.large[1]]
      : [spots.large[1], ...southToCauldron, [room.cauldron[0], room.cauldron[1] - 620]];
    const position = clamp(progress / (pickingLarge ? largePickupAt : deliveryAt));
    const carrying = pickingLarge ? pickup : progress < deliveryAt;
    const tankPoint = paintRoute(ctx, room, images, tankPath, position, {
      selection: tank, kind: 'large', name: '坦克 · 近端大蛋', role: 'tank', carrying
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
    paintPlayer(ctx, images, lead.at(-1), room, tank, undefined, undefined, 'tank');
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

  function paintCorridorStatus(ctx, room, step, progress, member, plan) {
    const [x] = project(room, [innerEdge + roomWidth / 2, centerY]);
    const statuses = [
      [`楼梯后${room.turn}`, '跟本侧坦克进通道 1'],
      null,
      [progress < hatchAt ? '打破两颗小蛋' : '两颗小蛋原地孵化', '坦克接稳幼体，再取近端'],
      [progress < deliveryAt ? '按原队列步行回锅' : '小蛋已交', '保持间距，禁位移和加速'],
      [`${pickupTime()} 取大蛋`, progress < largePickupAt ? '治疗取远端 · 坦克取近端' : '坦克带近端大蛋和幼体回锅'],
      ['4:28 同步交大蛋', progress < deliveryAt ? '治疗和坦克到齐后听口令' : '两侧已交 · 下一步一断'],
      ['首断确认后点门', '回主台接心脏二断']
    ];
    ctx.beginPath();
    ctx.roundRect(x - 112, height + 4, 224, 67, 6);
    ctx.fillStyle = '#101b29';
    ctx.fill();
    ctx.strokeStyle = '#34445c';
    ctx.lineWidth = 1;
    ctx.stroke();
    if (step === 1) {
      paintPickupStatus(ctx, room, progress, member, x, plan);
      return;
    }
    const [status, cue] = statuses[step];
    const color = step === 2 ? larvaColor : step === 4 || step === 5 ? purple : room.color;
    label(ctx, status, [x, height + 26], { color, size: 17 });
    label(ctx, cue, [x, height + 49], { color: '#eaf1fa', size: 13 });
  }

  function paintLanes(ctx, step, progress, _mode, images, _basePainted, selection, healers, pickupGroups, eggOwners) {
    ctx.save();
    ctx.translate(-corridorCrop, 0);
    for (const room of rooms) {
      const groups = pickupGroups?.(room.side) ?? eggPickupGroups[room.side];
      const assigned = eggOwners ? groups.map(batch => batch.filter(number => eggOwners(room.side, 1, String(number)).length)) : groups;
      const plan = pickupPlan(assigned, progress);
      const heal = healers?.(room.side) ?? defaultHealers[room.side];
      const ownSide = selection?.side === room.side;
      const member = ownSide ? selection : undefined;
      ctx.save();
      if (selection?.side && !ownSide) ctx.globalAlpha *= .48;
      if (step === 0) {
        const route = entry.map(point => project(room, point));
        const visited = traveledPath(route, progress);
        const [sx, sy] = route[0];
        const [tx, ty] = route[2];
        const [ex, ey] = route.at(-1);
        trail(ctx, route, { color: room.color, dashed: true, arrow: true, alpha: .72 });
        trail(ctx, visited, { color: playerTrail, weight: 2.4, alpha: .86 });
        zone(ctx, route[0], 9, { color: room.color, fill: '#142338eb', weight: 1.7 });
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
        label(ctx, '传送门', [point[0] - room.sign * 25, point[1] + 27], { color: purple, boxed: true, size: 10 });
        paintRoute(ctx, room, images, [room.firstCry, [5900, 155510], portal], progress,
          { selection: member, name: '首断后点门' });
      }
      ctx.restore();
      paintCorridorStatus(ctx, room, step, progress, member, plan);
    }
    ctx.restore();
  }

  const fangsRoles = ['ranged', 'healer', 'ranged', 'melee', 'melee', 'melee'];
  const cutAt = .86;

  function paintPoison(ctx, [x, y], tilt, progress) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    const pool = ctx.createRadialGradient(0, 0, 2, 0, 0, 32);
    pool.addColorStop(0, '#b2ed46a8');
    pool.addColorStop(.6, '#529c31a3');
    pool.addColorStop(1, '#254e176e');
    ctx.beginPath();
    ctx.ellipse(0, 0, 31, 15, 0, 0, 2 * Math.PI);
    ctx.fillStyle = pool;
    ctx.fill();
    ctx.strokeStyle = '#a0e268ce';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, 17 + progress * 9, 7 + progress * 5, 0, 0, 2 * Math.PI);
    ctx.strokeStyle = '#d6f89c86';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  function paintFangs(ctx, step, progress, _mode, images, _basePainted, selection) {
    for (const room of rooms) {
      const ownSide = selection?.side === room.side;
      const member = ownSide ? selection : undefined;
      ctx.save();
      if (selection?.side && !ownSide) ctx.globalAlpha *= .48;
      const [x, y] = room.breakSpot;
      const shield = project(room, room.breakSpot);
      const broken = step === 2 && progress >= cutAt;
      const tankRoute = [room.guardian, [9850, 159050], [x + 1400, y + 90]].map(point => project(room, point));
      const tankPoint = traveledPath(tankRoute, step === 0 ? progress : 1).at(-1);
      if (step === 0) trail(ctx, tankRoute, { color: room.color, dashed: true, arrow: true, alpha: .68 });
      const tank = member?.role === 'tank' ? member : undefined;
      paintPlayer(ctx, images, tankPoint, room, tank, undefined, '坦克带守卫');
      for (const position of eggs[room.side].northSmall) {
        egg(ctx, images['replay-egg'], worldPoint(room, position), { radius: 4.2 });
      }
      const links = fangsRoles.map((role, index) => {
        const melee = index >= 3;
        const offset = (index % 3 - 1) * 440;
        const direction = melee ? -1 : 1;
        const anchor = project(room, [x + direction * 2070 + offset * .15, y - direction * 1560 + offset]);
        const waiting = project(room, [x + direction * 940, y - direction * 400 + offset]);
        const inside = project(room, [x + direction * 430, y - direction * 190 + offset]);
        return { role, anchor, waiting, inside };
      });
      if (step === 1) {
        const pool = project(room, [x + 300, y - 1870]);
        paintPoison(ctx, pool, room.sign * .3, progress);
        label(ctx, '避开落点，等统一口令', [pool[0], pool[1] + 24], { color: '#cfef9d', size: 10 });
      }
      if (step === 2) {
        const glow = ctx.createRadialGradient(shield[0], shield[1], 1, shield[0], shield[1], 26);
        glow.addColorStop(0, broken ? '#f6ffa878' : '#79eaa358');
        glow.addColorStop(.8, broken ? '#5fb48586' : '#34785070');
        glow.addColorStop(1, '#75e88d92');
        zone(ctx, shield, 26, { color: '#93edb6', fill: glow, weight: broken ? 2.6 : 1.8 });
        zone(ctx, shield, 21, { color: '#a9dfd8c9', dashed: true, weight: 1 });
        label(ctx, 'DK 罩 + 灵魂链接 / 治疗大招', [shield[0] + room.sign * 5, shield[1] + 68],
          { color: '#a0edba', size: 10, boxed: true });
      }
      const active = links.findIndex(({ role }) => role === member?.role);
      links.forEach(({ role, anchor, waiting, inside }, index) => {
        const route = step === 2 ? [waiting, inside] : [anchor, waiting];
        const move = step === 2 ? clamp((progress - .34) / (cutAt - .34)) : step === 1 ? progress : 0;
        const traveled = traveledPath(route, move);
        const point = traveled.at(-1);
        const color = role === 'melee' ? '#f8d18b' : '#88dce7';
        if (step > 0 && !broken) {
          zone(ctx, anchor, 3, { color: fangColor, fill: '#825282ca', weight: 1 });
          trail(ctx, [anchor, point], { color: fangColor, dashed: true, alpha: .92, weight: 1.35 });
        }
        if (step === 2 && !broken) trail(ctx, route, { color, arrow: true, alpha: .68, dashed: true, weight: 1.2 });
        if (index === active) paintPlayer(ctx, images, point, room, member);
        else actor(ctx, images[roleIcons[role]], point, { color, radius: 5.5 });
      });
      label(ctx, '近战', project(room, [x - 1450, y + 1640]), { color: '#f8d18b', boxed: true, size: 10 });
      label(ctx, '远程与治疗', project(room, [x + 1850, y - 2475]), { color: '#88dce7', boxed: true, size: 10 });
      const instruction = broken ? '六条线已同时断开'
        : ['靠蛋集中 · 近远两边', '拉到再走一步就断', '3:33 一起进罩断六线'][step];
      label(ctx, instruction, project(room, [9350, 155000]), { color: room.color, boxed: true });
      ctx.restore();
    }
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
        const point = project(room, room.guardian);
        paintCast(ctx, point, progress, gold, '恶意');
        actor(ctx, images['replay-add'], point, { color: gold, radius: 11 });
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

  function painter(paint, images) {
    return { width, height, images: [...art, ...images], ownsBackdrop: true, baseKey: () => 0, paintBase: paintBackdrop, paint };
  }

  window.M8_P2_MAPS = {
    eggPositions: eggs,
    eggPickupGroups,
    healerPlan,
    lanes: { ...painter(paintLanes, ['replay-egg', 'replay-add', ...routeIcons]),
      width: corridorWidth, height: corridorHeight, paintBase: paintCorridorBackdrop, showsEggPositions: true },
    fangs: painter(paintFangs, ['replay-egg', ...routeIcons]),
    kicks: { ...painter(paintKicks, ['replay-kick', 'replay-add', 'replay-arena', 'replay-boss']),
      paintBase: paintKicksBackdrop, baseKey: step => step === 2 || step === 4 ? 2 : 0 }
  };
})();
