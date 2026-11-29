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
    let role = Object.hasOwn(roleNames, saved?.role) ? saved.role : 'leader';
    let stage = stages[0];
    let canSave = true;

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
        localStorage.setItem(storageKey, JSON.stringify({ role, checks: [...completed] }));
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

    function drillLink(item, label) {
      let control;
      if (item.scene) control = button(label, () => openDrill(item.scene, item.step), 'coach-drill-link');
      else if (item.href) {
        control = element('a', 'coach-drill-link', label);
        control.href = item.href;
        control.target = '_blank';
        control.rel = 'noreferrer';
      } else return null;
      const title = item.title || item.signal;
      if (label !== title) control.setAttribute('aria-label', `${label} · ${title}`);
      return control;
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

      $('coach-drills').replaceChildren(...stage.drills.map(item => {
        const row = element('li');
        row.append(element('strong', '', item.title), element('p', '', item.detail));
        const link = drillLink(item, item.linkLabel || (item.href ? '跳到视频章节' : '看地图演练'));
        if (link) row.append(link);
        if (item.practice) {
          const variants = element('div', 'coach-drill-options');
          for (const choice of item.practice) variants.append(drillLink(choice, choice.title));
          row.append(variants);
        }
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
        if (id !== stage.id) renderStage(id);
        $('coach-screen').hidden = false;
        $('coach-tab').setAttribute('aria-pressed', 'true');
        $('drill-tab').setAttribute('aria-pressed', 'false');
        if (focus) $('coach-lesson-title').focus();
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
