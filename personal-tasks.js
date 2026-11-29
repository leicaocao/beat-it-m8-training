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
  const south = { wall: '1 号墙边小蛋', water: '2 号水边小蛋', large: '3 号大蛋' };
  const interrupts = { 'small-1': '框架小号 · 一断', 'small-2': '框架小号 · 二断', 'large-1': '框架大号 · 一断', 'large-2': '框架大号 · 二断', backup: '备断 · 听指挥补位' };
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

  function p2Tasks(settings) {
    const { side, upper, lower, kick, role } = settings;
    const west = side === 'west';
    const lane = west ? '西侧 · 左 1/2 队' : '东侧 · 右 3/4 队';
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
      add('留意守卫「恶意」', '沿本侧推进。守卫读「恶意」时，由本侧约好的成员打断，其余人继续处理守卫。', 'kicks', 4, '守卫开始读条', 'kick');
    }
    if (kick !== 'none') {
      add(kick ? '先认本侧打断目标' : '打断分工待登记', kick ?
        '按本把敌方框架确认本侧厄鳞的大小号。备断提前把目标找好。' :
        '开打前确认自己负责厄鳞小号、大号、备断，或无打断任务。', 'kicks', 1, '厄鳞出现后', 'kick', !kick);
      if (kick) add(interrupts[kick], kick === 'backup' ?
        '盯本侧两只厄鳞的「痛苦哀嚎」，指定人掉断时听指挥补。' :
        kick.endsWith('-2') ? '回场时继续盯指定厄鳞的「痛苦哀嚎」，接一断后的指定读条。' :
        '对准本侧指定厄鳞，轮到自己时打断「痛苦哀嚎」。',
        'kicks', kick === 'backup' || kick.endsWith('-1') ? 2 : 3,
        kick.endsWith('-2') ? '回场后接下一断' : '指定读条出现', 'kick');
    }

    if (role === 'tank') {
      add('坦克带位', '按本侧安排，让顺劈先打 5、6 号蛋，再带回 1、2、3 号蛋方向。', 'fangs', 1, '毒牙点名后', 'fang');
    }
    const approach = role === 'healer' ? '可小步向前躲水。' :
      role === 'ranged' ? '按队形朝右小挪一步。' : '向附近的安全空位小挪。';
    add('毒牙连线 · 先躲水', `${approach}被连线时等自己那批的口令。`, 'fangs', 2, '毒水落点出现', 'fang');
    add('毒牙连线 · 进罩断线', '轮到自己时进本侧 DK 罩再断线，其他人留在原位。', 'fangs', 3, '收到本批断线口令', 'fang');

    if (side) {
      const eggs = [
        { assignment: upper, eggName: `${upper} 号小蛋`, laneNumber: 1, pickup: 2 },
        { assignment: lower, eggName: south[lower], laneNumber: 2, pickup: 3 }
      ];
      for (const { assignment, eggName, laneNumber, pickup } of eggs) {
        const isLarge = assignment === 'large';
        const carrying = assignment && assignment !== 'none';
        add(!assignment ? `通道 ${laneNumber} · 蛋位待登记` :
          isLarge ? `通道 ${laneNumber} · 等大蛋口令` :
          carrying ? `通道 ${laneNumber} · 搬${eggName}` : `通道 ${laneNumber} · 跟组`,
        !assignment ? '在分工里选自己的蛋位，或选此通道无搬蛋任务。' :
          isLarge ? '先跟组处理小蛋。等第二通道开始搬蛋，再按口令去拿自己负责的大蛋。' :
          carrying ? '先帮忙打破蛋壳，躲开毒水和落点，再捡指定的蛋。' : '跟本侧队伍处理小怪和蛋壳，将拾取位置留给已分配的队友。',
        'lanes', pickup, laneNumber === 1 ? '守卫倒下后' : '进入第二通道后', 'egg', !assignment);
      }
      if (hasStep('lanes', 4)) {
        const carriesFirstSmall = upper && upper !== 'none' && upper !== 'large';
        add(carriesFirstSmall ? `交${upper} 号小蛋` : '转火坩埚旁的幼虫',
          carriesFirstSmall ? '将第一通道的小蛋交到本侧坩埚，随后转火幼虫。' :
          '等搬蛋组把小蛋交到本侧坩埚后，集火出现的幼虫，再随队推进。',
          'lanes', 4, '第一批小蛋到坩埚', 'egg');
      }
      if (hasStep('lanes', 5) && (upper === 'large' || lower === 'large')) {
        const route = upper === 'large' ? '折返通道 1 取本侧大蛋' : '在通道 2 取 3 号大蛋';
        add(largeConflict ? '两颗大蛋需分给两人' : '拾取指定大蛋',
          largeConflict ? '当前角色同时登记了两颗大蛋。请保留自己的蛋，另一颗分给本侧队友。' :
          `第二通道小蛋组动手后，${route}。尽快带回本侧坩埚。`,
          'lanes', 5, '第二批小蛋开始搬运', 'egg', largeConflict);
      }
    }
    if (side && hasStep('lanes', 6)) {
      const carriesLarge = upper === 'large' || lower === 'large';
      const carriesSecondSmall = lower && lower !== 'none' && lower !== 'large';
      add(carriesLarge ? '同侧两人一起交大蛋' :
        carriesSecondSmall ? `交${south[lower]}` : '给同侧大蛋组留位置',
        carriesLarge ? '集合到本侧坩埚，和另一位大蛋手听同一句口令交蛋。' :
        carriesSecondSmall ? '把第二通道的小蛋带到本侧坩埚，按口令交掉，给大蛋组留路。' :
        '跟本侧队形行动，给两位大蛋手留出到坩埚的路径。',
        'lanes', 6, '同侧两颗大蛋到位', 'egg');
    }
    if (hasStep('lanes', 7)) {
      add('回中场打心脏', '首断后随队撤回中场。途中保持后续打断，打掉心脏后准备 P2.5 接力。', 'lanes', 7, '第一轮打断完成后', 'route');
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
    const { members, selected, save } = store.load(slots);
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

    function feedback(text) {
      $('personal-feedback').hidden = !text && !removed;
      $('personal-status').textContent = text;
      $('personal-undo').hidden = !removed;
    }

    function persist(text = '') {
      feedback(save(member.value) ? text : '浏览器存储不可用，当前修改可导出为名单文件。');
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
      const cues = participant && (phase === 'P2' ? p2Tasks(participant) : phase === 'P3' ? laterTasks(phase, participant, library.clips) : []);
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
        activePhase === 'P2' ? p2Tasks(participant) : laterTasks(activePhase, participant, library.clips);
      const notes = {
        P1: participant.slotId ? '按当前名单的 P1 站位显示' : '通用指引 · 特殊分工等团长确认',
        P2: window.M8_P2_PLAN ? '分工按当前名单显示。时间来自 Hex 示例击杀，实战看读条和团长口令。' : '岗位指引 · 按当前名单显示'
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
        ['lower', 'P2 通道 2', [noEgg, ...Object.entries(south)]],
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
          const item = option(unavailable ? `${text}（${members.get(owner).name}）` : text, value);
          item.disabled = Boolean(unavailable);
          return item;
        }));
        input.value = settings[key];
        input.disabled = !settings.side && ['upper', 'lower'].includes(key);
        input.addEventListener('change', () => {
          const owner = key === 'slotId' ? slotOwners.get(input.value) : null;
          if (owner && owner.id !== settings.id) return;
          settings[key] = input.value;
          if (key === 'side' && settings.side === 'west' && settings.upper === '8') settings.upper = '';
          if (key === 'slotId') {
            refresh(settings.id, 'P1 站位已更新。');
            return;
          }
          persist('分工已保存。');
          if (key === 'side') renderFields();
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
      members.set(id, { id, name, slotId: '', role: addRole.value, side: '', upper: '', lower: '', kick: '', relay: '' });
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
      labelNames,
      setTrainingStep
    };
  }

  window.M8PersonalTasks = { mount };
})();
