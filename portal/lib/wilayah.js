// Shared by the demo and the GAS bundle. Caller supplies the authenticated actor
// and the latest stored decision. No authority or status comes from the form.
var WilayahPolicy = (function () {
  function initial(active) {
    return { version: 0, phase: active ? 'LIVE' : 'DRAFT', status: 'IDLE' };
  }

  function profile(region) {
    return JSON.stringify([region.code, region.name, region.slug, region.address || '']);
  }

  function allowed(actor) {
    return actor && actor.id && actor.tenant === 'DPP_PUSAT' &&
      ['sekretaris', 'ketua', 'superadmin'].includes(actor.role);
  }

  function next(region, state, actor, input) {
    function deny(code, error) { return { ok: false, code: code, error: error }; }
    if (!allowed(actor) || !region || region.code === 'DPP_PUSAT') {
      return deny('FORBIDDEN_ROLE', 'Keputusan DPW hanya tersedia untuk petugas DPP.');
    }
    if (input.version !== state.version || !Number.isSafeInteger(state.version)) {
      return deny('STALE_VERSION', 'Keputusan telah berubah. Muat ulang wilayah.');
    }
    var action = String(input.action_type || '');
    var note = String(input.note || '').trim();
    var snapshot = profile(region);
    var result = Object.assign({}, state, {
      version: state.version + 1, actor: actor.id, action: action, at: new Date().toISOString()
    });
    if (note.length < 5 || note.length > 240 || /[<>\u0000-\u001f]/.test(note)) {
      return deny('VALIDATION', 'Isi alasan atau nomor keputusan sepanjang 5 sampai 240 karakter.');
    }
    result.note = note;
    if (action === 'PROPOSE' && actor.role === 'sekretaris') {
      if (state.phase === 'LIVE' || ['PENDING', 'APPROVED'].includes(state.status)) {
        return deny('INVALID_STATE', 'Wilayah sudah beroperasi atau pengajuan masih berjalan.');
      }
      Object.assign(result, {
        status: 'PENDING', target: state.phase === 'PORTAL' ? 'SITE' : 'PORTAL',
        proposer: actor.id, proposal: note, snapshot: snapshot, approver: '', reference: ''
      });
    } else if ((action === 'APPROVE' || action === 'RETURN') && actor.role === 'ketua') {
      if (state.status !== 'PENDING' || state.snapshot !== snapshot) return deny('STALE_VERSION', 'Periksa kembali versi pengajuan wilayah.');
      if (!state.proposer || state.proposer === actor.id) return deny('SELF_APPROVAL', 'Pengaju tidak dapat memutuskan pengajuannya sendiri.');
      Object.assign(result, {
        status: action === 'APPROVE' ? 'APPROVED' : 'RETURNED',
        approver: actor.id, reference: note
      });
    } else if (action === 'EXECUTE' && actor.role === 'superadmin') {
      if (state.status !== 'APPROVED' || state.snapshot !== snapshot ||
          !state.reference || !state.approver || !state.proposer ||
          new Set([state.approver, state.proposer, actor.id]).size !== 3 ||
          state.target !== (state.phase === 'PORTAL' ? 'SITE' : 'PORTAL')) {
        return deny('DECISION_REQUIRED', 'Diperlukan keputusan terpisah untuk versi dan pelaksana ini.');
      }
      result.phase = state.target === 'SITE' ? 'LIVE' : 'PORTAL';
      result.status = 'EXECUTED';
    } else if (action === 'PAUSE' && actor.role === 'superadmin' && state.phase === 'LIVE') {
      result.phase = 'PAUSED';
      result.status = 'IDLE';
    } else if (action === 'FREEZE' && actor.role === 'superadmin' && ['LIVE', 'PORTAL', 'PAUSED'].includes(state.phase)) {
      result.phase = 'FROZEN';
      result.status = 'IDLE';
    } else {
      return deny('FORBIDDEN_ROLE', 'Tindakan tidak tersedia untuk jabatan atau status ini.');
    }
    return { ok: true, state: result };
  }

  function revised(state) {
    return { phase: state.phase, version: state.version + 1, status: 'IDLE', action: 'EDIT', at: new Date().toISOString() };
  }
  return { initial: initial, allowed: allowed, next: next, revised: revised };
})();
