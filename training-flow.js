(() => {
  const sample = '示例击杀 · 开怪计时';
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
  const p2 = [
    ['lanes', 1, '2:54', '上楼梯，左右分路', '左 1/2 队上楼后右拐，右 3/4 队上楼后左拐。跟本侧队伍进入通道 1。', '进楼梯时看本侧坦克，别跟对侧队伍。', 4300],
    ['kicks', 4, '3:03–3:05', '打断厄鳞守卫的「恶意」', '一到通道就盯本侧守卫的「恶意」。由提前安排的人打断，其余人集火守卫和需要打的蛋。', '这里是守卫的读条。后面厄鳞的「痛苦哀嚎」有单独的轮换。', 4200],
    ['fangs', 1, '3:15–3:19', '坦克带位，等毒牙连线', '按团内表把守卫带去顺劈 5、6 号蛋，再回 1、2、3 号蛋方向。中连线先等。', '蛋壳可在带位过程中打。双方各自听本侧指挥。', 4500],
    ['fangs', 2, '3:17–3:27', '躲毒水，保持连线', '远程和治疗小步躲水，给断线留足空间。被连线的人先别一起拉断。', '按团内站位挪动，先看脚下和连线长度。', 3800],
    ['fangs', 3, '3:27–3:36', '轮到你，进 DK 罩断线', '按团长报的批次断线。轮到自己再进 DK 罩，其他人留住连线；治疗按断线波次交技能。', '原表断线参考约 3:35。实战以口令和毒水为准。', 4300],
    ['lanes', 2, '3:43–3:47', '通道 1：守卫倒下后捡小蛋', '按分工捡本侧小蛋。西侧 1–7 号，东侧 1–8 号；通道 1 的大蛋先留在原位。', '蛋号来自原分工表。先看本蛋血条、毒水和前面的人。', 4500],
    ['lanes', 4, '3:51–3:56', '第一批小蛋交本侧坩埚', '背蛋手走本侧队列。到坩埚等队友，听口令集中交小蛋，之后集火孵出的幼体。', '通道 1 的大蛋暂留，切通道 2 时再由指定搬运手折返。', 6500],
    ['lanes', 3, '4:10–4:18', '通道 2：打小蛋，认墙边和水边', '处理另一段的墙边 1 号小蛋、水边 2 号小蛋。打到可拾取后由指定人搬。', '3 号是本段大蛋。大蛋手认准自己的通道和孵化读条。', 4500],
    ['lanes', 5, '4:16–4:18', '两位大蛋手分别拾取', '通道 1 的大蛋手折返拿远端大蛋。通道 2 的大蛋手按口令拿本段 3 号大蛋。', '两段各一颗。拿到后走本侧坩埚，优先保证大蛋在孵化前捡起。', 6200],
    ['lanes', 6, '4:29–4:34', '每侧两颗大蛋成对交', '小蛋按口令交到本侧坩埚；本侧两名大蛋手到齐后一起交大蛋，出怪后立刻认目标。', '左右分别交本侧的两颗大蛋。示例里两边交蛋窗口有几秒差。', 6800],
    ['kicks', 1, '4:30–4:34', '先认本侧两只厄鳞', '看本把的怪物框架，分清本侧小号和大号。坦克把正面技能朝外。', '大小号和对应人按团内分工，开打前确认好备断。', 3500],
    ['kicks', 2, '4:38–4:42', '一断：「痛苦哀嚎」', '一断盯住自己那只厄鳞的「痛苦哀嚎」。首轮打断成功后，跟团带怪回主平台。', '示例西侧约 4:38、东侧约 4:41，各有两只读条。仍按本侧框架大小号分开处理。', 4300],
    ['lanes', 7, '4:39–4:54', '带怪回场，转火烈毒之心', '两侧首断成功后各自回主台。坦克带好厄鳞，心脏出现就转火。', '带怪时给队友让开正面技能。打断手继续盯「痛苦哀嚎」。', 5800],
    ['kicks', 3, '4:54–5:15', '二断：打心脏时继续接读条', '二断接本侧下一轮指定读条；后续照表轮换，备断听口令补。输出继续打烈毒之心。', '示例 5:19 进入 P2.5。回到主平台接分摊，按首拍标记调整路线。', 4200]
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
    clips.get('lanes').step_order = p2.filter(([scene]) => scene === 'lanes').map(([, step]) => step - 1);
    for (const scene of ['lanes', 'fangs', 'kicks']) {
      clips.get(scene).source = 'P2 先后顺序与示例时间取自 Hex 示例击杀第 4 把，跑法结合 Hex 机制说明、Method P2 攻略及原分工表。蛋号与个人岗位按团内名单登记。';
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
        note.hidden = !cue;
        note.textContent = cue ? `${sample} ${cue.beat[2]}` : '';
        document.getElementById('p2-references').hidden = !cue;
      }
    };
  }

  window.M8TrainingFlow = { prepare, mount, taskSections, taskSection, sectionTasks, forPersonalScene, stepInOrder, mergedP1Circle, advanceStepClock };
})();
