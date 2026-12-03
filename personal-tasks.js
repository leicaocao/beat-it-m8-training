(() => {
  const phaseNames = ['P1', 'P2', 'P2.5', 'P3'];
  const roles = { tank: '坦克', healer: '治疗', melee: '近战', ranged: '远程' };
  const p1Groups = [
    { id: 'carry', label: '搬蛋组', detail: '四区是开场站位。换位后，拾取路线和后续分工跟着走。', step: 4 },
    { id: 'soak-1', label: '分摊 1 组', detail: '先和全团进小怪圈，再接下方一分摊。分摊落地后跟原背蛋手回中场。', step: 11 },
    { id: 'soak-2', label: '分摊 2 组', detail: '首轮和全团一起进小怪圈。AOE 后留在右侧，一分摊落地才进右上圈。', step: 12 }
  ];
  const p1SoakChoices = p1Groups.slice(1).map(({ id, label }) => [id, label]);
  const p2Sides = [
    { id: 'west', label: '左组', route: '西侧 · 左 1/2 队' },
    { id: 'east', label: '右组', route: '东侧 · 右 3/4 队' }
  ];
  const fixedP1Tank = id => id === 'front-tank' || id === 'tail-tank';
  const carryZones = [
    { id: 'north', label: '上区', slots: ['front-rogue', 'front-shaman'] },
    { id: 'west', label: '左区', slots: ['left-mage', 'left-druid'] },
    { id: 'east', label: '右区', slots: ['right-warrior', 'right-mage'] },
    { id: 'south', label: '下区', slots: ['rear-warlock', 'rear-evoker'] }
  ];
  const displayNames = { 'left-druid': '守望（守望梦境）', 'right-warrior': '悟空（詹姆斯悟空）', 'rear-warlock': '兔子（流口水的兔子）' };
  const slotNames = {
    'front-tank': '主坦 · 接乌拉特克', 'tail-tank': '副坦 · 接尾巴和小怪',
    'front-rogue': '上 1 · 左区蛋', 'front-shaman': '上 2 · 右区蛋',
    'left-mage': '左 1（外）· 左区蛋', 'left-druid': '左 2（内）· 左区蛋',
    'right-warrior': '右 1（内）· 右区蛋', 'right-mage': '右 2（外）· 右区蛋',
    'rear-warlock': '下 1 · 左区蛋', 'rear-evoker': '下 2 · 右区蛋'
  };
  const markerNames = { star: '星星', circle: '橙圈', cross: '红叉', skull: '骷髅', square: '方块', moon: '月亮', triangle: '三角', diamond: '菱形' };
  const interrupts = {
    'small-1': '小号 · 一断', 'small-2': '小号 · 二断', 'small-3': '小号 · 三断',
    'large-1': '大号 · 一断', 'large-2': '大号 · 二断', 'large-3': '大号 · 三断',
    backup: '备断 · 听指挥补位'
  };
  const kickRounds = {
    1: { step: 2, cue: '4:28 交蛋出怪后', detail: '守住自己那只怪的「痛苦哀嚎」。首断确认后走本侧传送门。' },
    2: { step: 3, cue: '心脏出现时', detail: '躲背后来的波，保持打断距离，接自己目标的「痛苦哀嚎」。' },
    3: { step: 5, cue: '心脏易伤剩约 5 秒', detail: '躲侧面来的波，接自己目标的「痛苦哀嚎」，随后准备 P2.5。' }
  };
  const openings = {
    'front-tank': '在场地上方接乌拉特克。第一轮小怪 AOE 时进圈，结束后回原位继续拉住 Boss。',
    'tail-tank': '在右下接虚影尾巴。到第一轮分摊时接小怪，带到分摊点后再带回 Boss 旁。',
    'front-rogue': '从中轴上区 1 号位开始，拾取左区蛋。',
    'front-shaman': '从中轴上区 2 号位开始，拾取右区蛋。',
    'left-mage': '站中场最左侧。', 'left-druid': '站中场左内侧。',
    'right-warrior': '站中场右内侧。', 'right-mage': '站中场最右侧。',
    'rear-warlock': '站中轴后排 1。', 'rear-evoker': '站中轴后排 2。'
  };
  const firstSoakRows = {
    'front-rogue': '上排左', 'front-shaman': '上排右', 'right-warrior': '中排左',
    'right-mage': '中排中，与焱喵和小怪同点', 'left-mage': '中排右',
    'rear-warlock': '下排左', 'rear-evoker': '下排中', 'left-druid': '下排右'
  };
  const blueCircleSpots = { 'front-rogue': '居中', 'right-warrior': '站上方', 'left-druid': '站左边', 'front-shaman': '站右边' };
  const dodges = {
    'front-rogue': '沿场地上沿向右躲波', 'right-warrior': '沿场地上沿向右躲波',
    'front-shaman': '在上半区横移躲波', 'left-druid': '在中场看波躲避',
    'left-mage': '在左侧看波躲避', 'right-mage': '在右侧看波躲避',
    'rear-warlock': '在下半区看波躲避', 'rear-evoker': '在下半区看波躲避'
  };
  const task = (title, detail, scene, step, pending = false) => ({title, detail, scene, step, pending});
  const isSmallEgg = value => /^[1-8]$/.test(value);
  const isPickupBatch = value => ['1', '2', '3'].includes(value);
  const defaultPickupGroups = side => window.M8_P2_MAPS?.eggPickupGroups?.[side] ?? [];

  function carrySide(layout, id) {
    return Object.keys(layout.eggZones).find(key => layout.eggZones[key].some(item => item.carrier === id));
  }

  function swapCarrySlots(layout, members, from, to, getClass) {
    if (from === to || !carrySide(layout, from) || !carrySide(layout, to)) return null;
    const roster = [...members.values()];
    const source = roster.find(unit => unit.slotId === from);
    if (!source) return null;
    const target = roster.find(unit => unit.slotId === to);
    // Preserve classes inferred from the old slots before transferring the routes.
    for (const unit of [source, target]) {
      if (unit && !unit.classKey) unit.classKey = getClass(unit);
    }
    source.slotId = to;
    if (target) target.slotId = from;
    return { source, target };
  }

  function p1Group(layout, member) {
    if (carrySide(layout, member.slotId)) return 'carry';
    return p1SoakChoices.some(([id]) => id === member.p1Soak) ? member.p1Soak : '';
  }

  function p1Support(layout, members, classFor) {
    const support = [];
    for (const member of members) {
      const group = p1Group(layout, member);
      if (!group || group === 'carry' || fixedP1Tank(member.slotId) || member.role === 'tank') continue;
      const { id, name, role } = member;
      support.push({ id, name, role, group, classKey: classFor(member), number: support.length + 1 });
    }
    return support;
  }

  function p1Tasks(layout, member) {
    const id = member.slotId;
    const group = p1Group(layout, member);
    const tasks = openings[id] ? [task('开场站位', openings[id], 'p1carry', 1)] : [];
    if (group !== 'carry') {
      if (fixedP1Tank(id)) {
        const mainTank = id === 'front-tank';
        tasks.push(task(mainTank ? '第一轮 · 进小怪圈后回位' : '第一轮带怪分摊', mainTank
          ? '读「溃烂爆发」时一起进小怪圈，AOE 落地后回上方继续拉 Boss。'
          : '接小怪到第一次分摊点，与风很温柔同点。读「溃烂爆发」时全团进小怪圈，尾巴分摊后把小怪带回 Boss。', 'p1carry', 5));
        tasks.push(task('第二只大怪 · 溃烂爆发', '和全团一起留在蓝圈里，等溃烂爆发落地，再按坦克分工处理当前目标。', 'p1carry', 8));
        return tasks;
      }
      if (!group) {
        tasks.push(task('P1 分组待登记', '开打前确认自己进分摊 1 组还是分摊 2 组。未确认前按团长口令行动。', 'p1carry', 1, true));
        return tasks;
      }
      const first = group === 'soak-1';
      const hold = member.role === 'tank' ? '坦克先完成拉怪任务，确认交接后再按口令补位。' : '';
      tasks.push(task('打破蛋壳，不抢拾取', '配合打蛋壳，把拾取留给搬蛋组。避开波和带蛋队友的路线。', 'p1carry', 2));
      tasks.push(task(first ? '第一轮 · 接一分摊' : '首轮 · 集合后接二分摊', '焱喵带第一只大怪时，两组一起跟过去集合，不能留在圈外等读条。「溃烂爆发」落地后，' + (first
        ? '听一分摊口令进右下圈，不和搬蛋手重叠。分摊一落地，和原背蛋手回中场。'
        : '留在右侧，不跑回左边。等一分摊落地，再往上进右上二分摊圈，注意躲波。') +
        (hold || '等分摊结束，跟团回 Boss 处集火小怪。'), 'p1carry', 5));
      if (member.role !== 'tank') {
        tasks.push(task('溃烂爆发 · 全员进小怪圈', '小怪刷出后，不背蛋的人先空手进蓝圈，按编号站开。全团留圈等溃烂爆发落地，再躲波去分摊。', 'p1carry', 8));
      } else if (!first) {
        tasks.push(task('第二轮 · 等第一圈结束', '先在波的空档等候，给左上圈的搬蛋手留路，不提前跟进。' + hold, 'p1carry', 11));
      }
      tasks.push(task(first ? '第二轮 · 进左上第一圈' : '第二轮 · 进左下第二圈', (first
        ? '躲开波后听口令进左上圈。分摊结束后退出，让开去左下圈的路线。'
        : '确认第一圈结束，等波让出路线，再听口令进左下圈。不拾蛋。') + hold, 'p1carry', first ? 11 : 12));
      return tasks;
    }
    const side = carrySide(layout, id);
    tasks.push(task('第一轮背蛋', `蛋打空后在${side === 'left' ? '蓝色左区' : '绿色右区'}捡一颗。`, 'p1carry', 4));
    tasks.push(task('第一轮分摊', `先带蛋进小怪圈躲「溃烂爆发」，与其他搬蛋手站开。随后接下方实体尾巴分摊，站${firstSoakRows[id]}。分摊落地后清蛋，和一组回中场。`, 'p1carry', 5));
    tasks.push(task('分摊后回 Boss', '从中场跟焱喵带的小怪回 Boss 旁，到位后集火小怪。', 'p1carry', 6));
    const early = layout.second.carriers.some(item => item.id === id);
    tasks.push(task('第二轮背蛋', early ? `第二批蛋打空后先捡一颗。面对 Boss，在蓝圈内${blueCircleSpots[id]}，带蛋留在圈内等溃烂爆发落地。`
      : '先空手进蓝圈，等溃烂爆发落地再捡一颗剩下的蛋，之后带蛋躲波。', 'p1carry', early ? 8 : 9));
    tasks.push(task('背蛋躲波', `${dodges[id]}，实战按波的位置调整。`, 'p1carry', 10));
    const first = layout.followupSoak.firstGroup.some(item => item.id === id);
    tasks.push(task(first ? '第二轮 · 第一分摊' : '第二轮 · 第二分摊', first ? '避开波后带蛋进左侧上方蓝圈。' : '等第一组和波过去，再带蛋进左侧下方蓝圈。', 'p1carry', first ? 11 : 12));
    return tasks;
  }

  function p1Drill(layout, member) {
    if (!member || member.role === 'tank' || fixedP1Tank(member.slotId)) return null;
    const group = p1Group(layout, member);
    const label = p1SoakChoices.find(([id]) => id === group)?.[1];
    if (!label) return null;
    const cues = p1Tasks(layout, member);
    return { group, label, cues, order: cues.map(cue => cue.step - 1) };
  }

  const isP2Bench = unit => unit?.p2Status === 'bench';
  const p2Placement = unit => isP2Bench(unit) ? 'bench' : unit.side || '';

  function groupP2Roster(members) {
    const groups = new Map([['west', []], ['east', []], ['bench', []], ['', []]]);
    for (const unit of members) (groups.get(p2Placement(unit)) ?? groups.get('')).push(unit);
    return groups;
  }

  function p2RoleRows(members, roleFor = unit => unit.role) {
    const tank = { id: 'tank', label: '坦克', units: [] };
    const healer = { id: 'healer', label: '治疗', units: [] };
    const dps = { id: 'dps', label: 'DPS', units: [] };
    for (const unit of members) {
      const role = roleFor(unit);
      if (!role) dps.label = 'DPS / 待登记';
      (role === 'tank' ? tank : role === 'healer' ? healer : dps).units.push(unit);
    }
    return [tank, healer, dps];
  }

  function assignP2Side(unit, side) {
    if (side !== '' && !p2Sides.some(group => group.id === side)) return null;
    const moved = unit.side !== side;
    if (moved) Object.assign(unit, { side, team: '', upper: '', lower: '', kick: '', pickupBatch: '' });
    return { moved };
  }

  function moveP2Member(unit, destination, members) {
    if (p2Placement(unit) === destination) return null;
    if (destination === 'bench') {
      unit.p2Status = 'bench';
      return { state: 'benched', conflicts: [] };
    }
    if (!p2Sides.some(side => side.id === destination)) return null;
    const returning = isP2Bench(unit);
    const { moved } = assignP2Side(unit, destination);
    unit.p2Status = '';
    const conflicts = [];
    if (returning && !moved) {
      const teammates = [...members].filter(other => other.id !== unit.id && !isP2Bench(other) && other.side === destination);
      for (const field of ['upper', 'lower', 'kick']) {
        const value = unit[field];
        if (!value || value === 'none' || (field === 'kick' && value === 'backup')) continue;
        if (!teammates.some(other => other[field] === value)) continue;
        unit[field] = '';
        if (field === 'upper') unit.pickupBatch = '';
        conflicts.push(field);
      }
    }
    return { state: moved ? 'reassigned' : 'restored', conflicts };
  }

  function p2EggMembers(members, side) {
    return [...members].filter(unit => unit.side === side && !isP2Bench(unit));
  }

  function findP2EggOwners(members, side, field, egg) {
    return side && egg && egg !== 'none' ? p2EggMembers(members, side).filter(unit => unit[field] === egg) : [];
  }

  function p2BatchRows(units, batches) {
    return batches.map(eggs => eggs.map((egg, index) => ({
      egg: String(egg),
      order: String(index + 1).padStart(2, '0'),
      owners: units.filter(unit => !isP2Bench(unit) && unit.upper === String(egg))
    })));
  }

  function p2BatchDisplayRows(units, batches, doorwayEggs) {
    return {
      regular: p2BatchRows(units, batches.map(eggs => eggs.filter(egg => !doorwayEggs.includes(egg)))),
      doorway: p2BatchRows(units, [doorwayEggs])[0].map(spot => ({
        ...spot, batch: batches.findIndex(eggs => eggs.includes(Number(spot.egg))) + 1
      }))
    };
  }

  function changeP2Egg(unit, field, value, members) {
    const otherOwners = findP2EggOwners(members, unit.side, field, value).filter(other => other.id !== unit.id);
    if (otherOwners.length > 1) return { error: '这个蛋位有重复分工，请先清除多余的分配。' };
    const [other] = otherOwners;
    const previous = unit[field] || '';
    const conflict = (member, egg) => egg === 'large' && member[field === 'upper' ? 'lower' : 'upper'] === 'large';
    if (conflict(unit, value) || (other && conflict(other, previous))) {
      return { error: '同一人不能同时搬两颗大蛋。请先改另一条通道。' };
    }
    if (field === 'upper' && previous !== value) {
      const previousBatch = unit.pickupBatch || '';
      unit.pickupBatch = other?.pickupBatch || '';
      if (other) other.pickupBatch = isSmallEgg(previous) ? previousBatch : '';
    }
    unit[field] = value;
    if (other) other[field] = previous;
    return { unit, other };
  }

  function editP2EggOrder(members, memberId, egg, batch) {
    const roster = [...members];
    const unit = roster.find(member => member.id === memberId);
    if (!unit || isP2Bench(unit) || !p2Sides.some(group => group.id === unit.side)) {
      return { error: '请先把团员放到左组或右组。' };
    }
    const smallEgg = isSmallEgg(egg) && !(unit.side === 'west' && egg === '8');
    if (!smallEgg && !['', 'none', 'large'].includes(egg)) return { error: '这个蛋位不在本侧。' };
    if (batch && (!smallEgg || !isPickupBatch(batch))) return { error: '只有通道 1 小蛋可以选择 1–3 搬。' };
    const previous = unit.upper || '';
    if (egg === previous && batch === (unit.pickupBatch || '')) return {};
    if (findP2EggOwners(roster, unit.side, 'upper', egg).length > 1 ||
        (egg !== previous && findP2EggOwners(roster, unit.side, 'upper', previous).length > 1)) {
      return { error: '这个蛋位有重复分工，请在 P2 团队分工里先处理。' };
    }
    const result = egg === previous ? { unit } : changeP2Egg(unit, 'upper', egg, roster);
    if (!result.error) unit.pickupBatch = batch;
    return result;
  }

  const p2LargeEggs = [
    { field: 'upper', label: '远端大蛋', route: '通道 1' },
    { field: 'lower', label: '近端大蛋', route: '通道 2' }
  ];

  function editP2LargeEgg(members, side, field, memberId) {
    if (!p2Sides.some(group => group.id === side) || !p2LargeEggs.some(egg => egg.field === field)) {
      return { error: '找不到这个大蛋位。' };
    }
    const lineup = p2EggMembers(members, side);
    const owners = findP2EggOwners(lineup, side, field, 'large');
    if (owners.length > 1) return { error: '这个大蛋有重复分工，请在 P2 团队分工里先处理。' };
    const previous = owners[0];
    const unit = memberId ? lineup.find(member => member.id === memberId) : previous;
    if (memberId && !unit) return { error: '只能选本侧的出战成员。' };
    if (!unit || (memberId && unit === previous)) return {};
    if (memberId && field === 'upper' && findP2EggOwners(lineup, side, field, unit.upper).length > 1) {
      return { error: '这名团员的小蛋位有重复分工，请先在 P2 团队分工里处理。' };
    }
    return changeP2Egg(unit, field, memberId ? 'large' : '', lineup);
  }

  function p2EggDropPlan(unit, { p2EggDrop, orderSide, orderEgg, orderBatch }, currentBatch) {
    if (!unit.side || unit.side !== orderSide || isP2Bench(unit) || unit.upper === 'large') return null;
    if (p2EggDrop === 'spot' && isSmallEgg(orderEgg) && orderEgg !== unit.upper) {
      return { egg: orderEgg, batch: null };
    }
    if (!isSmallEgg(unit.upper)) return null;
    if (p2EggDrop === 'clear') return { egg: '', batch: '' };
    if (p2EggDrop === 'batch' && isPickupBatch(orderBatch) && Number(orderBatch) !== currentBatch) {
      return { egg: unit.upper, batch: orderBatch };
    }
    return null;
  }

  function p2Tasks(settings, pickupGroups = defaultPickupGroups(settings.side)) {
    if (isP2Bench(settings)) return [];
    const { side, team, upper, lower, kick, role } = settings;
    const west = side === 'west';
    const lane = team ? `${team} 队 · ${west ? '西侧' : '东侧'}` : west ? '西侧 · 左 1/2 队' : '东侧 · 右 3/4 队';
    const plan = window.M8_P2_PLAN;
    const largeConflict = upper === 'large' && lower === 'large';
    const tasks = [];
    function add(title, detail, scene, step, cue, kind, pending = false) {
      tasks.push({
        ...task(title, detail, scene, step, pending),
        cue, kind,
        exampleTime: plan?.time?.(scene, step)
      });
    }
    const hasStep = (scene, step) => plan?.order?.(scene, step) != null;
    add(side ? lane : '分路待登记', side ?
      `上楼后${west ? '右拐' : '左拐'}，沿本侧走廊进场。` :
      '确认自己走西侧（左 1/2 队）还是东侧（右 3/4 队）。', 'lanes', 1, '转 P2 后', 'route', !side);

    if (hasStep('kicks', 4)) {
      add('留意守卫「恶意」', '本侧主断接「恶意」，全队赶在第二次孵化前击杀守卫。', 'kicks', 4, '守卫开始读条', 'kick');
    }
    if (kick !== 'none') {
      add(kick ? '先认本侧打断目标' : '打断分工待登记', kick ?
        '进场前认好本侧大怪标记，出怪后按标记和敌对框架锁定自己的目标。' :
        '本侧两只怪各排一、二、三断。确认自己的目标、轮次或备断任务。', 'kicks', 1, '交大蛋前', 'kick', !kick);
      if (kick === 'backup') {
        add(interrupts[kick], '门口、心脏出现、易伤剩约 5 秒各有一轮。听清漏的是哪只再补。', 'kicks', 2, '主断喊补时', 'kick');
      } else if (kick) {
        const round = kickRounds[kick.at(-1)];
        add(interrupts[kick], round.detail, 'kicks', round.step, round.cue, 'kick');
      }
    }

    if (role === 'tank') {
      add('坦克带位 · 门内停，再去蛋堆', '进本侧通道 1 后在门内近端停怪。近战准备引毒牙时，顺通道把守卫带到深处小蛋侧。近战跟你，远程和治疗留门口侧。', 'fangs', 1, '先接怪 · 引毒牙再带', 'fang');
    }
    const approach = role === 'tank' ? '停在蛋堆侧稳住守卫，不把怪带过中间的断线点。若你被点，按同侧口令调整，先不提前拉断。' :
      role === 'healer' ? '留门口侧，小步避水，抬满本侧血量。若你被点，把线预拉到只差一步。' :
      '小步避水，预拉到再走一步就断的距离。停住等团减和同断口令。';
    add('毒牙连线 · 预拉到差一步', approach, 'fangs', 2, '毒牙点名后', 'fang');
    add('毒牙连线 · 同侧六线同断', '被点的人从近战和远程两侧进同一个 DK 罩，团减覆盖后听同一个口令断线。断完离开毒水。',
      'fangs', 3, '开怪约 3:33 · 听本侧口令', 'fang');

    if (side) {
      const pickupGroup = pickupGroups.findIndex(group => group.includes(Number(upper))) + 1;
      const eggs = [
        { assignment: upper, eggName: `${upper} 号小蛋`, laneNumber: 1, pickup: 2 },
        { assignment: lower, laneNumber: 2, pickup: 3 }
      ];
      for (const { assignment, eggName, laneNumber, pickup } of eggs) {
        const isLarge = assignment === 'large';
        const carrying = assignment && assignment !== 'none';
        const secondRoom = laneNumber === 2;
        add(!assignment ? `通道 ${laneNumber} · 蛋位待登记` :
          isLarge ? `通道 ${laneNumber} · 等大蛋口令` : secondRoom ? '通道 2 · 小蛋留地孵化' :
          carrying ? `通道 ${laneNumber} · 搬${eggName}${laneNumber === 1 && pickupGroup ? `（第 ${pickupGroup} 组）` : ''}` : `通道 ${laneNumber} · 跟组`,
          !assignment ? (secondRoom ? '确认本侧坦克负责 3 号近端大蛋。其余人帮忙破壳，小蛋在原地孵化。' : '在分工里选自己的蛋位，或选此通道无搬蛋任务。') :
          isLarge ? (secondRoom ? (role === 'tank' ? '先接住原地孵化的幼体，约 4:11 听口令拿 3 号近端大蛋。' :
            '留意 3 号近端大蛋，约 4:11 听取蛋口令。') :
            '先护送队伍到坩埚房，再按口令折返取远端大蛋。') :
          secondRoom ? (role === 'tank' ? '两颗小蛋孵化后接幼体，带回坩埚房集中打。' : '打破两颗小蛋的护盾后留地孵化，等坦克把幼体带回坩埚房。') :
          carrying ? '等本组口令，前一组捡完才进。捡后沿原队列步行，禁位移、加速和换道。' :
            '跟本侧队伍处理小怪和蛋壳，将拾取位置留给已分配的队友。',
        'lanes', pickup, laneNumber === 1 && pickupGroup ? `第 ${pickupGroup} 组拾取` : laneNumber === 1 ? '守卫倒下后' : '进入第二通道后', 'egg', !assignment);
      }
      if (hasStep('lanes', 4)) {
        const carriesFirstSmall = upper && upper !== 'none' && upper !== 'large';
        const escortsTeam = upper === 'large';
        const doorwayHealer = role === 'healer' && upper === 'none';
        add(carriesFirstSmall ? `交${upper} 号小蛋` : escortsTeam ? '护送背蛋组到坩埚房' :
          doorwayHealer ? '门口照看背蛋组' : '转火坩埚旁的幼体',
          carriesFirstSmall ? '按原队列步行把小蛋交到门口坩埚。搬运掉血时开个人减伤或交治疗石。' :
          escortsTeam ? '先陪背蛋组回本侧坩埚房，约 4:11 再按口令折返拿远端大蛋。' :
          doorwayHealer ? '站门口给经过的背蛋手抬血。等交蛋后随队推进。' :
          '等背蛋组交到本侧坩埚，集火出现的幼体，再随队推进。',
          'lanes', 4, '第一批小蛋到坩埚', 'egg');
      }
      if (hasStep('lanes', 5) && (upper === 'large' || lower === 'large')) {
        const route = upper === 'large' ? '从坩埚房折返通道 1 取远端大蛋' : '在通道 2 取 3 号大蛋';
        add(largeConflict ? '两颗大蛋需分给两人' : '拾取指定大蛋',
          largeConflict ? '当前角色同时登记了两颗大蛋。请保留自己的蛋，另一颗分给本侧队友。' :
          `开怪约 4:11 听口令，${route}。取到后步行带回本侧坩埚。`,
          'lanes', 5, '开怪约 4:11 · 听口令', 'egg', largeConflict);
      }
    }
    if (side && hasStep('lanes', 6)) {
      const carriesLarge = upper === 'large' || lower === 'large';
      const tankHandoff = role === 'tank' && lower === 'large';
      add(carriesLarge ? '两侧听同一口令交大蛋' : '坩埚房打幼体，给大蛋组让路',
        carriesLarge ? '到本侧坩埚先报到。约 4:28，两侧听同一口令交蛋。' +
          (tankHandoff ? '交完接好本侧两只大怪。' : '') :
        '跟坦克打从通道 2 带回来的幼体，给大蛋手留路。交蛋后躲落点并识别大怪。',
        'lanes', 6, '开怪约 4:28 · 两侧一起交', 'egg');
    }
    if (hasStep('lanes', 7)) {
      add(role === 'tank' ? '本侧两只首断后，带怪过门' : '走传送门回中场', role === 'tank'
        ? '两只厄鳞都报首断成功，接稳后带到本侧传送门。回主台先稳怪，不换打断标记，留意背后来波。'
        : '首断确认后随队点门回中场。躲心脏出现时的背后波和易伤末段的侧波，兼顾后两轮打断。',
      'lanes', 7, '第一轮打断完成后', 'route');
    }
    if (plan?.order) {
      tasks.sort((left, right) => (plan.order(left.scene, left.step) ?? 999) - (plan.order(right.scene, right.step) ?? 999));
    }
    return tasks;
  }

  function p2Drill(member, pickupGroups) {
    const side = p2Sides.find(group => group.id === member?.side);
    if (!side || isP2Bench(member) || !window.M8_P2_PLAN) return null;
    const titles = {
      1: side.id === 'west' ? '左组 · 上楼后右拐' : '右组 · 上楼后左拐',
      5: member.upper === 'large' ? '折返拿通道 1 远端大蛋' : '拿通道 2 近端大蛋'
    };
    const cues = p2Tasks(member, pickupGroups).filter(task => task.scene === 'lanes')
      .map(task => ({ ...task, title: task.pending ? task.title : titles[task.step] ?? task.title }));
    return {
      group: [member.side, member.team, member.upper, member.lower, ...cues.map(cue => cue.title)].join(':'),
      label: member.team ? `${member.team} 队 · ${side.label}` : side.label,
      cues,
      order: cues.map(cue => cue.step - 1)
    };
  }

  function laterTasks(phase, settings, drills) {
    const { role, relay } = settings;
    if (phase === 'P3') {
      const tasks = [
        task('一台 · 收滑卵', role === 'tank'
          ? '按分工把两侧滑卵拉进安全区。坦克机制过后收后刷的滑卵。'
          : '在人群安全区集合。中箭头时离开人群，波的方向也要绕开滑卵。', 'platform', 4),
        task('二台 · 进罩', role === 'tank'
          ? '和另一坦先在罩内站好，让击退落点也留在罩内。按分工接尖啸者。'
          : '跟大团进罩。分摊时留出坦克击退的落点，躲完波再听换台。', 'platform', 5),
        task('三台 · 被奔驰标点名时', '去本台右下，三叉波朝空位，给队伍和蛋留出安全缝。', 'platform', 2)
      ];
      if (role === 'healer') tasks.push(task('四台 · 治疗', '去本台右下。', 'platform', 3));
      if (role === 'tank') tasks.push(task('四台 · 担任不跳坦时', '向左挪，给右下的治疗留空间。', 'platform', 3));
      if (!role) tasks.push(task('岗位待登记', '登记坦克、治疗或输出岗位后可查看对应的四台安排。', 'platform', 3, true));
      return tasks;
    }
    const routes = drills.find(drill => drill.scene === 'relay').relay_groups;
    const tasks = ['1', '2', '3'].includes(relay) ? routes.map((groups, index) => {
      const marks = ['三角', '星星', '红叉'];
      const steps = groups[Number(relay) - 1].map(([beat, key]) => `${beat === 1 ? '1*' : beat} 拍 ${markerNames[key]}`);
      return task(`DFT ${relay} 组 · 首拍${marks[index]}`, steps.join(' → '), 'relay', index + 1);
    }) : [task(relay === 'none' ? '接力补位' : '接力组待登记', relay === 'none' ? '听指挥再补位，先完成躲波。' : '确认自己的 DFT 组号，再看对应首拍和后续路线。', 'relay', 1, !relay)];
    if (role === 'melee') tasks.push(task('近战 · 看中场蛋', '打中场蛋，按分工拾取。', 'support', 1));
    if (role === 'ranged') tasks.push(task('远程 · 转火边场蛋', '按分工转火边场蛋，先完成本组分摊和躲波。', 'support', 1));
    tasks.push(task('三砸、五砸后的补蛋', '三砸后补没人接的蛋。五砸后全员检查遗漏，优先完成自己的分摊和躲波。', 'support', 3));
    return tasks;
  }

  function enableRosterDrag(control, item, board, { selector, canDrop = target => target !== item, commit, ghostHost }) {
    const doc = control.ownerDocument;
    let gesture;
    let suppressClick = false;

    function updateDrag(event) {
      if (!gesture || gesture.id !== event.pointerId) return;
      const { clientX: x, clientY: y } = event;
      if (!gesture.ghost) {
        if (Math.hypot(x - gesture.x, y - gesture.y) < 7) return;
        const ghost = doc.createElement('span');
        ghost.className = 'roster-drag-ghost';
        ghost.setAttribute('aria-hidden', 'true');
        ghost.append(control.querySelector('.p1-member-label').cloneNode(true));
        (ghostHost ?? doc.body).append(ghost);
        gesture.ghost = ghost;
        item.dataset.dragging = 'true';
      }
      gesture.ghost.style.left = `${x}px`;
      gesture.ghost.style.top = `${y}px`;
      const candidate = doc.elementFromPoint(x, y)?.closest(selector);
      const target = candidate && board.contains(candidate) && canDrop(candidate) ? candidate : null;
      if (gesture.target !== target) {
        if (gesture.target) delete gesture.target.dataset.drop;
        gesture.target = target;
        if (target) target.dataset.drop = 'true';
      }
    }

    function clearDrag(event) {
      if (!gesture || gesture.id !== event.pointerId) return;
      if (gesture.target) delete gesture.target.dataset.drop;
      gesture.ghost?.remove();
      delete item.dataset.dragging;
      gesture = null;
    }

    control.addEventListener('pointerdown', event => {
      if (gesture || !event.isPrimary || event.button !== 0) return;
      suppressClick = false;
      gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, target: null };
      control.setPointerCapture(event.pointerId);
    });
    control.addEventListener('pointermove', updateDrag);
    control.addEventListener('pointerup', event => {
      if (!gesture || gesture.id !== event.pointerId) return;
      updateDrag(event);
      const target = gesture.target;
      suppressClick = Boolean(gesture.ghost);
      clearDrag(event);
      if (target) commit(target);
    });
    control.addEventListener('pointercancel', clearDrag);
    control.addEventListener('lostpointercapture', clearDrag);
    control.addEventListener('click', event => {
      if (!suppressClick || event.detail === 0) return;
      suppressClick = false;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);
  }

  function mount(library, { phase, redraw, open, paintEggOverview }) {
    const $ = id => document.getElementById(id);
    const root = $('personal-tasks');
    const member = $('personal-member');
    const actions = $('personal-actions');
    const groupBoard = $('p1-groups');
    const laneBoard = $('p2-groups');
    const stepCue = $('step-personal');
    const positionsKey = $('p1-position-key');
    const content = $('personal-content');
    const settingsPane = $('personal-settings');
    const fields = $('personal-fields');
    const slots = new Map(library.carryLayout.positions.map(unit => [unit.id, unit]));
    const store = window.M8PersonalRoster;
    const { members, selected, save, fromDraft } = store.load(slots);
    let usesP2Draft = fromDraft;
    const p2Identity = name => {
      const unit = [...members.values()].find(member => member.name === name);
      const draft = store.p2Identity(name);
      return {
        name: unit?.name ?? (usesP2Draft ? draft.name : name),
        playerClass: unit && store.classFor(unit, slots) || draft.playerClass
      };
    };
    const labels = new Map([...slots.values()].map(unit => [unit.name, unit.id]));
    const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const labelPattern = new RegExp([...labels.keys()].sort((a, b) => b.length - a.length).map(escape).join('|'), 'g');
    const scenePhases = new Map(library.clips.map(clip => [clip.scene, clip.phase]));
    let activePhase = phaseNames.includes(phase) ? phase : 'P1';
    let trainingScene;
    let trainingStep;
    let slotOwners = new Map();
    let support = [];
    let removed;
    let carrySwapMode = false;
    let carrySwapSource = '';
    const option = (text, value) => new Option(text, value);
    const chosen = () => members.get(member.value);
    const activeP2Roster = () => [...members.values()].filter(unit => !isP2Bench(unit));
    const labelNames = text => text.replace(labelPattern, name => slotOwners.get(labels.get(name))?.name ?? '待分配');
    const nameKey = name => name.normalize('NFKC').trim().toLowerCase();

    function p2PickupGroups(side) {
      const defaults = defaultPickupGroups(side);
      const overrides = new Map();
      for (const unit of activeP2Roster()) {
        if (unit.side !== side || !isSmallEgg(unit.upper)) continue;
        const batch = unit.pickupBatch;
        overrides.set(unit.upper, overrides.has(unit.upper) ? '' : batch);
      }
      const groups = defaults.map(() => []);
      for (const [index, eggs] of defaults.entries()) {
        for (const egg of eggs) {
          const batch = overrides.get(String(egg));
          groups[isPickupBatch(batch) ? Number(batch) - 1 : index].push(egg);
        }
      }
      return groups;
    }

    const participantP2Tasks = unit => p2Tasks(unit, p2PickupGroups(unit.side));

    function feedback(text) {
      $('personal-feedback').hidden = !text && !removed;
      $('personal-status').textContent = text;
      $('personal-undo').hidden = !removed;
    }

    function persist(text = '') {
      const stored = save(member.value, usesP2Draft);
      feedback(stored ? text : '浏览器存储不可用，当前修改可导出为名单文件。');
      return stored;
    }

    function saveP2Edit(message, markCustom = true) {
      if (markCustom) usesP2Draft = false;
      const stored = persist(message);
      renderFields();
      renderCards();
      redraw();
      return { message: stored ? message : '浏览器存储不可用，当前修改可导出为名单文件。' };
    }

    function eggOwners(side, field, egg) {
      return findP2EggOwners(members.values(), side, field, egg);
    }

    function updateP2(id, field, value) {
      const unit = members.get(id);
      if (!unit) return { error: '找不到这个团员。' };
      if (isP2Bench(unit)) return { error: '请先把团员从替补区拖回出战组。' };
      if (field === 'team') {
        const teamSide = store.sideForTeam(value);
        const side = teamSide || value;
        const result = assignP2Side(unit, side);
        if (!result) return { error: '无效的 P2 小队或分路。' };
        unit.team = teamSide ? value : '';
        return saveP2Edit(result.moved ? `已调整 ${unit.name} 的分路，请重新分配本侧蛋位和打断。` : `已更新 ${unit.name} 的小队。`);
      }
      if (!unit.side) return { error: '先给团员选择小队或分路。' };
      if (field === 'pickupBatch') {
        if (!isSmallEgg(unit.upper)) return { error: '只有通道 1 小蛋可以设置搬运批次。' };
        if (eggOwners(unit.side, 'upper', unit.upper).length > 1) return { error: '请先处理这个蛋位的重复分工。' };
        unit.pickupBatch = value;
        return saveP2Edit(`已更新 ${unit.name} 的小蛋批次。`);
      }

      const { other, error } = changeP2Egg(unit, field, value, members.values());
      if (error) return { error };
      return saveP2Edit(other ? `已调整 ${unit.name} 和 ${other.name} 的蛋位。` : `已更新 ${unit.name} 的蛋位。`);
    }

    function updateTeamBatch(team, batch) {
      const carriers = activeP2Roster().filter(unit => unit.team === team && isSmallEgg(unit.upper));
      if (!carriers.length) return { error: `${team} 队还没有分配通道 1 小蛋。` };
      const duplicate = carriers.find(unit => eggOwners(unit.side, 'upper', unit.upper).length > 1);
      if (duplicate) return { error: `请先处理 ${duplicate.upper} 号小蛋的重复分工。` };
      for (const unit of carriers) unit.pickupBatch = batch;
      return saveP2Edit(`已更新 ${team} 队 ${carriers.length} 位小蛋手的批次。`);
    }

    function rebuild(selectedId) {
      slotOwners = new Map([...members.values()].filter(unit => unit.slotId).map(unit => [unit.slotId, unit]));
      member.replaceChildren(option('选择你的角色', ''));
      for (const [id, unit] of members) {
        const originalName = slots.get(id)?.name;
        member.add(option(unit.name === originalName ? displayNames[id] || unit.name : unit.name, id));
      }
      member.value = members.has(selectedId) ? selectedId : '';
    }

    function refresh(id, text) {
      carrySwapSource = '';
      rebuild(id);
      persist(text);
      renderFields();
      renderCards();
      redraw();
    }

    function nameError(value, currentId = '') {
      if (!value.trim()) return '请输入角色名。';
      if (value.length > 24 || /[\x00-\x1f\x7f]/.test(value)) return '角色名需在 24 字以内。';
      if ([...members.values()].some(unit => unit.id !== currentId && nameKey(unit.name) === nameKey(value))) return '这个角色名已经存在。';
      return '';
    }

    function markTrainingStep() {
      renderPositionKey();
      for (const card of actions.children) {
        if (card.dataset.scene === trainingScene && Number(card.dataset.step) === trainingStep) {
          card.setAttribute('aria-current', 'step');
        } else {
          card.removeAttribute('aria-current');
        }
      }
      if (!stepCue) return;
      const participant = chosen();
      const phase = scenePhases.get(trainingScene);
      const cues = participant && (phase === 'P1' ? p1Tasks(library.carryLayout, participant) :
        phase === 'P2' ? participantP2Tasks(participant) : phase === 'P3' ? laterTasks(phase, participant, library.clips) : []);
      const active = cues && cues.find(item => item.scene === trainingScene && item.step === trainingStep && !item.pending);
      stepCue.hidden = !active;
      if (active) {
        stepCue.querySelector('strong').textContent = `${participant.name} · ${active.title}`;
        stepCue.querySelector('p').textContent = phase === 'P1' ? labelNames(active.detail) : active.detail;
      }
    }

    function renderPositionKey() {
      const opening = trainingStep === 5;
      const circle = trainingStep === 7 || trainingStep === 8;
      const includesBothGroups = opening || circle;
      const group = trainingStep === 11 ? 'soak-1' : trainingStep === 12 ? 'soak-2' : '';
      const units = trainingScene === 'p1carry' && (includesBothGroups || group)
        ? support.filter(unit => includesBothGroups || unit.group === group) : [];
      positionsKey.hidden = !units.length;
      if (!units.length) return;
      positionsKey.querySelector('h4').textContent = opening ? '首轮分摊 · 站位对照'
        : circle ? '蓝圈补位' : p1Groups.find(item => item.id === group).label + ' · 站位对照';
      positionsKey.querySelector('ol').replaceChildren(...units.map(unit => {
        const row = document.createElement('li');
        row.dataset.p1Group = unit.group;
        const number = document.createElement('span');
        number.className = 'p1-position-number';
        number.textContent = unit.number;
        row.append(number, groupMemberLabel(unit));
        return row;
      }));
    }

    function groupMemberLabel(unit, useSpecArt = false, spec = null) {
      const label = document.createElement('span');
      label.className = 'p1-member-label';
      const replay = window.M8_TACTICAL_REPLAY;
      const classKey = store.classFor(unit, slots);
      const classArt = useSpecArt ? replay?.art[replay.classIcon(classKey)] : null;
      const specArt = spec ? replay?.specAsset(spec.id) : null;
      const roleArt = roles[unit.role] && library.art['role-' + unit.role];
      const icon = specArt || classArt || roleArt;
      if (icon) {
        const image = document.createElement('img');
        image.src = icon;
        image.alt = '';
        image.width = image.height = useSpecArt ? 20 : 16;
        image.draggable = false;
        image.className = useSpecArt ? 'p2-member-icon' : 'p1-member-role';
        if (specArt && classArt) {
          image.addEventListener('error', () => { image.src = classArt; }, { once: true });
        }
        label.append(image);
      }
      const name = document.createElement('span');
      name.className = 'p1-member-name';
      name.textContent = unit.name;
      const color = replay?.colors[classKey];
      if (color) name.style.color = color;
      label.append(name);
      return label;
    }

    function inspectMember(unit, useSpecArt = false) {
      const inspect = document.createElement('button');
      inspect.type = 'button';
      inspect.dataset.memberId = unit.id;
      const spec = useSpecArt ? store.p2SpecFor(unit, slots) : null;
      inspect.append(groupMemberLabel(unit, useSpecArt, spec));
      const position = roles[unit.role] || '岗位待登记';
      inspect.title = spec ? `${unit.name} · ${spec.label}${store.classes[spec.playerClass]} · ${position}`
        : `${unit.name} · ${position}`;
      inspect.setAttribute('aria-label', inspect.title);
      inspect.setAttribute('aria-pressed', String(member.value === unit.id));
      return inspect;
    }

    function showMember(unit, phase = 'P1') {
      member.value = unit.id;
      activePhase = phase;
      selectMember();
      member.focus();
    }

    function bindRosterMember(inspect, unit, phase) {
      const next = store.nextFlexSpec(unit, slots);
      if (!next) {
        inspect.addEventListener('click', () => showMember(unit, phase));
        return;
      }
      inspect.title += ` · 双击切换为${next.role === 'healer' ? '奶骑' : '术士'}`;
      inspect.setAttribute('aria-description', '双击或按 Shift+Enter 切换岗位');
      inspect.addEventListener('click', () => {
        if (member.value === unit.id && activePhase === phase) return;
        member.value = unit.id;
        activePhase = phase;
        // The first click must leave the same nameplate in the DOM for the double-click.
        selectMember({ keepRoster: true });
      });
      function switchSpec() {
        Object.assign(unit, { classKey: next.playerClass, role: next.role });
        const shortName = next.role === 'healer' ? '奶骑' : '术士';
        saveP2Edit(`${unit.name}已切换为${shortName}，原分组和分工保留。`, false);
        (phase === 'P2' ? laneBoard : groupBoard).querySelector(`button[data-member-id="${unit.id}"]`)?.focus({ preventScroll: true });
      }
      inspect.addEventListener('dblclick', switchSpec);
      inspect.addEventListener('keydown', event => {
        if (event.key !== 'Enter' || !event.shiftKey || event.repeat) return;
        event.preventDefault();
        switchSpec();
      });
    }

    function changeCarrySlots(from, to) {
      const swap = swapCarrySlots(library.carryLayout, members, from, to, unit => store.classFor(unit, slots));
      if (!swap) return false;
      carrySwapSource = '';
      const { source, target } = swap;
      refresh(member.value, target ? `${source.name}与${target.name}已交换搬蛋位，演示已更新。`
        : `${source.name}已换到新搬蛋位，演示已更新。`);
      return true;
    }

    function focusCarryControl(slot) {
      groupBoard.querySelector(`[data-carry-slot="${slot}"] button`)?.focus();
    }

    function carrySlot(slot, number) {
      const unit = slotOwners.get(slot);
      const item = document.createElement('li');
      item.className = 'p1-carry-slot';
      item.dataset.carrySlot = slot;
      if (slot === carrySwapSource) item.dataset.source = 'true';
      const control = unit ? inspectMember(unit) : document.createElement('button');
      control.type = 'button';
      if (unit) {
        control.title = `${slotNames[slot]} · ${control.title}`;
        control.setAttribute('aria-description', slotNames[slot]);
        enableRosterDrag(control, item, groupBoard, {
          selector: '[data-carry-slot]',
          commit({ dataset: { carrySlot: target } }) {
            if (changeCarrySlots(slot, target)) focusCarryControl(target);
          }
        });
      } else {
        control.textContent = '空位';
        control.setAttribute('aria-label', `${slotNames[slot]} · 空位`);
        control.dataset.vacant = 'true';
      }
      const tag = document.createElement('span');
      tag.className = 'p1-carry-slot-number';
      tag.setAttribute('aria-hidden', 'true');
      tag.textContent = number;
      control.prepend(tag);
      control.addEventListener('click', () => {
        if (!carrySwapMode) {
          if (unit) showMember(unit);
          return;
        }
        if (carrySwapSource && carrySwapSource !== slot) changeCarrySlots(carrySwapSource, slot);
        else {
          carrySwapSource = unit && carrySwapSource !== slot ? slot : '';
          renderP1Groups();
        }
        focusCarryControl(slot);
      });
      item.append(control);
      return item;
    }

    function carryBoard() {
      const board = document.createElement('div');
      board.className = 'p1-carry-board';
      for (const zone of carryZones) {
        const cell = document.createElement('section');
        cell.className = 'p1-carry-zone';
        cell.dataset.zone = zone.id;
        const name = document.createElement('h5');
        name.textContent = zone.label;
        const list = document.createElement('ul');
        list.className = 'p1-group-members';
        list.append(...zone.slots.map((slot, index) => carrySlot(slot, index + 1)));
        cell.append(name, list);
        board.append(cell);
      }
      return board;
    }

    function renderP1Groups() {
      support = p1Support(library.carryLayout, members.values(), unit => store.classFor(unit, slots));
      const groups = new Map(p1Groups.map(({ id }) => [id, []]));
      const pending = [];
      for (const unit of members.values()) (groups.get(p1Group(library.carryLayout, unit)) ?? pending).push(unit);
      $('p1-group-cards').replaceChildren(...p1Groups.map(group => {
        const card = document.createElement('article');
        card.className = 'p1-group-card';
        card.dataset.p1Group = group.id;
        const title = document.createElement('h4');
        const groupMembers = groups.get(group.id);
        title.textContent = group.label;
        const count = document.createElement('span');
        count.className = 'p1-group-count';
        count.textContent = groupMembers.length + ' 人';
        title.append(' ', count);
        const detail = document.createElement('p');
        detail.textContent = group.detail;
        const list = document.createElement('ul');
        list.className = 'p1-group-members';
        const empty = document.createElement('p');
        empty.textContent = '暂未登记成员';
        const practice = document.createElement('button');
        practice.type = 'button';
        practice.className = 'p1-group-practice';
        practice.textContent = '看演示 ›';
        practice.setAttribute('aria-label', `看演示 · ${group.label}`);
        practice.addEventListener('click', () => open('p1carry', group.step));
        card.append(title, detail);
        if (group.id === 'carry') {
          const toolbar = document.createElement('div');
          toolbar.className = 'p1-carry-toolbar';
          const swap = document.createElement('button');
          swap.type = 'button';
          swap.id = 'p1-carry-swap';
          swap.setAttribute('aria-pressed', String(carrySwapMode));
          swap.textContent = carrySwapMode ? '退出换位' : '点选换位';
          swap.addEventListener('click', () => {
            carrySwapMode = !carrySwapMode;
            carrySwapSource = '';
            renderP1Groups();
            $('p1-carry-swap').focus();
          });
          const hint = document.createElement('p');
          hint.setAttribute('aria-live', 'polite');
          hint.textContent = !carrySwapMode ? '按住名字拖到目标格'
            : carrySwapSource ? `已选 ${slotOwners.get(carrySwapSource)?.name ?? '团员'}，点目标位置。` : '先点团员，再点要换到的位置。';
          toolbar.append(swap, hint, practice);
          card.append(carryBoard(), toolbar);
        } else {
          for (const unit of groupMembers) {
            const item = document.createElement('li');
            const inspect = inspectMember(unit);
            bindRosterMember(inspect, unit, 'P1');
            item.append(inspect);
            list.append(item);
          }
          card.append(groupMembers.length ? list : empty, practice);
        }
        return card;
      }));
      $('p1-group-pending').hidden = !pending.length;
      $('p1-pending-title').textContent = `待分组 · ${pending.length} 人`;
      $('p1-pending-members').replaceChildren(...pending.map(unit => {
        const label = document.createElement('label');
        label.title = `${unit.name} · ${roles[unit.role] || '岗位待登记'}`;
        label.append(groupMemberLabel(unit));
        const input = document.createElement('select');
        input.setAttribute('aria-label', `${unit.name}的 P1 分摊组`);
        input.append(option('选择分摊组', ''), ...p1SoakChoices.map(([id, text]) => option(text, id)));
        input.addEventListener('change', () => {
          if (!input.value || p1Group(library.carryLayout, unit)) return;
          unit.p1Soak = input.value;
          persist('P1 分组已保存。');
          renderFields(); renderCards(); redraw();
        });
        label.append(input);
        return label;
      }));
    }

    function p2OrderMember(unit) {
      const button = inspectMember(unit, true);
      button.removeAttribute('aria-pressed');
      button.setAttribute('aria-haspopup', 'dialog');
      const duties = [];
      if (unit.upper === 'large') duties.push(['远大蛋', '通道 1 · 远端大蛋']);
      if (unit.lower === 'large') duties.push(['近大蛋', '通道 2 · 近端大蛋']);
      for (const [short, detail] of duties) {
        const badge = document.createElement('span');
        badge.className = 'p2-member-egg';
        badge.textContent = short;
        badge.title = detail;
        button.append(badge);
        button.title += ` · ${detail}`;
      }
      button.setAttribute('aria-label', `调整 ${button.title}`);
      if (unit.upper !== 'large') {
        button.classList.add('p2-order-draggable');
        const currentBatch = p2PickupGroups(unit.side).findIndex(group => group.includes(Number(unit.upper))) + 1;
        enableRosterDrag(button, button, orderCards, {
          selector: '[data-p2-egg-drop]',
          ghostHost: orderPage,
          canDrop: target => Boolean(p2EggDropPlan(unit, target.dataset, currentBatch)),
          commit(target) {
            const plan = p2EggDropPlan(unit, target.dataset, currentBatch);
            if (!plan) return;
            const batch = plan.batch ?? eggOwners(unit.side, 'upper', plan.egg)[0]?.pickupBatch ?? '';
            const result = editP2EggOrder(members.values(), unit.id, plan.egg, batch);
            if (result.error) showOrderFeedback(result.error, true);
            else if (result.unit) finishEggOrderEdit(result);
          }
        });
      }
      button.addEventListener('click', () => openOrderEditor(unit));
      return button;
    }

    function p2Member(unit) {
      const item = document.createElement('li');
      item.className = 'p2-group-member';
      item.dataset.p2RosterMember = unit.id;
      const inspect = inspectMember(unit, true);
      enableRosterDrag(inspect, item, laneBoard, {
        selector: '[data-p2-side]',
        canDrop: target => target.dataset.p2Side !== p2Placement(unit),
        commit({ dataset: { p2Side } }) {
          const change = moveP2Member(unit, p2Side, members.values());
          if (!change) return;
          const { state, conflicts } = change;
          const sideName = p2Sides.find(side => side.id === p2Side)?.label;
          const duties = { upper: '通道 1 蛋位', lower: '通道 2 蛋位', kick: '打断' };
          const message = state === 'benched' ? `已将 ${unit.name} 移到替补，原分工已保留。`
            : state === 'reassigned' ? `${unit.name} 已加入${sideName}，请重新分配本侧蛋位和打断。`
            : conflicts.length ? `${unit.name} 已回到${sideName}，原${conflicts.map(field => duties[field]).join('、')}已被接手，请重新分配。`
            : `${unit.name} 已回到${sideName}，恢复原分工。`;
          saveP2Edit(message, state === 'reassigned' || conflicts.length > 0);
          laneBoard.querySelector(`[data-p2-roster-member="${unit.id}"] button`)?.focus({ preventScroll: true });
        }
      });
      bindRosterMember(inspect, unit, 'P2');
      item.append(inspect);
      return item;
    }

    function p2SideCards(groups, renderRows, dragTarget = false) {
      return p2Sides.map(({ id, label, route }) => {
        const units = groups.get(id);
        const card = document.createElement('article');
        card.className = 'p1-group-card';
        if (dragTarget) card.dataset.p2Side = id;
        else card.dataset.p2OrderSide = id;
        const title = document.createElement('h4');
        const count = document.createElement('span');
        count.className = 'p1-group-count';
        count.textContent = units.length + ' 人';
        title.append(label, count);
        const detail = document.createElement('p');
        detail.textContent = route;
        if (dragTarget) card.append(title, detail);
        else {
          const header = element('header', 'p2-order-side-head');
          header.append(title, detail);
          card.append(header);
        }
        card.append(renderRows(units, id));
        return card;
      });
    }

    function renderP2RoleRows(units) {
      const rows = element('div', 'p2-role-rows');
      for (const role of p2RoleRows(units, unit => store.p2SpecFor(unit, slots)?.role || unit.role)) {
        const row = element('div', 'p2-role-row');
        row.dataset.p2Role = role.id;
        const roleName = element('h5', '', role.label);
        const names = role.units.length ? element('ul', 'p1-group-members') : element('p', '', '暂无');
        if (role.units.length) {
          names.setAttribute('aria-label', role.label);
          names.append(...role.units.map(p2Member));
        }
        row.append(roleName, names);
        rows.append(row);
      }
      return rows;
    }

    function renderP2BatchRows(units, side) {
      const rows = element('div', 'p2-order-batches');
      const labels = ['一搬', '二搬', '三搬'];
      const { regular, doorway } = p2BatchDisplayRows(units, p2PickupGroups(side), window.M8_P2_MAPS?.eggDoorwayGroup?.[side] ?? []);
      const shelves = regular.map((spots, index) => ({ label: labels[index], spots, batch: index + 1 }));
      if (doorway.length) shelves.push({ label: '门口组', spots: doorway });
      const dropTarget = (node, kind, key = '') => {
        Object.assign(node.dataset, { p2EggDrop: kind, orderSide: side, orderEgg: kind === 'spot' ? key : '', orderBatch: kind === 'batch' ? key : '' });
      };
      for (const { label, spots, batch } of shelves) {
        const row = element('div', 'p2-order-batch');
        const header = element('header', 'p2-order-batch-head');
        if (batch) {
          row.dataset.batch = String(batch);
          header.title = '拖小蛋手到这里，只换批次，不换蛋号';
          dropTarget(header, 'batch', String(batch));
        } else row.classList.add('p2-order-doorway');
        const assigned = spots.filter(spot => spot.owners.length === 1).length;
        const count = `${assigned} / ${spots.length} 已排`;
        header.append(element('h5', '', label), element('span', 'p2-order-batch-count', batch ? count : `按各蛋标注批次 · ${count}`));
        row.append(header);
        if (!spots.length) {
          row.append(element('p', 'p2-order-empty p2-order-batch-empty', '本批无蛋'));
        } else {
          const list = element('ol', 'p2-order-spots');
          list.setAttribute('aria-label', label);
          for (const { egg, order, owners, batch: actualBatch } of spots) {
            const spot = element('li', 'p2-order-spot');
            if (!owners.length) spot.classList.add('is-empty');
            if (owners.length > 1) spot.classList.add('is-conflicted');
            dropTarget(spot, 'spot', egg);
            const meta = element('div', 'p2-order-spot-meta');
            const caption = `${egg}号蛋${actualBatch ? ` · ${actualBatch}搬` : ''}`;
            meta.append(element('span', 'p2-order-number', order), element('span', 'p2-order-egg-id', caption));
            const slot = element('div', 'p2-order-slot');
            if (owners.length) slot.append(...owners.map(p2OrderMember));
            else {
              const empty = element('span', 'p2-order-empty p2-order-slot-empty');
              const add = element('span', 'p2-order-add', '+');
              add.setAttribute('aria-hidden', 'true');
              empty.append(add, '待分配');
              slot.append(empty);
            }
            spot.append(meta, slot);
            list.append(spot);
          }
          row.append(list);
        }
        rows.append(row);
      }
      rows.append(renderP2LargeEggs(units, side));
      const others = units.filter(unit => !isSmallEgg(unit.upper));
      const pending = element('details', 'p2-order-other');
      const previous = orderCards.querySelector(`[data-p2-egg-drop="clear"][data-order-side="${side}"]`);
      pending.open = previous?.open ?? true;
      dropTarget(pending, 'clear');
      pending.append(element('summary', '', `未排小蛋 · ${others.length} 人`));
      if (others.length) {
        const list = element('ul', 'p1-group-members');
        list.append(...others.map(unit => {
          const item = element('li');
          item.append(p2OrderMember(unit));
          return item;
        }));
        pending.append(list);
      } else {
        pending.append(element('p', 'p2-order-empty', '可拖到这里取消小蛋分配'));
      }
      rows.append(pending);
      return rows;
    }

    function renderP2LargeEggs(units, side) {
      const row = element('div', 'p2-order-batch p2-order-large');
      const header = element('header', 'p2-order-batch-head');
      const title = element('h5', '', '大蛋');
      const groupName = p2Sides.find(group => group.id === side).label;
      const positions = p2LargeEggs.map(spec => ({ ...spec, owners: findP2EggOwners(units, side, spec.field, 'large') }));
      const count = positions.filter(spot => spot.owners.length === 1).length;
      header.append(title, element('span', 'p2-order-batch-count', `${count} / ${positions.length} 已排`));
      const cards = element('div', 'p2-order-large-spots');
      for (const { field, label, route, owners } of positions) {
        const button = element('button', 'p2-order-large-spot');
        button.type = 'button';
        button.dataset.largeSide = side;
        button.dataset.largeField = field;
        button.setAttribute('aria-haspopup', 'dialog');
        button.setAttribute('aria-label', `分配${groupName}${label}，${owners.map(unit => unit.name).join('、') || '待分配'}`);
        button.classList.toggle('is-empty', !owners.length);
        button.classList.toggle('is-conflicted', owners.length > 1);
        const icon = element('img', 'p2-order-large-icon');
        icon.src = 'assets/replay/egg.webp';
        icon.alt = '';
        icon.width = icon.height = 22;
        const name = element('span', 'p2-order-large-name');
        name.append(icon, element('strong', '', label), element('span', 'p2-order-egg-id', route));
        const carrier = element('span', 'p2-order-large-carrier');
        if (owners.length) {
          for (const unit of owners) carrier.append(groupMemberLabel(unit, true, store.p2SpecFor(unit, slots)));
        } else carrier.append(element('span', 'p2-order-empty', '+ 待分配'));
        button.append(name, carrier);
        button.addEventListener('click', () => openLargeEggEditor(side, field));
        cards.append(button);
      }
      row.append(header, cards);
      return row;
    }

    function renderP2Groups() {
      const groups = groupP2Roster(members.values());
      $('p2-group-cards').replaceChildren(...p2SideCards(groups, renderP2RoleRows, true));
      const pending = groups.get('');
      $('p2-group-pending').hidden = !pending.length;
      $('p2-pending-title').textContent = `待分路 · ${pending.length} 人`;
      $('p2-pending-members').replaceChildren(...pending.map(p2Member));
      const bench = groups.get('bench');
      $('p2-bench-count').textContent = bench.length + ' 人';
      $('p2-bench-empty').hidden = Boolean(bench.length);
      $('p2-bench-members').hidden = !bench.length;
      $('p2-bench-members').replaceChildren(...bench.map(p2Member));
    }

    const eggOverview = $('p2-egg-overview');
    const overviewCanvas = $('p2-overview-canvas');
    const overviewBatches = $('p2-overview-batches');
    const overviewStatus = $('p2-overview-status');
    const overviewDownload = $('p2-overview-download');
    const orderPage = $('p2-order-page');
    const orderCards = $('p2-order-cards');
    const orderFeedback = $('p2-order-feedback');
    const orderEditor = $('p2-order-editor');
    const orderEgg = $('p2-order-egg');
    const orderBatch = $('p2-order-batch');
    const orderError = $('p2-order-edit-error');
    const largeEditor = $('p2-order-large-editor');
    const largeOwner = $('p2-order-large-owner');
    const largeNote = $('p2-order-large-note');
    const largeError = $('p2-order-large-error');
    let orderMember;
    let largeTarget;
    let overviewRequest = 0;
    let overviewUrl;

    function clearOverviewDownload() {
      if (overviewUrl) URL.revokeObjectURL(overviewUrl);
      overviewUrl = undefined;
      overviewDownload.hidden = true;
      overviewDownload.removeAttribute('href');
    }

    const p2EggOwners = (side, lane, egg) => eggOwners(side, lane === 1 ? 'upper' : 'lower', egg)
      .map(unit => ({ ...p2Identity(unit.name), team: unit.team }));
    function p2Healers(side) {
      const lineup = activeP2Roster().filter(unit => unit.side === side);
      return {
        doorway: lineup.filter(unit => unit.role === 'healer' && unit.upper === 'none').map(unit => p2Identity(unit.name)),
        escort: lineup.filter(unit => unit.upper === 'large').map(unit => p2Identity(unit.name))
      };
    }

    function renderEggOrder() {
      orderCards.replaceChildren(...p2SideCards(groupP2Roster(members.values()), renderP2BatchRows));
    }

    function showOrderFeedback(text, error = false) {
      orderFeedback.classList.toggle('is-error', error);
      orderFeedback.textContent = text;
    }

    function finishEggOrderEdit({ unit, other }, text, focusSelector = `button[data-member-id="${unit.id}"]`) {
      const { message } = saveP2Edit(text ?? (other ? `已调整 ${unit.name} 和 ${other.name} 的蛋位。` : `已更新 ${unit.name} 的搬蛋顺序。`));
      renderEggOrder();
      showOrderFeedback(message);
      const button = orderCards.querySelector(focusSelector);
      const details = button?.closest('details');
      if (details) details.open = true;
      button?.focus({ preventScroll: true });
    }

    function updateLargeEggNote() {
      const { side, field } = largeTarget;
      const owners = eggOwners(side, field, 'large');
      const selected = members.get(largeOwner.value);
      const previous = owners[0];
      largeError.textContent = '';
      if (owners.length > 1) largeNote.textContent = '这个大蛋有重复分工，请在 P2 团队分工里先处理。';
      else if (selected && selected !== previous && field === 'upper' && isSmallEgg(selected.upper)) {
        largeNote.textContent = previous ? `保存后与 ${previous.name} 互换远端大蛋和 ${selected.upper} 号小蛋。`
          : `保存后，${selected.name} 原来的 ${selected.upper} 号小蛋会空出来。`;
      } else largeNote.textContent = '只列本侧出战成员。同一人不能同时搬两颗大蛋。';
    }

    function openLargeEggEditor(side, field) {
      largeTarget = { side, field };
      const { label, route } = p2LargeEggs.find(egg => egg.field === field);
      const group = p2Sides.find(group => group.id === side);
      const owners = eggOwners(side, field, 'large');
      $('p2-order-large-edit-title').textContent = `${group.label} · ${route} · ${label}`;
      largeOwner.replaceChildren(option('待分配', ''), ...p2EggMembers(members.values(), side).map(unit => option(unit.name, unit.id)));
      largeOwner.value = owners[0]?.id ?? '';
      largeOwner.disabled = $('p2-order-large-save').disabled = owners.length > 1;
      updateLargeEggNote();
      largeEditor.showModal();
    }

    largeOwner.addEventListener('change', updateLargeEggNote);
    $('p2-order-large-cancel').addEventListener('click', () => largeEditor.close());
    $('p2-order-large-form').addEventListener('submit', event => {
      event.preventDefault();
      const { side, field } = largeTarget;
      const assignee = largeOwner.value;
      const result = editP2LargeEgg(members.values(), side, field, assignee);
      if (result.error) {
        largeError.textContent = result.error;
        return;
      }
      largeEditor.close();
      if (!result.unit) return;
      const { label } = p2LargeEggs.find(egg => egg.field === field);
      const group = p2Sides.find(group => group.id === side);
      const feedback = assignee ? `已将${group.label}${label}分给 ${result.unit.name}。` : `已清空${group.label}${label}的分配。`;
      finishEggOrderEdit(result, feedback, `[data-large-side="${side}"][data-large-field="${field}"]`);
    });

    function updateOrderBatch() {
      const current = orderEgg.value;
      const same = current === orderMember.upper;
      const other = eggOwners(orderMember.side, 'upper', current).find(unit => unit.id !== orderMember.id);
      orderBatch.disabled = !isSmallEgg(current);
      const guide = defaultPickupGroups(orderMember.side).findIndex(group => group.includes(Number(current))) + 1;
      orderBatch.options[0].text = guide ? `按蛋位默认（${guide} 搬）` : '按蛋位默认';
      orderBatch.value = orderBatch.disabled ? '' : (same ? orderMember.pickupBatch : other?.pickupBatch) || '';
      $('p2-order-edit-note').textContent = other ? `保存后与 ${other.name} 互换通道 1 蛋位。`
        : '只改通道 1 的蛋位和批次，分组、通道 2 和打断不变。';
      orderError.textContent = '';
    }

    function openOrderEditor(unit) {
      orderMember = unit;
      $('p2-order-edit-title').textContent = `${unit.name} · ${p2Sides.find(group => group.id === unit.side).label}`;
      const count = unit.side === 'west' ? 7 : 8;
      orderEgg.replaceChildren(option('待分配', ''), option('不搬蛋', 'none'),
        ...Array.from({ length: count }, (_, i) => option(`${i + 1} 号小蛋`, String(i + 1))), option('远端大蛋', 'large'));
      orderEgg.value = unit.upper || '';
      updateOrderBatch();
      orderEditor.showModal();
    }

    $('p2-order-open').addEventListener('click', () => {
      showOrderFeedback('');
      renderEggOrder();
      orderPage.showModal();
    });
    $('p2-order-close').addEventListener('click', () => orderPage.close());
    $('p2-order-edit-cancel').addEventListener('click', () => orderEditor.close());
    orderEgg.addEventListener('change', updateOrderBatch);
    $('p2-order-edit-form').addEventListener('submit', event => {
      event.preventDefault();
      const result = editP2EggOrder(members.values(), orderMember.id, orderEgg.value, orderBatch.value);
      if (result.error) {
        orderError.textContent = result.error;
        return;
      }
      orderEditor.close();
      if (result.unit) finishEggOrderEdit(result);
    });

    async function openEggOverview() {
      const request = ++overviewRequest;
      const roster = activeP2Roster().map(unit => ({ ...unit, classKey: store.classFor(unit, slots) }));
      const groups = window.M8_P2_EGG_OVERVIEW.groups(roster, p2PickupGroups);
      const rows = groups.flatMap(group => group.sections.flatMap(section => section.rows)).filter(row => row.assignedSlot);
      const assigned = rows.filter(row => row.names.length === 1).length;
      const conflicts = rows.filter(row => row.names.length > 1).length;
      const pending = rows.length - assigned - conflicts;
      $('p2-overview-count').textContent = `${rows.length} 个搬运位 · ${assigned} 个已分配 · 4 枚留地孵化`
        + (pending ? ` · ${pending} 个待分配` : '') + (conflicts ? ` · ${conflicts} 个分工冲突` : '');
      $('p2-overview-lists').replaceChildren(...groups.map(({ room, sections }) => {
        const side = document.createElement('section');
        const title = document.createElement('h4');
        title.textContent = room.label;
        const list = document.createElement('ul');
        for (const { rows } of sections) for (const row of rows) {
          const item = document.createElement('li');
          item.textContent = `${row.doorway ? '门口组 · ' : ''}${row.label}${row.batch ? `（第 ${row.batch} 批）` : ''}：${row.assignedSlot ? row.names.join('、') || '待分配' : '留地孵化'}`
            + (row.names.length > 1 ? '（分工冲突）' : '');
          list.append(item);
        }
        side.append(title, list);
        return side;
      }));
      window.M8P2EggOverview.render(overviewBatches, p2EggOwners, p2PickupGroups);
      overviewStatus.hidden = true;
      clearOverviewDownload();
      if (!eggOverview.open) eggOverview.showModal();
      try {
        await paintEggOverview(overviewCanvas, groups);
        if (request !== overviewRequest || !eggOverview.open) return;
      } catch {
        if (request !== overviewRequest || !eggOverview.open) return;
        overviewStatus.textContent = '暂时无法生成 PNG，仍可查看搬运批次图。';
        overviewStatus.hidden = false;
        return;
      }
      overviewCanvas.toBlob(blob => {
        if (!blob || request !== overviewRequest || !eggOverview.open) return;
        overviewUrl = URL.createObjectURL(blob);
        overviewDownload.href = overviewUrl;
        overviewDownload.hidden = false;
      }, 'image/png');
    }

    $('p2-egg-overview-open').addEventListener('click', () => openEggOverview());
    $('p2-egg-overview-map').addEventListener('click', () => openEggOverview());
    $('p2-overview-close').addEventListener('click', () => eggOverview.close());
    eggOverview.addEventListener('close', clearOverviewDownload);

    function renderCards({ keepRoster = false } = {}) {
      groupBoard.hidden = activePhase !== 'P1';
      laneBoard.hidden = activePhase !== 'P2';
      if (keepRoster) {
        for (const button of (activePhase === 'P2' ? laneBoard : groupBoard).querySelectorAll('button[data-member-id]')) {
          button.setAttribute('aria-pressed', String(button.dataset.memberId === member.value));
        }
      } else {
        renderP1Groups();
        if (activePhase === 'P2') renderP2Groups();
      }
      content.hidden = false;
      for (const button of $('personal-phases').children) button.setAttribute('aria-pressed', String(button.textContent === activePhase));
      const participant = chosen();
      settingsPane.hidden = !participant;
      if (!participant) {
        settingsPane.open = false;
        $('personal-origin').textContent = '选择团员后查看个人任务。';
        actions.replaceChildren();
        markTrainingStep();
        return;
      }
      const tasks = activePhase === 'P1' ? p1Tasks(library.carryLayout, participant) :
        activePhase === 'P2' ? participantP2Tasks(participant) : laterTasks(activePhase, participant, library.clips);
      const groupLabel = p1Groups.find(group => group.id === p1Group(library.carryLayout, participant))?.label ?? 'P1 待分组';
      const notes = {
        P1: groupLabel + (fixedP1Tank(participant.slotId) ? ' · 组别仅登记，拉怪任务不变' : ''),
        P2: isP2Bench(participant) ? '当前角色在替补区，拖回出战组后再查看 P2 分工。'
          : window.M8_P2_PLAN ? '分工按当前名单显示。时间参考星智 P2 攻略，实战看读条和团长口令。' : '岗位指引 · 按当前名单显示'
      };
      $('personal-origin').textContent = notes[activePhase] || '岗位指引 · 登记内容仅保存在当前浏览器';
      actions.replaceChildren(...tasks.map(item => {
        const card = document.createElement('article');
        card.className = 'personal-action';
        card.dataset.scene = item.scene;
        card.dataset.step = item.step;
        if (item.pending) card.classList.add('personal-pending');
        if (item.cue) {
          card.classList.add('personal-timed-action');
          const meta = document.createElement('div');
          meta.className = 'personal-action-meta';
          if (item.exampleTime) {
            const time = document.createElement('span');
            time.className = 'personal-example-time';
            time.textContent = item.exampleTime;
            meta.append(time);
          }
          const cue = document.createElement('span');
          cue.className = `personal-action-cue personal-cue-${item.kind}`;
          cue.textContent = item.cue;
          meta.append(cue);
          card.append(meta);
        }
        const title = document.createElement('h3');
        title.textContent = item.title;
        const text = document.createElement('p');
        text.textContent = activePhase === 'P1' ? labelNames(item.detail) : item.detail;
        const link = document.createElement('button');
        link.type = 'button';
        const needsSettings = item.pending;
        link.textContent = needsSettings ? '登记分工 ›' : '看演示 ›';
        link.setAttribute('aria-label', `${needsSettings ? '登记分工' : '看演示'} · ${item.title}`);
        link.addEventListener('click', () => {
          if (needsSettings) {
            settingsPane.open = true;
            settingsPane.querySelector('summary').focus();
          } else open(item.scene, item.step);
        });
        card.append(title, text, link);
        return card;
      }));
      markTrainingStep();
    }

    function setTrainingStep(scene, step) {
      if (trainingScene === scene && trainingStep === step) return;
      const previousPhase = scenePhases.get(trainingScene);
      trainingScene = scene;
      trainingStep = step;
      const nextPhase = scenePhases.get(scene);
      if (nextPhase && nextPhase !== previousPhase && nextPhase !== activePhase) {
        activePhase = nextPhase;
        renderCards();
      } else {
        markTrainingStep();
      }
    }

    function renderFields() {
      const settings = chosen();
      fields.replaceChildren();
      if (!settings) return;
      const nameLabel = document.createElement('label');
      nameLabel.textContent = '角色名';
      const name = document.createElement('input');
      name.name = 'member-name';
      name.maxLength = 24;
      name.value = settings.name;
      name.addEventListener('change', () => {
        const next = name.value.trim();
        const error = nameError(next, settings.id);
        if (error) {
          feedback(error);
          name.value = settings.name;
        } else if (next !== settings.name) {
          settings.name = next;
          rebuild(settings.id);
          persist(`角色名已改为「${next}」。`);
          renderCards();
          redraw();
        }
      });
      nameLabel.append(name);
      fields.append(nameLabel);
      const neutral = [['', '待登记']];
      const noEgg = ['none','此通道无搬蛋任务'];
      const smallEggs = Array.from({length: settings.side === 'west' ? 7 : 8}, (_, index) => [String(index + 1), `${index + 1} 号小蛋`]);
      const controls = [
        ['role', '岗位', Object.entries(roles)],
        ['classKey', '职业', Object.entries(store.classes)],
        ['slotId', 'P1 站位', [...slots].map(([id, original]) => [id, slotNames[id] || original.name, slotOwners.get(id)?.id])],
        ['p1Soak', 'P1 分组', p1SoakChoices],
        ['team', 'P2 小队／分路', teamOptions.slice(1)],
        ['upper', 'P2 通道 1', [noEgg, ...smallEggs, ['large','大蛋']]],
        ['pickupBatch', 'P2 小蛋批次', batches],
        ['lower', 'P2 通道 2', [['none','跟团打小蛋（留地孵化）'], ['large','3 号近端大蛋']]],
        ['kick', 'P2 厄鳞打断', [['none','无打断任务'], ...Object.entries(interrupts)]],
        ['relay', 'P2.5 接力', [['none','备位／听指挥'], ['1','DFT 1 组'], ['2','DFT 2 组'], ['3','DFT 3 组']]]
      ];
      for (const [key, title, choices] of controls) {
        const label = document.createElement('label');
        label.textContent = title;
        const input = document.createElement('select');
        input.name = key;
        const carry = key === 'p1Soak' && p1Group(library.carryLayout, settings) === 'carry';
        const slotClass = key === 'classKey' && store.classFor({ ...settings, classKey: '' }, slots);
        const placeholder = slotClass ? [['', '按站位：' + store.classes[slotClass]]] : neutral;
        const options = carry ? [['', '搬蛋组（由站位决定）']] : [...placeholder, ...choices];
        input.append(...options.map(([value, text, owner]) => {
          const unavailable = owner && owner !== settings.id;
          const isEggField = key === 'upper' || key === 'lower';
          const partner = isEggField && eggOwners(settings.side, key, value).find(unit => unit.id !== settings.id);
          const title = unavailable ? `${text}（${members.get(owner).name}）` : partner ? `${text}（与 ${partner.name} 换位）` : text;
          const item = option(title, value);
          item.disabled = Boolean(unavailable);
          return item;
        }));
        input.value = carry ? '' : key === 'team' ? settings.team || settings.side || '' : settings[key] ?? '';
        input.disabled = carry || (isP2Bench(settings) && ['team', 'upper', 'lower', 'pickupBatch', 'kick'].includes(key)) ||
          (!settings.side && ['upper', 'lower', 'pickupBatch'].includes(key)) ||
          (key === 'pickupBatch' && !isSmallEgg(settings.upper));
        input.addEventListener('change', () => {
          const owner = key === 'slotId' ? slotOwners.get(input.value) : null;
          if (carry || owner && owner.id !== settings.id) return;
          if (['team', 'upper', 'lower', 'pickupBatch'].includes(key)) {
            const { error } = updateP2(settings.id, key, input.value);
            if (error) {
              input.value = settings[key];
              feedback(error);
            }
            fields.querySelector(`[name="${key}"]`)?.focus();
            return;
          }
          settings[key] = input.value;
          if (key === 'slotId') {
            if (p1Group(library.carryLayout, settings) === 'carry') settings.p1Soak = '';
            refresh(settings.id, 'P1 站位已更新。');
            return;
          }
          if (key === 'role' || key === 'kick') usesP2Draft = false;
          persist('分工已保存。');
          renderCards();
          redraw();
        });
        label.append(input); fields.append(label);
      }
    }

    const dialog = $('personal-create-dialog');
    const form = $('personal-create-form');
    const addName = $('personal-create-name');
    const addRole = $('personal-create-role');
    const addClass = $('personal-create-class');
    addRole.append(...Object.entries(roles).map(([key, text]) => option(text, key)));
    addClass.append(...Object.entries(store.classes).map(([key, text]) => option(text, key)));
    $('personal-add').addEventListener('click', () => {
      form.reset();
      addName.setCustomValidity('');
      dialog.showModal();
    });
    $('personal-create-cancel').addEventListener('click', () => dialog.close());
    addName.addEventListener('input', () => addName.setCustomValidity(''));
    form.addEventListener('submit', event => {
      event.preventDefault();
      const name = addName.value.trim();
      const error = nameError(name);
      if (error) {
        addName.setCustomValidity(error);
        addName.reportValidity();
        return;
      }
      const id = 'custom-' + [...crypto.getRandomValues(new Uint32Array(2))].map(number => number.toString(36)).join('-');
      members.set(id, { id, name, slotId: '', role: addRole.value, classKey: addClass.value,
        p1Soak: '', team: '', side: '', upper: '', lower: '', pickupBatch: '', kick: '', relay: '' });
      dialog.close();
      settingsPane.open = true;
      refresh(id, `已新增「${name}」。`);
    });

    $('personal-remove').addEventListener('click', () => {
      const unit = chosen();
      if (!unit || !window.confirm(`删除「${unit.name}」及其分工？`)) return;
      removed = unit;
      members.delete(unit.id);
      settingsPane.open = false;
      refresh('', `已删除「${unit.name}」。`);
    });
    $('personal-undo').addEventListener('click', () => {
      if (!removed) return;
      const error = nameError(removed.name);
      if (error) { feedback(error); return; }
      const unit = removed;
      removed = null;
      if (slotOwners.has(unit.slotId)) unit.slotId = '';
      members.set(unit.id, unit);
      refresh(unit.id, `已恢复「${unit.name}」。`);
    });

    const transfer = $('personal-transfer');
    const fileInput = $('personal-import-file');
    const textButton = $('personal-roster-text');
    const rosterJson = $('personal-roster-json');
    const publishedButton = $('personal-load-published');
    function setRosterText(show) {
      rosterJson.value = show ? store.serialize(members) : '';
      rosterJson.hidden = !show;
      textButton.setAttribute('aria-expanded', String(show));
      if (show) rosterJson.select();
    }
    textButton.addEventListener('click', () => setRosterText(rosterJson.hidden));
    transfer.addEventListener('toggle', () => { if (!transfer.open) setRosterText(false); });
    function replaceRoster(next, message) {
      const previous = member.value;
      members.clear();
      for (const [id, unit] of next) members.set(id, unit);
      usesP2Draft = false;
      removed = null;
      transfer.open = false;
      settingsPane.open = false;
      refresh(previous, message);
    }
    publishedButton.hidden = !store.publishedRoster(slots);
    publishedButton.addEventListener('click', () => {
      const next = store.publishedRoster(slots);
      if (!next || !window.confirm(`载入团队发布的 ${next.size} 人名单？这会替换当前浏览器的分工；需要保留时可先导出。`)) return;
      replaceRoster(next, `已载入团队发布的 ${next.size} 人名单。`);
    });
    $('personal-export').addEventListener('click', () => {
      const url = URL.createObjectURL(new Blob([store.serialize(members)], {type: 'application/json'}));
      const link = document.createElement('a');
      link.download = 'M8-战术名单.json';
      link.href = url;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      transfer.open = false;
      feedback('名单已导出，可以发给需要这份分工的团员。');
    });
    $('personal-import').addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', async () => {
      const [file] = fileInput.files;
      fileInput.value = '';
      if (!file) return;
      try {
        if (file.size > 262144) throw new Error('名单文件太大。');
        const next = store.parseFile(await file.text(), slots);
        if (!window.confirm(`用这份 ${next.size} 人名单替换当前浏览器的名单和分工？`)) return;
        replaceRoster(next, `已导入 ${next.size} 名角色及其分工。`);
      } catch (error) {
        feedback(error.message || '名单导入失败。');
      }
    });

    for (const label of phaseNames) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click', () => { activePhase = label; renderCards(); });
      $('personal-phases').append(button);
    }
    function selectMember(options) {
      settingsPane.open = false;
      persist(); renderFields(); renderCards(options); redraw();
    }
    member.addEventListener('change', () => selectMember());
    const lineup = mountLineup($('p2-lineup-dialog'), {
      getMembers: activeP2Roster,
      update: updateP2,
      updateTeamBatch,
      identity: p2Identity,
      batchFor: (side, egg) => defaultPickupGroups(side).findIndex(batch => batch.includes(Number(egg))) + 1
    });
    $('p2-lineup-open').addEventListener('click', lineup.open);
    root.hidden = false;
    rebuild(selected);
    renderFields(); renderCards();
    return {
      focus: () => chosen()?.id ?? null,
      selection: () => {
        const participant = chosen();
        return participant && !isP2Bench(participant) ? { ...participant } : null;
      },
      p1Formation: () => ({ slots: slotOwners, support }),
      p1Drill: () => p1Drill(library.carryLayout, chosen()),
      p2Drill: () => p2Drill(chosen(), p2PickupGroups(chosen()?.side)),
      openEggOverview,
      p2EggOwners,
      p2PickupGroups,
      p2Healers,
      labelNames,
      setTrainingStep
    };
  }

  const sides = {
    west: '西侧 · 左 1/2 队',
    east: '东侧 · 右 3/4 队',
    pending: '待分路'
  };
  const teamOptions = [
    ['', '待分路'],
    ['west', '西侧 · 未细分'], ['1', '1 队 · 西侧'], ['2', '2 队 · 西侧'],
    ['east', '东侧 · 未细分'], ['3', '3 队 · 东侧'], ['4', '4 队 · 东侧']
  ];
  const batches = [['1', '1 搬'], ['2', '2 搬'], ['3', '3 搬']];

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function select(label, choices, value) {
    const field = document.createElement('select');
    field.setAttribute('aria-label', label);
    for (const [key, title] of choices) field.append(new Option(title, key));
    field.value = value;
    return field;
  }

  function assignedOwners(units, field, identity) {
    const owners = new Map();
    for (const unit of units) {
      const task = unit[field];
      if (!task || task === 'none') continue;
      if (!owners.has(task)) owners.set(task, []);
      owners.get(task).push({ id: unit.id, name: identity(unit.name).name });
    }
    return owners;
  }

  function eggChoices(choices, owners, unitId) {
    return choices.map(([key, label]) => {
      const partners = owners.get(key)?.filter(owner => owner.id !== unitId) ?? [];
      return [key, partners.length ? `${label} · ${partners.map(owner => owner.name).join('、')}` : label];
    });
  }

  function mountLineup(dialog, { getMembers, update, identity, batchFor, updateTeamBatch }) {
    const header = element('header', 'p2-lineup-header');
    const heading = element('div');
    const title = element('h2', '', 'P2 编组与搬蛋');
    title.id = 'p2-lineup-title';
    const intro = element('p', '', '1、2 队走西侧，3、4 队走东侧。选择队友的蛋位可互换。');
    heading.append(title, intro);
    const close = element('button', 'p2-lineup-close', '关闭');
    close.type = 'button';
    close.autofocus = true;
    close.addEventListener('click', () => dialog.close());
    header.append(heading, close);

    const status = element('p', 'p2-lineup-status');
    status.setAttribute('role', 'status');
    status.hidden = true;
    const body = element('div', 'p2-lineup-body');
    const controls = new Map();
    dialog.append(header);

    if (updateTeamBatch) {
      const toolbar = element('div', 'p2-lineup-toolbar');
      toolbar.setAttribute('role', 'group');
      toolbar.setAttribute('aria-label', '整队设置搬蛋批次');
      const team = select('选择小队', [['1','1 队'], ['2','2 队'], ['3','3 队'], ['4','4 队']], '1');
      const batch = select('批量设置搬蛋批次', [...batches, ['', '按蛋位']], '1');
      const apply = element('button', 'personal-primary', '应用');
      apply.type = 'button';
      apply.addEventListener('click', () => {
        report(updateTeamBatch(team.value, batch.value));
        render();
      });
      toolbar.append(element('strong', '', '整队改批次'), team, batch, apply);
      const jumps = element('div', 'p2-lineup-jumps');
      for (const [side, label] of [['west', '西侧'], ['east', '东侧']]) {
        const jump = element('button', '', label);
        jump.type = 'button';
        jump.setAttribute('aria-label', `跳到${label}`);
        jump.addEventListener('click', () => {
          const section = body.querySelector(`.is-${side}`);
          body.scrollTop += section.getBoundingClientRect().top - body.getBoundingClientRect().top;
        });
        jumps.append(jump);
      }
      toolbar.append(jumps);
      dialog.append(toolbar);
    }
    dialog.append(status, body);

    function report({ message, error } = {}) {
      status.textContent = typeof error === 'string' ? error : message || '';
      status.classList.toggle('is-error', Boolean(error));
      status.hidden = !status.textContent;
    }

    function editField(unit, key, label, choices, value, disabled = false) {
      const field = select(`${identity(unit.name).name} · ${label}`, choices, value);
      field.name = key;
      field.disabled = disabled;
      const ref = `${unit.id}/${key}`;
      controls.set(ref, field);
      field.addEventListener('change', () => {
        report(update(unit.id, key, field.value));
        render(ref);
      });
      return field;
    }

    function row(unit, smallEggs, upperOwners, lowerOwners) {
      const side = unit.side;
      const name = identity(unit.name);
      const tr = element('tr');
      const who = element('th', 'p2-lineup-player');
      who.scope = 'row';
      const nameLabel = element('strong', '', name.name);
      const color = window.M8_TACTICAL_REPLAY?.colors[name.playerClass];
      if (color) nameLabel.style.color = color;
      who.append(nameLabel);
      if (roles[unit.role]) who.append(element('small', '', roles[unit.role]));

      const group = element('td');
      group.append(editField(unit, 'team', '团本小队', teamOptions, unit.team || side || ''));

      const upper = element('td');
      const upperFields = element('div', 'p2-lineup-upper');
      const eggOptions = [['', '待分配'], ['none', '跟团'], ...smallEggs, ['large', '远端大蛋']];
      upperFields.append(editField(unit, 'upper', '通道 1 蛋位', eggChoices(eggOptions, upperOwners, unit.id), unit.upper || '', !side));
      const automatic = side && batchFor(side, unit.upper);
      const batch = editField(unit, 'pickupBatch', '通道 1 拾取批次', [
        ['', automatic ? `默认 · ${automatic} 搬` : '—'], ...batches
      ], automatic ? unit.pickupBatch || '' : '', !automatic);
      batch.className = 'p2-lineup-batch';
      batch.dataset.batch = automatic ? unit.pickupBatch || automatic : '';
      upperFields.append(batch);
      upper.append(upperFields);

      const lower = element('td');
      const lowerOptions = eggChoices([['', '待分配'], ['none', '跟团'], ['large', '近端大蛋']], lowerOwners, unit.id);
      lower.append(editField(unit, 'lower', '通道 2 分工', lowerOptions, unit.lower || '', !side));
      tr.append(who, group, upper, lower);
      return tr;
    }

    function section(side, units) {
      const pane = element('section', `p2-lineup-side is-${side}`);
      const heading = element('header', 'p2-lineup-side-heading');
      const smallEggSlots = side === 'west' ? 7 : 8;
      const smallEggs = Array.from({ length: smallEggSlots }, (_, i) => [String(i + 1), `${i + 1} 号小蛋`]);
      const upperOwners = assignedOwners(units, 'upper', identity);
      const lowerOwners = assignedOwners(units, 'lower', identity);
      const covered = smallEggs.filter(([key]) => upperOwners.has(key)).length;
      heading.append(element('h3', '', sides[side]),
        element('span', '', side === 'pending' ? `${units.length} 人` : `${units.length} 人 · 小蛋已排 ${covered}/${smallEggSlots}`));
      pane.append(heading);
      if (!units.length) {
        pane.append(element('p', 'p2-lineup-empty', '暂无团员'));
        return pane;
      }

      const table = element('table', 'p2-lineup-table');
      table.setAttribute('aria-label', sides[side]);
      const head = table.createTHead().insertRow();
      for (const name of ['团员', '团本小队', '通道 1 · 蛋位和批次', '通道 2']) {
        const cell = element('th', '', name);
        cell.scope = 'col';
        head.append(cell);
      }
      const tbody = table.createTBody();
      const ordered = [...units].sort((a, b) => (Number(a.team) || 5) - (Number(b.team) || 5));
      for (const unit of ordered) tbody.append(row(unit, smallEggs, upperOwners, lowerOwners));
      pane.append(table);
      return pane;
    }

    function render(ref) {
      const { scrollTop, scrollLeft } = body;
      const roster = getMembers();
      const bySide = { west: [], east: [], pending: [] };
      for (const unit of roster) bySide[unit.side || 'pending'].push(unit);
      controls.clear();
      body.replaceChildren(...Object.entries(bySide).filter(([side, units]) => side !== 'pending' || units.length)
        .map(([side, units]) => section(side, units)));
      body.scrollTop = scrollTop;
      body.scrollLeft = scrollLeft;
      if (ref) controls.get(ref)?.focus();
    }

    return {
      open() {
        report();
        render();
        body.scrollTop = 0;
        dialog.showModal();
      }
    };
  }

  window.M8PersonalTasks = { mount, p1Group, p1Tasks, p1Support, p1Drill, p2Drill, swapCarrySlots, enableRosterDrag, groupP2Roster, p2RoleRows, p2BatchRows, p2BatchDisplayRows, p2EggDropPlan, assignP2Side, moveP2Member, editP2EggOrder, editP2LargeEgg, findP2EggOwners };
})();
