'use strict';

/**
 * ChatGPT de escritorio espera el saludo MCP Apps antes de mostrar el widget.
 * El celular todavía entrega los datos por window.openai. Este puente hace
 * el saludo y copia el resultado de la herramienta a window.openai para que
 * las pantallas actuales sigan leyendo igual.
 */
const BRIDGE_SCRIPT = `(function () {
  if (window.__NP_MCP_BRIDGE__) return;
  window.__NP_MCP_BRIDGE__ = true;
  var nextId = 1;
  var pending = {};
  var toolInput = null;

  function post(msg) {
    try { window.parent.postMessage(msg, '*'); } catch (e) {}
  }

  function request(method, params) {
    var id = nextId++;
    return new Promise(function (resolve, reject) {
      pending[id] = { resolve: resolve, reject: reject };
      post({ jsonrpc: '2.0', id: id, method: method, params: params || {} });
      setTimeout(function () {
        if (!pending[id]) return;
        delete pending[id];
        reject(new Error('mcp apps timeout'));
      }, 15000);
    });
  }

  function notify(method, params) {
    var msg = { jsonrpc: '2.0', method: method };
    if (params) msg.params = params;
    post(msg);
  }

  function api() {
    var current = window.openai;
    if (!current || typeof current !== 'object') {
      current = {};
      try { window.openai = current; } catch (e) {}
    }
    if (typeof current.callTool !== 'function') {
      current.callTool = function (name, args) {
        return request('tools/call', { name: name, arguments: args || {} }).then(function (result) {
          if (result && result.structuredContent && typeof result.structuredContent === 'object') {
            return result.structuredContent;
          }
          return result;
        });
      };
    }
    if (typeof current.sendFollowUpMessage !== 'function') {
      current.sendFollowUpMessage = function (opts) {
        var text = '';
        if (typeof opts === 'string') text = opts;
        else if (opts && opts.prompt) text = String(opts.prompt);
        else if (opts && opts.text) text = String(opts.text);
        return request('ui/message', {
          role: 'user',
          content: { type: 'text', text: text }
        });
      };
    }
    return current;
  }

  function publish() {
    try {
      window.dispatchEvent(new MessageEvent('message', { data: { source: 'nutriplant-mcp-bridge' } }));
    } catch (e) {}
  }

  function reportSize() {
    var doc = document.documentElement;
    var body = document.body;
    var width = Math.max(doc ? doc.scrollWidth : 0, body ? body.scrollWidth : 0, window.innerWidth || 0);
    var height = Math.max(doc ? doc.scrollHeight : 0, body ? body.scrollHeight : 0, window.innerHeight || 0);
    if (width > 0 && height > 0) notify('ui/notifications/size-changed', { width: width, height: height });
  }

  function watchSize() {
    reportSize();
    if (typeof ResizeObserver !== 'function') return;
    var ro = new ResizeObserver(function () { reportSize(); });
    if (document.documentElement) ro.observe(document.documentElement);
    if (document.body) ro.observe(document.body);
    else document.addEventListener('DOMContentLoaded', function () {
      if (document.body) ro.observe(document.body);
      reportSize();
    });
  }

  window.addEventListener('message', function (event) {
    var msg = event.data;
    if (!msg || msg.jsonrpc !== '2.0') return;
    if (msg.id != null && pending[msg.id] && (msg.result !== undefined || msg.error)) {
      var waiter = pending[msg.id];
      delete pending[msg.id];
      if (msg.error) waiter.reject(msg.error);
      else waiter.resolve(msg.result);
      return;
    }
    if (msg.method === 'ping' && msg.id != null) {
      post({ jsonrpc: '2.0', id: msg.id, result: {} });
      return;
    }
    if (msg.method === 'ui/resource-teardown' && msg.id != null) {
      post({ jsonrpc: '2.0', id: msg.id, result: {} });
      return;
    }
    if (msg.method === 'ui/notifications/tool-input' && msg.params) {
      toolInput = msg.params.arguments || msg.params;
      try { api().toolInput = toolInput; } catch (e) {}
      publish();
      return;
    }
    if (msg.method === 'ui/notifications/tool-result' && msg.params) {
      try { api().toolOutput = msg.params; } catch (e2) {}
      publish();
      reportSize();
    }
  });

  api();
  request('ui/initialize', {
    appCapabilities: { availableDisplayModes: ['inline', 'fullscreen'] },
    appInfo: { name: 'NutriPlant PRO', version: '0.8.2' },
    protocolVersion: '2026-01-26'
  }).then(function () {
    notify('ui/notifications/initialized');
    watchSize();
  }).catch(function () {});
})();`;

function withBridge(html) {
  const source = String(html || '');
  if (!source || source.indexOf('data-np-mcp-bridge') >= 0) return source;
  const tag = '<script data-np-mcp-bridge="1">' + BRIDGE_SCRIPT + '</script>';
  if (/<head[^>]*>/i.test(source)) {
    return source.replace(/<head[^>]*>/i, function (open) { return open + tag; });
  }
  return tag + source;
}

module.exports = {
  BRIDGE_SCRIPT,
  withBridge
};
