// One event stream per tenant. The public DTO excludes private evidence and actor IDs.
var PaymentDestinations = (function () {
  function current(events) {
    var records = new Map();
    events.forEach(function(event) {
      var previous = records.get(event.id);
      if (event.version !== (previous ? previous.version + 1 : 1)) throw new Error('Versi tujuan dana tidak berurutan.');
      records.set(event.id, event);
    });
    return Array.from(records.values());
  }

  function published(events) {
    return current(events).filter(function(row) { return row.status === 'ACTIVE'; }).map(function(row) {
      return { id: row.id, wilayah_id: row.wilayah_id, nama_akun: row.nama_akun,
        no_rekening: row.no_rekening, atas_nama: row.atas_nama, tipe_akun: row.tipe_akun };
    });
  }

  function process(actor, input, events, newId) {
    function reject(code, error) { return { ok: false, code: code, error: error }; }
    if (!actor.id || !['bendahara', 'ketua'].includes(actor.role) || !actor.tenant || actor.tenant !== input.wilayah_id) {
      return reject('FORBIDDEN_ROLE', 'Gunakan jabatan Ketua atau Bendahara di wilayah sendiri.');
    }
    var rows = current(events);
    if (input.action_type === 'LIST') return { ok: true, data: { list: rows } };
    var note = String(input.note || '').trim();
    if (note.length < 5 || note.length > 160 || /[<>\u0000-\u001f]/.test(note)) return reject('VALIDATION', 'Cantumkan referensi bukti atau alasan 5 sampai 160 karakter.');
    var event;
    if (input.action_type === 'PROPOSE' && actor.role === 'bendahara') {
      var name = String(input.nama_akun || '').trim();
      var holder = String(input.atas_nama || '').trim();
      var number = String(input.no_rekening || '').trim();
      var type = input.tipe_akun;
      if (![name, holder].every(function(value) { return value.length >= 3 && value.length <= 100 && !/[<>\u0000-\u001f]/.test(value); }) ||
          !(type === 'BANK' ? /^\d{6,30}$/.test(number) : type === 'QRIS' && /^[A-Z0-9-]{6,40}$/.test(number))) {
        return reject('VALIDATION', 'Periksa nama penerima, bank, nomor rekening atau ID merchant simulasi.');
      }
      if (rows.some(function(row) { return row.tipe_akun === type && row.no_rekening === number && ['PENDING', 'ACTIVE'].includes(row.status); })) {
        return reject('DUPLICATE', 'Tujuan dana ini sudah diajukan atau aktif.');
      }
      event = { id: newId, version: 1, wilayah_id: actor.tenant, nama_akun: name, atas_nama: holder,
        no_rekening: number, tipe_akun: type, proposed_by: actor.id, evidence: note, status: 'PENDING' };
    } else {
      var previous = rows.find(function(row) { return row.id === input.id && row.wilayah_id === actor.tenant; });
      if (!previous || input.version !== previous.version) return reject('STALE_VERSION', 'Muat ulang daftar tujuan dana.');
      var status;
      if (input.action_type === 'FREEZE' && previous.status === 'ACTIVE') status = 'FROZEN';
      else if (['APPROVE', 'REJECT'].includes(input.action_type) && actor.role === 'ketua' && previous.status === 'PENDING') {
        if (previous.proposed_by === actor.id) return reject('SELF_APPROVAL', 'Pengaju dan pengesah harus berbeda.');
        status = input.action_type === 'APPROVE' ? 'ACTIVE' : 'REJECTED';
      } else return reject('INVALID_STATE', 'Tindakan tidak tersedia untuk jabatan atau status ini.');
      event = Object.assign({}, previous, { version: previous.version + 1, status: status });
    }
    event.at = new Date().toISOString();
    event.actor = actor.id;
    event.note = note;
    return { ok: true, data: { event: event } };
  }
  return { process: process, published: published };
})();
