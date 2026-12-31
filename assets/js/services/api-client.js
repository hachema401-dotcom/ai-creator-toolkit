/* Future backend boundary. Never put provider API keys in browser code. */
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
    let normalized = parsed.href;
    if (normalized.endsWith('/')) normalized = normalized.slice(0, -1);
    return normalized;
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
      headers: headers,
      body: settings.body === undefined ? undefined : JSON.stringify(settings.body),
      credentials: 'include',
      mode: 'cors'
    });
    if (!response.ok) throw new Error('Backend request failed with status ' + response.status + '.');
    if (response.status === 204) return null;
    return response.json();
  }
  root.ToolkitApi = Object.freeze({isConfigured: Boolean(baseUrl), request: request});
})(window);
