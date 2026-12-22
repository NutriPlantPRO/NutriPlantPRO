'use strict';

/**
 * Radar acepta el JWT de la página y el token puente de ChatGPT.
 * El token puente necesita permiso de escritura.
 */
async function resolveRadarUserId(supabase, accessToken) {
  const token = String(accessToken || '').trim();
  if (!token || !supabase) return null;
  const { data, error } = await supabase.auth.getUser(token);
  if (!error && data && data.user && data.user.id) return String(data.user.id);
  try {
    const mcpAuth = require('./public-mcp-auth');
    const sub = await mcpAuth.verifySubscriber(token);
    if (sub && sub.ok && sub.userId && mcpAuth.tokenHasWrite(sub)) return String(sub.userId);
  } catch (e) {
    return null;
  }
  return null;
}

module.exports = { resolveRadarUserId };
