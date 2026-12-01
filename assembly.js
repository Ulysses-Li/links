/*
 * 名片組裝演示｜原生 DOM + requestAnimationFrame。
 * 01 節點與設定  02 游標及排程  03 畫面與時間軸  04 播放控制  05 事件。
 * 直接顯示完整名片；訪客點「看組裝」才播放約三秒。完成後控制列收起。
 */
(() => {
  'use strict';

  // 01｜所有等待共用一條播放時鐘；暫停不留下計時器或第二條動畫。
  const CONFIG = {
    totalDuration: 3000,
    reading: 60,
    groupWeights: { brand: 200, hello: 650, contact: 650, expertise: 500, links: 350, finale: 450, footer: 200 },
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
  const status = $('#assembly-status');
  const progressbar = $('#assembly-progress');
  const progress = progressbar?.querySelector('span');
  const count = $('#assembly-count');
  const headerReplay = $('#header-replay');
  const layers = [...document.querySelectorAll('[data-build]')];
  const groups = [...document.querySelectorAll('[data-build-group]')];
  if (!main || !stage || !dock || !toggle || !finishButton || !status || !progress || !count || !headerReplay || !layers.length) return;

  let agents = [];
  let tasks = [];
  let state = 'ready';
  let frame = 0;
  let elapsed = 0;
  let previousTime = 0;
  let lastDone = -1;
  let lastPercent = -1;
  const clamp = value => Math.max(0, Math.min(1, value));
  const ease = value => 1 - Math.pow(1 - clamp(value), 3);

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
    const populated = groups.map(group => ({
      group,
      elements: layers.filter(layer => layer.closest('[data-build-group]') === group),
      weight: CONFIG.groupWeights[group.dataset.buildGroup] || 350
    })).filter(item => item.elements.length);
    const weightTotal = populated.reduce((sum, item) => sum + item.weight, 0);
    let offset = 0;
    for (const { group, elements, weight } of populated) {
      const budget = CONFIG.totalDuration * weight / weightTotal;
      const available = Math.max(1, budget - Math.min(CONFIG.reading, budget * 0.2));
      const duration = available / (1 + (elements.length - 1) / agents.length);
      elements.forEach((element, index) => tasks.push({
        element, group, duration, start: offset + index * duration / agents.length,
        end: offset + index * duration / agents.length + duration,
        agent: index % agents.length, done: false
      }));
      offset += budget;
    }
  }

  // 03｜以 viewport 座標畫選框；不自動捲動，手機仍能自行閱讀與操作。
  function reveal(task, position) {
    if (task.done) return;
    task.element.style.opacity = String(ease((position - 0.3) / 0.65));
    task.element.classList.toggle('is-wiring', position >= 0.3 && position < 0.95);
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
    const travel = ease(position / 0.42);
    const drawing = clamp((position - 0.25) / 0.55);
    const endX = box.left + Math.min(box.width, Math.max(0, innerWidth - box.left - 18)) * 0.9;
    const endY = box.top + Math.min(box.height, 180) * 0.85;
    if (position < 0.42) {
      agent.x = agent.fromX + (box.left + 8 - agent.fromX) * travel;
      agent.y = agent.fromY + (box.top + 8 - agent.fromY) * travel - Math.sin(travel * Math.PI) * 36;
    } else {
      agent.x = box.left + 8 + (endX - box.left - 8) * drawing;
      agent.y = box.top + 8 + (endY - box.top - 8) * drawing;
    }
    const visible = box.width > 0 && box.height > 0 && box.bottom > 0 && box.top < innerHeight && box.right > 0 && box.left < innerWidth;
    agent.cursor.classList.toggle('is-active', visible);
    agent.cursor.style.transform = `translate3d(${agent.x.toFixed(2)}px, ${agent.y.toFixed(2)}px, 0)`;
    agent.selection.classList.toggle('is-active', visible && position >= 0.25);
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
    const message = { ready: '名片組裝', playing: '正在組裝', paused: '已暫停', finished: '組裝完成' }[state];
    if (status.textContent !== message) status.textContent = message;
    toggle.textContent = playing ? '暫停' : '繼續';
    toggle.setAttribute('aria-label', playing ? '暫停名片組裝' : '繼續名片組裝');
    toggle.setAttribute('aria-pressed', String(playing));
    const done = state === 'finished' ? layers.length : tasks.filter(task => task.done).length;
    const percent = state === 'finished' ? 100 : Math.round(clamp(elapsed / CONFIG.totalDuration) * 100);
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
    for (const task of tasks) if (!task.done && elapsed >= task.end) reveal(task, 1);
    for (let index = 0; index < agents.length; index++) {
      moveAgent(agents[index], tasks.find(item => item.agent === index && elapsed >= item.start && elapsed < item.end));
    }
    updateControls();
    if (elapsed >= CONFIG.totalDuration) finish();
    else frame = requestAnimationFrame(tick);
  }

  // 04｜完成或略過均還原內容，收起控制列；避免焦點留在已隱藏的按鈕。
  function finish({ focus = false } = {}) {
    const dockHadFocus = dock.contains(document.activeElement);
    cancelAnimationFrame(frame);
    frame = 0;
    state = 'finished';
    elapsed = CONFIG.totalDuration;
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

  // 05｜閱讀時不攔截空白鍵捲動；播放時保留暫停、略過與原生連結。
  toggle.addEventListener('click', togglePlayback);
  headerReplay.addEventListener('click', start);
  finishButton.addEventListener('click', () => finish({ focus: true }));
  document.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.repeat || event.target.closest('input,textarea,select,[contenteditable="true"]')) return;
    const running = state === 'playing' || state === 'paused';
    if (event.code === 'Space' && running) {
      if (event.target.closest('button,a')) return;
      event.preventDefault();
      togglePlayback();
    } else if (event.key.toLowerCase() === 'r' && !event.target.closest('button,a')) start();
    else if (event.key === 'Escape' && running) finish({ focus: true });
  });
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
  headerReplay.hidden = media.matches;
  updateControls();
})();
