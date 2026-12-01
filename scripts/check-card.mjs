/*
 * 名片組裝回歸｜node scripts/check-card.mjs
 * 執行正式 assembly.js 與 arrival.js，驗證操作、排程與內容還原；不以替身宣稱視覺或實機操作通過。
 */
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const html = await readFile(new URL('index.html', root), 'utf8');
const source = await readFile(new URL('assembly.js', root), 'utf8');
const arrivalSource = await readFile(new URL('arrival.js', root), 'utf8');

// 01｜僅提供正式組裝腳本使用的 DOM、事件及可控時鐘。
function boot({ reduced = false, compact = false, hash = '', height = compact ? 568 : 900, layout = null, loadArrival = false } = {}) {
  let now = 0;
  let sequence = 0;
  const frames = new Map();
  const all = [];
  const document = { hidden: false, activeElement: null };
  const dispatched = [];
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
    target.dispatchEvent = event => {
      if (!event.target) event.target = target;
      dispatched.push(event.type);
      for (const callback of events.get(event.type) || []) callback(event);
      return !event.defaultPrevented;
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
    const node = attachEvents({ tagName, attributes: { ...attributes }, parent: null, children: [], dataset: {}, hidden: Object.hasOwn(attributes, 'hidden'), inert: false, textContent: '' });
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
    node.focus = () => {
      const modal = all.find(other => other.tagName === 'dialog' && other.open);
      if (modal && !modal.contains(node)) return;
      document.activeElement = node;
      document.emit('focusin', { target: node });
    };
    node.click = () => { node.emit('click'); document.emit('click', { target: node }); };
    node.getBoundingClientRect = () => {
      const box = node.layout || { left: 20, top: all.indexOf(node) * 6, width: 280, height: 60 };
      const top = box.top - (box.fixed ? 0 : viewport.scrollY);
      return { ...box, top, right: box.left + box.width, bottom: top + box.height };
    };
    Object.defineProperty(node, 'innerHTML', { set(value) { node.replaceChildren(); parse(value, node); } });
    if (tagName === 'dialog') {
      node.open = false;
      let returnFocus = null;
      node.showModal = () => { returnFocus = document.activeElement; node.open = true; };
      node.close = () => {
        if (!node.open) return;
        node.open = false;
        returnFocus?.focus();
        node.emit('close');
      };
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
  // 幾何測試資料獨立於動畫公式：模擬桌面左右構圖與 320×568 手機長橫列。
  // parent group 包含巢狀內容；正式程式需自行排除 contact，不能依父層框猜測。
  const shapes = compact ? {
    brand: [[20, 18, 110, 44], [210, 18, 90, 44]],
    hello: [[20, 96, 160, 20], [20, 124, 160, 42], [20, 176, 180, 25], [224, 96, 76, 104], [20, 220, 280, 58]],
    contact: [[20, 300, 135, 49], [165, 300, 135, 49], [20, 358, 135, 49], [165, 358, 135, 49], [20, 417, 280, 50]],
    expertise: [[20, 530, 280, 65], [20, 625, 280, 90], [20, 745, 280, 90], [20, 865, 280, 90], [20, 985, 280, 90]],
    links: [[20, 1140, 280, 32], [20, 1190, 280, 54], [20, 1244, 280, 54], [20, 1298, 280, 54]],
    finale: [[20, 1410, 280, 32], [20, 1460, 280, 220]],
    footer: [[20, 1730, 280, 25], [20, 1765, 280, 25]]
  } : {
    brand: [[60, 28, 120, 44], [1040, 28, 100, 44]],
    hello: [[60, 142, 450, 22], [60, 188, 450, 96], [60, 301, 450, 30], [850, 165, 268, 310], [60, 352, 490, 56]],
    contact: [[60, 430, 240, 50], [310, 430, 240, 50], [60, 490, 240, 50], [310, 490, 240, 50], [60, 550, 490, 50]],
    expertise: [[60, 700, 260, 70], [360, 700, 780, 46], [360, 772, 780, 46], [360, 844, 780, 46], [360, 916, 780, 46]],
    links: [[60, 1030, 260, 32], [360, 1030, 220, 70], [640, 1030, 220, 70], [920, 1030, 220, 70]],
    finale: [[60, 1170, 260, 32], [360, 1170, 780, 220]],
    footer: [[60, 1450, 260, 25], [880, 1450, 260, 25]]
  };
  const buildLayers = document.querySelectorAll('[data-build]');
  const buildGroups = document.querySelectorAll('[data-build-group]');
  for (const group of buildGroups) {
    const children = buildLayers.filter(node => node.closest('[data-build-group]') === group);
    children.forEach((node, index) => {
      const shape = shapes[group.dataset.buildGroup][index];
      assert.ok(shape, '幾何資料缺少 ' + group.dataset.buildGroup + ' 節點 ' + index);
      const [left, top, width, elementHeight] = shape;
      node.layout = { left, top, width, height: elementHeight };
    });
  }
  document.querySelector('#assembly-dock').layout = { left: 16, top: height - 76, width: compact ? 288 : 470, height: 60, fixed: true };
  layout?.({ document, layers: buildLayers, groups: buildGroups });
  for (const group of buildGroups) {
    const descendants = buildLayers.filter(node => group.contains(node));
    const top = Math.min(...descendants.map(node => node.layout.top));
    const bottom = Math.max(...descendants.map(node => node.layout.top + node.layout.height));
    group.layout = { left: 20, top, width: compact ? 280 : 1120, height: bottom - top };
  }
  document.documentElement.scrollHeight = compact ? 1880 : 1600;
  const media = attachEvents({ matches: reduced });
  const mobile = attachEvents({ matches: compact });
  const context = attachEvents({
    document, location: { hash }, innerWidth: compact ? 320 : 1200, innerHeight: height,
    Event: class {
      constructor(type) { this.type = type; this.defaultPrevented = false; }
      preventDefault() { this.defaultPrevented = true; }
    },
    performance: { now: () => now },
    matchMedia: query => query.includes('prefers-reduced-motion') ? media : mobile,
    requestAnimationFrame(callback) { const id = ++sequence; frames.set(id, callback); return id; },
    cancelAnimationFrame(id) { frames.delete(id); },
    scrollTo({ top }) { viewport.scrollY = top; }
  });
  Object.defineProperty(context, 'scrollY', { get: () => viewport.scrollY });
  context.window = context;
  vm.runInNewContext(source, context, { filename: 'assembly.js', timeout: 1000 });
  if (loadArrival) vm.runInNewContext(arrivalSource, context, { filename: 'arrival.js', timeout: 1000 });
  const $ = selector => document.querySelector(selector);
  const layers = document.querySelectorAll('[data-build]');
  return {
    $, document, context, media, layers, frames, dispatched,
    now: () => now,
    state: () => document.body.dataset.assemblyState,
    tick(milliseconds = 16) {
      now += milliseconds;
      const callbacks = [...frames.values()];
      frames.clear();
      callbacks.forEach(callback => callback(now));
    },
    advance(milliseconds) { for (let remaining = milliseconds; remaining > 0; remaining -= 16) this.tick(Math.min(16, remaining)); },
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
  for (const file of ['index.html', 'profile.js', 'app.js', 'assembly.js', 'particles.js', 'arrival.js']) {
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

await check('主畫面 Logo 使用實際 PNG，manifest 圖示尺寸與啟動範圍一致', async () => {
  const applePath = html.match(/rel="apple-touch-icon"[^>]*href="([^"?]+)/)?.[1];
  assert.ok(applePath, '缺少 iPhone 主畫面圖示');
  const manifestPath = html.match(/rel="manifest"[^>]*href="([^"?]+)/)?.[1];
  assert.ok(manifestPath, '缺少網頁 App 設定');
  const manifest = JSON.parse(await readFile(new URL(manifestPath, root), 'utf8'));
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.display, 'standalone');
  for (const icon of [{ src: applePath, sizes: '180x180' }, ...manifest.icons]) {
    const bytes = await readFile(new URL(icon.src, root));
    assert.equal(bytes.subarray(1, 4).toString(), 'PNG', icon.src);
    assert.equal(`${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`, icon.sizes, icon.src);
  }
});

await check('組裝引擎待命時完整可讀，控制列隱藏；手動播放可建立六游標', () => {
  const page = boot();
  assert.equal(page.state(), 'ready');
  assert.equal(page.$('#assembly-dock').hidden, true);
  readable(page);
  page.$('#header-replay').click();
  assert.equal(page.state(), 'playing');
  assert.equal(page.$('#assembly-dock').hidden, false);
  assert.ok(page.layers.every(layer => layer.inert && layer.style.opacity === '0'));
  assert.equal(page.$('#assembly-stage').querySelectorAll('.assembly-cursor').length, 6);
  assert.equal(page.frames.size, 1);
  assert.equal(page.document.activeElement, page.$('#assembly-toggle'));
});

await check('手機三游標；暫停取消 RAF，繼續均只有單一 RAF', () => {
  const page = boot({ compact: true });
  page.$('#header-replay').click();
  assert.equal(page.$('#assembly-stage').querySelectorAll('.assembly-cursor').length, 3);
  page.tick();
  page.$('#assembly-toggle').click();
  assert.equal(page.state(), 'paused');
  assert.equal(page.frames.size, 0);
  assert.equal(page.$('#assembly-dock').hidden, false);
  page.$('#assembly-toggle').click();
  assert.equal(page.state(), 'playing');
  for (let count = 0; count < 12; count++) { assert.equal(page.frames.size, 1); page.tick(); }
});

await check('略過與 Escape 還原全部內容、游標選框，收起控制並聚焦主內容', () => {
  for (const escape of [false, true]) {
    const page = boot();
    page.$('#header-replay').click();
    for (let count = 0; count < 25; count++) page.tick(32);
    if (escape) page.key('Escape'); else page.$('#assembly-finish').click();
    assert.equal(page.state(), 'finished');
    readable(page);
    assert.equal(page.$('#assembly-stage').querySelectorAll('.is-active').length, 0);
    assert.equal(page.document.activeElement, page.$('#main-content'));
    assert.equal(page.$('#assembly-progress').getAttribute('aria-valuenow'), '100');
    assert.equal(page.$('#assembly-dock').hidden, true);
  }
});

await check('分區組裝約 27 秒，三秒仍在組裝；最後收起控制並恢復焦點', () => {
  for (const compact of [false, true]) {
    const page = boot({ compact });
    page.$('#header-replay').click();
    page.advance(3000);
    assert.equal(page.state(), 'playing');
    assert.ok(page.layers.some(layer => layer.inert), '三秒不應全部完成');
    let elapsed = 0;
    while (page.frames.size && elapsed < 60000) { page.tick(16); elapsed += 16; }
    const duration = page.now();
    assert.ok(duration >= 25000 && duration <= 40000, '動畫長度 ' + duration + 'ms');
    if (!compact) assert.ok(Math.abs(duration - 27200) < 32, '桌機應約 27.2 秒');
    assert.equal(page.state(), 'finished');
    readable(page);
    assert.equal(page.$('#assembly-progress').getAttribute('aria-valuenow'), '100');
    assert.equal(page.$('#assembly-dock').hidden, true);
    assert.equal(page.document.activeElement, page.$('#header-replay'));
    assert.ok(page.context.scrollY > 0, '下方區域應在跟隨模式中進入視窗');
  }
});

await check('上一區完成並留出閱讀時間，才開始下一區；巢狀聯絡節點不重複', () => {
  const page = boot();
  const groups = page.document.querySelectorAll('[data-build-group]');
  const direct = group => page.layers.filter(node => node.closest('[data-build-group]') === group);
  const sequence = [];
  let previous = null;
  let lastCompletion = 0;
  let previousDone = 0;
  let countMaximum = 0;
  page.$('#header-replay').click();
  for (let time = 0; page.frames.size && time < 40000; time += 16) {
    page.tick();
    const section = page.document.body.dataset.assemblySection;
    const done = page.layers.filter(node => !node.inert).length;
    if (done > previousDone) lastCompletion = page.now();
    previousDone = done;
    countMaximum = Math.max(countMaximum, done);
    const shownPercent = Number.parseInt(page.$('#assembly-count').textContent, 10);
    assert.ok(shownPercent >= 0 && shownPercent <= 100, '顯示進度應介於 0% 與 100%');
    assert.equal(String(shownPercent), page.$('#assembly-progress').getAttribute('aria-valuenow'));
    if (section && section !== previous) {
      if (previous) {
        const group = groups.find(node => node.dataset.buildGroup === previous);
        assert.ok(direct(group).every(node => !node.inert), previous + ' 尚未完成就轉場');
        assert.ok(page.now() - lastCompletion >= 600, '轉場前應保留閱讀時間');
      }
      if (section === 'contact') {
        assert.ok(direct(groups.find(node => node.dataset.buildGroup === 'hello')).every(node => !node.inert));
        assert.ok(direct(groups.find(node => node.dataset.buildGroup === 'contact')).every(node => node.inert), '聯絡動作不得提前被 hello 組裝');
      }
      sequence.push(section);
      previous = section;
    }
  }
  assert.deepEqual(sequence, ['brand', 'hello', 'contact', 'expertise', 'links', 'finale', 'footer']);
  assert.equal(countMaximum, page.layers.length, '完成數不能因巢狀節點重複而超出圖層數');
});

await check('單一元件依序移動、畫選框、漸顯，約 1.5 秒動作仍可被看清', () => {
  const page = boot();
  const first = page.$('.wordmark');
  page.$('#header-replay').click();
  page.advance(700);
  assert.equal(first.style.opacity, '0');
  assert.equal(page.$('.assembly-cursor').dataset.phase, 'moving');
  page.advance(400);
  assert.equal(first.style.opacity, '0');
  assert.equal(page.$('.assembly-cursor').dataset.phase, 'drawing');
  assert.ok(page.$('.assembly-frame').classList.contains('is-active'));
  page.advance(450);
  assert.ok(Number(first.style.opacity) > 0.1 && Number(first.style.opacity) < 0.95, '組裝中應有可觀察的漸顯時間');
  assert.equal(first.inert, true);
  page.advance(400);
  assert.equal(first.inert, false);
  assert.equal(first.style.opacity, undefined);
  assert.ok(first.classList.contains('is-built'));
});

await check('手機過高專長區分批跟隨，暫停時捲動與游標一併停住', () => {
  const page = boot({ compact: true });
  page.$('#header-replay').click();
  let lastScroll = 0;
  let inExpertise = false;
  const expertisePositions = new Set();
  let testedPause = false;
  for (let time = 0; page.frames.size && time < 50000; time += 16) {
    page.tick();
    const section = page.document.body.dataset.assemblySection;
    if (section === 'expertise') {
      inExpertise = true;
      expertisePositions.add(Math.round(page.context.scrollY));
      if (!testedPause && page.context.scrollY !== lastScroll) {
        page.$('#assembly-toggle').click();
        const pausedY = page.context.scrollY;
        const cursor = page.$('.assembly-cursor').style.transform;
        page.advance(900);
        assert.equal(page.context.scrollY, pausedY);
        assert.equal(page.$('.assembly-cursor').style.transform, cursor);
        assert.equal(page.frames.size, 0);
        page.$('#assembly-toggle').click();
        testedPause = true;
      }
    }
    lastScroll = page.context.scrollY;
  }
  assert.ok(inExpertise && testedPause);
  assert.ok(Math.max(...expertisePositions) - Math.min(...expertisePositions) > 300, '同一專長區應有分批進入視窗的位移');
  readable(page);
});

await check('跟隨以直屬姓名範圍定位，忽略父層包含的下方聯絡區', () => {
  const page = boot({ compact: true, layout: ({ groups, layers }) => {
    const contact = groups.find(node => node.dataset.buildGroup === 'contact');
    layers.filter(node => node.closest('[data-build-group]') === contact).forEach(node => { node.layout.top += 1600; });
  } });
  page.$('#header-replay').click();
  page.advance(5000);
  assert.equal(page.document.body.dataset.assemblySection, 'hello');
  assert.equal(page.context.scrollY, 0, '姓名與照片已在畫面內，不應因父層聯絡區而捲走');
  page.$('#assembly-finish').click();
  readable(page);
});

await check('手動滾輪、觸控或方向鍵取消跟隨，保留捲動；可再開啟跟隨', () => {
  for (const type of ['wheel', 'touchstart', 'ArrowDown']) {
    const page = boot({ compact: true });
    page.$('#header-replay').click();
    page.advance(14000);
    if (type === 'ArrowDown') page.key(type);
    else page.context.emit(type, { target: page.document.body });
    assert.equal(page.$('#assembly-follow').getAttribute('aria-pressed'), 'false');
    page.context.scrollTo({ top: 77 });
    page.advance(3000);
    assert.equal(page.context.scrollY, 77, '取消後不能又被自動拉走');
    page.$('#assembly-follow').click();
    assert.equal(page.$('#assembly-follow').getAttribute('aria-pressed'), 'true');
    page.advance(600);
    assert.ok(page.context.scrollY > 300, '重新開啟應回到正在組裝的專長區');
    page.$('#assembly-finish').click();
    readable(page);
  }
  const page = boot({ compact: true });
  page.$('#header-replay').click();
  page.context.emit('touchstart', { target: page.$('#assembly-toggle') });
  assert.equal(page.$('#assembly-follow').getAttribute('aria-pressed'), 'true', '操作控制列不應取消跟隨');
  page.$('#assembly-finish').click();
});

await check('背景暫停；resize 與減少動態偏好完成並還原內容', () => {
  const page = boot();
  page.$('#header-replay').click();
  page.document.hidden = true;
  page.document.emit('visibilitychange');
  assert.equal(page.state(), 'paused');
  assert.equal(page.frames.size, 0);
  page.document.hidden = false;
  page.document.emit('visibilitychange');
  assert.equal(page.state(), 'paused');
  page.context.emit('resize');
  readable(page);
  page.$('#header-replay').click();
  page.media.matches = true;
  page.media.emit('change');
  readable(page);
  assert.equal(page.$('#assembly-dock').hidden, true);
  assert.equal(page.$('#header-replay').hidden, true);
  const reduced = boot({ reduced: true });
  reduced.$('#header-replay').click();
  readable(reduced);
});

await check('單獨載入組裝引擎仍可直接閱讀，不儲存入口狀態', () => {
  for (const hash of ['', '#contact']) {
    const page = boot({ hash });
    assert.equal(page.state(), 'ready');
    assert.equal(page.$('#assembly-dock').hidden, true);
    assert.equal(page.$('#assembly-intro'), null);
    assert.equal(page.frames.size, 0);
    readable(page);
  }
  assert.ok(!source.includes('sessionStorage'));
});

await check('閱讀時空白鍵保留原生捲動；R 仍可選擇重播', () => {
  const page = boot();
  const event = page.key(' ', page.document.body, 'Space');
  assert.ok(!event.defaultPrevented);
  assert.equal(page.state(), 'ready');
  readable(page);
  page.key('r');
  assert.equal(page.state(), 'playing');
  page.$('#assembly-finish').click();
  const after = page.key(' ', page.document.body, 'Space');
  assert.ok(!after.defaultPrevented);
  assert.equal(page.state(), 'finished');
});

await check('播放中按鈕與連結 Space 保留原生操作；文件 Space 僅切換一次', () => {
  const page = boot();
  page.$('#header-replay').click();
  for (const target of [page.$('#assembly-toggle'), page.$('.contact-link')]) {
    const event = page.key(' ', target, 'Space');
    assert.ok(!event.defaultPrevented);
    assert.equal(page.state(), 'playing');
  }
  const event = page.key(' ', page.document.body, 'Space');
  assert.equal(event.defaultPrevented, true);
  assert.equal(page.state(), 'paused');
});

await check('已就位的電話與聯絡人連結被點擊時，先完成演出', () => {
  for (const selector of ['.contact-phone', '#save-contact']) {
    const page = boot();
    page.$('#header-replay').click();
    const target = page.$(selector);
    for (let count = 0; count < 1800 && target.inert; count++) page.tick(16);
    assert.equal(target.inert, false);
    assert.equal(page.state(), 'playing');
    const event = target.emit('click');
    assert.ok(!event.defaultPrevented);
    assert.equal(page.state(), 'finished');
    readable(page);
  }
});

// 03｜只有這些整合案例載入真實 arrival.js；上面的組裝案例保留獨立引擎測試。
await check('開場倒數 3、2、1，離場後只啟動一次組裝並將焦點交給控制列', () => {
  for (const compact of [false, true]) {
    const page = boot({ compact, loadArrival: true });
    const dialog = page.$('#arrival-dialog');
    assert.equal(dialog.open, true);
    assert.equal(page.document.body.dataset.arrivalState, 'counting');
    assert.equal(page.document.documentElement.classList.contains('arrival-open'), true);
    assert.equal(page.document.activeElement, page.$('#arrival-skip'));
    assert.equal(page.state(), 'ready');
    assert.equal(page.frames.size, 1);
    page.advance(16);
    assert.equal(page.$('#arrival-number').textContent, '3');
    page.advance(984);
    assert.equal(page.$('#arrival-number').textContent, '2');
    page.advance(1000);
    assert.equal(page.$('#arrival-number').textContent, '1');
    page.advance(1000);
    assert.equal(page.document.body.dataset.arrivalState, 'departing');
    assert.equal(dialog.open, true);
    assert.equal(page.state(), 'ready', '淡出完成前不應提早組裝');
    assert.equal(page.$('#arrival-progress').getAttribute('aria-valuenow'), '100');
    page.advance(260);
    assert.equal(dialog.open, false);
    assert.equal(page.document.body.dataset.arrivalState, 'finished');
    assert.equal(page.document.documentElement.classList.contains('arrival-open'), false);
    assert.equal(page.state(), 'playing');
    assert.equal(page.document.activeElement, page.$('#assembly-toggle'), '必須先關閉 modal 才能將焦點移到控制列');
    assert.equal(page.dispatched.filter(type => type === 'card:assemble').length, 1);
    assert.equal(page.frames.size, 1, '開場 RAF 應交接給單一組裝 RAF');
    page.advance(1000);
    assert.equal(page.dispatched.filter(type => type === 'card:assemble').length, 1);
    page.$('#assembly-finish').click();
    readable(page);
  }
});

await check('直接進入與 Escape 可在倒數末刻或淡出期間取消，自動組裝不會延遲重啟', () => {
  for (const elapsed of [0, 2992, 3120]) {
    for (const escape of [false, true]) {
      const page = boot({ loadArrival: true });
      page.advance(elapsed);
      if (escape) {
        const event = page.$('#arrival-dialog').emit('cancel');
        assert.equal(event.defaultPrevented, true);
      } else page.$('#arrival-skip').click();
      assert.equal(page.$('#arrival-dialog').open, false);
      assert.equal(page.document.body.dataset.arrivalState, 'skipped');
      assert.equal(page.document.documentElement.classList.contains('arrival-open'), false);
      assert.equal(page.$('#arrival-dialog').classList.contains('is-departing'), false);
      assert.equal(page.state(), 'finished');
      assert.equal(page.document.activeElement, page.$('#main-content'));
      assert.equal(page.dispatched.filter(type => type === 'card:show').length, 1);
      readable(page);
      page.advance(10000);
      assert.equal(page.dispatched.filter(type => type === 'card:assemble').length, 0);
      assert.equal(page.state(), 'finished');
      readable(page);
    }
  }
});

await check('開場在背景停止倒數與淡出，返回後從原進度接續', () => {
  for (const elapsed of [1100, 3100]) {
    const page = boot({ loadArrival: true });
    page.advance(elapsed);
    const number = page.$('#arrival-number').textContent;
    const percent = page.$('#arrival-progress').getAttribute('aria-valuenow');
    page.document.hidden = true;
    page.document.emit('visibilitychange');
    assert.equal(page.frames.size, 0);
    assert.equal(page.$('#arrival-dialog').classList.contains('is-paused'), true);
    page.advance(5000);
    assert.equal(page.$('#arrival-number').textContent, number);
    assert.equal(page.$('#arrival-progress').getAttribute('aria-valuenow'), percent);
    assert.equal(page.$('#arrival-dialog').open, true);
    assert.equal(page.state(), 'ready');
    page.document.hidden = false;
    page.document.emit('visibilitychange');
    assert.equal(page.frames.size, 1);
    assert.equal(page.$('#arrival-dialog').classList.contains('is-paused'), false);
    page.advance(3260 - elapsed);
    assert.equal(page.$('#arrival-dialog').open, false);
    assert.equal(page.state(), 'playing');
    assert.equal(page.dispatched.filter(type => type === 'card:assemble').length, 1);
    page.$('#assembly-finish').click();
    readable(page);
  }
});

await check('減少動態偏好初始與中途切換，直接顯示名片並清除開場 RAF', () => {
  const reduced = boot({ reduced: true, loadArrival: true });
  assert.equal(reduced.document.body.dataset.arrivalState, 'reduced');
  assert.equal(reduced.$('#arrival-dialog').open, false);
  assert.equal(reduced.dispatched.filter(type => type === 'card:assemble').length, 0);
  readable(reduced);
  for (const elapsed of [1200, 3120]) {
    const page = boot({ loadArrival: true });
    page.advance(elapsed);
    page.media.matches = true;
    page.media.emit('change');
    assert.equal(page.$('#arrival-dialog').open, false);
    assert.equal(page.document.body.dataset.arrivalState, 'skipped');
    assert.equal(page.document.activeElement, page.$('#main-content'));
    readable(page);
    page.media.matches = false;
    page.media.emit('change');
    page.advance(10000);
    assert.equal(page.dispatched.filter(type => type === 'card:assemble').length, 0);
    readable(page);
  }
});

await check('開場期間 resize 不提早開始，R 與空白鍵不會啟動背景組裝', () => {
  const page = boot({ compact: true, loadArrival: true });
  page.advance(1500);
  page.context.emit('resize');
  page.key('r');
  page.key(' ', page.document.body, 'Space');
  assert.equal(page.$('#arrival-dialog').open, true);
  assert.equal(page.document.body.dataset.arrivalState, 'counting');
  assert.equal(page.state(), 'ready');
  assert.equal(page.frames.size, 1);
  assert.equal(page.dispatched.filter(type => type === 'card:assemble').length, 0);
  page.advance(1760);
  assert.equal(page.state(), 'playing');
  assert.equal(page.$('#arrival-dialog').open, false);
  assert.equal(page.dispatched.filter(type => type === 'card:assemble').length, 1);
  page.$('#assembly-finish').click();
  readable(page);
});

await check('在背景載入的開場不耗用 RAF，直接進入後恢復可操作的名片', () => {
  const page = boot();
  page.document.hidden = true;
  vm.runInNewContext(arrivalSource, page.context, { filename: 'arrival.js', timeout: 1000 });
  assert.equal(page.$('#arrival-dialog').open, true);
  assert.equal(page.$('#arrival-dialog').classList.contains('is-paused'), true);
  assert.equal(page.frames.size, 0);
  page.$('#arrival-skip').click();
  assert.equal(page.$('#arrival-dialog').open, false);
  assert.equal(page.document.body.dataset.arrivalState, 'skipped');
  page.document.hidden = false;
  page.document.emit('visibilitychange');
  page.advance(5000);
  assert.equal(page.dispatched.filter(type => type === 'card:assemble').length, 0);
  readable(page);
});

const passed = results.filter(Boolean).length;
console.log(`\n名片組裝回歸：${passed}/${results.length} 組通過。`);
console.log('範圍：真實開場與組裝腳本的排程、事件、焦點交接、內容還原及本機依賴；外觀、字型及手機手感另由瀏覽器檢查。');
if (passed !== results.length) process.exitCode = 1;
