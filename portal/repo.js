/**
 * SIAP APII Enterprise v3.2.0 - Unified Repository & Transport Orchestrator
 * Routes Repo.call to ApiClient (server) or DemoBackend (demo), manages per-workspace loading state,
 * enforces UU PDP (no localStorage db persistence in server mode), and handles global auth/password gates.
 */

const Repo = (() => {
  const modules = new Map();
  const statusMap = new Map();
  const subscribers = new Set();
  let forcedModalBound = false;
  let forcedModalActive = false;

  function isDemoMode() {
    if (typeof Config !== 'undefined' && typeof Config.isDemoMode === 'function') {
      return Config.isDemoMode();
    }
    if (typeof CONFIG !== 'undefined' && typeof CONFIG.isDemoMode === 'function') {
      return CONFIG.isDemoMode();
    }
    return typeof CONFIG !== 'undefined' && CONFIG.RUNTIME_MODE === 'demo';
  }

  function getActiveSession() {
    if (typeof Auth !== 'undefined' && typeof Auth.getSession === 'function') {
      return Auth.getSession();
    }
    return null;
  }

  function getDefaultTimeoutMs(action) {
    if (typeof Config !== 'undefined' && typeof Config.getDefaultTimeoutMs === 'function') {
      return Config.getDefaultTimeoutMs(action);
    }
    const uploads = new Set([
      'uploadDriveFile',
      'registerMember',
      'submitDivisiLPJ',
      'saveSuratMasuk',
      'submitAdvokasiIntake',
      'saveKasMasuk',
      'ajukanKasKeluar'
    ]);
    return uploads.has(String(action || '')) ? 30000 : 10000;
  }

  function normalizeEnvelope(raw) {
    if (!raw || typeof raw !== 'object') {
      return {
        ok: false,
        code: 'NETWORK',
        error: 'Respons tidak valid dari backend.'
      };
    }
    const envelope = {
      ok: Boolean(raw.ok)
    };
    if (raw.data !== undefined) envelope.data = raw.data;
    if (raw.error !== undefined) envelope.error = raw.error;
    if (raw.code !== undefined) envelope.code = raw.code;
    if (raw.status !== undefined) envelope.status = raw.status;
    return envelope;
  }

  function notifySubscribers(detail) {
    subscribers.forEach((fn) => {
      try {
        fn(detail);
      } catch (err) {
        console.warn('Repo subscriber error:', err);
      }
    });
  }

  function subscribe(fn) {
    if (typeof fn !== 'function') return () => {};
    subscribers.add(fn);
    return () => subscribers.delete(fn);
  }

  function status(ws) {
    const key = String(ws || 'dashboard');
    const entry = statusMap.get(key);
    if (!entry) {
      return { state: 'idle', error: null, tenant: null, updatedAt: null };
    }
    return Object.assign({}, entry);
  }

  function setStatus(ws, next) {
    const key = String(ws || 'dashboard');
    const value = {
      state: next.state || 'idle',
      error: next.error || null,
      code: next.code || null,
      tenant: next.tenant || null,
      updatedAt: Date.now()
    };
    statusMap.set(key, value);
    notifySubscribers({ workspace: key, status: value.state, error: value.error, tenant: value.tenant, detail: value });
    return value;
  }

  function registerModule(ws, def = {}) {
    if (!ws) return;
    const key = String(ws);
    modules.set(key, {
      loaders: Array.isArray(def.loaders) ? def.loaders.slice() : [],
      adapters: def.adapters || {}
    });
  }

  function getModule(ws) {
    return modules.get(String(ws || '')) || null;
  }

  function ensureForcedPasswordModal() {
    if (typeof document === 'undefined' || !document.body || typeof document.createElement !== 'function') {
      return null;
    }
    let modal = document.getElementById('modal-forced-password-change');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'modal-forced-password-change';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'forced-pwd-title');
    modal.className = 'fixed inset-0 z-[70] bg-[#1F2937]/70 hidden flex items-center justify-center p-4';
    modal.innerHTML = `
      <div class="diwan-modal-card bg-[#FFFFFF] max-w-md w-full shadow-float border-2 border-[#1F2937] overflow-hidden flex flex-col">
        <div class="p-4 bg-[#1F2937] text-[#FFFFFF] flex items-center gap-2.5 border-b-2 border-[#9A3412]">
          <span class="material-symbols-outlined text-[20px] text-[#E4572E]" aria-hidden="true">lock_reset</span>
          <h2 id="forced-pwd-title" class="font-display font-bold text-base">Wajib Ganti Kata Sandi</h2>
        </div>
        <form id="forced-pwd-form" class="p-5 flex flex-col gap-3.5" novalidate>
          <p id="forced-pwd-desc" class="text-xs text-[#1F2937] leading-relaxed">
            Demi keamanan akun, Anda wajib mengganti kata sandi sementara sebelum mengakses fitur portal.
          </p>
          <div id="forced-pwd-error" role="alert" class="hidden p-3 bg-[#FCEAEA] border border-[#B3261E] text-[#9A2121] text-xs font-medium"></div>
          <div>
            <label for="forced-pwd-old" class="block text-xs font-bold text-[#1F2937] mb-1">Kata Sandi Saat Ini</label>
            <input type="password" id="forced-pwd-old" autocomplete="current-password" required
              class="w-full min-h-[44px] px-3 py-2 border-[1.5px] border-[#1F2937] bg-[#FFFFFF] text-sm text-[#1F2937] focus:outline-none focus:ring-2 focus:ring-[#9A3412]"/>
          </div>
          <div>
            <label for="forced-pwd-new" class="block text-xs font-bold text-[#1F2937] mb-1">Kata Sandi Baru (Min. 8 Karakter Huruf &amp; Angka)</label>
            <input type="password" id="forced-pwd-new" autocomplete="new-password" required minlength="8"
              class="w-full min-h-[44px] px-3 py-2 border-[1.5px] border-[#1F2937] bg-[#FFFFFF] text-sm text-[#1F2937] focus:outline-none focus:ring-2 focus:ring-[#9A3412]"/>
          </div>
          <div>
            <label for="forced-pwd-confirm" class="block text-xs font-bold text-[#1F2937] mb-1">Konfirmasi Kata Sandi Baru</label>
            <input type="password" id="forced-pwd-confirm" autocomplete="new-password" required minlength="8"
              class="w-full min-h-[44px] px-3 py-2 border-[1.5px] border-[#1F2937] bg-[#FFFFFF] text-sm text-[#1F2937] focus:outline-none focus:ring-2 focus:ring-[#9A3412]"/>
          </div>
          <div class="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-3 border-t border-[#D9E2DC]">
            <button type="button" id="forced-pwd-logout"
              class="min-h-[44px] px-4 py-2 border border-[#1F2937] bg-[#FFFFFF] hover:bg-[#F3F5F3] text-[#1F2937] font-semibold text-xs focus:outline-none focus:ring-2 focus:ring-[#9A3412]">
              Keluar dari Akun
            </button>
            <button type="submit" id="forced-pwd-submit"
              class="min-h-[44px] px-4 py-2 bg-[#9A3412] hover:bg-[#7C2D12] text-[#FFFFFF] font-bold text-xs border border-[#1F2937] shadow-btn focus:outline-none focus:ring-2 focus:ring-[#9A3412] focus:ring-offset-2">
              Simpan Kata Sandi Baru
            </button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(modal);

    if (!forcedModalBound) {
      forcedModalBound = true;
      // Block Escape and trap Tab while forced password modal is active
      document.addEventListener('keydown', (e) => {
        if (!forcedModalActive) return;
        if (e.key === 'Escape') {
          if (typeof e.preventDefault === 'function') e.preventDefault();
          if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
          return;
        }
        if (e.key === 'Tab') {
          const dialog = document.getElementById('modal-forced-password-change');
          if (!dialog || typeof dialog.querySelectorAll !== 'function') return;
          const focusables = Array.from(dialog.querySelectorAll('input:not([disabled]), button:not([disabled])'));
          if (focusables.length === 0) return;
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          if (e.shiftKey && document.activeElement === first) {
            if (typeof e.preventDefault === 'function') e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            if (typeof e.preventDefault === 'function') e.preventDefault();
            first.focus();
          }
        }
      }, true);
    }

    const form = document.getElementById('forced-pwd-form');
    const logoutBtn = document.getElementById('forced-pwd-logout');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => {
        if (typeof Auth !== 'undefined' && typeof Auth.logout === 'function') {
          Auth.logout({ skipToast: true });
        } else {
          closeForcedPasswordModal();
        }
      });
    }
    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const oldInput = document.getElementById('forced-pwd-old');
        const newInput = document.getElementById('forced-pwd-new');
        const confirmInput = document.getElementById('forced-pwd-confirm');
        const errBox = document.getElementById('forced-pwd-error');
        const submitBtn = document.getElementById('forced-pwd-submit');

        const showErr = (msg) => {
          if (errBox) {
            errBox.textContent = msg;
            errBox.classList.remove('hidden');
          }
        };
        if (errBox) {
          errBox.textContent = '';
          errBox.classList.add('hidden');
        }

        const oldPass = oldInput ? oldInput.value : '';
        const newPass = newInput ? newInput.value : '';
        const confirmPass = confirmInput ? confirmInput.value : '';

        if (!oldPass || !newPass) {
          showErr('Kata sandi saat ini dan kata sandi baru wajib diisi.');
          return;
        }
        if (newPass.length < 8 || !/[A-Za-z]/.test(newPass) || !/\d/.test(newPass)) {
          showErr('Kata sandi baru minimal 8 karakter dan mengandung huruf serta angka.');
          return;
        }
        if (newPass !== confirmPass) {
          showErr('Konfirmasi kata sandi baru tidak cocok.');
          return;
        }

        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = 'Menyimpan...';
        }

        let res;
        try {
          if (typeof Auth !== 'undefined' && typeof Auth.changePassword === 'function') {
            res = await Auth.changePassword(oldPass, newPass);
          } else {
            res = await call('changePassword', { old_password: oldPass, new_password: newPass }, { skipGlobalAuthHandling: true });
          }
        } finally {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Simpan Kata Sandi Baru';
          }
        }

        if (!res || !res.ok) {
          showErr((res && res.error) ? res.error : 'Gagal memperbarui kata sandi.');
          return;
        }

        if (oldInput) oldInput.value = '';
        if (newInput) newInput.value = '';
        if (confirmInput) confirmInput.value = '';
        closeForcedPasswordModal();
        if (typeof window !== 'undefined' && window.App && typeof window.App.showToast === 'function') {
          window.App.showToast('Kata sandi berhasil diperbarui. Selamat bertugas.', 'success');
        }
      });
    }

    return modal;
  }

  function openForcedPasswordModal(message) {
    forcedModalActive = true;
    const modal = ensureForcedPasswordModal();
    if (!modal) return;
    const descEl = document.getElementById('forced-pwd-desc');
    const errBox = document.getElementById('forced-pwd-error');
    if (descEl && message) {
      descEl.textContent = message;
    }
    if (errBox) {
      errBox.textContent = '';
      errBox.classList.add('hidden');
    }
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    if (modal.style) modal.style.display = 'flex';
    const oldInput = document.getElementById('forced-pwd-old');
    if (oldInput && typeof oldInput.focus === 'function') {
      try { oldInput.focus(); } catch (e) {}
    }
  }

  function closeForcedPasswordModal() {
    forcedModalActive = false;
    if (typeof document === 'undefined') return;
    const modal = document.getElementById('modal-forced-password-change');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
      if (modal.style) modal.style.display = 'none';
    }
  }

  function isForcedPasswordModalOpen() {
    return forcedModalActive;
  }

  const inflightMutations = new Map();
  const READ_ACTION = /^(get|list|check|verify|ping|preview|load|search|find|fetch|restoreSession|validate)/i;

  function emitSaveState(detail) {
    if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return;
    try { window.dispatchEvent(new CustomEvent('portal:save-state', { detail })); } catch (e) {}
  }

  function call(action, payload = {}, options = {}) {
    const actionName = String(action || 'aksi');
    const isMutation = !READ_ACTION.test(actionName) && !['login', 'logout', 'changePassword'].includes(actionName);
    let dedupeKey = '';
    if (isMutation) {
      try { dedupeKey = `${actionName}:${JSON.stringify(payload || {})}`; } catch (e) { dedupeKey = ''; }
      if (dedupeKey && inflightMutations.has(dedupeKey)) return inflightMutations.get(dedupeKey);
    }
    const promise = performCall(action, payload, options, isMutation);
    if (!isMutation || !dedupeKey) return promise;
    inflightMutations.set(dedupeKey, promise);
    promise.finally(() => {
      if (inflightMutations.get(dedupeKey) === promise) inflightMutations.delete(dedupeKey);
    }).catch(() => {});
    return promise;
  }

  async function performCall(action, payload = {}, options = {}, isMutation = false) {
    const demo = isDemoMode();
    const timeoutMs = Number(options.timeoutMs) > 0
      ? Number(options.timeoutMs)
      : getDefaultTimeoutMs(action);

    let rawResponse;
    if (isMutation) emitSaveState({ state: demo ? 'local' : 'checking', action: String(action || '') });
    if (demo) {
      const demoSess = getActiveSession();
      const exempt = ['login', 'changePassword', 'logout', 'getBootstrap', 'verifyPublic', 'verifyDocument', 'getPublicContent', 'getPublicCauses', 'getPublicPaymentAccounts', 'getPublicAgenda', 'getKasTransparency', 'getWilayahList', 'registerMember', 'submitAdvokasiIntake', 'submitConsultation', 'checkConsultation', 'recordVisitor', 'recordPublicAgendaRsvp', 'confirmAgendaRsvpPromotion', 'submitPublicDonationIntent'];
      if (demoSess && (demoSess.mustChangePassword || (demoSess.user && demoSess.user.mustChangePassword)) && !exempt.includes(action)) {
        rawResponse = {
          ok: false,
          code: 'PASSWORD_CHANGE_REQUIRED',
          error: 'Kata sandi sementara wajib diganti terlebih dahulu sebelum mengakses fitur sistem.'
        };
      } else if (typeof DemoBackend !== 'undefined' && typeof DemoBackend.handle === 'function') {
        rawResponse = await DemoBackend.handle(action, payload, demoSess);
      } else {
        rawResponse = {
          ok: false,
          code: 'NOT_FOUND',
          error: 'DemoBackend belum dimuat.'
        };
      }
    } else {
      if (typeof ApiClient !== 'undefined' && typeof ApiClient.request === 'function') {
        const reqOpts = Object.assign({}, options, { timeoutMs });
        if (reqOpts.token === undefined) {
          const sess = getActiveSession();
          if (sess && sess.token) reqOpts.token = sess.token;
        }
        rawResponse = await ApiClient.request(action, payload, reqOpts);
      } else {
        rawResponse = {
          ok: false,
          code: 'NETWORK',
          error: 'ApiClient tidak tersedia.'
        };
      }
    }

    const envelope = normalizeEnvelope(rawResponse);

    if (!envelope.ok && !options.skipGlobalAuthHandling) {
      if (envelope.code === 'AUTH_EXPIRED' && action !== 'login') {
        if (typeof Auth !== 'undefined' && typeof Auth.handleAuthExpired === 'function') {
          Auth.handleAuthExpired(envelope.error);
        }
      } else if (envelope.code === 'PASSWORD_CHANGE_REQUIRED') {
        openForcedPasswordModal(envelope.error || 'Anda wajib mengganti kata sandi sementara sebelum melanjutkan.');
      }
    }

    if (isMutation) {
      const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
      const state = envelope.ok ? (demo ? 'local' : 'saved') :
        (envelope.code === 'NETWORK' ? (offline ? 'not-sent' : 'uncertain') : 'error');
      emitSaveState({ state, action: String(action || ''), error: envelope.error || '', code: envelope.code || '', at: envelope.ok ? Date.now() : 0 });
    }
    return envelope;
  }

  const workspaceLoadSeq = {};

  async function loadWorkspace(ws, opts = {}) {
    const workspace = String(ws || 'dashboard');
    const session = getActiveSession();
    const tenant = opts.tenant || (session && session.user && session.user.tenantId) || (typeof CONFIG !== 'undefined' ? CONFIG.DEFAULT_TENANT : 'DPP_PUSAT');
    const seq = (workspaceLoadSeq[workspace] || 0) + 1;
    workspaceLoadSeq[workspace] = seq;

    setStatus(workspace, { state: 'loading', error: null, tenant });

    const mod = getModule(workspace);
    if (!mod || !Array.isArray(mod.loaders) || mod.loaders.length === 0) {
      setStatus(workspace, { state: 'ready', error: null, tenant });
      return { ok: true, data: {} };
    }

    try {
      const results = await Promise.all(
        mod.loaders.map(async (loader) => {
          if (typeof loader === 'function') {
            return loader({
              workspace,
              tenant,
              session,
              call,
              state: typeof State !== 'undefined' ? State : null,
              adapters: typeof Adapters !== 'undefined' ? Adapters : null
            });
          }
          if (typeof loader.shouldLoad === 'function' && !loader.shouldLoad({ tenant, session, workspace })) {
            return { ok: true, skipped: true };
          }
          const payload = typeof loader.payload === 'function'
            ? loader.payload({ tenant, session })
            : Object.assign({ wilayah_id: tenant }, loader.payload || {});
          const res = await call(loader.action, payload, loader.options || {});
          if (seq !== workspaceLoadSeq[workspace]) {
            return { ok: true, stale: true };
          }
          if (res.ok && typeof State !== 'undefined') {
            if (typeof loader.apply === 'function') {
              loader.apply(res.data, State.getDb(), {
                tenant,
                adapters: typeof Adapters !== 'undefined' ? Adapters : null,
                moduleAdapters: mod.adapters
              });
            } else if (loader.targetKey) {
              const rawVal = loader.dataPath ? (res.data && res.data[loader.dataPath]) : res.data;
              const converted = (typeof loader.transform === 'function')
                ? loader.transform(rawVal, { tenant, adapters: typeof Adapters !== 'undefined' ? Adapters : null })
                : (typeof Adapters !== 'undefined' ? Adapters.toCamelCase(rawVal, { normalizeDates: true }) : rawVal);
              State.patchDb({ [loader.targetKey]: converted });
            }
          }
          if (!res.ok && loader.optional && (res.code === 'FORBIDDEN_ROLE' || res.code === 'DIVISION_FORBIDDEN')) {
            return { ok: true, skipped: true };
          }
          return res;
        })
      );

      if (seq !== workspaceLoadSeq[workspace]) {
        return { ok: true, stale: true };
      }

      const failed = results.find(r => !r || !r.ok);
      if (failed) {
        setStatus(workspace, {
          state: 'error',
          error: failed.error || 'Gagal memuat data ruang kerja.',
          code: failed.code || 'NETWORK',
          tenant
        });
        return {
          ok: false,
          code: failed.code || 'NETWORK',
          error: failed.error || 'Gagal memuat data ruang kerja.'
        };
      }

      setStatus(workspace, { state: 'ready', error: null, tenant });
      return { ok: true, data: results.map(r => r.data) };
    } catch (err) {
      if (seq !== workspaceLoadSeq[workspace]) {
        return { ok: true, stale: true };
      }
      const message = (err && err.message) ? err.message : 'Gagal memuat data ruang kerja.';
      setStatus(workspace, { state: 'error', error: message, code: 'NETWORK', tenant });
      return { ok: false, code: 'NETWORK', error: message };
    }
  }

  return {
    call,
    loadWorkspace,
    registerModule,
    getModule,
    status,
    subscribe,
    openForcedPasswordModal,
    closeForcedPasswordModal,
    isForcedPasswordModalOpen
  };
})();

if (typeof window !== 'undefined') {
  window.Repo = Repo;
}
