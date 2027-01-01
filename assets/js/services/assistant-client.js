/* Streaming AI assistant client. Provider credentials stay on the backend. */
(function (root) {
  'use strict';
  async function sendMessage(message, context, history, onToken) {
    const text = typeof message === 'string' ? message.trim() : '';
    if (!text) throw new TypeError('Enter a message first.');
    if (text.length > 4000) throw new RangeError('Messages must be 4,000 characters or fewer.');
    if (!root.ToolkitApi || !root.ToolkitApi.isConfigured || typeof root.ToolkitApi.requestStream !== 'function') {
      throw new Error('The streaming AI backend is not configured yet.');
    }
    const safeHistory = Array.isArray(history) ? history.slice(-10).filter(function (item) {
      return item && (item.role === 'user' || item.role === 'assistant') &&
        typeof item.content === 'string' && item.content.trim() && item.content.length <= 4000;
    }) : [];
    const response = await root.ToolkitApi.requestStream('/assistant/chat', {
      body: { message: text, context: context && typeof context === 'object' ? context : null, history: safeHistory }
    });
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let reply = '';
    function consumeLine(line) {
      if (!line.startsWith('data:')) return;
      const data = line.slice(5).trim();
      if (!data || data === '[DONE]') return;
      let parsed;
      try { parsed = JSON.parse(data); } catch (error) { return; }
      const token = typeof parsed.response === 'string' ? parsed.response :
        typeof parsed.token === 'string' ? parsed.token :
        (parsed.choices && parsed.choices[0] && parsed.choices[0].delta && typeof parsed.choices[0].delta.content === 'string')
          ? parsed.choices[0].delta.content : '';
      if (token) {
        reply += token;
        if (typeof onToken === 'function') onToken(token, reply);
      }
      if (parsed.error) throw new Error(String(parsed.error));
    }
    try {
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        buffer += decoder.decode(part.value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() || '';
        lines.forEach(consumeLine);
      }
      buffer += decoder.decode();
      if (buffer.trim()) consumeLine(buffer.trim());
    } catch (error) {
      try { await reader.cancel(); } catch (cancelError) {}
      throw error;
    }
    if (!reply.trim()) throw new Error('The AI backend returned an empty response.');
    return reply.trim();
  }
  root.ToolkitAssistant = Object.freeze({ sendMessage: sendMessage });
})(window);
