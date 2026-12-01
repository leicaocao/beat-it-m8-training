(() => {
  const replay = window.M8_TACTICAL_REPLAY;
  if (!replay) return;
  const { actor, egg, zone, trail, label } = replay;
  const width = 590;
  const height = 470;
  const roomWidth = 9700;
  const roomHeight = 19000;
  const gap = 700;
  const artWidth = 12400;
  const innerEdge = 4500;
  const centerY = 155300;
  const scale = (height - 18) / roomHeight;
  const rooms = [
    { side: 'west', sign: -1, label: '西侧 · 左 1/2 队', turn: '右拐', color: '#8de5f5', cropX: 0,
      cauldron: [11181, 155387], guardian: [8749, 156003], firstCry: [8993, 155683] },
    { side: 'east', sign: 1, label: '东侧 · 右 3/4 队', turn: '左拐', color: '#f8a7ba', cropX: 2700,
      cauldron: [11201, 155387], guardian: [8802, 155915], firstCry: [7355, 155395] }
  ];
  const art = rooms.map(({ side }) => 'p2-' + side);
  const gold = '#f4cf81';
  const purple = '#d3b0ff';
  const fangColor = '#f5a3d2';
  const playerTrail = '#cce9ff';
  const fangsActors = [
    { role: 'role-tank', name: '坦克', color: '#92beed', radius: 9.5 },
    { role: 'role-ranged', name: '远程', color: '#7bdcef', radius: 8 },
    { role: 'role-healer', name: '治疗', color: '#80e9b7', radius: 8 }
  ];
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
  // Each pair overlaps at its first Anguished Cry in the sample. Separate the markers around that point for practice.
  const cryOffsets = [-1200, 1280];
  const roleIcons = { tank: 'role-tank', healer: 'role-healer', melee: 'role-melee', ranged: 'role-ranged' };
  const routeIcons = Object.values(roleIcons);
  const northApproach = [[8750, 160800], [8050, 161530]];
  const southApproach = [[10350, 152700], [8500, 149500]];
  const northToCauldron = [[8750, 160800], [9650, 159500], [10900, 156600]];
  const southToCauldron = [[8500, 149500], [10350, 152700], [10900, 154450]];
  const heartPosition = [-3967, 155273];
  const clamp = value => Math.max(0, Math.min(1, value));
  const distanceBetween = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

  function project(room, [distance, y]) {
    return [width / 2 + room.sign * (distance - innerEdge + gap / 2) * scale, height / 2 + (centerY - y) * scale];
  }

  function worldPoint(room, [x, y]) {
    return project(room, [Math.abs(x), y]);
  }

  function assignedPoint(spots, key, south) {
    if (key === 'large') return spots.large[south ? 1 : 0];
    if (!south) return spots.northSmall[Number(key) - 1];
    return key === 'wall' ? spots.wallSmall : key === 'water' ? spots.waterSmall : undefined;
  }

  function paintEggs(ctx, image, room, step, progress, selection) {
    const spots = eggs[room.side];
    const small = spots.northSmall.map(([x, y], index) => [x, y, index + 1]);
    small.push(spots.wallSmall, spots.waterSmall, ...(spots.extraSmall ?? []));
    if (step === 2) {
      for (const [[worldX, worldY], text, offset] of [
        [spots.wallSmall, '1 墙边小蛋', 15], [spots.waterSmall, '2 水边小蛋', -17]
      ]) {
        const [x, y] = project(room, [Math.abs(worldX), worldY]);
        const labelX = x + room.sign * 72;
        const labelY = y + offset;
        trail(ctx, [[x + room.sign * 6, y], [labelX - room.sign * 32, labelY]], { color: gold, alpha: .7, weight: 1.2 });
        label(ctx, text, [labelX, labelY], { color: gold, size: 10, boxed: true });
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
        if (step >= 2 && !south && (kind === 'small' || kind === 'clutch')) continue;
        if (yours && kind === 'small' && highlighted && progress >= .84) continue;
        if (step >= 5 || (step === 4 && kind === 'large' && progress >= .84)) continue;
        if (yours && highlighted) {
          zone(ctx, point, kind === 'large' ? 13 : 8.5, { color: '#fff4b0', fill: '#f4cf815e', weight: 2 });
        }
        ctx.save();
        ctx.globalAlpha *= step === 0 || highlighted ? 1 : .42;
        egg(ctx, image, point, {
          kind,
          radius: kind === 'large' ? 8 : kind === 'clutch' ? 6.5 : 4.6,
          estimated: kind === 'large',
          number: step === 1 ? number : undefined
        });
        if (kind === 'large' && highlighted) {
          label(ctx, step === 2 ? '3 大蛋' : '大蛋', [x, Math.max(11, y - 18)], { color: purple, size: 10, boxed: true });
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

  function traveledPath({ points, lengths, total }, progress) {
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
      ctx.strokeStyle = '#526783';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + .5, y + .5, w - 1, h - 1);
      label(ctx, room.label, [x + w / 2, y + 17], { color: room.color, size: 12, boxed: true });
    }
  }

  function paintPlayer(ctx, images, point, room, selection, kind, name) {
    const image = images[roleIcons[selection?.role] ?? 'role-melee'];
    actor(ctx, image, point, {
      color: selection ? '#ffeb91' : room.color,
      radius: 9,
      name: selection?.name ?? name,
      egg: kind,
      eggImage: images['replay-egg']
    });
  }

  function paintRoute(ctx, room, images, points, progress, { selection, kind, name, carrying } = {}) {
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
    paintPlayer(ctx, images, visited.at(-1), room, selection, carrying ? kind : undefined, name);
  }

  function paintCauldron(ctx, room, active = false, progress = 0) {
    const [x, y] = project(room, room.cauldron);
    const hot = progress >= .88;
    zone(ctx, [x, y], hot ? 21 : 17, {
      color: hot ? '#fff0a6' : gold, fill: hot ? '#a8924c84' : '#cf9f4436', weight: active ? 2.3 : 1.5
    });
    zone(ctx, [x, y], 11, { color: '#ffde9a86', dashed: true, weight: 1 });
    label(ctx, hot ? '已交蛋' : '交蛋池', [x, y + 27], { color: gold, size: 10, boxed: true });
  }

  function paintHandoff(ctx, room, images, step, progress, selection) {
    const spots = eggs[room.side];
    if (step === 3) {
      const personal = selection?.upper && selection.upper !== 'large' && selection.upper !== 'none' ? selection : undefined;
      const start = assignedPoint(spots, personal?.upper, false) ?? spots.northSmall[2];
      paintRoute(ctx, room, images, [start, ...northToCauldron, room.cauldron], progress,
        { selection: personal, kind: 'small', name: '通道 1 小蛋', carrying: progress < .92 });
      return;
    }
    for (const south of [false, true]) {
      const key = selection?.[south ? 'lower' : 'upper'];
      const assigned = assignedPoint(spots, key, south);
      const pickingLarge = step === 4;
      const personal = key === 'large' && !(south && selection.upper === 'large') ? selection : undefined;
      const start = spots.large[south ? 1 : 0];
      const name = south ? '通道 2 大蛋' : '通道 1 大蛋';
      const route = south ? southToCauldron : northToCauldron;
      if (pickingLarge) {
        paintRoute(ctx, room, images, [route[0], start], progress,
          { selection: personal, kind: 'large', name, carrying: progress >= .84 });
        continue;
      }
      const dropSpot = [room.cauldron[0], room.cauldron[1] + (south ? -620 : 620)];
      paintRoute(ctx, room, images, [start, ...route, dropSpot], progress,
        { selection: personal, kind: 'large', name, carrying: progress < .92 });
      if (south) {
        const split = [room.cauldron[0] + 800, 154550];
        const smallAssignment = key !== 'large' ? assigned : undefined;
        paintRoute(ctx, room, images, [smallAssignment ?? spots.wallSmall, ...route.slice(0, 2), split], progress,
          { selection: smallAssignment ? selection : undefined, kind: 'small', name: '通道 2 小蛋', carrying: progress < .92 });
      }
    }
  }

  function paintLanes(ctx, step, progress, _mode, images, _basePainted, selection) {
    for (const room of rooms) {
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
      paintEggs(ctx, images['replay-egg'], room, step, progress, member);
      if (step > 0) paintCauldron(ctx, room, step === 3 || step === 5, step === 3 || step === 5 ? progress : 0);
      if (step === 1 || step === 2) {
        const south = step === 2;
        const key = member?.[south ? 'lower' : 'upper'];
        const point = assignedPoint(eggs[room.side], key, south);
        if (point && key !== 'large') {
          const route = south ? [room.cauldron, ...southApproach] : northApproach;
          paintRoute(ctx, room, images, [...route, point], Math.min(1, progress / .84),
            { selection: member, kind: 'small', carrying: progress >= .84 });
        }
      }
      if (step >= 3 && step <= 5) paintHandoff(ctx, room, images, step, progress, member);
      if (step === 6) {
        const route = [room.firstCry, [5900, 155510], [5350, 155420]];
        paintRoute(ctx, room, images, route, progress, { selection: member, name: '回中场' });
      }
      ctx.restore();
    }
    if (step === 6 && progress >= .68) paintHeart(ctx, images, worldPoint(rooms[0], heartPosition));
  }

  const fangsStart = [[9460, 160680], [9160, 159680], [10040, 159540]];
  const fangsSafe = [[9460, 160680], [9380, 160140], [10260, 159900]];
  const tankPath = [[9460, 160680], [8750, 161430], [7870, 162160], [8880, 161940]];
  const dome = [10300, 158500];
  const fangRoutes = new Map(rooms.map(room => {
    const shield = project(room, dome);
    const tank = preparePath([project(room, fangsStart[0])]);
    const hold = fangsStart.slice(1).map((point, i) => preparePath([project(room, point), project(room, fangsSafe[i + 1])]));
    const enter = fangsSafe.slice(1).map((point, i) =>
      preparePath([project(room, point), [shield[0] - room.sign * (i - .5) * 13, shield[1]]]));
    return [room, [[roomPath(room, tankPath), ...hold], [tank, ...hold], [tank, ...enter]]];
  }));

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
      const shield = project(room, dome);
      const dodging = step === 1 ? progress : step === 2 ? 1 : 0;
      const moveIn = step === 2 ? progress : 0;
      const paths = fangRoutes.get(room)[step];
      const traveled = paths.map((path, index) => traveledPath(path, index === 0 ? progress : step === 2 ? moveIn : dodging));
      const positions = traveled.map(path => path.at(-1));
      if (step === 1) {
        const pool = project(room, [9600, 158730]);
        paintPoison(ctx, pool, room.sign * .3, progress);
        label(ctx, '毒水', [pool[0], pool[1] + 24], { color: '#cfef9d', size: 10 });
      }
      if (step === 2) {
        const glow = ctx.createRadialGradient(shield[0], shield[1], 1, shield[0], shield[1], 25);
        glow.addColorStop(0, '#79eaa358');
        glow.addColorStop(.8, '#34785070');
        glow.addColorStop(1, '#75e88d92');
        zone(ctx, shield, 25, { color: '#93edb6', fill: glow, weight: 1.8 });
        zone(ctx, shield, 21, { color: '#92e9b098', dashed: true, weight: 1 });
        label(ctx, 'DK 罩', [shield[0], shield[1] + 35], { color: '#a0edba', size: 11, boxed: true });
      }
      if (step === 0) {
        trail(ctx, paths[0].points, { color: room.color, dashed: true, arrow: true, alpha: .68 });
      }
      traveled.forEach(path => trail(ctx, path, { color: playerTrail, alpha: .72, weight: 1.8 }));
      const linked = moveIn < .9;
      if (linked) {
        for (const point of positions.slice(1)) {
          trail(ctx, [positions[0], point], { color: fangColor, dashed: true, alpha: .9 });
          zone(ctx, point, 11.5, { color: fangColor, dashed: true, weight: 1.5 });
        }
      }
      fangsActors.forEach(({ role, name, color, radius }, index) => {
        const point = positions[index];
        const labelSpace = positions.every((other, otherIndex) => otherIndex === index ||
          Math.abs(point[0] - other[0]) > 21 || Math.abs(point[1] - other[1]) > 17);
        if (role === roleIcons[member?.role]) {
          paintPlayer(ctx, images, point, room, member);
        } else {
          actor(ctx, images[role], point, { color, radius, name: labelSpace ? name : undefined });
        }
      });
      if (member?.role === 'melee') {
        const point = step === 2 ? [shield[0] + room.sign * 15, shield[1] - 13]
          : [positions[0][0] + room.sign * 16, positions[0][1] + 14];
        paintPlayer(ctx, images, point, room, member);
      }
      label(ctx, ['坦克带位 · 点名先等', '先躲水 · 保留连线', '进罩后断线'][step],
        project(room, [9350, 155000]), { color: room.color, boxed: true });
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
    if (step !== 2) {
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

  function paintHeartKicks(ctx, images, progress, selection) {
    const main = ([x, y]) => [width / 2 + x * .038, height / 2 + (centerY - y) * .038];
    const heart = main(heartPosition);
    paintHeart(ctx, images, heart);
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
        const yours = ownSide && selection.kick === (index === 0 ? 'small-2' : 'large-2');
        paintCast(ctx, point, castProgress, yours ? accent : room.color, '痛苦哀嚎');
        actor(ctx, images['replay-kick'], point, { color: yours ? accent : room.color, radius: yours ? 12.5 : 10 });
        label(ctx, `${west ? '西侧' : '东侧'} · ${name}`, [point[0], point[1] - 24],
          { color: yours ? accent : room.color, boxed: true });
      });
      ctx.restore();
    }
    label(ctx, '二断 · 躲波时继续跟自己的厄鳞', [width / 2, height - 35], { color: '#e7edf8', boxed: true });
  }

  function paintKicks(ctx, step, progress, _mode, images, _basePainted, selection) {
    if (step === 2) {
      paintHeartKicks(ctx, images, progress, selection);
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
      label(ctx, ['先认本侧两个目标', '一断 · 按岗位打断'][step],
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

  function overviewGroups(members) {
    const roster = Array.from(members);
    return rooms.map(room => {
      const spots = eggs[room.side];
      const row = (field, key, label, caption, spot, kind = 'small') => {
        const assigned = roster.filter(unit => unit.side === room.side && unit[field] === key);
        return {
          label, caption, kind, point: worldPoint(room, spot),
          names: assigned.map(unit => unit.name),
          nameColor: assigned.length === 1 ? replay.colors?.[assigned[0].classKey] : undefined
        };
      };
      return { room, sections: [
        { title: '通道 1 · 首批小蛋', rows: spots.northSmall.map((spot, i) => ({
          ...row('upper', String(i + 1), `${i + 1} 号小蛋`, `${String(i + 1).padStart(2, '0')} 号`, spot),
          labelSide: northLabelSides[room.side][i + 1]
        })) },
        { title: '通道 2 · 后半小蛋', rows: [
          row('lower', 'wall', '1 号墙边小蛋', '01 墙边', spots.wallSmall),
          row('lower', 'water', '2 号水边小蛋', '02 水边', spots.waterSmall)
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

  function overviewName(names) {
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
      const w = Math.max(65, Math.min(175, Math.max(overviewName(marker.names).length * 16, marker.caption.length * 10) + 13));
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

  function overviewMarkerLabel(ctx, { caption, kind, names, nameColor, label: { x, y, w, h } }) {
    const tint = kind === 'large' ? purple : gold;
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
    overviewText(ctx, overviewName(names), centerX, y + 27, {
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
    overviewText(ctx, 'M8 乌拉特克  /  P2 背蛋总览', 37, 34, { size: 27, weight: 800 });
    overviewText(ctx, '先交通道 1 的小蛋  →  换通道后折返拿远端大蛋  →  同侧两颗大蛋一起交', 22, 58, {
      color: '#acc3e7', size: 14
    });
    for (const group of groups) {
      for (const panel of overviewLayout(group).panels) paintOverviewCrop(ctx, images, group.room, panel);
    }
    overviewText(ctx, '局部等比放大。小蛋沿用示例位置，大蛋为拾取点估位；仅文字避让。', 24, 790,
      { color: '#8fa3bf', size: 12, weight: 500 });
  }

  window.M8_P2_EGG_OVERVIEW = { width: overviewWidth, height: overviewHeight, images: [...art, 'replay-egg'],
    groups: overviewGroups, layout: overviewLayout, paint: paintOverview };

  function painter(paint, images) {
    return { width, height, images: [...art, ...images], ownsBackdrop: true, continuous: true,
      baseKey: () => 0, paintBase: paintBackdrop, paint };
  }

  window.M8_P2_MAPS = {
    lanes: { ...painter(paintLanes, ['replay-egg', 'replay-boss', ...routeIcons]), showsEggPositions: true },
    fangs: painter(paintFangs, routeIcons),
    kicks: { ...painter(paintKicks, ['replay-kick', 'replay-add', 'replay-arena', 'replay-boss']),
      paintBase: paintKicksBackdrop, baseKey: step => step === 2 ? 2 : 0 }
  };
})();
