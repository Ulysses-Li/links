/*
 * 名片組裝回歸｜node scripts/check-card.mjs
 * 執行正式 assembly.js，驗證操作、排程與內容還原；不以替身宣稱視覺或實機操作通過。
 */
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const html = await readFile(new URL('index.html', root), 'utf8');
const source = await readFile(new URL('assembly.js', root), 'utf8');

// 01｜僅提供正式組裝腳本使用的 DOM、事件及可控時鐘。
function boot({ seen = true, reduced = false, compact = false, hash = '' } = {}) {
  let now = 0;
  let sequence = 0;
  const frames = new Map();
  const timers = new Map();
  const storage = new Map(seen ? [['cwli-card-assembly-seen-v1', '1']] : []);
  const all = [];
  const document = { hidden: false, activeElement: null };
  const viewport = { scrollY: 0 };
  const listeners = () => new Map();
  function attachEvents(target) {
    const events = listeners();
    target.addEventListener = (name, callback) => {
      if (!events.has(name)) events.set(name, []);
      events.get(name).push(callback);
    };
    target.emit = (name, details = {}) => {
      const event = { target, key: '', code: '', preventDefault() { this.defaultPrevented = true; }, ...details };
      for (const callback of events.get(name) || []) callback(event);
      return event;
    };
    return target;
  }
  function matches(node, selector) {
    return selector.split(',').some(part => {
      const query = part.trim();
      if (query.startsWith('#')) return node.id === query.slice(1);
      if (query.startsWith('.')) return node.classList.contains(query.slice(1));
      const attribute = query.match(/^(\w+)?\[([\w-]+)(?:([\^]?)="([^"]*)")?\]$/);
      if (attribute) {
        if (attribute[1] && node.tagName !== attribute[1]) return false;
        const actual = node.getAttribute(attribute[2]);
        if (actual === null) return false;
        return attribute[4] === undefined || (attribute[3] === '^' ? actual.startsWith(attribute[4]) : actual === attribute[4]);
      }
      return node.tagName === query;
    });
  }
  function element(tagName, attributes = {}) {
    const node = attachEvents({ tagName, attributes: { ...attributes }, parent: null, children: [], dataset: {}, hidden: false, inert: false, textContent: '' });
    all.push(node);
    for (const [name, value] of Object.entries(attributes)) {
      if (name.startsWith('data-')) node.dataset[name.slice(5).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())] = value;
    }
    node.id = attributes.id || '';
    const classes = new Set((attributes.class || '').split(/\s+/).filter(Boolean));
    node.classList = {
      add: (...names) => names.forEach(name => classes.add(name)),
      remove: (...names) => names.forEach(name => classes.delete(name)),
      contains: name => classes.has(name),
      toggle(name, force) {
        const add = force ?? !classes.has(name);
        if (add) classes.add(name); else classes.delete(name);
        return add;
      }
    };
    Object.defineProperty(node, 'className', {
      get: () => [...classes].join(' '),
      set(value) { classes.clear(); String(value).split(/\s+/).filter(Boolean).forEach(name => classes.add(name)); }
    });
    node.style = { setProperty(name, value) { this[name] = value; }, removeProperty(name) { delete this[name]; } };
    node.getAttribute = name => node.attributes[name] ?? null;
    node.setAttribute = (name, value) => { node.attributes[name] = String(value); };
    node.append = (...children) => children.forEach(child => { child.parent = node; node.children.push(child); });
    node.replaceChildren = (...children) => { node.children = []; node.append(...children); };
    node.contains = other => other === node || node.children.some(child => child.contains(other));
    node.closest = selector => matches(node, selector) ? node : node.parent?.closest(selector) || null;
    node.querySelectorAll = selector => all.filter(other => other !== node && node.contains(other) && matches(other, selector));
    node.querySelector = selector => node.querySelectorAll(selector)[0] || null;
    node.focus = () => { document.activeElement = node; document.emit('focusin', { target: node }); };
    node.click = () => { node.emit('click'); document.emit('click', { target: node }); };
    node.getBoundingClientRect = () => {
      const top = all.indexOf(node) * 6 - viewport.scrollY;
      return { left: 20, top, width: 300, height: 60, right: 320, bottom: top + 60 };
    };
    Object.defineProperty(node, 'innerHTML', { set(value) { node.replaceChildren(); parse(value, node); } });
    if (tagName === 'dialog') {
      node.open = false;
      node.showModal = () => { node.open = true; };
      node.close = () => { node.open = false; };
    }
    return node;
  }
  function parse(text, parent) {
    const stack = [parent];
    const voidTags = new Set(['meta', 'link', 'img', 'input', 'br', 'hr', 'source', 'wbr']);
    for (const match of text.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<(\/?)([a-z][\w:-]*)\b([^>]*)>/gi)) {
      const [, close, tag, tail] = match;
      const tagName = tag.toLowerCase();
      if (close) {
        const index = stack.findLastIndex(node => node.tagName === tagName);
        if (index > 0) stack.length = index;
        continue;
      }
      const attributes = {};
      for (const attribute of tail.matchAll(/([\w:-]+)(?:\s*=\s*"([^"]*)")?/g)) attributes[attribute[1]] = attribute[2] ?? '';
      const node = element(tagName, attributes);
      stack.at(-1).append(node);
      if (!voidTags.has(tagName) && !tail.endsWith('/')) stack.push(node);
    }
  }
  attachEvents(document);
  const tree = element('root');
  parse(html, tree);
  document.querySelectorAll = selector => all.filter(node => matches(node, selector));
  document.querySelector = selector => document.querySelectorAll(selector)[0] || null;
  document.createElement = tag => element(tag);
  document.body = document.querySelector('body');
  document.documentElement = document.querySelector('html');
  document.documentElement.scrollHeight = 6000;
  document.activeElement = document.body;
  const media = attachEvents({ matches: reduced });
  const mobile = attachEvents({ matches: compact });
  const context = attachEvents({
    document, location: { hash }, innerWidth: compact ? 390 : 1200, innerHeight: 800,
    performance: { now: () => now },
    matchMedia: query => query.includes('prefers-reduced-motion') ? media : mobile,
    requestAnimationFrame(callback) { const id = ++sequence; frames.set(id, callback); return id; },
    cancelAnimationFrame(id) { frames.delete(id); },
    setTimeout(callback) { const id = ++sequence; timers.set(id, callback); return id; },
    clearTimeout(id) { timers.delete(id); },
    sessionStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
    scrollTo({ top }) { viewport.scrollY = top; }
  });
  Object.defineProperty(context, 'scrollY', { get: () => viewport.scrollY });
  context.window = context;
  vm.runInNewContext(source, context, { filename: 'assembly.js', timeout: 1000 });
  const $ = selector => document.querySelector(selector);
  const layers = document.querySelectorAll('[data-build]');
  return {
    $, document, context, media, layers, frames, timers,
    state: () => document.body.dataset.assemblyState,
    tick(milliseconds = 16) {
      now += milliseconds;
      const callbacks = [...frames.values()];
      frames.clear();
      callbacks.forEach(callback => callback(now));
    },
    flushTimers() { const callbacks = [...timers.values()]; timers.clear(); callbacks.forEach(callback => callback()); },
    key(key, target = document.body, code = key) { return document.emit('keydown', { key, code, target }); }
  };
}

const results = [];
async function check(name, run) {
  try { await run(); results.push(true); console.log(`通過｜${name}`); }
  catch (error) { results.push(false); console.error(`失敗｜${name}\n${error.stack}`); }
}
function readable(page) {
  assert.ok(page.layers.every(layer => !layer.inert && !layer.style.opacity));
  assert.ok(!page.document.body.classList.contains('is-assembling'));
  assert.equal(page.frames.size, 0);
}

// 02｜先核對正式入口，避免只測替身而漏掉載入或資料繫結。
await check('HTML 本機依賴、唯一 ID、隱私入口與動態組裝標記', async () => {
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(ids.length, new Set(ids).size);
  for (const match of html.matchAll(/(?:src|href)="([^"#]+)"/g)) {
    const value = match[1].split('?')[0];
    if (!value.includes(':') && value !== './') await access(new URL(value, root));
  }
  const publicHosts = new Set(['links.cwli.dev', 'cwli.dev', 'study.cwli.dev', 'test.cwli.dev', 'line.me', 'www.instagram.com']);
  for (const file of ['index.html', 'profile.js', 'app.js', 'assembly.js', 'particles.js']) {
    const text = await readFile(new URL(file, root), 'utf8');
    assert.ok(!text.includes('data-portfolio'), `${file} 出現未公開入口`);
    for (const url of text.matchAll(/https:\/\/[a-zA-Z0-9.-]+/g)) {
      assert.ok(publicHosts.has(new URL(url[0]).hostname), `${file} 出現未確認的公開網址`);
    }
    if (file.endsWith('.js')) new vm.Script(text, { filename: file });
  }
  const app = await readFile(new URL('app.js', root), 'utf8');
  for (const className of ['contact-link', 'expertise-card', 'more-link']) {
    const tag = [...app.matchAll(/<(?:a|article)\b[^>]*>/g)].find(match => match[0].includes(className));
    assert.ok(tag?.[0].includes('data-build'), `${className} 缺少組裝標記`);
  }
});

await check('ready 內容可讀；開始後建立桌機六游標並隱藏待組裝內容', () => {
  const page = boot();
  assert.equal(page.state(), 'ready');
  readable(page);
  page.$('#header-replay').click();
  assert.equal(page.state(), 'playing');
  assert.ok(page.layers.every(layer => layer.inert && layer.style.opacity === '0'));
  assert.equal(page.$('#assembly-stage').querySelectorAll('.assembly-cursor').length, 6);
  assert.equal(page.frames.size, 1);
  assert.equal(page.document.activeElement, page.$('#assembly-toggle'));
});

await check('手機三游標；暫停取消 RAF，繼續與逐幀運行均只有單一 RAF', () => {
  const page = boot({ compact: true });
  page.$('#assembly-replay').click();
  assert.equal(page.$('#assembly-stage').querySelectorAll('.assembly-cursor').length, 3);
  page.tick();
  page.$('#assembly-toggle').click();
  assert.equal(page.state(), 'paused');
  assert.equal(page.frames.size, 0);
  page.$('#assembly-toggle').click();
  assert.equal(page.state(), 'playing');
  for (let count = 0; count < 12; count++) { assert.equal(page.frames.size, 1); page.tick(); }
});

await check('完成與 Escape 會恢復全部內容、移除游標及選框並回到主內容焦點', () => {
  for (const escape of [false, true]) {
    const page = boot();
    page.$('#assembly-replay').click();
    for (let count = 0; count < 25; count++) page.tick(32);
    if (escape) page.key('Escape'); else page.$('#assembly-finish').click();
    assert.equal(page.state(), 'finished');
    readable(page);
    assert.equal(page.$('#assembly-stage').querySelectorAll('.is-active').length, 0);
    assert.equal(page.document.activeElement, page.$('#main-content'));
    assert.equal(page.$('#assembly-progress').getAttribute('aria-valuenow'), '100');
  }
});

await check('自然播完會清理暫時狀態，進度為 100%', () => {
  const page = boot();
  page.$('#assembly-replay').click();
  for (let count = 0; count < 600 && page.frames.size; count++) page.tick(32);
  assert.equal(page.state(), 'finished');
  readable(page);
  assert.equal(page.$('#assembly-progress').getAttribute('aria-valuenow'), '100');
});

await check('背景會暫停；resize 及減少動態偏好會完成並還原內容', () => {
  const page = boot();
  page.$('#assembly-replay').click();
  page.document.hidden = true;
  page.document.emit('visibilitychange');
  assert.equal(page.state(), 'paused');
  assert.equal(page.frames.size, 0);
  page.document.hidden = false;
  page.document.emit('visibilitychange');
  assert.equal(page.state(), 'paused');
  page.context.emit('resize');
  readable(page);
  page.$('#assembly-replay').click();
  page.media.matches = true;
  page.media.emit('change');
  readable(page);
  assert.equal(page.$('#assembly-dock').hidden, true);
  assert.equal(page.$('#header-replay').hidden, true);
  const reduced = boot({ seen: false, reduced: true });
  assert.equal(reduced.$('#assembly-intro').open, false);
  reduced.$('#assembly-replay').click();
  readable(reduced);
});

await check('進站直接瀏覽及深連結維持可讀，跳過會聚焦主內容', () => {
  const page = boot({ seen: false });
  assert.equal(page.$('#assembly-intro').open, true);
  assert.equal(page.document.activeElement, page.$('#assembly-start'));
  page.$('#assembly-skip').click();
  assert.equal(page.$('#assembly-intro').open, false);
  assert.equal(page.document.activeElement, page.$('#main-content'));
  readable(page);
  const deep = boot({ seen: false, hash: '#contact' });
  assert.equal(deep.$('#assembly-intro').open, false);
  readable(deep);
});

await check('進站開始可接續播放；立即跳過會取消延遲，避免遲來的自動組裝', () => {
  const page = boot({ seen: false });
  page.$('#assembly-start').click();
  assert.equal(page.timers.size, 1);
  page.$('#assembly-skip').click();
  assert.equal(page.timers.size, 0);
  page.flushTimers();
  readable(page);
  const start = boot({ seen: false });
  start.$('#assembly-start').click();
  start.flushTimers();
  assert.equal(start.$('#assembly-intro').open, false);
  assert.equal(start.state(), 'playing');
  assert.equal(start.frames.size, 1);
});

await check('按鈕與連結的 Space 保留原生操作；文件 Space 僅切換一次', () => {
  const page = boot();
  page.$('#assembly-replay').click();
  for (const target of [page.$('#assembly-toggle'), page.$('.contact-link')]) {
    const event = page.key(' ', target, 'Space');
    assert.ok(!event.defaultPrevented);
    assert.equal(page.state(), 'playing');
  }
  const event = page.key(' ', page.document.body, 'Space');
  assert.equal(event.defaultPrevented, true);
  assert.equal(page.state(), 'paused');
});

await check('已就位的電話及聯絡人連結被點擊時，先完成演出', () => {
  for (const selector of ['.contact-phone', '#save-contact']) {
    const page = boot();
    page.$('#assembly-replay').click();
    const target = page.$(selector);
    for (let count = 0; count < 300 && target.inert; count++) page.tick(32);
    assert.equal(target.inert, false);
    assert.equal(page.state(), 'playing');
    target.click();
    assert.equal(page.state(), 'finished');
    readable(page);
  }
});

const passed = results.filter(Boolean).length;
console.log(`\n名片組裝回歸：${passed}/${results.length} 組通過。`);
console.log('範圍：真實組裝腳本的排程、事件、內容還原及本機依賴；外觀、字型及手機手感另由瀏覽器檢查。');
if (passed !== results.length) process.exitCode = 1;
