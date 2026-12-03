(() => {
  const mapWidth = 12400;
  const mapHeight = 19000;
  const mapTop = 164800;
  const mapLeft = { west: -14200, east: 1800 };
  const cropWidth = 6500;
  const previewWidth = 540;
  const sides = { west: '西侧 · 左 1/2 队', east: '东侧 · 右 3/4 队' };
  const previewCrops = {
    1: { top: 164400, height: 4200 },
    2: { top: 148150, height: 2520 }
  };
  const cropLeft = { west: -11050, east: 4510 };
  const healerCrop = { width: 7800, top: 164650, height: 11650, west: -12350, east: 4550 };
  // The guide separates the three pickup batches with two lines per first room.
  // Endpoints use the same 540 px map scale as the callouts below.
  const pickupDividers = {
    west: [[[329, 118], [342, 204]], [[350, 92], [397, 160]]],
    east: [[[221, 117], [190, 202]], [[176, 104], [129, 177]]]
  };
  // Label centers use pixels at a panel width of 540. The egg icons keep their world positions.
  const labelCenters = {
    west: {
      1: [[266, 221], [367, 221], [233, 166], [424, 176], [484, 125], [303, 98], [140, 319], [444, 71]],
      2: [[330, 77], [431, 65], [476, 188]]
    },
    east: {
      1: [[225, 223], [124, 213], [301, 145], [210, 87], [63, 137], [149, 23], [394, 206], [346, 282], [76, 74]],
      2: [[220, 100], [115, 53], [85, 162]]
    }
  };

  function positionsForLane(positions, lane, groups, doorwayEggs) {
    const pickupTime = window.M8_P2_PLAN?.time('lanes', 5);
    const pickupCue = pickupTime ? ' · ' + pickupTime : '';
    if (lane === 2) {
      return [
        { key: 'wall', title: '01 墙边', point: positions.wallSmall, hatches: true },
        { key: 'water', title: '02 水边', point: positions.waterSmall, hatches: true },
        { key: 'large', title: '03 近端大蛋' + pickupCue, point: positions.large[1] }
      ];
    }
    const smallEggs = positions.northSmall.map((point, index) => {
      const key = String(index + 1);
      const group = groups.findIndex(group => group.includes(index + 1)) + 1;
      return { key, title: `${key.padStart(2, '0')} 号${group ? ` · 第${group}组` : ''}`, point, group,
        doorway: doorwayEggs.includes(index + 1) };
    });
    return [...smallEggs, { key: 'large', title: '远端大蛋' + pickupCue, point: positions.large[0] }];
  }

  function element(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function place(node, x, y, height) {
    node.style.left = `${x / previewWidth * 100}%`;
    node.style.top = `${y / height * 100}%`;
  }

  function placeLine(node, [x, y], [endX, endY], height) {
    const dx = endX - x;
    const dy = endY - y;
    place(node, x, y, height);
    node.style.width = `${Math.hypot(dx, dy) / previewWidth * 100}%`;
    node.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
  }

  function mapArt(side, left, top, width, height) {
    const map = element('img', 'p2-overview-field-art');
    map.src = `assets/p2-${side}.webp`;
    map.alt = '';
    map.style.width = `${mapWidth / width * 100}%`;
    map.style.height = `${mapHeight / height * 100}%`;
    map.style.left = `${(mapLeft[side] - left) / width * 100}%`;
    map.style.top = `${(top - mapTop) / height * 100}%`;
    return map;
  }

  function appendNames(container, owners) {
    if (!owners.length) container.textContent = '待分配';
    owners.forEach(({ name, playerClass }, index) => {
      if (index) container.append('、');
      const label = element('span', '', name);
      const color = window.M8_TACTICAL_REPLAY?.colors[playerClass];
      if (color) label.style.color = color;
      container.append(label);
    });
  }

  function renderPanel(side, lane, positions, lookup, groups, showDividers) {
    const panel = element('section', `p2-overview-panel p2-overview-${side}`);
    const title = `${sides[side]} / 通道 ${lane}`;
    panel.setAttribute('aria-label', title);
    const spots = positionsForLane(positions, lane, groups, window.M8_P2_MAPS.eggDoorwayGroup[side]);
    const heading = element('div', 'p2-overview-panel-header');
    heading.append(element('h3', 'p2-overview-panel-title', title), element('span', 'p2-overview-count', `${spots.length} 颗`));
    panel.append(heading);

    const field = element('ul', 'p2-overview-field');
    const { top, height } = previewCrops[lane];
    const renderedHeight = previewWidth * height / cropWidth;
    field.style.aspectRatio = `${cropWidth} / ${height}`;
    field.setAttribute('role', 'list');
    // The backdrop does not add a separate item to the egg list.
    const backdrop = element('li', 'p2-overview-backdrop');
    backdrop.setAttribute('aria-hidden', 'true');
    backdrop.append(mapArt(side, cropLeft[side], top, cropWidth, height));
    field.append(backdrop);
    const project = ([x, y]) => [(x - cropLeft[side]) * previewWidth / cropWidth, (top - y) * previewWidth / cropWidth];
    const doorwayPoints = spots.filter(spot => spot.doorway).map(spot => project(spot.point));
    if (doorwayPoints.length) {
      const [x, y] = doorwayPoints.reduce((top, point) => point[1] < top[1] ? point : top);
      const title = element('li', 'p2-overview-doorway-title', '门口组');
      title.setAttribute('role', 'presentation');
      place(title, x - 32, y - 22, renderedHeight);
      field.append(title);
    }

    if (lane === 1 && showDividers) {
      for (const [start, end] of pickupDividers[side]) {
        const divider = element('li', 'p2-overview-pickup-divider');
        divider.setAttribute('aria-hidden', 'true');
        placeLine(divider, start, end, renderedHeight);
        field.append(divider);
      }
    }

    spots.forEach(({ point, key, title: eggTitle, hatches, group, doorway }, index) => {
      const [x, y] = project(point);
      const [labelX, labelY] = labelCenters[side][lane][index];
      const owners = hatches ? [{ name: '原地孵化' }] : lookup(side, lane, key);
      const item = element('li', `p2-overview-egg${key === 'large' ? ' is-large' : ''}${hatches ? ' hatches-in-place' : ''}${owners.length ? '' : ' is-unassigned'}`);
      if (group) item.dataset.pickupGroup = String(group);
      if (doorway) item.dataset.doorwayEgg = key;
      const line = element('span', 'p2-overview-leader');
      line.setAttribute('aria-hidden', 'true');
      placeLine(line, [x, y], [labelX, labelY], renderedHeight);

      const icon = element('img', 'p2-overview-egg-icon');
      icon.src = 'assets/replay/egg.webp';
      icon.alt = '';
      place(icon, x, y, renderedHeight);

      const label = element('span', 'p2-overview-egg-label');
      const carrier = element('strong', 'p2-overview-carrier');
      appendNames(carrier, owners);
      const ownerSummary = owners.map(({ name, team }) => team ? `${name}（${team} 队）` : name).join('、') || carrier.textContent;
      label.title = group ? `${doorway ? '门口组 · ' : ''}${eggTitle} · ${ownerSummary}` : ownerSummary;
      place(label, labelX, labelY, renderedHeight);
      const caption = group ? `${group}搬 ` : key === 'large' ? '≈ ' + eggTitle : eggTitle;
      label.append(element('span', 'p2-overview-egg-number', caption), carrier);
      item.append(line, icon, label);
      field.append(item);
    });
    panel.append(field);
    return panel;
  }

  function render(container, lookup = () => [], getPickupGroups) {
    const positions = window.M8_P2_MAPS?.eggPositions;
    if (!positions?.west || !positions?.east) return;
    const patterns = Object.fromEntries(Object.keys(sides).map(side => {
      const guide = window.M8_P2_MAPS.eggPickupGroups[side];
      const groups = getPickupGroups?.(side) ?? guide;
      const unchanged = guide.every((batch, index) => batch.length === groups[index]?.length && batch.every(egg => groups[index].includes(egg)));
      return [side, { groups, unchanged }];
    }));
    const grid = element('div', 'p2-overview-grid');
    for (const lane of [1, 2]) {
      for (const side of ['west', 'east']) {
        const { groups, unchanged } = patterns[side];
        grid.append(renderPanel(side, lane, positions[side], lookup, groups, unchanged));
      }
    }
    const custom = Object.values(patterns).some(({ unchanged }) => !unchanged);
    const batchNote = custom ? '调整过批次的一侧按「几搬」标签拾取。' : '白线隔开通道 1 的三批拾取。';
    const note = element('p', 'p2-overview-note', `门口组仍按各蛋标注的批次拾取。${batchNote}圆心对应示例回放坐标，带「≈」的大蛋按拾取位置估算。`);
    container.replaceChildren(grid, note);
  }

  function renderHealerPanel(side, plan, healers) {
    const { width, top, height } = healerCrop;
    const renderedHeight = previewWidth * height / width;
    const point = ([x, y]) => [(x - healerCrop[side]) * previewWidth / width, (top - y) * previewWidth / width];
    const panel = element('section', `p2-overview-panel p2-overview-${side}`);
    const heading = element('div', 'p2-overview-panel-header');
    heading.append(element('h3', 'p2-overview-panel-title', sides[side]));
    const field = element('div', 'p2-overview-field p2-healer-field');
    field.style.aspectRatio = `${width} / ${height}`;
    const backdrop = element('div', 'p2-overview-backdrop');
    backdrop.setAttribute('aria-hidden', 'true');
    backdrop.append(mapArt(side, healerCrop[side], top, width, height));
    field.append(backdrop);

    for (const [kind, route] of [['escort', plan.escort], ['return', plan.returnRoute]]) {
      for (let i = 1; i < route.length; i++) {
        const line = element('span', `p2-healer-route is-${kind}`);
        if (i === route.length - 1) line.classList.add('ends-route');
        line.setAttribute('aria-hidden', 'true');
        placeLine(line, point(route[i - 1]), point(route[i]), renderedHeight);
        field.append(line);
      }
    }

    const direction = side === 'west' ? 1 : -1;
    const pickupTime = window.M8_P2_PLAN?.time('lanes', 5);
    const markers = [
      { kind: 'doorway', at: plan.doorway, offset: [96 * direction, 0], label: '门口接应', names: healers.doorway },
      { kind: 'escort', at: plan.escort.at(-1), offset: [84 * direction, 5], label: '护送到坩埚' },
      { kind: 'return', at: plan.returnRoute.at(-1), offset: [-100 * direction, 25], label: `${pickupTime ? pickupTime + ' ' : ''}取远端大蛋`, names: healers.escort }
    ];
    for (const { kind, at, offset, label, names } of markers) {
      const [x, y] = point(at);
      const labelX = x + offset[0];
      const labelY = y + offset[1];
      const marker = element('div', `p2-healer-marker is-${kind}`);
      const leader = element('span', 'p2-healer-leader');
      placeLine(leader, [x, y], [labelX, labelY], renderedHeight);
      const dot = kind === 'return'
        ? element('img', 'p2-healer-dot')
        : element('span', 'p2-healer-dot', kind === 'doorway' ? '+' : '');
      if (kind === 'return') {
        dot.src = 'assets/replay/egg.webp';
        dot.alt = '';
      }
      dot.setAttribute('aria-hidden', 'true');
      place(dot, x, y, renderedHeight);
      const callout = element('div', 'p2-healer-callout');
      callout.append(element('span', 'p2-healer-caption', label));
      if (names) {
        const owner = element('strong', 'p2-healer-name');
        appendNames(owner, names);
        callout.append(owner);
      }
      place(callout, labelX, labelY, renderedHeight);
      marker.append(leader, dot, callout);
      field.append(marker);
    }
    panel.append(heading, field);
    return panel;
  }

  function renderHealers(container, lookup = () => ({ doorway: [], escort: [] })) {
    const plans = window.M8_P2_MAPS?.healerPlan;
    if (!plans?.west || !plans?.east) return;
    const legend = element('div', 'p2-healer-legend');
    legend.append(element('span', 'is-escort', '实线 · 护送回锅'), element('span', 'is-return', '虚线 · 折返拿大蛋'));
    const grid = element('div', 'p2-overview-grid p2-healer-grid');
    for (const side of ['west', 'east']) {
      grid.append(renderHealerPanel(side, plans[side], lookup(side)));
    }
    const deliveryTime = window.M8_P2_PLAN?.time('lanes', 6);
    const note = element('p', 'p2-overview-note', `走位示意 · 门口治疗接应各批小蛋${deliveryTime ? ` · ${deliveryTime} 两侧同交大蛋` : ''}`);
    container.replaceChildren(legend, grid, note);
  }

  window.M8P2EggOverview = { render, renderHealers };
})();
