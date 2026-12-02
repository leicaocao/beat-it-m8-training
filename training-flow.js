(() => {
  const taskSections = Object.freeze(['P1', 'P2', 'P3']);
  const taskSection = phase => phase === 'P2.5' ? 'P2' : phase;
  const sectionTasks = (library, section) => library.filter(clip => taskSection(clip.phase) === section);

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
    ['lanes', 1, '', '上楼梯，左右分路', '左 1/2 队上楼后右拐，右 3/4 队上楼后左拐。跟本侧队伍进通道 1。', '进楼梯时看本侧坦克。', 4300, 36],
    ['kicks', 4, '', '打断厄鳞守卫的「恶意」', '进门直接打守卫和指定蛋壳，在第二次孵化前击杀守卫。提前安排一个人盯本侧「恶意」。', '守卫打断与后续大怪的三轮打断分开排。', 4200, 255],
    ['fangs', 1, '', '坦克带守卫，近战远程分站', '坦克带守卫靠本侧约定的蛋位。近战和远程分站集合点两边，留出向内靠的空间。', '连线点名后先站稳，控制和守卫打断照常。', 4500, 246],
    ['fangs', 2, '', '先预拉到差一步断线', '被点的人小步避水，把线拉到再走一步就断的距离，先保持住。坦克稳定守卫，治疗抬满。', '预先踩稳断线点两侧，等团减盖好再动最后一步。', 3800, 270],
    ['fangs', 3, '3:33', '同侧六线进罩同断', '近战和远程从两边进同一集合点，在 DK 罩和预排团减覆盖下，六条线听一次口令断掉。', '3:33 是攻略实战的参考。治疗按本侧分工交技能，断完离开毒水。', 4300, 278],
    ['lanes', 2, '', '通道 1 小蛋分组依次拿', '两边按各自的蛋位分组。等前组捡到后，下一组才进蛋位。取蛋后保持各自左右队列。', '背蛋后保持步行，禁位移、加速和换道。先留远端大蛋。', 6500, 52],
    ['lanes', 4, '', '小蛋按原队列交到门口坩埚', '背蛋手保持间距回门口交小蛋，掉血时开自保。远端大蛋由治疗负责，先护送大团到坩埚房。', '另一位治疗站门口照看经过的背蛋手。交完小蛋由坦克接幼体。', 6500, 108],
    ['lanes', 3, '', '通道 2：两颗小蛋打破后留地孵化', '打破墙边 1 号、水边 2 号小蛋的护盾，留在原地孵化。本侧坦克接稳幼体，准备取 3 号近端大蛋。', '坦克取蛋后把幼体一起带回坩埚房。远端大蛋手从坩埚房折返通道 1。', 4500, 146],
    ['lanes', 5, '4:11', '双路取大蛋', '开怪约 4:11，本侧坦克在通道 2 取 3 号近端大蛋，连同幼体一起带回坩埚房。治疗从通道 1 取远端大蛋，也回本侧坩埚。', '听口令并看蛋壳进度。背蛋时沿各自路线步行，禁位移和加速。', 6200, 150],
    ['lanes', 6, '4:28', '两边同一口令交大蛋', '开怪约 4:28，两边听同一口令各交本侧两颗大蛋。交后立刻让开落地范围并找自己负责的大怪。', '交之前每侧两位大蛋手报到。尽量同一时刻交，方便四只大怪对齐打断。', 6800, 175],
    ['kicks', 1, '', '按标记认领大怪和轮次', '全团四只大怪，每侧指定人给两只怪上标记。每只至少三位打断手，提前认标记和一、二、三断。', '打断与备断按标记沟通。坦克稳住两只并把正面朝外。', 3500, 192],
    ['kicks', 2, '', '一断：交蛋后，门口打断', '交蛋出怪后，一断接自己那只大怪的「痛苦哀嚎」。打断确认后点门回主平台。', '先让坦克接稳，再跟队走传送门。', 4300, 225],
    ['lanes', 7, '', '首断后走传送门回中场', '两只首断确认后走本侧传送门。坦克把怪带到主台并朝外，准备心脏和第二轮打断。', '回场留出安全站位和打断距离。', 5800, 228],
    ['kicks', 3, '', '二断：心脏出现，躲背后波', '烈毒之心出现时，二断接指定大怪的读条。全团躲背后来波，保持打断距离再转火心脏。', '没被安排打断的人专心走位和打心脏，备断先保目标。', 4200, 234],
    ['kicks', 5, '', '三断：易伤剩 5 秒，躲侧波', '心脏易伤剩约 5 秒时，三断盯指定大怪读条，同时躲左或右侧来的波。', '倒计时用来提醒，出手以读条为准。随后准备 P2.5。', 4400, 245]
  ];
  const index = new Map(p2.map((beat, position) => [beat.slice(0, 2).join('/'), { beat, position }]));
  const entry = (scene, step) => index.get(`${scene}/${step}`);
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
      clip.source = '打法与参考时间来自星智的 P2 攻略。场地用现有回放坐标演示，个人蛋号以团内分工为准。';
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
        document.getElementById('p2-references').hidden = !cue;
      }
    };
  }

  window.M8TrainingFlow = { prepare, mount, taskSections, taskSection, sectionTasks, forPersonalScene, stepInOrder, mergedP1Circle, advanceStepClock };
})();
