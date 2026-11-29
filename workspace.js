(() => {
  const channel = 'beat-it-m8-workspace';
  const lessonHash = /^#(?:(?:p1carry|p1eggs|soaks|lanes|fangs|kicks|relay|support|platform)(?:\/\d+)?|coach(?:\/(?:prep|p1|p2|p25|p3))?)$/;
  const views = Object.fromEntries([...document.querySelectorAll('[data-workspace-view]')]
    .map(frame => [frame.dataset.workspaceView, { frame, ready: false, route: { search: '', hash: '' } }]));
  const links = [...document.querySelectorAll('[data-view]')];
  const loading = document.getElementById('workspace-loading');
  let active;

  function readRoute() {
    const url = new URL(location.href);
    const requested = url.searchParams.get('view');
    const view = requested === 'training' || (requested !== 'review' && lessonHash.test(url.hash)) ? 'training' : 'review';
    url.searchParams.delete('view');
    const search = view === 'review' ? url.search : '';
    return { view, route: { search, hash: view === 'training' && !lessonHash.test(url.hash) ? '' : url.hash } };
  }

  function address(view) {
    const url = new URL(location.pathname, location.href);
    url.search = views[view].route.search;
    url.searchParams.set('view', view);
    url.hash = views[view].route.hash;
    return url.pathname + url.search + url.hash;
  }

  function updateNavigation() {
    for (const link of links) {
      link.href = address(link.dataset.view);
      if (link.dataset.view === active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
  }

  function send(view, data) {
    const { frame, ready } = views[view];
    if (ready) frame.contentWindow.postMessage({ source: channel, ...data }, location.origin);
  }

  function show(view, restoreLesson = false) {
    active = view;
    for (const [name, pane] of Object.entries(views)) {
      pane.frame.hidden = name !== view;
      send(name, { type: 'visibility', active: name === view });
    }
    const pane = views[view];
    const url = new URL(pane.frame.dataset.page, location.href);
    url.search = pane.route.search;
    const reportChanged = view === 'review' && pane.search !== url.search;
    if (!pane.frame.hasAttribute('src') || reportChanged) {
      url.hash = pane.route.hash;
      pane.ready = false;
      pane.search = url.search;
      pane.frame.src = url.href;
    } else if (view === 'training' && restoreLesson) {
      send(view, { type: 'lesson', hash: pane.route.hash || '#coach/prep' });
    }
    loading.hidden = pane.ready;
    loading.textContent = view === 'review' ? '正在打开战斗复盘…' : '正在打开战术训练…';
    updateNavigation();
  }

  for (const [name, pane] of Object.entries(views)) {
    pane.frame.addEventListener('load', () => {
      if (!pane.frame.hasAttribute('src')) return;
      pane.ready = true;
      if (active === name) loading.hidden = true;
      send(name, { type: 'visibility', active: active === name });
      if (name === 'training' && pane.route.hash) send(name, {type: 'lesson', hash: pane.route.hash});
    });
  }

  for (const link of links) {
    link.addEventListener('click', event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const view = link.dataset.view;
      if (view === active) return;
      history.pushState(null, '', address(view));
      show(view);
    });
  }

  window.addEventListener('message', event => {
    const { data } = event;
    const training = views.training;
    if (event.origin !== location.origin || event.source !== training.frame.contentWindow ||
        data?.source !== channel || data.type !== 'lesson' || typeof data.hash !== 'string' || !lessonHash.test(data.hash)) return;
    training.route.hash = data.hash;
    if (active === 'training') history.replaceState(null, '', address('training'));
    updateNavigation();
  });

  function openLocation() {
    const { view, route } = readRoute();
    const restoreLesson = views[view].route.hash !== route.hash;
    views[view].route = route;
    show(view, restoreLesson);
  }

  window.addEventListener('popstate', openLocation);
  openLocation();
})();
