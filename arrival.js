/*
 * 名片開場｜01 畫面與時鐘  02 一次性離場  03 倒數與生命週期。
 * 倒數是開場播放進度，並非網路下載百分比；三秒後自動交給組裝模組。
 * 任意時刻可直接進入；減少動態偏好直接閱讀，背景期間停止倒數。
 */
(() => {
  'use strict';

  // 01｜倒數和最後的淡出共用 RAF 時鐘，沒有延遲計時器殘留。
  const COUNTDOWN = 3000;
  const DEPARTURE = 260;
  const $ = selector => document.querySelector(selector);
  const dialog = $('#arrival-dialog');
  const skip = $('#arrival-skip');
  const number = $('#arrival-number');
  const progressbar = $('#arrival-progress');
  const progress = progressbar?.querySelector('span');
  const main = $('#main-content');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!dialog || !skip || !number || !progress || !main || typeof dialog.showModal !== 'function') return;
  if (reduced.matches) { document.body.dataset.arrivalState = 'reduced'; return; }
  let state = 'counting';
  let frame = 0;
  let elapsed = 0;
  let previous = performance.now();
  let lastPercent = -1;
  const active = () => state === 'counting' || state === 'departing';

  // 02｜先解除 modal 再啟動組裝，讓控制列能取得焦點；跳過不會再次自動播放。
  function complete(assemble = false) {
    if (!active()) return;
    state = assemble ? 'finished' : 'skipped';
    cancelAnimationFrame(frame);
    frame = 0;
    document.body.dataset.arrivalState = state;
    document.documentElement.classList.remove('arrival-open');
    dialog.classList.remove('is-paused', 'is-departing');
    if (dialog.open) dialog.close();
    document.dispatchEvent(new Event(assemble ? 'card:assemble' : 'card:show'));
    if (!assemble) main.focus({ preventScroll: true });
  }

  // 03｜倒數 3、2、1；暫停背景中的 RAF，返回時從原進度接續。
  function tick(now) {
    frame = 0;
    if (!active() || document.hidden) return;
    elapsed += Math.max(0, now - previous);
    previous = now;
    const percent = Math.min(100, Math.floor(elapsed / COUNTDOWN * 100));
    const remaining = String(Math.max(1, 3 - Math.floor(elapsed / 1000)));
    if (number.textContent !== remaining) number.textContent = remaining;
    if (percent !== lastPercent) {
      progress.style.transform = `scaleX(${percent / 100})`;
      progressbar.setAttribute('aria-valuenow', String(percent));
      lastPercent = percent;
    }
    if (elapsed >= COUNTDOWN && state === 'counting') {
      state = 'departing';
      document.body.dataset.arrivalState = state;
      dialog.classList.add('is-departing');
    }
    if (elapsed >= COUNTDOWN + DEPARTURE) complete(true);
    else frame = requestAnimationFrame(tick);
  }

  skip.addEventListener('click', () => complete());
  dialog.addEventListener('cancel', event => { event.preventDefault(); complete(); });
  document.addEventListener('visibilitychange', () => {
    if (!active()) return;
    cancelAnimationFrame(frame);
    frame = 0;
    dialog.classList.toggle('is-paused', document.hidden);
    if (!document.hidden) { previous = performance.now(); frame = requestAnimationFrame(tick); }
  });
  reduced.addEventListener('change', () => { if (reduced.matches) complete(); });
  try { dialog.showModal(); }
  catch { document.body.dataset.arrivalState = 'skipped'; return; }
  document.body.dataset.arrivalState = state;
  document.documentElement.classList.add('arrival-open');
  skip.focus({ preventScroll: true });
  if (document.hidden) dialog.classList.add('is-paused');
  else frame = requestAnimationFrame(tick);
})();
