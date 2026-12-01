const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const source = name => fs.readFileSync(path.join(__dirname, '../extension', name), 'utf8');
const broadcast = 'https://lichess.org/broadcast/';
const context = vm.createContext({});
vm.runInContext(source('shared.js'), context);
vm.runInContext(source('styles.js'), context);
const shared = context.LiBroadcastShared;

test('all default values survive validation and each slider has the same limits in both entry points', () => {
  const values = shared.normalizeSettings(shared.DEFAULT_SETTINGS);
  assert.deepEqual({ ...values }, { ...shared.DEFAULT_SETTINGS });
  for (const [tag] of source('popup.html').matchAll(/<input\b[^>]*type="range"[^>]*>/g)) {
    const attr = name => tag.match(new RegExp(name + '="([^"]+)"'))[1];
    const key = attr('data-setting');
    assert.equal(shared.normalizeSetting(key, -10000), attr('min'), key);
    assert.equal(shared.normalizeSetting(key, 10000), attr('max'), key);
  }
});

test('accepts local font stacks and normalizes colors, order and inherited radii', () => {
  const values = shared.normalizeSettings({
    nameFont: "'Noto Sans', sans-serif", liveboardTitleFont: 'Münchner Schrift, serif',
    customPlayerOrder: true, playerOrderList: 'rating,title,name,flag', pageBgColor: '#f80',
    liveboardBoardRadius: '', boardRadius: 19, nameFontWeight: '700'
  });
  assert.equal(values.pageBgColor, '#ff8800');
  assert.equal(values.playerOrderList, 'rating,titleName,flag');
  const vars = context.LiBroadcastStyles.buildStyleVariables(values);
  assert.equal(vars['--bc-board-radius'], '19px');
  assert.equal(vars['--bc-liveboard-board-radius'], '');
  assert.equal(vars['--bc-name-font'], "'Noto Sans', sans-serif");
  assert.equal(vars['--bc-order-rating'], '1');
  assert.equal(vars['--bc-order-name'], '3');
});

test('invalid file or storage values cannot supply CSS syntax', () => {
  for (const [key, value] of [
    ['nameFont', 'Font;'], ['clockFont', 'var(--unknown)'], ['liveboardTitleFont', '"Unclosed'],
    ['liveboardNameFontWeight', '400!important'], ['arrowPrimaryColor', 'currentColor'],
    ['clockRadius', '12px'], ['hidePhoto', 'false'], ['nameFont', 'a'.repeat(257)], ['unknown', true]
  ]) {
    assert.equal(shared.normalizeSetting(key, value), undefined, key);
  }
  assert.equal(shared.normalizeSettings({ hidePhoto: 'false' }).hidePhoto, false);
});

function browser(legacy = {}) {
  const local = {};
  let reads = 0;
  let opens = 0;
  let onMessage;
  const popup = 'chrome-extension://example/popup.html';
  const get = async keys => Object.fromEntries([].concat(keys)
    .filter(key => Object.hasOwn(local, key)).map(key => [key, local[key]]));
  const chrome = {
    storage: {
      local: { get, set: async patch => { Object.assign(local, patch); } },
      sync: { get: async () => { reads++; if (legacy instanceof Error) throw legacy; return legacy; } }
    },
    runtime: {
      id: 'example', getURL: name => 'chrome-extension://example/' + name,
      onMessage: { addListener: fn => { onMessage = fn; } }
    },
    action: { openPopup: async () => { opens++; } }
  };
  const ctx = vm.createContext({ chrome, console: { ...console, warn() {} } });
  for (const script of ['shared.js', 'storage.js', 'element-picker-worker.js']) vm.runInContext(source(script), ctx);
  const send = (action, sender = { id: 'example', url: popup }) => new Promise(resolve => {
    if (!onMessage({ action }, sender, resolve)) resolve(undefined);
  });
  return { local, send, read: ctx.LiBroadcastStorage.readAppearance, reads: () => reads, opens: () => opens };
}

test('a fresh profile uses defaults and records the one-time legacy lookup locally', async () => {
  const w = browser();
  assert.equal((await w.read()).nameFont, '');
  await w.read();
  assert.equal(w.reads(), 1);
});

test('upgrade reads Sync once, keeps legacy order and prioritizes later local edits', async () => {
  const w = browser({ nameFont: 'Arial', playerOrderRating: 1, playerOrderTitle: 2, playerOrderName: 3, playerOrderFlag: 4 });
  const requests = await Promise.all([w.read(), w.read()]);
  for (const settings of requests) {
    assert.equal(settings.nameFont, 'Arial');
    assert.equal(settings.playerOrderList, 'rating,titleName,flag');
  }
  w.local.nameFont = 'Verdana';
  assert.equal((await w.read()).nameFont, 'Verdana');
  assert.equal(w.reads(), 1);
});

test('local edits remain available when the legacy store cannot be read', async () => {
  const w = browser(new Error('Legacy store unavailable'));
  w.local.pageBgColor = '#123456';
  assert.equal((await w.read()).pageBgColor, '#123456');
  assert.equal(Object.hasOwn(w.local, 'legacyAppearance'), false);
});

test('only the active top-level broadcast picker can reopen the popup', async () => {
  const w = browser();
  const sender = { id: 'example', frameId: 0, url: broadcast + 'round', tab: { active: true, windowId: 1 } };
  for (const changes of [{ id: 'other' }, { frameId: 2 }, { tab: { active: false } }, { url: 'https://lichess.org/account' }]) {
    assert.equal(await w.send('bc-picker:open-popup', { ...sender, ...changes }), undefined);
  }
  assert.equal((await w.send('bc-picker:open-popup', sender)).ok, true);
  assert.equal(w.opens(), 1);
});

test('the manifest, stylesheet export and loader agree on the broadcast scope', () => {
  const manifest = JSON.parse(source('manifest.json'));
  assert.deepEqual(manifest.permissions, ['storage']);
  assert.ok(!manifest.host_permissions && !manifest.externally_connectable && !manifest.web_accessible_resources);
  for (const script of manifest.content_scripts) {
    assert.deepEqual(script.matches, [broadcast + '*']);
    assert.equal(script.all_frames ?? false, false);
    assert.equal(script.world ?? 'ISOLATED', 'ISOLATED');
    for (const name of [...script.js, ...script.css]) assert.ok(source(name).length);
  }
  assert.ok(source('popup.js').includes('@-moz-document url-prefix("' + broadcast + '")'));
});
