(() => {
  const storageKey = 'beat-it-m8-coach-progress-v1';
  const roleNames = { leader: '团长', tank: '坦克', healer: '治疗', melee: '近战', ranged: '远程' };

  function mount({ art, openStage, openMap, openDrill }) {
    const { stages, sources } = window.M8_COACH_CURRICULUM;
    const $ = id => document.getElementById(id);
    const stageById = new Map(stages.map(stage => [stage.id, stage]));
    const sourceById = new Map(sources.map(source => [source.id, source]));
    const counts = new Map(stages.map(stage => [stage.id, stage.readiness.map(({ id }) => `${stage.id}/${id}`)]));
    const validChecks = new Set([...counts.values()].flat());
    let saved;
    try {
      saved = JSON.parse(localStorage.getItem(storageKey));
    } catch {}
    const completed = new Set(Array.isArray(saved?.checks) ? saved.checks.filter(id => validChecks.has(id)) : []);
    const notes = new Map();
    for (const { id } of stages) {
      const item = saved?.notes?.[id];
      if (!item || typeof item.observation !== 'string' || typeof item.change !== 'string') continue;
      notes.set(id, { observation: item.observation.slice(0, 160), change: item.change.slice(0, 160) });
    }
    let role = Object.hasOwn(roleNames, saved?.role) ? saved.role : 'leader';
    let stage = stages[0];
    let canSave = true;
    let lastDrill;

    function element(tag, className, text) {
      const node = document.createElement(tag);
      if (className) node.className = className;
      if (text) node.textContent = text;
      return node;
    }

    function button(text, onClick, className) {
      const control = element('button', className, text);
      control.type = 'button';
      control.addEventListener('click', onClick);
      return control;
    }

    function image(src, className) {
      const icon = element('img', className);
      icon.src = src || art.boss;
      icon.alt = '';
      icon.width = 29;
      icon.height = 29;
      return icon;
    }

    function store() {
      try {
        localStorage.setItem(storageKey, JSON.stringify({ role, checks: [...completed], notes: Object.fromEntries(notes) }));
        canSave = true;
      } catch {
        canSave = false;
      }
    }

    const stepButtons = new Map(stages.map(item => {
      const control = button('', () => openStage(item.id), 'coach-stage');
      const status = element('span', 'coach-stage-status');
      const copy = element('span', 'coach-stage-copy');
      copy.append(element('strong', 'coach-stage-name', item.label), status);
      control.append(image(art[item.icon], 'coach-stage-icon'), copy);
      $('coach-stages').append(control);
      return [item.id, { control, status }];
    }));

    const roleButtons = new Map(Object.entries(roleNames).map(([key, label]) => {
      const control = button(label, () => {
        role = key;
        store();
        renderRole();
        renderProgress();
      });
      $('coach-role-buttons').append(control);
      return [key, control];
    }));

    function renderProgress() {
      let done = 0;
      for (const [id, keys] of counts) {
        const checked = keys.filter(key => completed.has(key)).length;
        const passed = checked === keys.length;
        if (passed) done += 1;
        const { control, status } = stepButtons.get(id);
        if (passed) status.textContent = '已通过';
        else status.replaceChildren(`${checked} / ${keys.length}`, element('span', 'coach-stage-status-note', ' 已检查'));
        control.dataset.complete = String(passed);
        if (stage.id === id) control.setAttribute('aria-current', 'step');
        else control.removeAttribute('aria-current');
      }
      $('coach-progress').max = stages.length;
      $('coach-progress').value = done;
      $('coach-progress-label').textContent = `${done} / ${stages.length} 课通过`;
      $('coach-check-status').textContent = canSave ? '检查进度保存在此浏览器' : '当前浏览器无法保存检查进度';
    }

    function renderRole() {
      for (const [key, control] of roleButtons) control.setAttribute('aria-pressed', String(key === role));
      $('coach-role-detail').textContent = stage.roles[role];
    }

    function drillLink(item, label, video = false) {
      let control;
      if (item.scene && !video) {
        control = button(label, () => {
          lastDrill = control;
          openDrill(item.scene, item.step);
        }, 'coach-drill-link');
      } else if (item.href) {
        control = element('a', 'coach-drill-link', label);
        control.href = item.href;
        control.target = '_blank';
        control.rel = 'noreferrer';
      } else return null;
      const title = item.title || item.signal;
      if (label !== title) control.setAttribute('aria-label', `${label} · ${title}`);
      return control;
    }

    function teachingPanel({ watch, prompt, answer, check }) {
      const panel = element('details', 'coach-teaching');
      const steps = element('dl', 'coach-teaching-steps');
      for (const [label, text] of [['先看', watch], ['停下复述', prompt]]) {
        steps.append(element('dt', '', label), element('dd', '', text));
      }
      const reference = element('details', 'coach-teaching-answer');
      reference.append(element('summary', '', '看复述参考'), element('p', '', answer));
      const verification = element('dl', 'coach-teaching-steps');
      verification.append(element('dt', '', '验收看'), element('dd', '', check));
      panel.append(element('summary', '', '拆开练'), steps, reference, verification);
      panel.addEventListener('toggle', () => {
        if (!panel.open) return;
        for (const other of $('coach-drills').querySelectorAll('.coach-teaching[open]')) {
          if (other !== panel) other.open = false;
        }
      });
      return panel;
    }

    const debrief = element('details', 'coach-panel coach-debrief');
    const debriefTitle = element('summary', '', '记下这一把');
    const debriefForm = element('form', 'coach-debrief-form');
    const noteStatus = element('p', 'coach-debrief-status');
    noteStatus.setAttribute('role', 'status');
    function noteField(label, hint, name) {
      const field = element('label');
      const input = element('textarea');
      input.name = name;
      input.rows = 2;
      input.maxLength = 160;
      input.placeholder = hint;
      field.append(element('span', '', label), input);
      debriefForm.append(field);
      return input;
    }
    const observation = noteField('时间和第一个异常', '例如 4:39，西侧首断两人断了一只怪', 'observation');
    const correction = noteField('下一把只改哪件事', '例如 西侧一断开打前各标一次自己负责的怪', 'change');
    const saveNote = element('button', 'coach-drill-link', '保存这条');
    saveNote.type = 'submit';
    debriefForm.append(saveNote, noteStatus);
    debrief.append(debriefTitle, debriefForm);
    $('coach-fixes').after(debrief);

    debriefForm.addEventListener('submit', event => {
      event.preventDefault();
      const note = { observation: observation.value.trim(), change: correction.value.trim() };
      if (note.observation || note.change) notes.set(stage.id, note);
      else notes.delete(stage.id);
      store();
      renderProgress();
      renderNoteStatus(canSave ? (notes.has(stage.id) ? '已保存' : '已清空这条记录') : '暂时保留在这个页面');
    });

    function renderNoteStatus(message = '') {
      debriefTitle.textContent = notes.has(stage.id) ? '本阶段复盘记录' : '记下这一把';
      noteStatus.textContent = message;
    }

    function renderNote() {
      const note = notes.get(stage.id);
      observation.value = note?.observation || '';
      correction.value = note?.change || '';
      debrief.open = Boolean(note);
      renderNoteStatus(note ? '已保存在此浏览器' : '');
    }

    function renderStage(id) {
      stage = stageById.get(id) || stages[0];
      const order = stages.indexOf(stage);
      $('coach-lesson-icon').src = art[stage.icon] || art.boss;
      $('coach-lesson-title').textContent = stage.title;
      $('coach-lesson-summary').textContent = stage.summary;
      $('coach-call').textContent = stage.call;
      $('coach-prev').disabled = order === 0;
      $('coach-next').disabled = order === stages.length - 1;
      $('coach-fixes').open = false;
      $('coach-sources').open = false;
      renderProgress();
      renderRole();
      renderNote();

      $('coach-drills').replaceChildren(...stage.drills.map(item => {
        const row = element('li');
        row.append(element('strong', '', item.title), element('p', '', item.detail));
        const links = element('div', 'coach-drill-options');
        if (item.scene) links.append(drillLink(item, item.linkLabel || '看地图演练'));
        if (item.href) links.append(drillLink(item, '跳到视频章节', true));
        for (const choice of item.practice || []) links.append(drillLink(choice, choice.title));
        if (links.childElementCount) row.append(links);
        if (item.coaching) row.append(teachingPanel(item.coaching));
        return row;
      }));

      $('coach-checks').replaceChildren(...stage.readiness.map(({ id: checkId, text }) => {
        const control = element('input');
        const key = `${stage.id}/${checkId}`;
        control.type = 'checkbox';
        control.checked = completed.has(key);
        control.addEventListener('change', () => {
          if (control.checked) completed.add(key);
          else completed.delete(key);
          store();
          renderProgress();
        });
        const label = element('label');
        label.append(control, element('span', '', text));
        return label;
      }));

      $('coach-fix-list').replaceChildren(...stage.fixes.map(item => {
        const card = element('article');
        const check = element('p');
        check.append(element('strong', '', '先查'), document.createTextNode(` ${item.check}`));
        const fix = element('p');
        fix.append(element('strong', '', '下把练'), document.createTextNode(` ${item.fix}`));
        card.append(element('h5', '', item.signal), check, fix);
        const link = drillLink(item, '重练此段');
        if (link) card.append(link);
        return card;
      }));

      $('coach-source-list').replaceChildren(...stage.sources.map(id => {
        const source = sourceById.get(id);
        const item = element('li');
        if (source.href) {
          const link = element('a', '', source.label);
          link.href = source.href;
          link.target = '_blank';
          link.rel = 'noreferrer';
          item.append(link);
        } else item.append(element('strong', '', source.label));
        if (source.detail) item.append(element('p', '', source.detail));
        return item;
      }));
    }

    $('coach-tab').addEventListener('click', () => openStage(stage.id));
    $('drill-tab').addEventListener('click', openMap);
    $('coach-prev').addEventListener('click', () => openStage(stages[stages.indexOf(stage) - 1].id, true));
    $('coach-next').addEventListener('click', () => openStage(stages[stages.indexOf(stage) + 1].id, true));
    renderStage(stage.id);

    return {
      show(id, focus) {
        const returning = $('coach-screen').hidden && id === stage.id && lastDrill?.isConnected;
        if (id !== stage.id) renderStage(id);
        $('coach-screen').hidden = false;
        $('coach-tab').setAttribute('aria-pressed', 'true');
        $('drill-tab').setAttribute('aria-pressed', 'false');
        if (focus) $('coach-lesson-title').focus();
        else if (returning) {
          lastDrill.focus({ preventScroll: true });
          lastDrill.scrollIntoView({ block: 'nearest' });
        }
      },
      hide() {
        $('coach-screen').hidden = true;
        $('coach-tab').setAttribute('aria-pressed', 'false');
        $('drill-tab').setAttribute('aria-pressed', 'true');
      }
    };
  }

  window.M8Coach = { mount };
})();
