(() => {
  const arenaSize = 469;
  const platformWidth = 590;
  const platformHeight = 470;
  const color = {
    cyan: '#75d9f4', pink: '#ff8eac', green: '#8ce4b3',
    gold: '#f4cb79', violet: '#c9adff', wave: '#b8e97d'
  };
  const groupColors = [color.cyan, '#b6e984', color.pink];
  // Coordinates are read from the previous transparent animation frames.
  const raidMarkers = {
    star: [169, 74], circle: [300, 74], skull: [392, 172], moon: [392, 303],
    diamond: [300, 393], triangle: [169, 393], square: [78, 303], cross: [78, 172]
  };
  const supportEggs = [
    [55, 180], [200, 182], [265, 200], [232, 280], [407, 233], [397, 360], [77, 352]
  ];
  const supportMoves = [
    { start: [185, 332], end: [227, 253], key: 'role-melee', name: '近战', color: color.cyan },
    { start: [317, 122], end: [396, 222], key: 'role-ranged', name: '远程', color: color.pink }
  ];
  const helpStart = [226, 377];
  const helpers = [[93, 340], [386, 344]];

  const platformEggs = [[128, 200], [246, 272], [382, 154]];
  const players = [209, 165];
  const safeGroup = [219, 182];
  const markedStart = [244, 218];
  const markedEnd = [426, 281];
  const waveEnds = [[530, 263], [522, 326], [463, 372]];
  const healerStart = [255, 196];
  const tankStart = [218, 143];
  const tankEnd = [122, 150];

  function interpolate(start, end, progress) {
    return start.map((value, index) => value + (end[index] - value) * progress);
  }

  function mapShade(ctx, width, height) {
    const shade = ctx.createRadialGradient(width * .5, height * .46, height * .18, width * .5, height * .48, height * .71);
    shade.addColorStop(0, '#1017250d');
    shade.addColorStop(1, '#0a101669');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, width, height);
  }

  function arenaBackdrop(ctx, width, height, image) {
    ctx.fillStyle = '#101b17';
    ctx.fillRect(0, 0, width, height);
    ctx.globalAlpha = .9;
    ctx.drawImage(image, 0, 0, width, height);
    ctx.globalAlpha = 1;
    mapShade(ctx, width, height);
  }

  function platformBackdrop(ctx, width, height, image) {
    ctx.fillStyle = '#101b17';
    ctx.fillRect(0, 0, width, height);
    ctx.save();
    ctx.filter = 'blur(26px)';
    ctx.globalAlpha = .9;
    ctx.drawImage(image, 0, 0, width, height);
    ctx.restore();

    // Feather the image's baked crop into the same aligned background.
    const layer = document.createElement('canvas');
    layer.width = ctx.canvas.width;
    layer.height = ctx.canvas.height;
    const tile = layer.getContext('2d');
    tile.setTransform(layer.width / width, 0, 0, layer.height / height, 0, 0);
    tile.drawImage(image, 0, 0, width, height);
    tile.globalCompositeOperation = 'destination-in';
    for (const [x, y, start, end, blend] of [
      [width, 0, 10, 580, 23], [0, height, 71.5, 355.5, 29]
    ]) {
      const span = x || y;
      const fade = tile.createLinearGradient(0, 0, x, y);
      fade.addColorStop(start / span, 'transparent');
      fade.addColorStop((start + blend) / span, '#000');
      fade.addColorStop((end - blend) / span, '#000');
      fade.addColorStop(end / span, 'transparent');
      tile.fillStyle = fade;
      tile.fillRect(0, 0, width, height);
    }
    ctx.drawImage(layer, 0, 0, width, height);
    mapShade(ctx, width, height);
  }

  function relay(ctx, step, progress, _mode, images) {
    const { zone, trail, label } = window.M8_TACTICAL_REPLAY;
    const clip = window.M8_LIBRARY.clips.find(({ scene }) => scene === 'relay');
    const groups = clip.relay_groups[step];
    const activeBeat = Math.min(8, Math.floor(progress * clip.frames / 2) + 1);
    const activeGroup = groups.findIndex(group => group.some(([beat]) => beat === activeBeat));

    for (const [index, group] of groups.entries()) {
      const tint = groupColors[index];
      trail(ctx, group.map(([, key]) => raidMarkers[key]), {
        color: tint, dashed: true, alpha: index === activeGroup ? .87 : .49, weight: index === activeGroup ? 1.9 : 1.3
      });
      for (const [beat, key] of group) {
        const point = raidMarkers[key];
        if (beat === activeBeat) {
          zone(ctx, point, 27, { color: tint, fill: tint + '36', weight: 2 });
          zone(ctx, point, 31 + 3 * Math.sin(progress * Math.PI * 10) ** 2,
            { color: tint + '78', dashed: true });
        }
        ctx.drawImage(images[key], point[0] - 12, point[1] - 12, 24, 24);
        label(ctx, beat === 1 ? '1*' : String(beat), [point[0], point[1] + 25], { color: tint, size: 13, boxed: true });
      }
    }
    label(ctx, `第 ${activeBeat} 拍 · ${activeGroup + 1} 组`, [234.5, 232], {
      color: groupColors[activeGroup], size: 19, boxed: true
    });
  }

  function paintMovement(ctx, images, move, progress) {
    const { actor, trail } = window.M8_TACTICAL_REPLAY;
    const { start, end, key, name, color: tint } = move;
    const point = interpolate(start, end, progress);
    trail(ctx, [start, end], { color: tint, dashed: true, alpha: .68, arrow: true });
    if (progress > .02) trail(ctx, [start, point], { color: tint, alpha: .86, weight: 2.25 });
    actor(ctx, images[key], point, { color: tint, name, radius: 10 });
  }

  function support(ctx, step, progress, _mode, images) {
    const { egg, zone, label } = window.M8_TACTICAL_REPLAY;
    const eggImage = images['replay-egg'];
    for (const point of supportEggs) egg(ctx, eggImage, point, { radius: 7 });
    for (const move of supportMoves) paintMovement(ctx, images, move, progress);
    if (step === 0) return;

    const helpEgg = supportEggs[step === 1 ? 6 : 5];
    zone(ctx, helpEgg, 25, { color: color.gold, fill: '#d69c3430', dashed: true, weight: 1.6 });
    paintMovement(ctx, images, {
      start: helpStart, end: helpers[step - 1], key: 'role-ranged', name: '帮捡', color: color.gold
    }, progress);
    label(ctx, step === 1 ? '三砸后' : '五砸后', [234.5, 54], { color: color.gold, size: 15, boxed: true });
  }

  function poisonWave(ctx, from, to, progress) {
    const { trail } = window.M8_TACTICAL_REPLAY;
    const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
    const lateral = [-Math.sin(angle), Math.cos(angle)];
    const band = (point, distance) => [point[0] + lateral[0] * distance, point[1] + lateral[1] * distance];
    const front = interpolate(from, to, progress);
    const tail = interpolate(from, to, Math.max(0, progress - .34));
    const gradient = ctx.createLinearGradient(tail[0], tail[1], front[0], front[1]);
    gradient.addColorStop(0, '#97ce4300');
    gradient.addColorStop(1, '#a4d746ad');
    ctx.beginPath();
    ctx.moveTo(...band(tail, 4));
    ctx.lineTo(...band(front, 10));
    ctx.quadraticCurveTo(front[0] + Math.cos(angle) * 8, front[1] + Math.sin(angle) * 8, ...band(front, -10));
    ctx.lineTo(...band(tail, -4));
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();
    trail(ctx, [from, to], { color: color.wave, dashed: true, alpha: .65, arrow: true });
    ctx.beginPath();
    ctx.moveTo(...band(front, 10));
    ctx.quadraticCurveTo(front[0] + Math.cos(angle) * 8, front[1] + Math.sin(angle) * 8, ...band(front, -10));
    ctx.strokeStyle = '#daff9f';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  function platform(ctx, step, progress, _mode, images) {
    const { actor, egg, zone, trail, label } = window.M8_TACTICAL_REPLAY;
    zone(ctx, safeGroup, 67, { color: color.cyan, fill: '#55b1d222', dashed: true, weight: 1.6 });
    for (const point of platformEggs) egg(ctx, images['replay-egg'], point, { radius: 7 });
    actor(ctx, images['role-ranged'], players, { color: color.cyan, name: '人群', radius: 10 });
    label(ctx, step === 2 ? '四台' : '三台', [295, 43], { color: color.gold, size: 16, boxed: true });

    if (step === 2) {
      paintMovement(ctx, images, {
        start: tankStart, end: tankEnd, key: 'role-tank', name: '不跳坦', color: color.gold
      }, progress);
      paintMovement(ctx, images, {
        start: healerStart, end: markedEnd, key: 'role-healer', name: '治疗', color: color.green
      }, progress);
      label(ctx, '不去右上', [496, 111], { color: color.pink, size: 13, boxed: true });
      return;
    }

    if (step === 1) {
      trail(ctx, [markedStart, markedEnd], { color: color.pink, dashed: true, alpha: .56, arrow: true });
      waveEnds.forEach((end, index) => poisonWave(ctx, markedEnd, end, Math.max(.08, progress - index * .035)));
      zone(ctx, markedEnd, 16, { color: color.pink, fill: '#f2799b28', dashed: true });
      actor(ctx, images['role-ranged'], markedEnd, { color: color.pink, name: '奔驰标', radius: 11 });
      return;
    }

    paintMovement(ctx, images, {
      start: markedStart, end: markedEnd, key: 'role-ranged', name: '奔驰标', color: color.pink
    }, progress);
    zone(ctx, markedEnd, 17, { color: color.pink, fill: '#f2799b22', dashed: true });
  }

  function map({ width, height, background, images, mode, caption, paint, backdrop = arenaBackdrop }) {
    return {
      width, height, images: [background, ...images], mode, caption, ownsBackdrop: true,
      baseKey: () => 0,
      paintBase: (ctx, _step, art) => backdrop(ctx, width, height, art[background]),
      paint
    };
  }

  window.M8_FINAL_PHASE_MAPS = {
    relay: map({
      width: arenaSize, height: arenaSize, background: 'replay-arena', images: Object.keys(raidMarkers),
      mode: '分摊接力', caption: '复盘场地底图 · 连线表示分摊顺序', paint: relay
    }),
    support: map({
      width: arenaSize, height: arenaSize, background: 'replay-arena', images: ['replay-egg', 'role-melee', 'role-ranged'],
      mode: '分区补蛋', caption: '复盘场地底图 · 蛋位和补位路线是教学示意', paint: support
    }),
    platform: map({
      width: platformWidth, height: platformHeight, background: 'platform',
      images: ['replay-egg', 'role-ranged', 'role-tank', 'role-healer'],
      mode: '三台 / 四台', caption: '单台场地底图 · 三叉波和站位是教学示意',
      paint: platform, backdrop: platformBackdrop
    })
  };
})();
