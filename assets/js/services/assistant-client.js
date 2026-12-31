/* Provider-neutral AI assistant client. All model credentials stay on the backend. */
(function (root) {
  'use strict';
  async function sendMessage(message, context) {
    const text = typeof message === 'string' ? message.trim() : '';
    if (!text) throw new TypeError('Enter a message first.');
    if (text.length > 4000) throw new RangeError('Messages must be 4,000 characters or fewer.');
    if (!root.ToolkitApi || !root.ToolkitApi.isConfigured) throw new Error('The AI backend is not configured yet.');
    const payload = { message: text, context: context && typeof context === 'object' ? context : null };
    const result = await root.ToolkitApi.request('/assistant/chat', { method: 'POST', body: payload });
    if (!result || typeof result.reply !== 'string' || !result.reply.trim()) throw new Error('The AI backend returned an invalid response.');
    return result.reply.trim();
  }
  root.ToolkitAssistant = Object.freeze({ sendMessage: sendMessage });
})(window);
