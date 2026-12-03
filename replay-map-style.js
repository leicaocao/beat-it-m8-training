(() => {
  const font = '"Segoe UI", "Microsoft YaHei", "PingFang SC", sans-serif';
  const colors = Object.freeze({
    DeathKnight: '#f17486', DemonHunter: '#d690ee', Druid: '#f6a85d', Evoker: '#65d6bc',
    Hunter: '#bce188', Mage: '#7bdcef', Monk: '#80e9b7', Paladin: '#f4a4cc',
    Priest: '#f0f0ee', Rogue: '#f1dd87', Shaman: '#7bbaff', Warlock: '#bca6f5', Warrior: '#dbb68f'
  });
  const eggColors = { small: '#f4cf81', large: '#d3b0ff', clutch: '#ffa58c' };
  const art = Object.fromEntries(Object.entries({
    arena: 'arena.webp', egg: 'egg.webp', boss: 'boss.webp',
    tail: 'encounter-tail.webp', add: 'encounter-add.webp', kick: 'kick.webp',
    'spec-250': 'spec-250.jpg', 'spec-581': 'spec-581.jpg', 'spec-264': 'spec-264.jpg',
    'spec-62': 'spec-62.jpg', 'spec-71': 'spec-71.jpg', 'spec-1473': 'spec-1473.jpg',
    'spec-102': 'spec-102.jpg', 'spec-266': 'spec-266.jpg'
  }).map(([key, file]) => ['replay-' + key, 'assets/replay/' + file]));
  const classRoot = globalThis.location?.pathname.startsWith('/training/') ? '../m8-review/dist/assets/' : 'm8-review/dist/assets/';
  const webpClasses = new Set(['DemonHunter', 'Druid', 'Hunter', 'Mage', 'Rogue', 'Warlock']);
  const classIcon = key => Object.hasOwn(colors, key) ? 'raid-class-' + key.toLowerCase() : undefined;
  const specAsset = id => Number.isSafeInteger(id) && id > 0 ? classRoot + 'spec-' + id + '.jpg' : undefined;
  const classImages = Object.keys(colors).map(classIcon);
  for (const key of Object.keys(colors)) {
    art[classIcon(key)] = classRoot + 'class-' + key.toLowerCase() + (webpClasses.has(key) ? '.webp' : '.jpg');
  }

  function circle(ctx, [x, y], radius) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
  }

  function label(ctx, text, [x, y], { color = '#e7edf8', size = 11, boxed = false, compact = false } = {}) {
    ctx.save();
    ctx.font = `${compact ? 650 : 700} ${size}px ${font}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    if (boxed) {
      const halfWidth = ctx.measureText(text).width / 2 + (compact ? 4.5 : 6);
      const halfHeight = size / 2 + (compact ? 2 : 3);
      ctx.beginPath();
      ctx.roundRect(x - halfWidth, y - halfHeight, halfWidth * 2, halfHeight * 2, 4);
      ctx.fillStyle = compact ? '#101929ed' : '#111a2aed';
      ctx.fill();
      ctx.strokeStyle = compact ? '#506782a8' : '#465575';
      ctx.lineWidth = compact ? .7 : 1;
      ctx.stroke();
    } else {
      ctx.lineWidth = 2.5;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#0b101bec';
      ctx.strokeText(text, x, y);
    }
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  const mapLabel = (ctx, text, point, style) => label(ctx, text, point, { compact: true, ...style });

  function portrait(ctx, image, [x, y], radius) {
    if (!image?.naturalWidth || radius <= 0) return;
    ctx.save();
    circle(ctx, [x, y], radius);
    ctx.clip();
    ctx.drawImage(image, x - radius, y - radius, radius * 2, radius * 2);
    ctx.restore();
  }

  function zone(ctx, point, radius, { color = '#dec1fa', fill, dashed = false, weight = 1.5 } = {}) {
    ctx.save();
    circle(ctx, point, radius);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (color) {
      ctx.strokeStyle = color;
      ctx.lineWidth = weight;
      if (dashed) ctx.setLineDash([3.5, 2.5]);
      ctx.stroke();
    }
    ctx.restore();
  }

  function bar(ctx, [x, y], width, percent, color, showValue = false) {
    const height = showValue ? 10 : 4;
    ctx.fillStyle = '#0e1723';
    ctx.fillRect(x - width / 2, y, width, height);
    ctx.fillStyle = color;
    ctx.fillRect(x - width / 2 + 1, y + 1, (width - 2) * Math.max(0, Math.min(1, percent / 100)), height - 2);
    if (showValue) label(ctx, Math.round(percent) + '%', [x, y + height / 2], {size: 8});
  }

  function actor(ctx, image, [x, y], {
    color = '#bad3fb', radius = 9, alpha = 1, dashed = false, name, egg, eggImage, health
  } = {}) {
    ctx.save();
    ctx.globalAlpha *= alpha;
    circle(ctx, [x, y], radius + 1.6);
    ctx.fillStyle = '#090f1bf2';
    ctx.fill();
    circle(ctx, [x, y], radius - .5);
    ctx.fillStyle = image?.naturalWidth ? '#152438' : color;
    ctx.fill();
    portrait(ctx, image, [x, y], radius - 1.6);
    zone(ctx, [x, y], radius, {color, dashed, weight: 1.55});
    if (egg) {
      zone(ctx, [x, y], radius + 3.5, {color: egg === 'large' ? '#c3a3ff' : '#ffc56f', weight: 2});
      groundEgg(ctx, eggImage, [x, y - radius - 9], {kind: egg === 'large' ? 'large' : 'small', radius: 5.5});
    }
    if (Number.isFinite(health)) bar(ctx, [x, y + radius + 2], radius * 2, health, '#84d9b5');
    if (name) label(ctx, name, [x, y + radius + (Number.isFinite(health) ? 11 : 7)], {color, size: 10});
    ctx.restore();
  }

  function groundEgg(ctx, image, [x, y], { kind = 'small', radius = kind === 'large' ? 9 : 6,
    estimated = false, number, shieldPct } = {}) {
    const color = eggColors[kind] ?? eggColors.small;
    ctx.save();
    circle(ctx, [x, y], radius + 1);
    ctx.fillStyle = '#0c1420e6';
    ctx.fill();
    if (number === undefined) portrait(ctx, image, [x, y], radius - 1);
    zone(ctx, [x, y], radius, {color, dashed: estimated, weight: kind === 'large' ? 1.9 : 1.4});
    if (number !== undefined) label(ctx, number, [x, y + .4], {color: '#fff1c9', size: 8});
    if (Number.isFinite(shieldPct)) {
      const shieldColor = shieldPct < 20 ? '#e25353' : shieldPct < 50 ? '#ed9635' : '#377cc4';
      bar(ctx, [x, y - radius - 13], 28, shieldPct, shieldColor, true);
    }
    ctx.restore();
  }

  function trail(ctx, points, { color = '#bad3fb', weight = 1.7, alpha = 1, dashed = false, arrow = false } = {}) {
    if (points.length < 2) return;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = weight;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (dashed) ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.stroke();
    if (arrow) {
      const [x, y] = points.at(-1);
      const [beforeX, beforeY] = points.at(-2);
      const angle = Math.atan2(y - beforeY, x - beforeX);
      const length = Math.max(6, weight * 3.7);
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(x - length * Math.cos(angle - .45), y - length * Math.sin(angle - .45));
      ctx.lineTo(x, y);
      ctx.lineTo(x - length * Math.cos(angle + .45), y - length * Math.sin(angle + .45));
      ctx.stroke();
    }
    ctx.restore();
  }

  window.M8_TACTICAL_REPLAY = Object.freeze({ art, colors, classIcon, specAsset, classImages, eggColors, actor, egg: groundEgg, label, mapLabel, trail, zone });
})();
