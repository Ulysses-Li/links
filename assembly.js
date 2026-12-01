/*
 * 名片組裝演示｜原生 DOM + requestAnimationFrame。
 * 01 節點與設定  02 游標及排程  03 畫面與時間軸  04 播放控制  05 進站與事件。
 * 正常內容先完整呈現，訪客開始播放後才逐塊組裝；完成時清除暫時樣式。
 */
(() => {
  'use strict';

  // 01｜所有等待時間皆使用同一播放時鐘，暫停與倍速不另留計時器。
  const CONFIG = {
    duration: 650,
    preparation: 190,
    reading: 260,
    scrollDuration: 300,
    speeds: [1, 1.5, 0.75],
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
  const replay = $('#assembly-replay');
  const finishButton = $('#assembly-finish');
  const speedButton = $('#assembly-speed');
  const followButton = $('#assembly-auto');
  const status = $('#assembly-status');
  const progressbar = $('#assembly-progress');
  const progress = progressbar?.querySelector('span');
  const count = $('#assembly-count');
  const intro = $('#assembly-intro');
  const headerReplay = $('#header-replay');
  const layers = [...document.querySelectorAll('[data-build]')];
  const groups = [...document.querySelectorAll('[data-build-group]')];
  if (!main || !stage || !dock || !toggle || !replay || !finishButton || !speedButton || !followButton || !status || !progress || !count || !layers.length) return;

  let agents = [];
  let tasks = [];
  let sections = [];
  let state = 'ready';
  let speed = 1;
  let follow = true;
  let frame = 0;
  let elapsed = 0;
  let previousTime = 0;
  let totalTime = 0;
  let currentSection = null;
  let scrollMotion = null;
  let introTimer = 0;
  let lastDone = -1;
  let lastPercent = -1;
  const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
  const ease = value => 1 - Math.pow(1 - clamp(value), 3);

  // 02｜每個游標搭配獨立選框；同一個游標的任務不重疊。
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
    const stagger = Math.ceil(CONFIG.duration / agents.length) + 15;
    let offset = 0;
    for (const group of groups) {
      const elements = layers.filter(layer => layer.closest('[data-build-group]') === group);
      if (!elements.length) continue;
      const buildStart = offset + CONFIG.preparation;
      const buildEnd = buildStart + (elements.length - 1) * stagger + CONFIG.duration;
      sections.push({ group, start: offset, end: buildEnd + CONFIG.reading });
      elements.forEach((element, index) => tasks.push({ element, group, start: buildStart + index * stagger, end: buildStart + index * stagger + CONFIG.duration, agent: index % agents.length, done: false }));
      offset = buildEnd + CONFIG.reading;
    }
    totalTime = sections.at(-1)?.end || 0;
  }

  // 03｜選框與游標採 viewport 座標，畫面跟隨只在群組轉場開始時決定目的地。
  function beginFollow(section) {
    scrollMotion = null;
    if (!follow || !section) return;
    const top = section.group.getBoundingClientRect().top + scrollY - 96;
    const target = clamp(top, 0, Math.max(0, document.documentElement.scrollHeight - innerHeight));
    scrollMotion = { from: scrollY, to: target, start: elapsed };
  }

  function updateFollow() {
    if (!follow || !scrollMotion) return;
    const value = clamp((elapsed - scrollMotion.start) / CONFIG.scrollDuration);
    window.scrollTo({ top: scrollMotion.from + (scrollMotion.to - scrollMotion.from) * ease(value), behavior: 'instant' });
    if (value === 1) scrollMotion = null;
  }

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
    const position = clamp((elapsed - task.start) / CONFIG.duration);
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

  function updateProgress() {
    const done = state === 'finished' ? layers.length : tasks.filter(task => task.done).length;
    const percent = state === 'finished' ? 100 : Math.round(clamp(elapsed / (totalTime || 1)) * 100);
    if (done !== lastDone) {
      count.textContent = `${done} / ${layers.length}`;
      lastDone = done;
    }
    if (percent !== lastPercent) {
      progress.style.transform = `scaleX(${percent / 100})`;
      progressbar.setAttribute('aria-valuenow', String(percent));
      lastPercent = percent;
    }
  }

  function updateControls() {
    const playing = state === 'playing';
    document.body.dataset.assemblyState = state;
    const message = { ready: '名片組裝', playing: '正在組裝', paused: '已暫停', finished: '組裝完成' }[state];
    if (status.textContent !== message) status.textContent = message;
    toggle.textContent = playing ? '暫停' : state === 'paused' ? '繼續' : '播放';
    toggle.setAttribute('aria-label', playing ? '暫停名片組裝' : state === 'paused' ? '繼續名片組裝' : '播放名片組裝');
    toggle.setAttribute('aria-pressed', String(playing));
    followButton.textContent = follow ? '跟隨開' : '跟隨關';
    followButton.setAttribute('aria-pressed', String(follow));
    followButton.setAttribute('aria-label', follow ? '關閉畫面跟隨' : '開啟畫面跟隨');
    speedButton.textContent = `${speed}×`;
    speedButton.setAttribute('aria-label', `動畫速度 ${speed} 倍，點擊切換`);
    updateProgress();
  }

  function tick(now) {
    frame = 0;
    if (state !== 'playing') return;
    elapsed += Math.min(64, now - previousTime) * speed;
    previousTime = now;
    const section = sections.find(item => elapsed >= item.start && elapsed < item.end);
    if (section && section !== currentSection) {
      currentSection = section;
      beginFollow(section);
    }
    updateFollow();
    for (const task of tasks) {
      if (!task.done && elapsed >= task.end) reveal(task, 1);
    }
    for (let index = 0; index < agents.length; index++) {
      const task = tasks.find(item => item.agent === index && elapsed >= item.start && elapsed < item.end);
      moveAgent(agents[index], task);
    }
    updateProgress();
    if (elapsed >= totalTime) finish();
    else frame = requestAnimationFrame(tick);
  }

  // 04｜結束或跳過皆還原全部內容，不把訪客留在半透明或 inert 的名片上。
  function finish({ focus = false } = {}) {
    cancelAnimationFrame(frame);
    frame = 0;
    state = 'finished';
    elapsed = totalTime;
    scrollMotion = null;
    currentSection = null;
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
  }

  function start() {
    if (media.matches) return;
    cancelAnimationFrame(frame);
    createAgents();
    plan();
    elapsed = 0;
    currentSection = null;
    scrollMotion = null;
    layers.forEach(layer => {
      layer.style.opacity = '0';
      layer.inert = true;
      layer.classList.remove('is-wiring', 'is-built');
    });
    document.body.classList.add('is-assembling');
    document.documentElement.classList.add('assembly-playing');
    window.scrollTo({ top: 0, behavior: 'instant' });
    state = 'playing';
    toggle.focus({ preventScroll: true });
    previousTime = performance.now();
    updateControls();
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
    } else start();
  }

  function setFollow(value) {
    follow = Boolean(value);
    if (follow) beginFollow(currentSection);
    else scrollMotion = null;
    updateControls();
  }

  // 05｜同一分頁只顯示一次入口，原生 dialog 管理焦點及背景互動。
  function setUpIntro() {
    if (!intro || typeof intro.showModal !== 'function' || media.matches || (location.hash && location.hash !== '#home')) return;
    const storageKey = 'cwli-card-assembly-seen-v1';
    try { if (sessionStorage.getItem(storageKey) === '1') return; }
    catch { /* 儲存受限時仍可直接使用這次入口。 */ }
    const begin = $('#assembly-start');
    const skip = $('#assembly-skip');
    if (!begin || !skip) return;
    function leave(assemble = false, focus = true) {
      if (!intro.open) return;
      clearTimeout(introTimer);
      introTimer = 0;
      intro.close();
      intro.classList.remove('is-departing');
      try { sessionStorage.setItem(storageKey, '1'); }
      catch { /* 儲存失敗不影響本次操作。 */ }
      if (assemble && !media.matches) start();
      else if (focus) main.focus({ preventScroll: true });
    }
    begin.addEventListener('click', () => {
      if (intro.classList.contains('is-departing')) return;
      intro.classList.add('is-departing');
      introTimer = setTimeout(() => leave(true), 250);
    });
    skip.addEventListener('click', () => leave());
    intro.addEventListener('cancel', event => { event.preventDefault(); leave(); });
    intro.addEventListener('keydown', event => {
      if (event.code !== 'Space' || event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.target.closest('button,a')) return;
      event.preventDefault();
      begin.click();
    });
    window.addEventListener('hashchange', () => { if (location.hash && location.hash !== '#home') leave(false, false); });
    media.addEventListener('change', () => { if (media.matches) leave(); });
    try { intro.showModal(); }
    catch { return; }
    begin.focus({ preventScroll: true });
  }

  toggle.addEventListener('click', togglePlayback);
  replay.addEventListener('click', start);
  headerReplay?.addEventListener('click', start);
  finishButton.addEventListener('click', () => finish({ focus: true }));
  speedButton.addEventListener('click', () => {
    speed = CONFIG.speeds[(CONFIG.speeds.indexOf(speed) + 1) % CONFIG.speeds.length];
    updateControls();
  });
  followButton.addEventListener('click', () => setFollow(!follow));
  document.addEventListener('keydown', event => {
    if (intro?.open || event.altKey || event.ctrlKey || event.metaKey || event.repeat || event.target.closest('input,textarea,select,[contenteditable="true"]')) return;
    if (event.code === 'Space') {
      if (event.target.closest('button,a')) return;
      event.preventDefault();
      togglePlayback();
    } else if (event.key.toLowerCase() === 'r') start();
    else if (event.key.toLowerCase() === 'a') setFollow(!follow);
    else if (event.key === 'Escape' && (state === 'playing' || state === 'paused')) finish({ focus: true });
    else if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'].includes(event.key) && (state === 'playing' || state === 'paused')) setFollow(false);
  });
  window.addEventListener('wheel', () => { if (state === 'playing' || state === 'paused') setFollow(false); }, { passive: true });
  window.addEventListener('touchstart', event => { if ((state === 'playing' || state === 'paused') && !dock.contains(event.target)) setFollow(false); }, { passive: true });
  document.addEventListener('focusin', event => { if ((state === 'playing' || state === 'paused') && !dock.contains(event.target)) setFollow(false); });
  document.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
    if (state === 'playing' || state === 'paused') finish();
  }));
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.addEventListener('resize', () => {
    if (state === 'playing' || state === 'paused') finish();
  });
  media.addEventListener('change', () => {
    if (media.matches) finish({ focus: dock.contains(document.activeElement) });
    dock.hidden = media.matches;
    if (headerReplay) headerReplay.hidden = media.matches;
  });
  dock.hidden = media.matches;
  if (headerReplay) headerReplay.hidden = media.matches;
  updateControls();
  setUpIntro();
})();
