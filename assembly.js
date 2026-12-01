/*
 * 名片組裝演示｜原生 DOM + requestAnimationFrame。
 * 01 節點與設定  02 游標及排程  03 畫面與時間軸  04 播放控制  05 事件。
 * 開場結束或訪客點「看組裝」後，逐區移動、組裝、停留閱讀。
 */
(() => {
  'use strict';

  // 01｜所有等待共用一條播放時鐘；暫停不留下計時器或第二條動畫。
  const CONFIG = {
    preparation: 450,
    duration: 1500,
    stagger: 500,
    reading: 650,
    groupLabels: { brand: '名片標誌', hello: '姓名與照片', contact: '聯絡方式', expertise: '專長與經驗', links: '網站入口', finale: '游標招呼', footer: '保持聯繫' },
    agents: [
      { label: 'layout', color: '#087eaf' },
      { label: 'type', color: '#8a63c8' },
      { label: 'contact', color: '#149378' },
      { label: 'detail', color: '#cc7344' },
      { label: 'field', color: '#4077cf' },
      { label: 'links', color: '#b56699' }
    ]
  };
  const $ = selector => document.querySelector(selector);
  const media = window.matchMedia('(prefers-reduced-motion: reduce)');
  const compact = window.matchMedia('(max-width:640px)');
  const main = $('#main-content');
  const stage = $('#assembly-stage');
  const dock = $('#assembly-dock');
  const toggle = $('#assembly-toggle');
  const finishButton = $('#assembly-finish');
  const followButton = $('#assembly-follow');
  const status = $('#assembly-status');
  const progressbar = $('#assembly-progress');
  const progress = progressbar?.querySelector('span');
  const count = $('#assembly-count');
  const headerReplay = $('#header-replay');
  const layers = [...document.querySelectorAll('[data-build]')];
  const groups = [...document.querySelectorAll('[data-build-group]')];
  if (!main || !stage || !dock || !toggle || !finishButton || !followButton || !status || !progress || !count || !headerReplay || !layers.length) return;

  let agents = [];
  let tasks = [];
  let sections = [];
  let totalTime = 0;
  let currentSection = null;
  let following = true;
  let scrollMotion = null;
  let state = 'ready';
  let frame = 0;
  let elapsed = 0;
  let previousTime = 0;
  let lastDone = -1;
  let lastPercent = -1;
  const clamp = value => Math.max(0, Math.min(1, value));
  const glide = value => { const t = clamp(value); return t * t * (3 - 2 * t); };

  // 02｜依最近群組分派節點，支援巢狀聯絡區；同一游標的任務不重疊。
  function createAgents() {
    stage.replaceChildren();
    agents = CONFIG.agents.slice(0, compact.matches ? 3 : 6).map((item, index) => {
      const cursor = document.createElement('div');
      cursor.className = 'assembly-cursor';
      cursor.style.setProperty('--cursor-color', item.color);
      cursor.innerHTML = '<svg viewBox="0 0 20 24" aria-hidden="true"><path d="M2 1v19l5-6 4 8 3-2-4-7h8Z"/></svg><span class="label cursor-label"></span>';
      cursor.querySelector('span').textContent = item.label;
      const selection = document.createElement('div');
      selection.className = 'assembly-frame';
      selection.style.setProperty('--cursor-color', item.color);
      stage.append(selection, cursor);
      return { cursor, selection, task: null, fromX: 0, fromY: 0, x: innerWidth * (0.15 + index * 0.12), y: innerHeight * (0.2 + index % 3 * 0.13) };
    });
  }

  function plan() {
    tasks = [];
    sections = [];
    const availableHeight = Math.max(180, innerHeight - 132);
    let offset = 0;
    for (const group of groups) {
      // 排除巢狀 contact；手機過高的專長區再分批，避免在控制列後方組裝。
      const elements = layers.filter(layer => layer.closest('[data-build-group]') === group);
      const batches = [];
      let batch = [];
      let top = Infinity;
      let bottom = -Infinity;
      for (const element of elements) {
        const box = element.getBoundingClientRect();
        const nextTop = Math.min(top, box.top);
        const nextBottom = Math.max(bottom, box.bottom);
        if (batch.length && nextBottom - nextTop > availableHeight) {
          batches.push(batch);
          batch = [];
          top = Infinity;
          bottom = -Infinity;
        }
        batch.push(element);
        top = Math.min(top, box.top);
        bottom = Math.max(bottom, box.bottom);
      }
      if (batch.length) batches.push(batch);
      for (const batch of batches) {
        const buildStart = offset + CONFIG.preparation;
        const buildEnd = buildStart + (batch.length - 1) * CONFIG.stagger + CONFIG.duration;
        const section = { group, elements: batch, start: offset, end: buildEnd + CONFIG.reading };
        sections.push(section);
        batch.forEach((element, index) => tasks.push({
          element, section, duration: CONFIG.duration, start: buildStart + index * CONFIG.stagger,
          end: buildStart + index * CONFIG.stagger + CONFIG.duration,
          agent: index % agents.length, done: false
        }));
        offset = section.end;
      }
    }
    totalTime = offset;
  }

  // 03｜先平移到當區再動工；捲動也共用播放時鐘，所以暫停會立即停住。
  function prepareSection(section) {
    scrollMotion = null;
    if (!following || !section) return;
    const boxes = section.elements.map(element => element.getBoundingClientRect());
    const top = Math.min(...boxes.map(box => box.top));
    const bottom = Math.max(...boxes.map(box => box.bottom));
    const safeTop = 28;
    const safeBottom = innerHeight - dock.getBoundingClientRect().height - 32;
    if (top >= safeTop && bottom <= safeBottom) return;
    const maximum = Math.max(0, document.documentElement.scrollHeight - innerHeight);
    const destination = Math.max(0, Math.min(maximum, scrollY + top - safeTop));
    if (Math.abs(destination - scrollY) > 1) scrollMotion = { from: scrollY, to: destination, start: elapsed };
  }

  function updateScroll() {
    if (!following || !scrollMotion) return;
    const position = clamp((elapsed - scrollMotion.start) / CONFIG.preparation);
    window.scrollTo({ top: scrollMotion.from + (scrollMotion.to - scrollMotion.from) * glide(position), behavior: 'instant' });
    if (position === 1) scrollMotion = null;
  }

  function reveal(task, position) {
    if (task.done) return;
    task.element.style.opacity = String(glide((position - 0.52) / 0.43));
    task.element.classList.toggle('is-wiring', position >= 0.35 && position < 0.95);
    if (position >= 0.95) {
      task.done = true;
      task.element.inert = false;
      task.element.style.removeProperty('opacity');
      task.element.classList.remove('is-wiring');
      task.element.classList.add('is-built');
    }
  }

  function moveAgent(agent, task) {
    if (!task) {
      agent.cursor.classList.remove('is-active');
      agent.selection.classList.remove('is-active');
      agent.task = null;
      return;
    }
    if (agent.task !== task) {
      agent.task = task;
      agent.fromX = agent.x;
      agent.fromY = agent.y;
    }
    const box = task.element.getBoundingClientRect();
    const position = clamp((elapsed - task.start) / task.duration);
    const travel = glide(position / 0.35);
    const drawing = clamp((position - 0.35) / 0.5);
    const endX = box.left + Math.min(box.width, Math.max(0, innerWidth - box.left - 18)) * 0.9;
    const endY = box.top + Math.min(box.height, 180) * 0.85;
    if (position < 0.35) {
      agent.x = agent.fromX + (box.left + 8 - agent.fromX) * travel;
      agent.y = agent.fromY + (box.top + 8 - agent.fromY) * travel - Math.sin(travel * Math.PI) * 36;
    } else {
      agent.x = box.left + 8 + (endX - box.left - 8) * drawing;
      agent.y = box.top + 8 + (endY - box.top - 8) * drawing;
    }
    const visible = box.width > 0 && box.height > 0 && box.bottom > 0 && box.top < innerHeight && box.right > 0 && box.left < innerWidth;
    agent.cursor.classList.toggle('is-active', visible);
    agent.cursor.style.transform = `translate3d(${agent.x.toFixed(2)}px, ${agent.y.toFixed(2)}px, 0)`;
    agent.cursor.dataset.phase = position < 0.35 ? 'moving' : position < 0.85 ? 'drawing' : 'placing';
    agent.selection.classList.toggle('is-active', visible && position >= 0.35);
    agent.selection.style.transform = `translate3d(${box.left.toFixed(2)}px, ${box.top.toFixed(2)}px, 0)`;
    agent.selection.style.width = `${Math.max(0, box.width * drawing).toFixed(2)}px`;
    agent.selection.style.height = `${Math.max(0, box.height * drawing).toFixed(2)}px`;
    reveal(task, position);
  }

  function updateControls() {
    const playing = state === 'playing';
    const running = playing || state === 'paused';
    document.body.dataset.assemblyState = state;
    dock.hidden = !running;
    const label = CONFIG.groupLabels[currentSection?.group.dataset.buildGroup] || '正在組裝';
    document.body.dataset.assemblySection = currentSection?.group.dataset.buildGroup || '';
    const message = { ready: '名片組裝', playing: label, paused: '已暫停', finished: '組裝完成' }[state];
    if (status.textContent !== message) status.textContent = message;
    toggle.textContent = playing ? '暫停' : '繼續';
    toggle.setAttribute('aria-label', playing ? '暫停名片組裝' : '繼續名片組裝');
    toggle.setAttribute('aria-pressed', String(playing));
    followButton.setAttribute('aria-pressed', String(following));
    followButton.setAttribute('aria-label', following ? '關閉畫面跟隨' : '開啟畫面跟隨');
    const done = state === 'finished' ? layers.length : tasks.filter(task => task.done).length;
    const percent = state === 'finished' ? 100 : Math.round(clamp(elapsed / (totalTime || 1)) * 100);
    if (done !== lastDone) { count.textContent = `${done} / ${layers.length}`; lastDone = done; }
    if (percent !== lastPercent) {
      progress.style.transform = `scaleX(${percent / 100})`;
      progressbar.setAttribute('aria-valuenow', String(percent));
      lastPercent = percent;
    }
  }

  function tick(now) {
    frame = 0;
    if (state !== 'playing') return;
    elapsed += Math.min(64, now - previousTime);
    previousTime = now;
    const section = sections.find(item => elapsed >= item.start && elapsed < item.end);
    if (section && section !== currentSection) { currentSection = section; prepareSection(section); }
    updateScroll();
    for (const task of tasks) if (!task.done && elapsed >= task.end) reveal(task, 1);
    for (let index = 0; index < agents.length; index++) {
      moveAgent(agents[index], tasks.find(item => item.agent === index && elapsed >= item.start && elapsed < item.end));
    }
    updateControls();
    if (elapsed >= totalTime) finish();
    else frame = requestAnimationFrame(tick);
  }

  // 04｜完成或略過均還原內容，收起控制列；避免焦點留在已隱藏的按鈕。
  function finish({ focus = false } = {}) {
    const dockHadFocus = dock.contains(document.activeElement);
    cancelAnimationFrame(frame);
    frame = 0;
    state = 'finished';
    elapsed = totalTime;
    scrollMotion = null;
    document.body.classList.remove('is-assembling');
    document.documentElement.classList.remove('assembly-playing');
    layers.forEach(layer => {
      layer.style.removeProperty('opacity');
      layer.inert = false;
      layer.classList.remove('is-wiring', 'is-built');
    });
    agents.forEach(agent => {
      agent.cursor.classList.remove('is-active');
      agent.selection.classList.remove('is-active');
    });
    updateControls();
    if (focus) main.focus({ preventScroll: true });
    else if (dockHadFocus) headerReplay.focus({ preventScroll: true });
  }

  function start() {
    if (media.matches) return;
    cancelAnimationFrame(frame);
    createAgents();
    plan();
    elapsed = 0;
    currentSection = null;
    scrollMotion = null;
    following = true;
    layers.forEach(layer => {
      layer.style.opacity = '0';
      layer.inert = true;
      layer.classList.remove('is-wiring', 'is-built');
    });
    document.body.classList.add('is-assembling');
    document.documentElement.classList.add('assembly-playing');
    state = 'playing';
    updateControls();
    toggle.focus({ preventScroll: true });
    previousTime = performance.now();
    if (document.hidden) pause();
    else frame = requestAnimationFrame(tick);
  }

  function pause() {
    if (state !== 'playing') return;
    cancelAnimationFrame(frame);
    frame = 0;
    state = 'paused';
    updateControls();
  }

  function togglePlayback() {
    if (state === 'playing') pause();
    else if (state === 'paused') {
      state = 'playing';
      previousTime = performance.now();
      updateControls();
      frame = requestAnimationFrame(tick);
    }
  }

  function setFollowing(value) {
    following = Boolean(value);
    if (following) prepareSection(currentSection);
    else scrollMotion = null;
    updateControls();
  }

  // 05｜閱讀時不攔截空白鍵捲動；播放時保留暫停、略過與原生連結。
  toggle.addEventListener('click', togglePlayback);
  headerReplay.addEventListener('click', start);
  finishButton.addEventListener('click', () => finish({ focus: true }));
  followButton.addEventListener('click', () => setFollowing(!following));
  document.addEventListener('keydown', event => {
    if ($('#arrival-dialog')?.open) return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.repeat || event.target.closest('input,textarea,select,[contenteditable="true"]')) return;
    const running = state === 'playing' || state === 'paused';
    if (event.code === 'Space' && running) {
      if (event.target.closest('button,a')) return;
      event.preventDefault();
      togglePlayback();
    } else if (event.key.toLowerCase() === 'r' && !event.target.closest('button,a')) start();
    else if (event.key === 'Escape' && running) finish({ focus: true });
    else if (running && ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'].includes(event.key)) setFollowing(false);
  });
  window.addEventListener('wheel', () => { if (state === 'playing' || state === 'paused') setFollowing(false); }, { passive: true });
  window.addEventListener('touchstart', event => {
    if ((state === 'playing' || state === 'paused') && !dock.contains(event.target)) setFollowing(false);
  }, { passive: true });
  document.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
    if (state === 'playing' || state === 'paused') finish();
  }));
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.addEventListener('resize', () => {
    if (state === 'playing' || state === 'paused') finish();
  });
  media.addEventListener('change', () => {
    if (media.matches) finish({ focus: dock.contains(document.activeElement) });
    headerReplay.hidden = media.matches;
  });
  // 開場模組透過事件銜接，保持倒數與組裝的檔案職責獨立。
  document.addEventListener('card:assemble', start);
  document.addEventListener('card:show', () => finish({ focus: true }));
  headerReplay.hidden = media.matches;
  updateControls();
})();
