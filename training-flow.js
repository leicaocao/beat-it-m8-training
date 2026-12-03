(() => {
  const taskSections = Object.freeze(['P1', 'P2', 'P3']);
  const taskSection = phase => phase === 'P2.5' ? 'P2' : phase;
  function mapFocusInfo(clip, step, member, onP1Map = false) {
    const personal = note => ({ kind: 'personal', name: member.name, note });
    const tactical = (name, note) => ({ kind: 'tactical', name, note });
    if (clip.scene === 'p1carry') return member ? personal(onP1Map ? '仅高亮此角色' : '本步无固定站位') : null;
    const hasSide = member?.side === 'west' || member?.side === 'east';
    if (clip.scene === 'fangs' && step === 0) {
      return hasSide && member.role === 'tank' ? personal('金边是你 · 只显示坦克与守卫') : tactical('坦克视图', '只显示坦克与守卫');
    }
    if (clip.phase === 'P2') {
      if (!hasSide) return tactical('双侧总览', '东西两侧分开走位');
      const side = member.side === 'west' ? '西侧' : '东侧';
      return personal(`${side} · 看本侧${clip.scene === 'kicks' ? '打断目标' : '分工'}`);
    }
    return tactical('全团视角', '示意岗位和走位，不标个人位置');
  }
  const sectionTasks = (library, section) => library.filter(clip => taskSection(clip.phase) === section);
  const p2Navigation = [
    ['entry', '进场断线', 'lanes', 0],
    ['eggs', '搬蛋交付', 'lanes', 1],
    ['return', '打断回场', 'kicks', 0]
  ];

  function sidebarGroups(library, phase, p2Entries, p1Drill) {
    const clips = sectionTasks(library, phase);
    const clipSteps = (clip, drill) => (drill?.order ?? clip.step_order ?? clip.beats.map((_, step) => step))
      .map((step, index) => ({ clip, step, title: drill?.cues[index]?.title }));
    if (phase !== 'P2') return clips.map(clip => ({
      id: clip.scene, title: clip.title, steps: clipSteps(clip, clip.scene === 'p1carry' ? p1Drill : null)
    }));

    const groups = p2Navigation.map(([id, title]) => ({ id, title, steps: [] }));
    let group = groups[0];
    for (const [sequenceIndex, entry] of p2Entries.entries()) {
      const boundary = p2Navigation.findIndex(([, , scene, step]) => entry.clip.scene === scene && entry.step === step);
      if (boundary >= 0) group = groups[boundary];
      group.steps.push({ ...entry, sequenceIndex });
    }
    const transition = clips.filter(clip => clip.phase === 'P2.5');
    if (transition.length) groups.push({ id: 'p25', title: 'P2.5 过场', steps: transition.flatMap(clip => clipSteps(clip)) });
    return groups.filter(({ steps }) => steps.length);
  }

  function forPersonalScene(entries, scene, drill) {
    if (!drill) return entries;
    const titles = new Map(drill.cues.map(cue => [cue.step - 1, cue.title]));
    return entries.flatMap(item => {
      if (item.clip.scene !== scene) return [item];
      return titles.has(item.step) ? [{ ...item, title: titles.get(item.step) }] : [];
    });
  }

  const stepInOrder = (order, step) => order.includes(step) ? step : order.find(index => index > step) ?? order.at(-1);
  const nextStepDelay = 3000;

  function advanceStepClock(clock, delta, duration) {
    if (clock.endHold === null) {
      clock.time = Math.min(duration, clock.time + delta * clock.speed);
      if (clock.time < duration) return 'motion';
      // Start the hold only once the final frame can actually be drawn.
      clock.endHold = 0;
    } else {
      clock.endHold += delta;
    }
    return clock.endHold >= nextStepDelay ? 'next' : 'hold';
  }

  function mergedP1Circle(clip, progress, finish = clip.step_motion_ms[7]) {
    const arrival = clip.step_motion_ms[6];
    const duration = arrival + finish;
    const elapsed = progress * duration;
    return elapsed < arrival
      ? { step: 6, progress: elapsed / arrival, duration }
      : { step: 7, progress: (elapsed - arrival) / finish, duration };
  }
  const guide = 'https://www.bilibili.com/video/BV1NT11zNEBP/?p=2';
  const p2 = [
    ['lanes', 1, '', '上楼分路，门内接守卫', '西侧（左 1/2 队）上楼右拐，东侧（右 3/4 队）上楼左拐。各跟本侧坦克，坦克在通道 1 门内接厄鳞守卫。', '先在进门侧的近端蛋位停，不直接冲到房间最深处。', 4300, 324],
    ['kicks', 4, '', '门内稳怪，安排「恶意」打断', '坦克停在门内近端，先稳住守卫。近战从守卫侧打怪、顺劈附近蛋壳；远程和治疗站同一房间较靠门口的一侧。指定打断手盯本侧「恶意」。', '这是守卫的打断，和交大蛋后的「痛苦哀嚎」分开。守卫要在第二次孵化前击杀。', 4200, 324],
    ['fangs', 1, '', '近战引毒牙，坦克再带向蛋堆', '① 各侧先在门内稳住守卫，近战和坦克站一起准备引毒牙。② 引毒牙倒数时，坦克把守卫带向深处的小蛋堆，近战贴着坦克跟进；远程与治疗留门口侧。', '两边之间留一段空地作为同断点。视频约 5:38 开始带、5:42 已到蛋堆侧，别等到出线后才起步。', 6500, 324],
    ['fangs', 2, '', '坦克停蛋堆侧，两边预拉', '守卫到蛋堆侧后停住，给中间的断线点留空。近战从蛋堆侧、远程从门口侧，小步躲水，把各自的线预拉到差一步就断。', '没有断线口令先别迈最后一步。治疗抬满，坦克不把守卫拉穿等待的人群。', 4300, 339],
    ['fangs', 3, '3:33', '近远两边进罩，同侧六线一起断', '③ DK 罩和预排团减落在两拨人中间。六个点名从两侧往同一个罩靠，听口令一起迈最后一步。坦克看住蛋堆侧的守卫，避免拖着它穿过人群。', '实战片约开怪 3:33 同断。断完避开毒水，补死守卫；守卫倒下后才按批次取小蛋。罩的画面尺寸非实战距离。', 5100, 278],
    ['lanes', 2, '', '通道 1 小蛋分组依次拿', '两边按各自的蛋位分组。等前组捡到后，下一组才进蛋位。取蛋后保持各自左右队列。', '背蛋后保持步行，禁位移、加速和换道。先留远端大蛋。', 6500, 52],
    ['lanes', 4, '', '小蛋按原队列交到门口坩埚', '背蛋手保持间距回门口交小蛋，掉血时开自保。远端大蛋由治疗负责，先护送大团到坩埚房。', '另一位治疗站门口照看经过的背蛋手。交完小蛋由坦克接幼体。', 6500, 108],
    ['lanes', 3, '', '通道 2：两颗小蛋打破后留地孵化', '打破墙边 1 号、水边 2 号小蛋的护盾，留在原地孵化。按本团分工，坦克留在两颗小蛋与 3 号近端大蛋之间，等幼体出来接稳。', '另一位大蛋手折返通道 1。坦克确认两只幼体跟上，听取蛋口令再离开。', 4500, 146],
    ['lanes', 5, '4:11', '坦克接两幼体，再取近端大蛋', '开怪约 4:11，本侧坦克取通道 2 的 3 号近端大蛋，沿通道 2 原路带两只幼体回本侧坩埚。治疗从通道 1 取远端大蛋。', '双方从不同通道回锅。背蛋全程步行，不开加速或位移；到锅先报到，不提前交。', 6200, 150],
    ['lanes', 6, '4:28', '两边同一口令交大蛋', '开怪约 4:28，两边听同一口令各交本侧两颗大蛋。交后立刻让开落地范围并找自己负责的大怪。', '交之前每侧两位大蛋手报到。尽量同一时刻交，方便四只大怪对齐打断。', 6800, 175],
    ['kicks', 1, '', '按标记认领大怪和轮次', '全团四只大怪，每侧指定人给两只怪上标记。每只至少三位打断手，提前认标记和一、二、三断。', '打断与备断按标记沟通。坦克稳住两只并把正面朝外。', 3500, 192],
    ['kicks', 2, '', '一断：交蛋后，门口打断', '交大蛋后，坦克在本侧坩埚房先接稳两只厄鳞。两位一断各盯自己标记的「痛苦哀嚎」。', '两只都报首断成功再过门，不在读条中把怪拖远。', 4300, 225],
    ['lanes', 7, '', '两只首断后，坦克带怪过门', '本侧两只都已首断，坦克领着两只厄鳞走本侧传送门回主台。落地先稳怪、给大团留打心脏的位置，二断仍跟原标记。', '门口箭头只画到传送点，不代表步行跨水。回场后先留意背后来波。', 5800, 228],
    ['kicks', 3, '', '二断：心脏出现，躲背后波', '烈毒之心出现时，二断接指定大怪的读条。全团躲背后来波，保持打断距离再转火心脏。', '没被安排打断的人专心走位和打心脏，备断先保目标。', 4200, 234],
    ['kicks', 5, '', '三断：易伤剩 5 秒，躲侧波', '心脏易伤剩约 5 秒时，三断盯指定大怪读条，同时躲左或右侧来的波。', '倒计时用来提醒，出手以读条为准。随后准备 P2.5。', 4400, 245]
  ];
  const index = new Map(p2.map((beat, position) => [beat.slice(0, 2).join('/'), { beat, position }]));
  const entry = (scene, step) => index.get(`${scene}/${step}`);
  const tankEvidence = {
    'lanes/1': '5:24 · 过门接守卫',
    'kicks/4': '5:24 · 守卫停在进门侧',
    'fangs/1': '5:24 · 门内接怪，看引毒牙时怎么带',
    'fangs/2': '5:39 · 守卫往蛋堆走，两侧开始拉线',
    'fangs/3': '4:38 · 同断实战，后面有进罩示意图',
    'lanes/7': '3:48 · 首断后点门回主台'
  };
  window.M8_P2_PLAN = {
    time: (scene, step) => entry(scene, step)?.beat[2],
    order: (scene, step) => entry(scene, step)?.position
  };

  function prepare(library) {
    const clips = new Map(library.map(clip => [clip.scene, clip]));
    const safeEntry = (scene, step) => ({ clip: clips.get(scene), step: step - 1 });
    const p1 = clips.get('p1carry');
    p1.beats[5][1] = '原背蛋手已经清蛋并回到中场。焱喵把小怪带回乌拉特克旁，大家到位后集火击杀。';
    p1.beats[7] = [
      '四人背蛋，溃烂爆发进圈',
      '面向乌拉特克：++ 居中，悟空在上、守望在左、二花在右。四人先背蛋，其余团员空手；第二只小怪读「溃烂爆发」时，全团留在蓝圈内。',
      'AOE 落地后才能去捡剩下的四颗蛋。'
    ];
    p1.beats[8][2] = 'AOE 落地后再捡。++ 和悟空在最上方，二花在上半区，守望在中场。苏老师在左，风很温柔在右，玛薇卡和兔子在下半区。';
    p1.beats[10][2] = '先等小怪 AOE 落地，再背蛋躲波过来。守望、玛薇卡、兔子先等波，下一步进下方的二分摊圈。';
    for (const [scene, step, , title, action, note, motion] of p2) {
      const clip = clips.get(scene);
      clip.beats[step - 1] = [title, action, note];
      clip.step_motion_ms ??= [];
      clip.step_motion_ms[step - 1] = motion;
    }
    for (const scene of ['lanes', 'fangs', 'kicks']) {
      const clip = clips.get(scene);
      clip.step_order = p2.filter(beat => beat[0] === scene).map(beat => beat[1] - 1);
      clip.source = '打法与参考时间来自星智的 P2 攻略。坦克站点、箭头和罩半径是依照视频顺序投到现有底图的演练示意，不是视频逐帧坐标；近端蛋分配沿用本团方案。';
    }
    const platform = clips.get('platform');
    platform.title = '四个平台：收怪、进罩和摆波';
    platform.roles = '全团 / 坦克带位、分摊、换台';
    platform.source = '一、二台参考 Method 史诗攻略的收怪和进罩走法，三、四台沿用团内奔驰标站位。所有路径、击退落点和圈的大小都是训练示意。';
    platform.beats[3] = [
      '一台：把两侧滑卵拉进安全区',
      '先把两侧的滑卵收到人群安全点。近战按分工转火。坦克机制过后再收后刷的一只。',
      '注意第二批收怪。点名摆波的人往空处走，给人群和滑卵都留出安全缝。'
    ];
    platform.beats[4] = [
      '二台：全团进罩，坦克留好落点',
      '跟大怪进罩。两坦提前贴近，让击退落点也在罩内；分摊组和其余团员在罩内给彼此留位置。',
      '坦克按分工接新刷的尖啸者。先保进罩和分摊，躲波后再听换台口令。'
    ];
    platform.step_motion_ms = [3200, 3800, 3200, 5100, 4950];
    platform.step_order = [3, 4, 0, 1, 2];
    clips.get('relay').step_motion_ms = [8800, 8800, 8800];
    clips.get('support').step_motion_ms = [3200, 3600, 3600];
    const stepsFor = scene => {
      const { beats, step_order: order } = clips.get(scene);
      return (order || beats.map((_, step) => step)).map(step => safeEntry(scene, step + 1));
    };
    return [
      ...stepsFor('p1carry'), ...p2.map(([scene, step]) => safeEntry(scene, step)),
      safeEntry('relay', 1), ...stepsFor('support'), ...stepsFor('platform')
    ];
  }

  function mount(entries, { start, jump, exit }) {
    const mode = document.getElementById('flow-mode');
    const scrub = document.getElementById('flow-seek');
    const position = document.getElementById('flow-position');
    const phases = document.getElementById('flow-phases');
    const firstByPhase = new Map();
    function setEntries(next) {
      entries = next;
      firstByPhase.clear();
      entries.forEach(({ clip }, step) => {
        if (!firstByPhase.has(clip.phase)) firstByPhase.set(clip.phase, step);
      });
      phases.replaceChildren(...Array.from(firstByPhase, ([phase, step]) => {
        const control = document.createElement('button');
        control.type = 'button';
        control.textContent = phase;
        control.addEventListener('click', () => jump(step));
        return control;
      }));
      scrub.max = String(entries.length - 1);
    }
    setEntries(entries);
    scrub.addEventListener('change', () => jump(Number(scrub.value)));
    scrub.addEventListener('input', () => showPosition(Number(scrub.value)));
    mode.addEventListener('click', () => mode.getAttribute('aria-pressed') === 'true' ? exit() : start());

    function showPosition(step) {
      const current = entries[step];
      const title = current.title ?? current.clip.beats[current.step][0];
      const location = `${current.clip.phase} · ${title}`;
      scrub.setAttribute('aria-valuetext', `第 ${step + 1} 步，共 ${entries.length} 步，${location}`);
      position.textContent = `${step + 1} / ${entries.length} · ${location}`;
    }

    return {
      setEntries,
      sync(clip, step, active) {
        const positionIndex = entries.findIndex(item => item.clip === clip && (item.step === step || clip.scene === 'relay'));
        if (positionIndex !== -1) {
          scrub.value = String(positionIndex);
          if (clip.scene === 'relay' && step !== entries[positionIndex].step) {
            position.textContent = `${positionIndex + 1} / ${entries.length} · ${clip.phase} · ${clip.beats[step][0]}`;
            scrub.setAttribute('aria-valuetext', position.textContent);
          } else showPosition(positionIndex);
        } else {
          position.textContent = `${clip.phase} · 单独演练 ${clip.beats[step][0]}`;
        }
        mode.textContent = active ? '退出连播' : '从头连播';
        mode.setAttribute('aria-pressed', String(active));
        for (const button of phases.children) {
          if (button.textContent === clip.phase) button.setAttribute('aria-current', 'step');
          else button.removeAttribute('aria-current');
        }
      },
      showEvidence(clip, step) {
        const note = document.getElementById('step-evidence');
        const cue = entry(clip.scene, step + 1);
        const link = document.getElementById('p2-guide-link');
        note.textContent = cue?.beat[2] ? `攻略实战 · 开怪 ${cue.beat[2]}` : '';
        note.hidden = !note.textContent;
        if (cue) link.href = guide + '&t=' + cue.beat[7];
        const evidence = document.getElementById('p2-tank-evidence');
        const description = tankEvidence[`${clip.scene}/${step + 1}`];
        evidence.hidden = !description;
        if (description) {
          const jump = evidence.querySelector('a');
          jump.textContent = `看星智视频 ${description}`;
          jump.href = link.href;
        }
        document.getElementById('p2-references').hidden = !cue;
      }
    };
  }

  window.M8TrainingFlow = { prepare, mount, taskSections, taskSection, sectionTasks, sidebarGroups, forPersonalScene, stepInOrder, mergedP1Circle, advanceStepClock, mapFocusInfo };
})();
