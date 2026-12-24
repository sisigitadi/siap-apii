function wilayahDecisionMap_() {
  var result = Object.create(null);
  dbFind('Sheet_WilayahDecisions', null).forEach(function(row) {
    var id = row[0];
    var event = JSON.parse(row[2]);
    var expected = result[id] ? result[id].version + 1 : 1;
    if (!id || Number(row[1]) !== expected || event.version !== expected ||
        ['DRAFT', 'PORTAL', 'LIVE', 'PAUSED', 'FROZEN'].indexOf(event.phase) < 0) {
      throw new Error('Riwayat keputusan wilayah perlu direkonsiliasi.');
    }
    result[id] = event;
  });
  return result;
}

function appendWilayahDecision_(id, event) {
  dbInsert('Sheet_WilayahDecisions', [id, event.version, JSON.stringify(event)]);
}

function isWilayahPortalOpen_(id) {
  var row = dbFindOne('Sheet_Wilayah', { id: id });
  if (!row || !isTrueFlag_(row[COL_WILAYAH.IS_ACTIVE])) return false;
  if (id === 'DPP_PUSAT') return true;
  var state = wilayahDecisionMap_()[id];
  return !state || state.phase === 'PORTAL' || state.phase === 'LIVE';
}

function wilayahActor_(session) {
  return { id: session.userId, role: session.role, tenant: session.wilayahId };
}

function handleWilayahRegistry_(session) {
  if (!WilayahPolicy.allowed(wilayahActor_(session))) return apiErr_('FORBIDDEN_ROLE', 'Register wilayah hanya untuk petugas DPP.');
  var decisions = wilayahDecisionMap_();
  return apiOk_({ list: dbFind('Sheet_Wilayah', null).map(function(row) {
    var dto = mapWilayahRow_(row);
    dto.decision = decisions[dto.id] || WilayahPolicy.initial(dto.is_active);
    return dto;
  }) });
}

function handleWilayahDecision_(session, payload) {
  if (typeof SIAP_SYNTHETIC_RUNTIME === 'undefined' || SIAP_SYNTHETIC_RUNTIME !== true) {
    return apiErr_('POLICY_PENDING', 'Kewenangan O01 dan cakupan O03 masih menunggu penetapan DPP.');
  }
  return withScriptLock_(function() {
    var actor = wilayahActor_(session);
    if (!WilayahPolicy.allowed(actor)) return apiErr_('FORBIDDEN_ROLE', 'Keputusan hanya untuk petugas DPP.');
    var id = String(payload.id || '');
    var row = dbFindOne('Sheet_Wilayah', { id: id });
    if (!row) return apiErr_('NOT_FOUND', 'Wilayah tidak ditemukan.');
    var dto = mapWilayahRow_(row);
    var state = wilayahDecisionMap_()[id] || WilayahPolicy.initial(dto.is_active);
    var region = { code: id, name: dto.nama, slug: dto.slug, address: dto.alamat };
    var next = WilayahPolicy.next(region, state, actor, payload);
    if (!next.ok) return next;
    var event = next.state;
    if (event.action === 'FREEZE' || event.action === 'PAUSE' || (event.action === 'EXECUTE' && event.phase === 'PORTAL')) {
      dbDelete('Sheet_Sessions', { wilayah_id: id });
      if (dbFindOne('Sheet_Sessions', { wilayah_id: id })) return apiErr_('SESSION_CONFLICT', 'Sesi wilayah belum dicabut.');
    }
    appendWilayahDecision_(id, event);
    if (event.action === 'FREEZE' || event.action === 'EXECUTE') {
      var changes = {};
      changes[COL_WILAYAH.IS_ACTIVE] = event.phase === 'FROZEN' ? 'FALSE' : 'TRUE';
      dbUpdate('Sheet_Wilayah', COL_WILAYAH.ID, id, changes);
    }
    logAudit(actor.id, 'DPP_PUSAT', 'WILAYAH_' + event.action, 'Wilayah', id,
      { version: event.version, phase: event.phase, status: event.status });
    var saved = mapWilayahRow_(dbFindOne('Sheet_Wilayah', { id: id }));
    saved.decision = event;
    return apiOk_({ wilayah: saved });
  }, 10000);
}
