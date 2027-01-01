'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('application scripts parse and load services before the app', () => {
  const html = read('index.html');
  const storage = read('assets/js/services/storage.js');
  const api = read('assets/js/services/api-client.js');
  const app = read('assets/js/app.js');

  assert.doesNotThrow(() => new Function(storage));
  assert.doesNotThrow(() => new Function(api));
  assert.doesNotThrow(() => new Function(app));

  const storageAt = html.indexOf('assets/js/services/storage.js');
  const apiAt = html.indexOf('assets/js/services/api-client.js');
  const appAt = html.indexOf('assets/js/app.js');
  assert.ok(storageAt >= 0 && storageAt < apiAt && apiAt < appAt,
    'storage and API services must load before the application');
});

test('HTML IDs are unique and app DOM references are present or intentionally dynamic', () => {
  const html = read('index.html');
  const app = read('assets/js/app.js');
  const ids = [...html.matchAll(/\bid=["']([^"']+)["']/g)].map((match) => match[1]);
  assert.equal(new Set(ids).size, ids.length, 'HTML must not contain duplicate IDs');

  const staticIds = new Set(ids);
  const dynamicIds = new Set([
    'emptyCreate',
    'emptyCharacterCreate',
    'emptyEpisodeCreate',
    'emptySceneCreate',
    'emptyPromptCreate'
  ]);
  const references = [...app.matchAll(/getElementById\(['"]([^'"]+)['"]\)/g)]
    .map((match) => match[1]);
  const missing = [...new Set(references.filter((id) => !staticIds.has(id) && !dynamicIds.has(id)))];
  assert.deepEqual(missing, [], 'every app DOM reference must resolve');
});

test('storage adapter reads, validates, and writes record arrays', () => {
  const values = new Map();
  const alerts = [];
  const window = {
    localStorage: {
      getItem: (key) => values.has(key) ? values.get(key) : null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: (key) => values.delete(key)
    },
    alert: (message) => alerts.push(message)
  };
  vm.runInNewContext(read('assets/js/services/storage.js'), { window, console });
  const storage = window.ToolkitStorage;

  assert.equal(JSON.stringify(storage.readArray('empty')), '[]');
  assert.equal(storage.writeArray('projects', [{ id: 'p1', name: 'Demo' }]), true);
  assert.equal(JSON.parse(values.get('projects'))[0].name, 'Demo');
  assert.throws(() => storage.validateRecordArray([{ name: 'Missing ID' }], 'projects'), /valid ID/);
  assert.equal(storage.writeArray('projects', [{ name: 'Missing ID' }]), false);
  assert.equal(alerts.length, 1);
});

test('backup replacement validates all sections before changing storage', () => {
  const values = new Map([['projects', JSON.stringify([{ id: 'old' }])]]);
  const window = {
    localStorage: {
      getItem: (key) => values.has(key) ? values.get(key) : null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: (key) => values.delete(key)
    },
    alert: () => {}
  };
  vm.runInNewContext(read('assets/js/services/storage.js'), { window, console });
  const storage = window.ToolkitStorage;

  assert.throws(() => storage.replaceArrays({
    projects: [{ id: 'new' }],
    episodes: [{ title: 'Invalid: no ID' }]
  }), /valid ID/);
  assert.deepEqual(JSON.parse(values.get('projects')), [{ id: 'old' }]);

  assert.equal(storage.replaceArrays({ projects: [{ id: 'new' }] }), true);
  assert.deepEqual(JSON.parse(values.get('projects')), [{ id: 'new' }]);
});

test('backup replacement attempts rollback if a storage write fails', () => {
  const values = new Map([
    ['projects', JSON.stringify([{ id: 'old-project' }])],
    ['episodes', JSON.stringify([{ id: 'old-episode' }])]
  ]);
  let failOnce = true;
  const window = {
    localStorage: {
      getItem: (key) => values.has(key) ? values.get(key) : null,
      setItem: (key, value) => {
        if (key === 'episodes' && failOnce) {
          failOnce = false;
          throw new Error('simulated storage quota');
        }
        values.set(key, String(value));
      },
      removeItem: (key) => values.delete(key)
    },
    alert: () => {}
  };
  vm.runInNewContext(read('assets/js/services/storage.js'), { window, console });
  const storage = window.ToolkitStorage;

  assert.throws(() => storage.replaceArrays({
    projects: [{ id: 'new-project' }],
    episodes: [{ id: 'new-episode' }]
  }), /Existing data was restored/);
  assert.deepEqual(JSON.parse(values.get('projects')), [{ id: 'old-project' }]);
  assert.deepEqual(JSON.parse(values.get('episodes')), [{ id: 'old-episode' }]);
});

test('API client rejects unsafe paths and reports an unconfigured backend', async () => {
  const window = { location: { origin: 'https://toolkit.example' } };
  vm.runInNewContext(read('assets/js/services/api-client.js'), {
    window, URL, Headers, fetch: async () => { throw new Error('fetch should not run'); }
  });
  assert.equal(window.ToolkitApi.isConfigured, false);
  await assert.rejects(window.ToolkitApi.request('/projects'), /not configured/);
  await assert.rejects(window.ToolkitApi.request('//outside.example/path'), /one slash/);
});

test('API client sends JSON with secure session cookies when configured', async () => {
  let captured;
  const window = {
    AI_CREATOR_CONFIG: { apiBaseUrl: 'https://api.example.test/' },
    location: { origin: 'https://toolkit.example' }
  };
  const fetch = async (url, options) => {
    captured = { url, options };
    return { ok: true, status: 200, json: async () => ({ ok: true }) };
  };
  vm.runInNewContext(read('assets/js/services/api-client.js'), { window, URL, Headers, fetch });
  assert.equal(window.ToolkitApi.isConfigured, true);
  const result = await window.ToolkitApi.request('/health', { method: 'POST', body: { check: true } });
  assert.deepEqual(result, { ok: true });
  assert.equal(captured.url, 'https://api.example.test/health');
  assert.equal(captured.options.credentials, 'include');
  assert.equal(captured.options.headers.get('Content-Type'), 'application/json');
  assert.equal(captured.options.body, JSON.stringify({ check: true }));
});

test('project records expose edit and dependency-safe deletion actions', () => {
  const app = read('assets/js/app.js');
  const html = read('index.html');
  assert.match(html, /id="projectFormTitle"/);
  assert.match(app, /data-edit-project=/);
  assert.match(app, /data-delete-project=/);
  assert.match(app, /function deleteProject\(projectId\)/);
  assert.match(app, /window\.ToolkitStorage\.replaceArrays\(entries\)/);
  assert.match(app, /episodeIds\.has\(scene\.episodeId\)/);
});

test('deleting an episode or scene removes dependent records', () => {
  const app = read('assets/js/app.js');
  assert.match(app, /function deleteEpisode\(episodeId\)/);
  assert.match(app, /sceneIds\.has\(asset\.sceneId\)/);
  assert.match(app, /function deleteScene\(sceneId\)/);
  assert.match(app, /releaseStoreKey\]:readStore\(releaseStoreKey\)\.filter/);
});

test('creator save handlers keep forms open when storage rejects a write', () => {
  const app = read('assets/js/app.js');
  for (const expression of [
    /if\(!writeCharacters\(characters\)\)return;document\.getElementById\('characterForm'\)/,
    /if\(!writeEpisodes\(episodes\)\)return;document\.getElementById\('episodeForm'\)/,
    /if\(!writeScenes\(scenes\)\)return;document\.getElementById\('sceneForm'\)/,
    /if\(!writePrompts\(prompts\)\)return;document\.getElementById\('promptForm'\)/,
    /if\(!writeStore\(assetStoreKey,items\)\)return;document\.getElementById\('assetForm'\)/,
    /if\(!writeStore\(releaseStoreKey,items\)\)return;document\.getElementById\('releaseForm'\)/
  ]) assert.match(app, expression);
});

test('dashboard exposes live counts for the full creator workflow', () => {
  const html = read('index.html');
  const app = read('assets/js/app.js');
  for (const id of ['projectCount', 'characterCount', 'episodeCount', 'sceneCount', 'promptCount', 'assetCount']) {
    assert.match(html, new RegExp('id="' + id + '"'));
    assert.match(app, new RegExp("getElementById\\('" + id + "'\\)\\.textContent="));
  }
  assert.match(app, /readScenes\(\)\.length/);
  assert.match(app, /readPrompts\(\)\.length/);
  assert.match(app, /readStore\(assetStoreKey\)\.length/);
});


test('navigation refreshes dashboard and every data-driven workspace', () => {
  const app = read('assets/js/app.js');
  const start = app.indexOf('function goTo(page)');
  const end = app.indexOf("document.querySelectorAll('[data-page]')", start);
  assert.ok(start >= 0 && end > start, 'navigation function must exist');
  const navigation = app.slice(start, end);
  for (const refresh of [
    "if(page==='dashboard')renderDashboard()",
    "if(page==='storyboard')renderStoryboard()",
    "if(page==='prompts')renderPrompts()"
  ]) assert.ok(navigation.includes(refresh), 'navigation must refresh ' + refresh);
});


test('project intelligence reports linked production counts and published-episode progress', () => {
  const app = read('assets/js/app.js');
  const css = read('assets/css/app.css');
  assert.match(app, /function getProjectMetrics\(projectId\)/);
  assert.match(app, /status\|\|''\)\.toLowerCase\(\)==='published'/);
  assert.match(app, /metrics\.episodes/);
  assert.match(app, /metrics\.scenes/);
  assert.match(app, /metrics\.assets/);
  assert.match(app, /role="progressbar"/);
  assert.match(css, /\.project-progress-track/);
});


test('dashboard workflow attention identifies unfinished steps and offers navigation actions', () => {
  const app = read('assets/js/app.js');
  const html = read('index.html');
  const css = read('assets/css/app.css');
  assert.match(html, /id="workflowAttention"/);
  assert.match(app, /function getWorkflowAttention\(\)/);
  assert.match(app, /missingScenes/);
  assert.match(app, /missingPrompts/);
  assert.match(app, /unfinishedAssets/);
  assert.match(app, /unfinishedReleases/);
  assert.match(app, /data-attention-go=/);
  assert.match(app, /renderWorkflowAttention\(\)/);
  assert.match(css, /\.workflow-item/);
});

test('AI assistant page is connected to navigation and keeps workspace sharing opt-in', () => {
  const html = read('index.html'), app = read('assets/js/app.js'), css = read('assets/css/app.css');
  assert.ok(html.includes('data-page="assistant"'));
  assert.ok(html.includes('id="page-assistant"'));
  assert.ok(html.includes('id="assistantIncludeContext" type="checkbox"'));
  assert.ok(html.includes('assets/js/services/assistant-client.js'));
  assert.ok(app.includes('function buildAssistantContext()'));
  assert.ok(app.includes('buildAssistantContext():null'));
  assert.ok(app.includes('window.ToolkitAssistant.sendMessage'));
  assert.ok(css.includes('.assistant-messages'));
});

test('assistant client streams model tokens and sends recent conversation context', async () => {
  let captured, chunks = [];
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('data: {"response":"A useful "}\n\n'));
      controller.enqueue(new TextEncoder().encode('data: {"response":"creative suggestion."}\n\n'));
      controller.close();
    }
  });
  const window = { ToolkitApi: { isConfigured: true, requestStream: async (path, options) => {
    captured = { path, options }; return { body: stream };
  } } };
  vm.runInNewContext(read('assets/js/services/assistant-client.js'), { window, TextDecoder });
  const reply = await window.ToolkitAssistant.sendMessage(
    '  Help with a video hook  ', { projects: [] },
    [{ role: 'user', content: 'Earlier question' }],
    (token, full) => chunks.push({ token, full })
  );
  assert.equal(reply, 'A useful creative suggestion.');
  assert.equal(captured.path, '/assistant/chat');
  assert.equal(captured.options.body.message, 'Help with a video hook');
  assert.deepEqual(JSON.parse(JSON.stringify(captured.options.body.context)), { projects: [] });
  assert.equal(captured.options.body.history[0].content, 'Earlier question');
  assert.equal(chunks.length, 2);
  assert.equal(chunks[1].full, reply);
});

test('assistant client rejects empty, oversized and unconfigured requests', async () => {
  const unconfigured = { ToolkitApi: { isConfigured: false } };
  vm.runInNewContext(read('assets/js/services/assistant-client.js'), { window: unconfigured, TextDecoder });
  await assert.rejects(unconfigured.ToolkitAssistant.sendMessage('hello'), /not configured/);
  const configured = { ToolkitApi: { isConfigured: true, requestStream: async () => ({ body: new ReadableStream({ start(controller) { controller.close(); } }) }) } };
  vm.runInNewContext(read('assets/js/services/assistant-client.js'), { window: configured, TextDecoder });
  await assert.rejects(configured.ToolkitAssistant.sendMessage('   '), /Enter a message/);
  await assert.rejects(configured.ToolkitAssistant.sendMessage('x'.repeat(4001)), /4,000 characters/);
});

test('assistant client rejects an empty or malformed streamed response', async () => {
  const stream = new ReadableStream({
    start(controller) { controller.enqueue(new TextEncoder().encode('data: {"unexpected":"field"}\n\n')); controller.close(); }
  });
  const window = { ToolkitApi: { isConfigured: true, requestStream: async () => ({ body: stream }) } };
  vm.runInNewContext(read('assets/js/services/assistant-client.js'), { window, TextDecoder });
  await assert.rejects(window.ToolkitAssistant.sendMessage('hello'), /empty response/);
});


test('application initializes fully and registers a working assistant submit handler', async () => {
  const elements = new Map();
  function getElement(id) {
    if (!elements.has(id)) {
      const listeners = {};
      elements.set(id, {
        id, value: '', textContent: '', innerHTML: '', disabled: false, checked: false,
        dataset: {}, files: [], style: {}, className: '',
        classList: { add() {}, remove() {}, toggle() {} },
        addEventListener(type, callback) { (listeners[type] ||= []).push(callback); },
        listeners,
        focus() {},
        appendChild() {},
        querySelector(selector) { return getElement(id + ':' + selector); },
        querySelectorAll() { return []; },
        remove() {},
        click() {}
      });
    }
    return elements.get(id);
  }
  const document = {
    getElementById: getElement,
    querySelectorAll() { return []; },
    querySelector() { return { classList: { add() {}, remove() {}, toggle() {} } }; },
    createElement(tag) { return getElement('created:' + tag); },
    body: { appendChild() {} }
  };
  let sentMessage = '';
  const window = {
    location: { href: 'https://hachema401-dotcom.github.io/ai-creator-toolkit/', origin: 'https://hachema401-dotcom.github.io' },
    scrollTo() {},
    confirm() { return false; },
    alert() {},
    localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} },
    ToolkitStorage: {
      readArray() { return []; },
      writeArray() { return true; },
      replaceArrays() { return true; },
      validateRecordArray() {}
    },
    ToolkitApi: { isConfigured: true, checkHealth: async () => true, request: async () => { throw new Error('Not signed in'); } },
    ToolkitAssistant: {
      async sendMessage(message) { sentMessage = message; return 'Test reply'; }
    }
  };

  assert.doesNotThrow(() => vm.runInNewContext(read('assets/js/app.js'), {
    window, document, console, URL, Date, Set, Map, Blob
  }));
  const form = getElement('assistantForm');
  assert.equal(form.listeners.submit.length, 1, 'assistant submit handler must register after app initialization');
  const input = getElement('assistantInput');
  input.value = 'Hello from the test';
  let prevented = false;
  form.listeners.submit[0]({ preventDefault() { prevented = true; } });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(prevented, true);
  assert.equal(input.value, '');
  assert.equal(sentMessage, 'Hello from the test', 'form submission must reach the assistant client');
});


test('API health check verifies the live AI and rate-limit bindings', async () => {
  const window = {
    AI_CREATOR_CONFIG: { apiBaseUrl: 'https://api.example.test' },
    location: { origin: 'https://toolkit.example' }
  };
  const fetch = async () => ({
    ok: true, status: 200,
    json: async () => ({ ok: true, aiBinding: true, chatLimiter: true, databaseBinding: true })
  });
  vm.runInNewContext(read('assets/js/services/api-client.js'), { window, URL, Headers, fetch });
  assert.equal(await window.ToolkitApi.checkHealth(), true);
});


test('Worker module loads and exposes health and CORS endpoints', async () => {
  const worker = (await import('data:text/javascript;base64,' + Buffer.from(read('worker.js')).toString('base64'))).default;
  const health = await worker.fetch(new Request('https://api.example.test/api/health'), {
    AI: {}, CHAT_LIMITER: {}, DB: {}, MEDIA: null
  });
  assert.equal(health.status, 200);
  const healthBody = await health.json();
  assert.equal(healthBody.aiBinding, true);
  assert.equal(healthBody.databaseBinding, true);
  assert.equal(healthBody.mediaBinding, false);

  const preflight = await worker.fetch(new Request('https://api.example.test/media/upload', {
    method: 'OPTIONS',
    headers: {
      Origin: 'https://hachema401-dotcom.github.io',
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'content-type,x-file-name'
    }
  }), {});
  assert.equal(preflight.status, 204);
  assert.match(preflight.headers.get('Access-Control-Allow-Headers'), /X-File-Name/);
});

test('Worker protects cloud workspace routes and reports missing R2 binding clearly', async () => {
  const worker = (await import('data:text/javascript;base64,' + Buffer.from(read('worker.js')).toString('base64'))).default;
  const workspace = await worker.fetch(new Request('https://api.example.test/workspace', {
    headers: { Origin: 'https://hachema401-dotcom.github.io' }
  }), { DB: {} });
  assert.equal(workspace.status, 401);

  const media = await worker.fetch(new Request('https://api.example.test/media', {
    headers: { Origin: 'https://hachema401-dotcom.github.io' }
  }), { DB: {}, MEDIA: null });
  assert.equal(media.status, 503);
  assert.match((await media.json()).error, /not configured/i);
});


test('API client uploads and downloads media using the signed-in session', async () => {
  const calls = [];
  const window = {
    AI_CREATOR_CONFIG: { apiBaseUrl: 'https://api.example.test' },
    location: { origin: 'https://toolkit.example' }
  };
  const file = { name: 'reference image.png', type: 'image/png', size: 123, marker: 'file-body' };
  const fetch = async (url, options) => {
    calls.push({ url, options });
    if (options && options.method === 'POST') {
      return { ok: true, status: 201, json: async () => ({ ok: true, file: { id: 'media-id' } }) };
    }
    return { ok: true, status: 200, blob: async () => new Blob(['media']) };
  };
  vm.runInNewContext(read('assets/js/services/api-client.js'), { window, URL, Headers, fetch, Blob });
  const uploaded = await window.ToolkitApi.requestBinary('/media/upload', file);
  assert.equal(uploaded.file.id, 'media-id');
  assert.equal(calls[0].options.credentials, 'include');
  assert.equal(calls[0].options.body, file);
  assert.equal(calls[0].options.headers.get('X-File-Name'), 'reference%20image.png');
  const downloaded = await window.ToolkitApi.requestFile('/media/media-id');
  assert.equal(await downloaded.text(), 'media');
  assert.equal(calls[1].options.credentials, 'include');
});
