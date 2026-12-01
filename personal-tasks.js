(() => {
  const phaseNames = ['P1', 'P2', 'P2.5', 'P3'];
  const roles = { tank: '坦克', healer: '治疗', melee: '近战', ranged: '远程' };
  const displayNames = { 'left-druid': '守望（守望梦境）', 'right-warrior': '悟空（詹姆斯悟空）', 'rear-warlock': '兔子（流口水的兔子）' };
  const slotNames = {
    'front-tank': '主坦 · 接乌拉特克', 'tail-tank': '副坦 · 接尾巴和小怪',
    'front-rogue': '前场近战 · 左区蛋', 'front-shaman': '前场治疗 · 右区蛋',
    'left-mage': '中场最左 · 左区蛋', 'left-druid': '中场左内 · 左区蛋',
    'right-warrior': '中场右内 · 右区蛋', 'right-mage': '中场最右 · 右区蛋',
    'rear-warlock': '后排 1 · 左区蛋', 'rear-evoker': '后排 2 · 右区蛋'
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
    'front-tank': '在场地上方接乌拉特克，第一轮分摊和回场期间继续拉住 Boss。',
    'tail-tank': '在右下接虚影尾巴。到第一轮分摊时接小怪，带到分摊点后再带回 Boss 旁。',
    'front-rogue': '从中轴前场站位开始，负责前场近战搬蛋。',
    'front-shaman': '从中轴前场站位开始，照顾前场治疗。',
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

  function p1Tasks(layout, id) {
    if (!id) return [task('P1 特殊分工待确认', '开打前确认自己是否负责背蛋、带怪或分摊。优先躲波，按团长口令补位。', 'p1carry', 1, true)];
    const tasks = [task('开场站位', openings[id], 'p1carry', 1)];
    const side = Object.keys(layout.eggZones).find(key => layout.eggZones[key].some(item => item.carrier === id));
    if (!side) {
      const mainTank = id === 'front-tank';
      tasks.push(task(mainTank ? '第一轮继续拉 Boss' : '第一轮带怪分摊', mainTank ? '留在场地上方，等分摊组带怪回 Boss。' : '接小怪到第一次分摊点，与风很温柔同点，分摊后把小怪带回 Boss。', 'p1carry', 5));
      tasks.push(task('第二只大怪出现', '进蓝色虚线圈，按坦克分工处理当前目标。', 'p1carry', 8));
      return tasks;
    }
    tasks.push(task('第一轮背蛋', `蛋打空后在${side === 'left' ? '蓝色左区' : '绿色右区'}捡一颗。`, 'p1carry', 4));
    tasks.push(task('第一轮分摊', `带蛋去下方实体尾巴分摊点，站${firstSoakRows[id]}。`, 'p1carry', 5));
    tasks.push(task('分摊后回 Boss', '清蛋后跟焱喵带的小怪回场，到位后集火小怪。', 'p1carry', 6));
    const early = layout.second.carriers.some(item => item.id === id);
    tasks.push(task('第二轮背蛋', early ? `第二批蛋打空后先捡一颗。面对 Boss，在蓝圈内${blueCircleSpots[id]}，保留同一颗蛋。` : '先空手进蓝圈。下一步再捡一颗剩下的蛋，之后带蛋躲波。', 'p1carry', early ? 8 : 9));
    tasks.push(task('背蛋躲波', `${dodges[id]}，实战按波的位置调整。`, 'p1carry', 10));
    const first = layout.followupSoak.firstGroup.some(item => item.id === id);
    tasks.push(task(first ? '第二轮 · 第一分摊' : '第二轮 · 第二分摊', first ? '避开波后带蛋进左侧上方蓝圈。' : '等第一组和波过去，再带蛋进左侧下方蓝圈。', 'p1carry', first ? 11 : 12));
    return tasks;
  }

  function p2Tasks(settings, pickupGroups) {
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
      add('坦克带位', '把守卫带到本侧约定的蛋位，给近战和远程从两侧进断线点留空间。', 'fangs', 1, '毒牙点名后', 'fang');
    }
    const approach = role === 'healer' ? '小步避水，抬满本侧血量。若你被点，同样把线拉到再走一步就断的距离。' :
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
      add('走传送门回中场', '首断确认后随队点门回中场。躲心脏出现时的背后波和易伤末段的侧波，兼顾后两轮打断。', 'lanes', 7, '第一轮打断完成后', 'route');
    }
    if (plan?.order) {
      tasks.sort((left, right) => (plan.order(left.scene, left.step) ?? 999) - (plan.order(right.scene, right.step) ?? 999));
    }
    return tasks;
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

  function mount(library, { phase, redraw, open }) {
    const $ = id => document.getElementById(id);
    const root = $('personal-tasks');
    const member = $('personal-member');
    const actions = $('personal-actions');
    const stepCue = $('step-personal');
    const content = $('personal-content');
    const settingsPane = $('personal-settings');
    const fields = $('personal-fields');
    const slots = new Map(library.carryLayout.positions.map(unit => [unit.id, unit]));
    const store = window.M8PersonalRoster;
    const { members, selected, save, fromDraft } = store.load(slots);
    let usesP2Draft = fromDraft;
    const labels = new Map([...slots.values()].map(unit => [unit.name, unit.id]));
    const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const labelPattern = new RegExp([...labels.keys()].sort((a, b) => b.length - a.length).map(escape).join('|'), 'g');
    const scenePhases = new Map(library.clips.map(clip => [clip.scene, clip.phase]));
    let activePhase = phaseNames.includes(phase) ? phase : 'P1';
    let trainingScene;
    let trainingStep;
    let slotOwners = new Map();
    let removed;
    const option = (text, value) => new Option(text, value);
    const chosen = () => members.get(member.value);
    const labelNames = text => text.replace(labelPattern, name => slotOwners.get(labels.get(name))?.name ?? '待分配');
    const nameKey = name => name.normalize('NFKC').trim().toLowerCase();

    function p2PickupGroups(side) {
      const defaults = defaultPickupGroups(side);
      const overrides = new Map();
      for (const unit of members.values()) {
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

    function saveP2Edit(message) {
      usesP2Draft = false;
      const stored = persist(message);
      renderFields();
      renderCards();
      redraw();
      return { message: stored ? message : '浏览器存储不可用，当前修改可导出为名单文件。' };
    }

    function eggConflict(unit, field, egg) {
      return egg === 'large' && unit[field === 'upper' ? 'lower' : 'upper'] === 'large';
    }

    function eggOwners(side, field, egg) {
      if (!side || !egg || egg === 'none') return [];
      return [...members.values()].filter(unit => unit.side === side && unit[field] === egg);
    }

    function updateP2(id, field, value) {
      const unit = members.get(id);
      if (!unit) return { error: '找不到这个团员。' };
      if (field === 'team') {
        const teamSide = store.sideForTeam(value);
        const side = teamSide || value;
        const movedSide = unit.side !== side;
        if (movedSide) Object.assign(unit, { upper: '', lower: '', kick: '', pickupBatch: '' });
        Object.assign(unit, { team: teamSide ? value : '', side });
        return saveP2Edit(movedSide ? `已调整 ${unit.name} 的分路，请重新分配本侧蛋位和打断。` : `已更新 ${unit.name} 的小队。`);
      }
      if (!unit.side) return { error: '先给团员选择小队或分路。' };
      if (field === 'pickupBatch') {
        if (!isSmallEgg(unit.upper)) return { error: '只有通道 1 小蛋可以设置搬运批次。' };
        if (eggOwners(unit.side, 'upper', unit.upper).length > 1) return { error: '请先处理这个蛋位的重复分工。' };
        unit.pickupBatch = value;
        return saveP2Edit(`已更新 ${unit.name} 的小蛋批次。`);
      }

      const otherOwners = eggOwners(unit.side, field, value).filter(other => other.id !== id);
      if (otherOwners.length > 1) return { error: '这个蛋位有重复分工，请先清除多余的分配。' };
      const [other] = otherOwners;
      const previous = unit[field] || '';
      if (eggConflict(unit, field, value) || (other && eggConflict(other, field, previous))) {
        return { error: '同一人不能同时搬两颗大蛋。请先改另一条通道。' };
      }
      if (field === 'upper' && previous !== value) {
        const previousBatch = unit.pickupBatch || '';
        unit.pickupBatch = other?.pickupBatch || '';
        if (other) other.pickupBatch = isSmallEgg(previous) ? previousBatch : '';
      }
      unit[field] = value;
      if (other) other[field] = previous;
      return saveP2Edit(other ? `已调整 ${unit.name} 和 ${other.name} 的蛋位。` : `已更新 ${unit.name} 的蛋位。`);
    }

    function updateTeamBatch(team, batch) {
      const carriers = [...members.values()].filter(unit => unit.team === team && isSmallEgg(unit.upper));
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
      const cues = participant && (phase === 'P2' ? participantP2Tasks(participant) : phase === 'P3' ? laterTasks(phase, participant, library.clips) : []);
      const active = cues && cues.find(item => item.scene === trainingScene && item.step === trainingStep && !item.pending);
      stepCue.hidden = !active;
      if (active) {
        stepCue.querySelector('strong').textContent = `${participant.name} · ${active.title}`;
        stepCue.querySelector('p').textContent = active.detail;
      }
    }

    function renderCards() {
      content.hidden = !member.value;
      if (!member.value) {
        markTrainingStep();
        return;
      }
      for (const button of $('personal-phases').children) button.setAttribute('aria-pressed', String(button.textContent === activePhase));
      const participant = chosen();
      const tasks = activePhase === 'P1' ? p1Tasks(library.carryLayout, participant.slotId) :
        activePhase === 'P2' ? participantP2Tasks(participant) : laterTasks(activePhase, participant, library.clips);
      const notes = {
        P1: participant.slotId ? '按当前名单的 P1 站位显示' : '通用指引 · 特殊分工等团长确认',
        P2: window.M8_P2_PLAN ? '分工按当前名单显示。时间参考星智 P2 攻略，实战看读条和团长口令。' : '岗位指引 · 按当前名单显示'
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
        const needsSettings = item.pending && activePhase !== 'P1';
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
      trainingScene = scene;
      trainingStep = step;
      const nextPhase = scenePhases.get(scene);
      if (nextPhase && nextPhase !== activePhase) {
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
        ['slotId', 'P1 站位', [...slots].map(([id, original]) => [id, slotNames[id] || original.name, slotOwners.get(id)?.id])],
        ['side', 'P2 分路', [['west','西侧 · 左 1/2 队'],['east','东侧 · 右 3/4 队']]],
        ['upper', 'P2 通道 1', [noEgg, ...smallEggs, ['large','大蛋']]],
        ['lower', 'P2 通道 2', [['none','跟团打小蛋（留地孵化）'], ['large','3 号近端大蛋']]],
        ['kick', 'P2 厄鳞打断', [['none','无打断任务'], ...Object.entries(interrupts)]],
        ['relay', 'P2.5 接力', [['none','备位／听指挥'], ['1','DFT 1 组'], ['2','DFT 2 组'], ['3','DFT 3 组']]]
      ];
      for (const [key, title, choices] of controls) {
        const label = document.createElement('label');
        label.textContent = title;
        const input = document.createElement('select');
        input.name = key;
        input.append(...[...neutral, ...choices].map(([value, text, owner]) => {
          const unavailable = owner && owner !== settings.id;
          const isEggField = key === 'upper' || key === 'lower';
          const partner = isEggField && eggOwners(settings.side, key, value).find(unit => unit.id !== settings.id);
          const title = unavailable ? `${text}（${members.get(owner).name}）` : partner ? `${text}（与 ${partner.name} 换位）` : text;
          const item = option(title, value);
          item.disabled = Boolean(unavailable);
          return item;
        }));
        input.value = settings[key];
        input.disabled = (key === 'side' && Boolean(settings.team)) || (!settings.side && ['upper', 'lower'].includes(key));
        input.addEventListener('change', () => {
          const owner = key === 'slotId' ? slotOwners.get(input.value) : null;
          if (owner && owner.id !== settings.id) return;
          if (['side', 'upper', 'lower'].includes(key)) {
            const { error } = updateP2(settings.id, key === 'side' ? 'team' : key, input.value);
            if (error) {
              input.value = settings[key];
              feedback(error);
            }
            return;
          }
          settings[key] = input.value;
          if (key === 'slotId') {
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
    addRole.append(...Object.entries(roles).map(([key, text]) => option(text, key)));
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
      members.set(id, { id, name, slotId: '', role: addRole.value, team: '', side: '', upper: '', lower: '', pickupBatch: '', kick: '', relay: '' });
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
        const previous = member.value;
        members.clear();
        for (const [id, unit] of next) members.set(id, unit);
        usesP2Draft = false;
        removed = null;
        transfer.open = false;
        settingsPane.open = false;
        refresh(previous, `已导入 ${next.size} 名角色及其分工。`);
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
    member.addEventListener('change', () => {
      settingsPane.open = false;
      persist(); renderFields(); renderCards(); redraw();
    });
    const lineup = mountLineup($('p2-lineup-dialog'), {
      getMembers: () => [...members.values()],
      update: updateP2,
      updateTeamBatch,
      identity: store.p2Identity,
      batchFor: (side, egg) => defaultPickupGroups(side).findIndex(batch => batch.includes(Number(egg))) + 1
    });
    $('p2-lineup-open').addEventListener('click', lineup.open);
    root.hidden = false;
    rebuild(selected);
    renderFields(); renderCards();
    return {
      focus: () => chosen()?.slotId || null,
      selection: () => {
        const participant = chosen();
        return participant ? { ...participant } : null;
      },
      slots: () => slotOwners,
      p2UsesDraft: () => usesP2Draft,
      p2EggOwners: (side, lane, egg) => eggOwners(side, lane === 1 ? 'upper' : 'lower', egg)
        .map(unit => ({ ...store.p2Identity(unit.name), team: unit.team })),
      p2PickupGroups,
      p2Healers(side) {
        const lineup = [...members.values()].filter(unit => unit.side === side);
        return {
          doorway: lineup.filter(unit => unit.role === 'healer' && unit.upper === 'none').map(unit => store.p2Identity(unit.name)),
          escort: lineup.filter(unit => unit.upper === 'large').map(unit => store.p2Identity(unit.name))
        };
      },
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

  window.M8PersonalTasks = { mount };
})();
