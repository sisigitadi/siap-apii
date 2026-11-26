/**
 * SIAP APII Enterprise v3.2.0 - Demo Backend Dispatcher
 * Active ONLY when Config.isDemoMode() is true. Wraps State's localStorage db.
 */

const DemoBackend = (() => {
  const handlers = new Map();

  function register(action, fn) {
    if (!action || typeof fn !== 'function') {
      throw new Error('DemoBackend.register memerlukan nama action dan fungsi handler.');
    }
    handlers.set(String(action), fn);
  }

  function has(action) {
    return handlers.has(String(action || ''));
  }

  function listActions() {
    return Array.from(handlers.keys());
  }

  function isDemoEnabled() {
    if (typeof Config !== 'undefined' && typeof Config.isDemoMode === 'function') {
      return Config.isDemoMode();
    }
    if (typeof CONFIG !== 'undefined' && typeof CONFIG.isDemoMode === 'function') {
      return CONFIG.isDemoMode();
    }
    return typeof CONFIG !== 'undefined' && CONFIG.RUNTIME_MODE === 'demo';
  }

  function getDb() {
    if (!isDemoEnabled()) {
      return null;
    }
    if (typeof State !== 'undefined' && typeof State.getDb === 'function') {
      return State.getDb();
    }
    return null;
  }

  function saveDb() {
    if (!isDemoEnabled()) return;
    if (typeof State !== 'undefined' && typeof State.saveDatabase === 'function') {
      State.saveDatabase();
    }
  }

  async function handle(action, payload = {}, session = null) {
    if (!isDemoEnabled()) {
      return {
        ok: false,
        code: 'FORBIDDEN_DEMO',
        error: 'Handler mode demo tidak diizinkan pada mode server.'
      };
    }

    const fn = handlers.get(String(action || ''));
    if (!fn) {
      return {
        ok: false,
        code: 'NOT_FOUND',
        error: `Aksi demo "${action}" belum terdaftar pada DemoBackend.`
      };
    }

    try {
      const result = await fn(payload || {}, session || null, { getDb, saveDb });
      if (result && typeof result === 'object' && typeof result.ok === 'boolean') {
        return result;
      }
      return {
        ok: true,
        data: result
      };
    } catch (err) {
      return {
        ok: false,
        code: 'VALIDATION',
        error: (err && err.message) ? err.message : 'Terjadi kesalahan pada eksekusi demo.'
      };
    }
  }

  return {
    register,
    has,
    listActions,
    isDemoEnabled,
    getDb,
    saveDb,
    handle
  };
})();

if (typeof window !== 'undefined') {
  window.DemoBackend = DemoBackend;
}
