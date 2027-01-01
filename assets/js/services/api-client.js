/* Secure backend request boundary. Never put provider API keys in browser code. */
(function (root) {
  'use strict';
  const config = root.AI_CREATOR_CONFIG || {};
  const baseUrl = typeof config.apiBaseUrl === 'string' ? config.apiBaseUrl.trim() : '';
  function getBaseUrl() {
    if (!baseUrl) throw new Error('The AI Creator Toolkit backend is not configured yet.');
    let parsed;
    try { parsed = new URL(baseUrl, root.location.origin); }
    catch (error) { throw new Error('The configured API address is invalid.'); }
    if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('The API address must use HTTP or HTTPS.');
    return parsed.href.replace(/\/$/, '');
  }
  async function request(path, options) {
    if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//')) {
      throw new TypeError('API paths must begin with one slash.');
    }
    const settings = options || {};
    const headers = new Headers(settings.headers || {});
    if (settings.body !== undefined && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
    const response = await fetch(getBaseUrl() + path, {
      method: settings.method || (settings.body === undefined ? 'GET' : 'POST'),
      headers,
      body: settings.body === undefined ? undefined : JSON.stringify(settings.body),
      credentials: 'include',
      mode: 'cors'
    });
    if (response.status === 204) return null;
    let data;
    try { data = await response.json(); }
    catch (error) {
      if (!response.ok) throw new Error('The backend returned an unreadable error (HTTP ' + response.status + ').');
      throw new Error('The backend returned an invalid response.');
    }
    if (!response.ok) {
      const message = data && typeof data.error === 'string' ? data.error : '';
      throw new Error(message || ('Backend request failed with status ' + response.status + '.'));
    }
    return data;
  }
  async function requestStream(path, options) {
    if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//')) throw new TypeError('API paths must begin with one slash.');
    const settings = options || {};
    const headers = new Headers(settings.headers || {});
    headers.set('Content-Type', 'application/json');
    const response = await fetch(getBaseUrl() + path, {
      method: 'POST', headers, body: JSON.stringify(settings.body || {}),
      credentials: 'include', mode: 'cors'
    });
    if (!response.ok) {
      let message = 'Backend request failed with status ' + response.status + '.';
      try { const data = await response.json(); if (data && typeof data.error === 'string') message = data.error; } catch (error) {}
      throw new Error(message);
    }
    if (!response.body) throw new Error('The backend did not provide a response stream.');
    return response;
  }
  async function requestBinary(path, file) {
    if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//')) throw new TypeError('API paths must begin with one slash.');
    if (!file || typeof file.size !== 'number') throw new TypeError('A file is required.');
    const response = await fetch(getBaseUrl() + path, {
      method: 'POST',
      headers: {
        'Content-Type': file.type || 'application/octet-stream',
        'X-File-Name': encodeURIComponent(file.name || 'upload')
      },
      body: file,
      credentials: 'include',
      mode: 'cors'
    });
    let data;
    try { data = await response.json(); } catch (error) { throw new Error('The backend returned an invalid upload response.'); }
    if (!response.ok) throw new Error(data && typeof data.error === 'string' ? data.error : 'Upload failed with status ' + response.status + '.');
    return data;
  }
  async function requestFile(path) {
    if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//')) throw new TypeError('API paths must begin with one slash.');
    const response = await fetch(getBaseUrl() + path, { credentials: 'include', mode: 'cors' });
    if (!response.ok) {
      let message = 'File request failed with status ' + response.status + '.';
      try { const data = await response.json(); if (data && typeof data.error === 'string') message = data.error; } catch (error) {}
      throw new Error(message);
    }
    return response.blob();
  }
  async function checkHealth() {
    try {
      const result = await request('/api/health');
      return Boolean(result && result.ok && result.aiBinding && result.chatLimiter && result.databaseBinding);
    } catch (error) {
      return false;
    }
  }
  root.ToolkitApi = Object.freeze({ isConfigured: Boolean(baseUrl), request, requestStream, requestBinary, requestFile, checkHealth });
})(window);
