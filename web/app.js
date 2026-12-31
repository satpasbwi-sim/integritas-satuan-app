(function () {
  const API = window.CW_CONFIG.API_URL;
  const $ = (id) => document.getElementById(id);
  // aktifkan CSS font Google tanpa atribut onload inline (agar CSP script-src 'self' ketat tanpa unsafe-inline)
  const fontCss = $('fontCss');
  if (fontCss) fontCss.media = 'all';
  const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli',
    'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  // Ditekan "Tidak" tapi alasan (kode S/I/LD/…) belum dipilih — belum boleh disimpan
  const PENDING = '?';

  let pin = load('cw_pin');
  let kode = load('cw_kode');   // kode admin (kedua setelah NRP) untuk membuka Rekap
  let mintaAdmin = false;
  let data = null;          // respons terakhir dari API
  let dataTgl = '';         // tanggal lokal (tglLokal) saat data dimuat, untuk auto-reload lintas hari
  let edits = {};           // row -> kode yang belum disimpan
  let noteEdits = {};       // no plotting -> catatan yang belum disimpan
  const openNote = {};      // no plotting -> kolom catatan dibuka manual
  const closed = {};        // simpul yang dilipat
  let showNeed = false;     // tandai merah baris "Tidak" tanpa alasan setelah Simpan ditekan
  let mode = load('cw_mode') || 'lapor';   // 'lapor' (anggota) atau 'rekap' (admin)
  let me = '';                             // no plotting milik NRP yang login (dari server)
  let draft = newDraft();                  // isian form Lapor CW yang belum dikirim
  let sending = false;
  // jenis tugas / kepentingan saat Tinggalkan Lokasi / Kantor (cadangan; daftar resmi dikirim server)
  const JENIS_TUGAS = ['Perintah pimpinan', 'Pelayanan', 'Rapat/Dinas', 'Keluarga', 'Lainnya'];
  let memuat = false;                      // sedang mengambil data terbaru dari server
  const CARI_GPS = 'Mencari lokasi GPS…';

  function load(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* abaikan */ } }
  // ID acak HP ini (server Perangkat.gs): satu NRP hanya bisa dipakai di satu HP.
  // Disimpan rangkap tiga (localStorage, IndexedDB, Cache Storage 'cw-id') agar pulih bila salah satunya dibersihkan;
  // ID baru hanya dibuat bila ketiganya kosong. "Hapus data situs" menghapus ketiganya sekaligus, jadi tetap perlu
  // izin HP baru dari operator. navigator.storage.persist() meminta browser tidak menghapus data saat memori penuh.
  let HP_ID = load('cw_hp');
  const HP_DB = 'cw-id', HP_KUNCI = './__cw_hp';
  // Penyimpanan HP kadang macet (permintaan tidak pernah dijawab, dikenal di iPhone): jangan ditunggu selamanya
  const SIMPAN_TUNGGU_MS = 3000;
  function batasTunggu(janji, cadangan) {
    return new Promise((selesai) => {
      const t = setTimeout(() => selesai(cadangan), SIMPAN_TUNGGU_MS);
      janji.then((v) => { clearTimeout(t); selesai(v); }, () => { clearTimeout(t); selesai(cadangan); });
    });
  }
  function idbHp(tulis) {
    return new Promise((selesai) => {
      let done = false;
      const akhiri = (val, db) => {
        if (done) return;
        done = true;
        try { if (db) db.close(); } catch (e) { /* abaikan */ }
        selesai(val);
      };
      try {
        const req = indexedDB.open(HP_DB, 1);
        req.onupgradeneeded = () => req.result.createObjectStore('kv');
        req.onerror = () => akhiri('');
        req.onblocked = () => akhiri('');
        req.onsuccess = () => {
          const db = req.result;
          try {
            const tx = db.transaction('kv', tulis ? 'readwrite' : 'readonly'), st = tx.objectStore('kv');
            if (tulis) { st.put(tulis, 'hp'); tx.oncomplete = () => akhiri(tulis, db); tx.onerror = () => akhiri('', db); tx.onabort = () => akhiri('', db); }
            else { const g = st.get('hp'); g.onsuccess = () => akhiri(g.result || '', db); g.onerror = () => akhiri('', db); }
          } catch (e) { akhiri('', db); }
        };
      } catch (e) { akhiri(''); }
    });
  }
  async function cacheHp(tulis) {
    try {
      const c = await caches.open(HP_DB);
      if (tulis) { await c.put(HP_KUNCI, new Response(tulis)); return tulis; }
      const r = await c.match(HP_KUNCI);
      return r ? (await r.text()) : '';
    } catch (e) { return ''; }
  }
  const sahHp = (x) => /^hp-[\w-]{6,60}$/.test(String(x || '')) ? String(x) : '';
  const hpSiap = (async function () {
    if (!sahHp(HP_ID)) HP_ID = sahHp(await batasTunggu(idbHp(), '')) || sahHp(await batasTunggu(cacheHp(), '')) ||
      'hp-' + (window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
    store('cw_hp', HP_ID);
    await batasTunggu(Promise.all([idbHp(HP_ID), cacheHp(HP_ID)]));
    // tidak ditunggu: sebagian browser menampilkan pertanyaan izin dulu
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) { /* tidak didukung */ }
    return HP_ID;
  })();

  // data terakhir disimpan di HP agar Lapor CW langsung tampil saat dibuka, lalu diperbarui dari server
  // tanggal & jam selalu WIB (UTC+7), bukan zona HP: HP di dekat Selat Bali bisa menangkap jam WITA dari menara Bali
  function waktuWib() { return new Date(Date.now() + 7 * 3600000); }   // dibaca dengan getUTC…()
  function tglLokal() { const d = waktuWib(); return d.getUTCFullYear() + '-' + (d.getUTCMonth() + 1) + '-' + d.getUTCDate(); }
  function simpanCache(d) { store('cw_data', JSON.stringify({ pin, tgl: tglLokal(), d })); }
  function bacaCache() {
    try {
      const c = JSON.parse(load('cw_data') || 'null');
      return c && c.pin === pin && c.tgl === tglLokal() ? c.d : null;   // hanya data hari ini milik NRP ini
    } catch (e) { return null; }
  }

  // ---------- antrean kirim: disimpan di IndexedDB ('cw-antre', kapasitas besar untuk foto) ----------
  // Sinyal putus / aplikasi tertutup saat mengirim: laporan terkirim otomatis saat aplikasi dibuka lagi.
  // Data lama di localStorage ('cw_antre') otomatis dipindahkan ke IndexedDB; bila IndexedDB tidak tersedia,
  // jatuh ke localStorage seperti sebelumnya.
  const ANTRE = 'cw_antre';
  const ANTRE_DB = 'cw-antre';
  const ANTRE_STORE = 'items';
  let mengirimAntre = false;
  // laporan tertunda yang ditolak server / tidak sempat terkirim: disimpan di HP per NRP, ditampilkan sampai ditutup
  const PESAN_ANTRE = 'cw_pesan_antre';
  let pesanAntre = '';
  function bacaPesanAntre() { try { return JSON.parse(load(PESAN_ANTRE) || '{}') || {}; } catch (e) { return {}; } }
  function aturPesanAntre(nrp, teks) {
    const p = bacaPesanAntre();
    if (teks) p[nrp] = teks; else delete p[nrp];
    store(PESAN_ANTRE, JSON.stringify(p));
    if (nrp === pin) pesanAntre = teks;
  }
  let antreSeq = Date.now();
  let antreDb = null;
  function bacaAntreLs() {
    try {
      const q = JSON.parse(load(ANTRE) || '[]');
      return Array.isArray(q) ? q.filter((x) => x && x.body && x.body.idKirim) : [];
    } catch (e) { return []; }
  }
  function tulisAntreLs(q) {
    try { if (q.length) localStorage.setItem(ANTRE, JSON.stringify(q)); else localStorage.removeItem(ANTRE); return true; }
    catch (e) { return false; }   // memori browser penuh: laporan tetap dikirim, hanya tidak tersimpan
  }
  // cermin di memori agar fungsi tampilan (laporOf, ckHari, antreHtml) tetap sinkron
  let antreCache = bacaAntreLs();
  function bacaAntre() { return antreCache; }
  let antreMacet = false;   // pernah tidak menjawab: langsung pakai localStorage sampai basis data terbuka
  async function idbAntreBuka() {
    if (antreDb || antreMacet) return antreDb;
    const db = await batasTunggu(idbAntreBukaAsli(), 'macet');
    if (db !== 'macet') return db;
    antreMacet = true;
    return null;
  }
  function idbAntreBukaAsli() {
    return new Promise((selesai) => {
      if (typeof indexedDB === 'undefined') return selesai(null);
      try {
        const req = indexedDB.open(ANTRE_DB, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(ANTRE_STORE)) db.createObjectStore(ANTRE_STORE, { keyPath: 'id' });
        };
        req.onerror = () => selesai(null);
        req.onblocked = () => selesai(null);
        req.onsuccess = () => {
          antreDb = req.result;
          antreMacet = false;
          antreDb.onclose = () => { antreDb = null; };
          selesai(antreDb);
        };
      } catch (e) { selesai(null); }
    });
  }
  function idbAntreBacaSemua(db) {
    return new Promise((selesai) => {
      try {
        const tx = db.transaction(ANTRE_STORE, 'readonly'), st = tx.objectStore(ANTRE_STORE);
        const r = st.getAll();
        r.onsuccess = () => selesai((r.result || []).sort((a, b) => (a.seq || 0) - (b.seq || 0)));
        r.onerror = () => selesai(null);
      } catch (e) { selesai(null); }
    });
  }
  function idbAntreSimpanItem(db, rec) {
    return new Promise((selesai) => {
      try {
        const tx = db.transaction(ANTRE_STORE, 'readwrite');
        tx.objectStore(ANTRE_STORE).put(rec);
        tx.oncomplete = () => selesai(true);
        tx.onerror = () => selesai(false);
        tx.onabort = () => selesai(false);
      } catch (e) { selesai(false); }
    });
  }
  function idbAntreHapusIds(db, ids) {
    return new Promise((selesai) => {
      if (!ids.length) return selesai(true);
      try {
        const tx = db.transaction(ANTRE_STORE, 'readwrite'), st = tx.objectStore(ANTRE_STORE);
        ids.forEach((id) => st.delete(id));
        tx.oncomplete = () => selesai(true);
        tx.onerror = () => selesai(false);
        tx.onabort = () => selesai(false);
      } catch (e) { selesai(false); }
    });
  }
  // pulihkan antrean dari IndexedDB & migrasikan sisa antrean lama dari localStorage
  const antreSiap = (async function () {
    const db = await idbAntreBuka();
    if (!db) return antreCache;
    const dariDb = await batasTunggu(idbAntreBacaSemua(db), null);
    if (!dariDb) return antreCache;
    const ls = bacaAntreLs();
    const peta = new Map();
    dariDb.forEach((x) => { if (x && x.body && x.body.idKirim) peta.set(x.body.idKirim, x); });
    const baruKeDb = [];
    ls.concat(antreCache).forEach((x) => {
      if (!x || !x.body || !x.body.idKirim || peta.has(x.body.idKirim)) return;
      const rec = Object.assign({ id: x.body.idKirim, seq: ++antreSeq }, x);
      peta.set(rec.id, rec);
      baruKeDb.push(rec);
    });
    let migrasiOk = true;
    for (const rec of baruKeDb) {
      if (!(await batasTunggu(idbAntreSimpanItem(db, rec), false))) migrasiOk = false;
    }
    if (ls.length && migrasiOk) {
      try { localStorage.removeItem(ANTRE); } catch (e) { /* abaikan */ }
    }
    antreCache = [...peta.values()].sort((a, b) => (a.seq || 0) - (b.seq || 0));
    if (antreCache.length) segarkanLapor();
    return antreCache;
  })();

  // simpan 1 laporan baru ke antrean sebelum dikirim (IndexedDB utama, fallback localStorage)
  async function tambahAntre(item) {
    await antreSiap;
    const rec = Object.assign({ id: item.body.idKirim, seq: ++antreSeq }, item);
    const db = await idbAntreBuka();
    if (db && (await batasTunggu(idbAntreSimpanItem(db, rec), false))) {
      antreCache = antreCache.filter((x) => x.body.idKirim !== rec.id).concat([rec]);
      return true;
    }
    const baru = antreCache.filter((x) => x.body.idKirim !== rec.id).concat([rec]);
    if (tulisAntreLs(baru)) {
      antreCache = baru;
      return true;
    }
    return false;
  }
  // antrean milik NRP ini untuk hari ini (laporan hari lain tidak bisa dikirim lagi)
  function antreSaya() { return antreCache.filter((x) => x.pin === pin && x.tgl === tglLokal()); }
  async function buangAntre(id) {
    antreCache = antreCache.filter((x) => x.body.idKirim !== id);
    const db = await idbAntreBuka();
    if (db) await batasTunggu(idbAntreHapusIds(db, [id]), false);
    if (load(ANTRE)) tulisAntreLs(bacaAntreLs().filter((x) => x.body.idKirim !== id));
  }
  async function bersihkanAntreLama() {
    await antreSiap;
    const hari = tglLokal();
    const buang = antreCache.filter((x) => x.tgl !== hari), lama = buang.map((x) => x.body.idKirim);
    if (!lama.length) return;
    antreCache = antreCache.filter((x) => x.tgl === hari);
    // beri tahu anggota: tanpa ini ia mengira laporannya sudah tercatat
    const per = {};
    buang.forEach((x) => {
      const t = String(x.tgl || '').split('-');
      (per[x.pin] = per[x.pin] || []).push((x.jenis === 'ceklok' ? 'Ceklok ' : 'Lapor ') + (x.tahap || '') + ' ' + (x.jam || '') +
        (t.length === 3 ? ' (' + t[2] + '/' + t[1] + ')' : ''));
    });
    Object.keys(per).forEach((nrp) => aturPesanAntre(nrp, per[nrp].join(', ') +
      ' tidak sempat terkirim sampai ganti hari, kemungkinan tidak tercatat di server'));
    segarkanLapor();
    const db = await idbAntreBuka();
    if (db) await batasTunggu(idbAntreHapusIds(db, lama), false);
    if (load(ANTRE)) tulisAntreLs(bacaAntreLs().filter((x) => x.tgl === hari));
  }

  // jawaban server yang berarti "coba lagi nanti", bukan laporan ditolak
  function errSementara(msg) { return /sibuk|Service invoked too many times|timed out/i.test(msg); }

  const FETCH_TIMEOUT_MS = 20000;
  const POST_TIMEOUT_MS = 25000;
  // laporan tertunda di sinyal sangat lambat: batas tunggu diperpanjang tiap gagal, agar foto sempat terunggah
  const ANTRE_TIMEOUT_MS = [25000, 45000, 60000];
  let gagalAntre = 0;
  const JAM_TIMEOUT_MS = 8000;

  async function fetchJson(url, opts, timeoutMs) {
    const ms = timeoutMs || FETCH_TIMEOUT_MS;
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), ms) : null;
    try {
      const res = await fetch(url, ctrl ? Object.assign({}, opts, { signal: ctrl.signal }) : opts);
      if (!res.ok) throw new Error('Server sedang sibuk (HTTP ' + res.status + ')');
      const teks = await res.text();
      try { return JSON.parse(teks); } catch (e) { throw new Error('Jawaban server tidak sesuai. Coba lagi sebentar.'); }
    } catch (err) {
      if (err && err.name === 'AbortError') throw new Error('Koneksi lambat (waktu habis). Periksa sinyal internet.');
      throw err;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  // dukung tombol Back (Android) dan tombol Esc untuk menutup overlay / modal tanpa keluar dari aplikasi
  let overlayAktifId = '';
  function ikatTutupOverlay(tutup) {
    const id = 'ov-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6);
    overlayAktifId = id;
    let aktif = true;
    const onKey = (e) => { if (e.key === 'Escape' && aktif) lepas(true); };
    const onPop = () => {
      // abaikan popstate sisa dari overlay sebelumnya bila overlay baru sudah terbuka
      if (!aktif || (history.state && history.state.cwOverlay === id)) return;
      lepas(false);
    };
    function lepas(dariUi) {
      if (!aktif) return;
      aktif = false;
      if (overlayAktifId === id) overlayAktifId = '';
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('popstate', onPop);
      if (dariUi && !document.hidden) {
        try { if (history.state && history.state.cwOverlay === id) history.back(); } catch (e) { /* abaikan */ }
      }
      tutup();
    }
    document.addEventListener('keydown', onKey);
    window.addEventListener('popstate', onPop);
    try { history.pushState({ cwOverlay: id }, ''); } catch (e) { /* abaikan */ }
    return () => lepas(true);
  }

  async function postLapor(body, batasMs) {
    if (!sahHp(HP_ID)) await hpSiap;
    let out;
    try {
      out = await fetchJson(API, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(Object.assign({ hp: HP_ID }, body))
      }, batasMs || POST_TIMEOUT_MS);
    } catch (e) {
      return { putus: true };   // tidak ada sinyal, timeout, atau server tidak menjawab dengan benar
    }
    if (out.error && errSementara(out.error)) return { putus: true, error: out.error };
    return out;
  }

  // pembacaan data lewat POST body text/plain: NRP & kode admin tidak lagi masuk URL / riwayat browser
  async function postBaca(action, ekstra) {
    if (!sahHp(HP_ID)) await hpSiap;
    const body = Object.assign({ hp: HP_ID, pin, action }, kode ? { kode } : null, ekstra || null);
    return fetchJson(API, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body)
    }, FETCH_TIMEOUT_MS);
  }

  // kirim laporan yang tertunda satu per satu, berurutan (Datang sebelum Selesai)
  async function kirimAntre() {
    await antreSiap;
    if (mengirimAntre || sending || !pin || !navigator.onLine || !antreSaya().length) return;
    mengirimAntre = true;
    segarkanLapor();
    let terkirim = 0, ditolak = 0;
    try {
      // dibaca ulang tiap putaran: laporan baru yang ditambahkan selama mengirim ikut terkirim
      for (let x = antreSaya()[0]; x; x = antreSaya()[0]) {
        const out = await postLapor(x.body, ANTRE_TIMEOUT_MS[Math.min(gagalAntre, ANTRE_TIMEOUT_MS.length - 1)]);
        if (out.putus) { gagalAntre++; break; }
        gagalAntre = 0;
        await buangAntre(x.body.idKirim);
        if (out.error) { ditolak++; aturPesanAntre(x.pin, 'Laporan ' + x.jam + ' yang tertunda ditolak server: ' + out.error); }
        else terkirim++;
      }
    } finally {
      mengirimAntre = false;
    }
    if (terkirim) { ulangCW = false; ulangCk = false; toast('✓ Laporan tertunda sudah terkirim'); }
    if (data && (terkirim || ditolak)) await reload(data.today);
    else segarkanLapor();
  }
  // sedang mengetik catatan / keterangan: jangan gambar ulang form (keyboard HP akan tertutup)
  function sedangMengetik() {
    const el = document.activeElement;
    return !!el && (['laporNote', 'ckNote', 'ckLembur', 'rekapCari', 'kodeAdmin'].includes(el.id) || (el.dataset && el.dataset.act === 'note'));
  }
  // gambar ulang Lapor CW, kecuali sedang mengetik catatan (agar keyboard tidak tertutup)
  function segarkanLapor() {
    if (!data || sending || sedangMengetik()) return;
    if (mode === 'lapor') renderLapor(); else if (mode === 'ceklok' && data.ceklok) renderCeklok();
  }
  window.addEventListener('online', () => { gagalAntre = 0; cekGantiHari(true); muatBilaKosong(); kirimAntre(); });

  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => { t.hidden = true; }, 2800);
  }

  // ---------- Nilai Saya: nilai ringkas milik anggota yang login (harian · mingguan · bulanan) ----------
  // nilai terakhir disimpan di HP: tab Nilai Saya langsung tampil, diperbarui dari server paling sering tiap NILAI_SEGAR_MS
  // (nilai hanya berubah saat hitungan terjadwal 07.30 / 09.00 / 11.00 / 13.00 / 15.15 / 15.30)
  const NILAI_SEGAR_MS = 10 * 60 * 1000;
  let nilai = null, nilaiMuat = false, nilaiAt = 0;
  let nilaiJenis = load('cw_nilai') || 'harian';
  function bacaCacheNilai() {
    try {
      const c = JSON.parse(load('cw_nilai_d') || 'null');
      if (c && c.pin === pin && c.v) { nilai = c.v; nilaiAt = c.at; }
    } catch (e) { /* abaikan */ }
  }
  const JENIS_NILAI = { harian: 'Harian', mingguan: 'Mingguan', bulanan: 'Bulanan' };
  const PESAN_NILAI = {
    'Sangat Baik': 'Luar biasa! Pertahankan disiplin dan integritas Anda.',
    'Baik': 'Bagus. Sedikit lagi menuju Sangat Baik.',
    'Cukup': 'Cukup. Perhatikan catatan di bawah agar nilai naik.',
    'Kurang': 'Perlu perbaikan. Ikuti catatan di bawah, Anda pasti bisa.'
  };
  async function muatNilai() {
    if (nilaiMuat) return;
    nilaiMuat = true;
    if (mode === 'nilai') renderNilai();
    const pinMuat = pin;
    try {
      const v = await postBaca('nilai');
      if (pinMuat !== pin) return;   // sudah keluar / ganti NRP selagi memuat
      nilai = v;
      if (!v.error) { nilaiAt = Date.now(); store('cw_nilai_d', JSON.stringify({ pin, at: nilaiAt, v })); }
    } catch (err) {
      // gagal: tetap tampilkan nilai tersimpan bila ada
      if (nilai && !nilai.error) toast('Gagal memperbarui nilai — menampilkan nilai tersimpan');
      else nilai = { error: 'Gagal memuat nilai. Periksa sinyal internet lalu ketuk Muat ulang.' };
    } finally {
      nilaiMuat = false;
    }
    if (mode === 'nilai') renderNilai();
  }
  // ambil nilai dari server hanya bila belum ada / sudah lebih dari 10 menit
  function nilaiPerluMuat() { return !nilai || nilai.error || Date.now() - nilaiAt > NILAI_SEGAR_MS; }
  function warnaNilai(v) { return v >= 90 ? 'sb' : v >= 80 ? 'b' : v >= 70 ? 'c' : 'k'; }
  // penentu urutan bila skor sama (server Urutan.gs): hari sempurna, beruntun, menit lebih awal, lembur
  function teladanHtml(n) { return n.detail && n.detail.urut && n.detail.urut.teladan ? ' <span class="badge teladan">★ Teladan</span>' : ''; }
  function urutHtml(u, harian) {
    if (!u || !u.hari) return '';
    const isi = (harian ? [] : [['Hari sempurna', u.h100 + ' dari ' + u.hari, u.h100 === u.hari ? 'ok' : 'warn'],
      ['Beruntun', u.beruntun + ' hari', u.beruntun ? 'ok' : 'na']])
      .concat([['Lebih awal', u.awal ? '± ' + u.awal + ' mnt' : '–', u.awal ? 'ok' : 'na']])
      .concat(u.lembur ? [['Lembur', Math.floor(u.lembur / 60) ? Math.floor(u.lembur / 60) + ' j ' + (u.lembur % 60) + ' m' : u.lembur + ' m', 'ok']] : []);
    return '<div class="chips-hari">' + isi.map((x) => '<span class="lv ' + x[2] + '"><small>' + x[0] + '</small>' + esc(x[1]) + '</span>').join('') + '</div>';
  }
  // alasan potongan per kejadian (server Kejadian.gs, detail.kejadian: [{tgl, u, t}], terbaru dulu), dikelompokkan per tanggal.
  // Teks tanpa angka aturan nilai; daftar panjang dipotong sampai "Lihat semua" diketuk.
  const UNSUR_KEJ = { hadir: 'Kehadiran', ceklok: 'Ceklok', lokasi: 'Lokasi & foto', tepat: 'Ketepatan waktu', lengkap: 'Kelengkapan', durasi: 'Durasi' };
  const KEJ_RINGKAS = 6;
  function kejadianHtml(list, semua, harian) {
    if (!list || !list.length) return '';
    const tampil = semua ? list : list.slice(0, KEJ_RINGKAS);
    let html = '<div class="kej">', tgl = '';
    tampil.forEach((x) => {
      if (!harian && x.tgl !== tgl) {
        tgl = x.tgl;
        const d = new Date(tgl + 'T12:00:00');
        html += '<div class="kej-tgl">' + (isNaN(d) ? '' : HARI[d.getDay()] + ', ') + esc(tglPendek(tgl)) + '</div>';
      }
      html += '<div class="kej-i"><span class="kej-u u-' + esc(x.u) + '">' + esc(UNSUR_KEJ[x.u] || x.u) + '</span>' + esc(tanpaNilai(x.t)) + '</div>';
    });
    if (list.length > tampil.length) html += '<button class="link kej-semua" data-a="kejSemua">Lihat semua (' + list.length + ')</button>';
    return html + '</div>';
  }
  let kejSemua = false;   // Nilai Saya: daftar kejadian dibuka penuh
  function tglPendek(s) {
    const p = String(s || '').split('-');
    const b = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'][Number(p[1]) - 1];
    const h = Number(p[2]);
    return p.length === 3 && b && !isNaN(h) ? h + ' ' + b : String(s || '');
  }
  // pilihan periode yang ada datanya: harian selalu; mingguan & bulanan hanya setelah rekapnya final
  function jenisAda(src) { return Object.keys(JENIS_NILAI).filter((j) => j === 'harian' || (src && src[j])); }
  function renderNilai() {
    const v = $('nilaiView');
    const ada = jenisAda(nilai && !nilai.error ? nilai : null);
    // pilihan tersimpan baru diganti setelah nilai tiba (sebelum itu daftar periode belum lengkap)
    if (!ada.includes(nilaiJenis) && nilai && !nilai.error) nilaiJenis = 'harian';
    const seg = '<div class="seg">' + ada.map((j) =>
      '<button data-j="' + j + '"' + (j === nilaiJenis ? ' class="on"' : '') + '>' + JENIS_NILAI[j] + '</button>').join('') + '</div>';
    const muatUlang = '<div class="switch"><button class="link muted-link" data-a="muatNilai">' +
      (nilaiMuat && nilai ? '⟳ memperbarui…' : '⟳ Muat ulang') + '</button> · ' + gantiBtn() + '</div>';
    let isi;
    if (!nilai) isi = '<p class="sub">' + (nilaiMuat ? 'Memuat nilai…' : 'Ketuk Muat ulang untuk melihat nilai.') + '</p>';
    else if (nilai.error) isi = '<div class="gps out"><b>' + esc(nilai.error) + '</b></div>';
    else {
      const n = nilai[nilaiJenis];
      if (!n) {
        isi = '<p class="sub">Belum ada nilai ' + JENIS_NILAI[nilaiJenis].toLowerCase() + ' untuk Anda. Nilai dihitung setiap pagi ±07.30 ' +
          'dan sore ±15.15 setelah lapor/ceklok ditutup.</p>';
      } else {
        const w = warnaNilai(n.skor);
        const unsur = n.unsur.map((u) => u.v == null ? '' :
          '<div class="unsur-bar"><span>' + esc(u.n) + '</span><b>' + u.v + '</b><i><em class="' + warnaNilai(u.v) + '" style="width:' +
          Math.max(2, Math.min(100, u.v)) + '%"></em></i></div>').join('');
        const dh = n.detail || {};
        const jamHari = nilaiJenis === 'harian' && (dh.cw || dh.masuk) ? '<h3>Hari itu</h3><div class="chips-hari">' +
          [['CW Pagi', dh.cw], ['Ceklok masuk', dh.masuk], ['Ceklok pulang', dh.pulang]].filter((x) => x[1])
            .map((x) => '<span class="lv ' + esc(x[1][1]) + '"><small>' + x[0] + '</small>' + esc(tanpaNilai(x[1][0])) + '</span>').join('') + '</div>' : '';
        const kej = kejadianHtml(dh.kejadian, kejSemua, nilaiJenis === 'harian');
        const catatan = (n.catatan.length
          ? '<h3>Perlu diperhatikan</h3><ul class="cat-nilai">' + n.catatan.map((c) => '<li>' + esc(tanpaNilai(c)) + '</li>').join('') + '</ul>'
          : kej ? '' : '<p class="sub ok-nilai">✓ Tidak ada catatan. Pertahankan!</p>') +
          (kej ? '<h3>Penyebab nilai berkurang</h3>' + kej : '');
        isi = '<div class="skor-box"><div class="ring ' + w + '" style="--p:' + Math.max(0, Math.min(100, n.skor)) + '"><b>' +
          String(n.skor).replace('.', ',') + '</b><small>dari 100</small></div><div class="skor-ket">' +
          '<span class="pred ' + w + '">' + esc(n.predikat) + '</span>' + teladanHtml(n) +
          (n.peringkat ? '<div class="rank">Peringkat <b>' + n.peringkat + '</b> dari ' + n.jumlah + '</div>' : '') +
          (n.skor >= 100 && n.jumlah100 > 1 ? '<div class="sub">' + n.jumlah100 + ' orang bernilai 100 · urutan dari konsistensi</div>' : '') +
          '<div class="sub">' + esc(n.periode) + (n.sementara ? ' <span class="badge far">sementara</span>' : '') + '</div></div></div>' +
          '<p class="motivasi">' + esc(PESAN_NILAI[n.predikat] || '') + '</p>' +
          jamHari + (urutHtml(dh.urut, nilaiJenis === 'harian') ? '<h3>Konsistensi</h3>' + urutHtml(dh.urut, nilaiJenis === 'harian') +
            '<p class="foot-nilai">Bila skor sama, peringkat ditentukan oleh ' + (nilaiJenis === 'harian' ? '' : 'jumlah hari sempurna, hari beruntun, lalu ') +
            'kedatangan lebih awal dari batas.</p>' : '') + '<h3>Rincian</h3>' + unsur + catatan +
          '<p class="foot-nilai">' + (n.sementara ? 'Nilai hari ini masih sementara; final setelah verifikasi esok pagi. ' : '') +
          'Dinilai s.d. ' + esc(tglPendek(n.sampai)) + ' · diperbarui ' + esc(n.diperbarui) + '</p>';
      }
      if (ada.length < 3) isi += '<p class="foot-nilai">Nilai mingguan dan bulanan muncul setelah rekapnya final ' +
        '(mingguan: Minggu pukul ±00.00, sesudah Senin–Sabtu selesai; bulanan: sesudah akhir bulan).</p>';
    }
    v.innerHTML = '<section class="card nilai"><div class="who"><div><b>Nilai Saya</b><div class="loc">' +
      esc((nilai && nilai.nama) || data.nama || '') + '</div></div></div>' + seg + isi +
      (nilai && !nilai.error ? riwayatHtml(nilai.riwayat) : '') + muatUlang + '</section>';
  }

  // Riwayat 7 hari terakhir (server NilaiAplikasi.gs riwayatSaya_): jam lapor/ceklok, status lokasi ⚠️ dan CEK FOTO,
  // terlihat sebelum rekap nilai keluar. Alasan ⚠️ tidak dikirim server, hanya statusnya.
  const TAHAP_RIWAYAT = { DATANG: 'Lapor Datang', H: 'Lapor Selesai', TINGGAL: 'Tinggalkan Lokasi', N: 'Lapor (Nihil)',
    MASUK: 'Ceklok Masuk', PULANG: 'Ceklok Pulang', KELUAR: 'Tinggalkan Kantor' };
  const LOKASI_RIWAYAT = { ok: ['Lokasi ✓', 'ok'], asli: ['Lokasi ✓ diverifikasi', 'ok'], diperiksa: ['⚠️ Lokasi diperiksa', 'warn'], palsu: ['✕ Lokasi PALSU', 'bad'] };
  function riwayatHtml(rw) {
    if (!rw || !Array.isArray(rw.baris)) return '';   // server lama: bagian ini tidak ditampilkan
    if (!rw.baris.length) return '<h3>Riwayat ' + (rw.hari || 7) + ' hari terakhir</h3><p class="sub">Belum ada laporan / ceklok tercatat.</p>';
    let html = '<h3>Riwayat ' + (rw.hari || 7) + ' hari terakhir</h3><div class="kej">', tgl = '';
    rw.baris.forEach((x) => {
      if (x.tgl !== tgl) {
        tgl = x.tgl;
        const d = new Date(tgl + 'T12:00:00');
        html += '<div class="kej-tgl">' + (isNaN(d) ? '' : HARI[d.getDay()] + ', ') + esc(tglPendek(tgl)) + '</div>';
      }
      const tahap = TAHAP_RIWAYAT[x.status] || (x.sumber === 'CEKLOK' ? 'Ceklok tidak masuk (' + x.status + ')' : 'Lapor tidak hadir (' + x.status + ')');
      const lok = x.status === 'TIDAK' || /^[A-Z]{1,2}$/.test(x.status) && !TAHAP_RIWAYAT[x.status] ? null : LOKASI_RIWAYAT[x.lokasi];
      const foto = !x.foto ? '' : x.foto === 'BELUM' ? '<span class="lv na">Foto belum dicek</span>'
        : x.foto === 'SESUAI' ? '<span class="lv ok">Foto ✓ sesuai</span>' : '<span class="lv bad">Foto: ' + esc((LABEL_CEK_FOTO[x.foto] || x.foto).toLowerCase()) + '</span>';
      html += '<div class="rw-i"><div><b>' + esc(x.jam) + '</b> ' + esc(tahap) +
        (x.selisih ? ' <span class="badge far">' + (x.status === 'MASUK' ? 'terlambat ' : 'pulang cepat ') + x.selisih + ' mnt</span>' : '') +
        (x.tunda ? ' <span class="badge k">tertunda ' + x.tunda + ' mnt</span>' : '') + '</div>' +
        (lok || foto ? '<div class="chips-hari">' + (lok ? '<span class="lv ' + lok[1] + '">' + lok[0] + '</span>' : '') + foto + '</div>' : '') + '</div>';
    });
    return html + '</div><p class="foot-nilai">⚠️ diperiksa = lokasi sedang menunggu keputusan atasan. ' +
      'Foto yang dinilai tidak sesuai mengurangi nilai Kejujuran lokasi & foto.</p>';
  }

  // ---------- Rekap Integritas: rekap nilai semua anggota untuk pengawas (NRP_PENGAWAS di server) ----------
  let rekap = null, rekapMuat = false, rekapCari = '';
  let rekapJenis = load('cw_rkj') || 'harian', rekapGrup = load('cw_rkg') || 'satpas', rekapSub = load('cw_rks') || 'polri';
  const rekapBuka = {};
  const NAMA_GRUP = { satpas: 'Anggota Satpas', cw: 'Personel CW Pagi' };
  // pemisah Anggota Satpas: Polri / PHL (tanda phl dari server); peringkat dihitung ulang di dalam kelompok
  const NAMA_SUB = { polri: 'Polri', phl: 'PHL', semua: 'Semua' };
  function subRekap(G, sub) {
    const baris = sub === 'semua' ? G.baris : G.baris.filter((r) => !!r.phl === (sub === 'phl'));
    if (sub === 'semua') return baris;
    return baris.map((r) => Object.assign({}, r, {
      peringkat: r.peringkat == null ? null : 1 + baris.filter((x) => x.peringkat != null && x.peringkat < r.peringkat).length
    }));
  }
  // rekap terakhir (harian, mingguan & bulanan sekaligus) disimpan di HP: tab langsung tampil, diperbarui dari server
  // di latar belakang paling sering tiap NILAI_SEGAR_MS, atau saat tab diketuk lagi / ⟳ Muat ulang
  let rekapAt = 0;
  function bacaCacheRekap() {
    try {
      const c = JSON.parse(load('cw_rekap_d') || 'null');
      if (c && c.pin === pin && c.v) { rekap = c.v; rekapAt = c.at; }
    } catch (e) { /* abaikan */ }
  }
  function rekapPerluMuat() { return !rekap || rekap.error || Date.now() - rekapAt > NILAI_SEGAR_MS; }
  async function muatRekap() {
    if (rekapMuat) return;
    rekapMuat = true;
    if (mode === 'rekapInt') renderRekapInt();
    const pinMuat = pin;
    try {
      const v = await postBaca('rekap');
      if (pinMuat !== pin) return;   // sudah keluar / ganti NRP selagi memuat
      rekap = v;
      if (!v.error) { rekapAt = Date.now(); store('cw_rekap_d', JSON.stringify({ pin, at: rekapAt, v })); }
    } catch (err) {
      // gagal: tetap tampilkan rekap tersimpan bila ada
      if (rekap && !rekap.error) toast('Gagal memperbarui rekap — menampilkan rekap tersimpan');
      else rekap = { error: 'Gagal memuat rekap. Periksa sinyal internet lalu ketuk Muat ulang.' };
    } finally {
      rekapMuat = false;
    }
    // tidak menggambar ulang saat pengawas sedang mengetik di kotak cari nama
    if (mode === 'rekapInt' && !sedangMengetik()) renderRekapInt();
  }
  // Nilai Saya dan Rekap Integritas tidak pernah menampilkan angka aturan nilai: "(nilai 90)", "(−10)", "(−25 per kali)",
  // "(bonus +2 skor, maks 100)" dan sejenisnya. Bagian dalam kurung yang berupa angka aturan dibuang; keterangan lain
  // (mis. "total 3 j 40 m") tetap ditampilkan.
  const ANGKA_ATURAN = /nilai\s*\d|bonus|skor|maks\s*\d|^[−+-]\s*\d|per\s+(kali|menit|hari)/i;
  function tanpaNilai(t) {
    return String(t == null ? '' : t).replace(/\s*\(([^()]*)\)/g, (m, isi) => {
      const sisa = isi.split(/\s*,\s*/).filter((p) => p.trim() && !ANGKA_ATURAN.test(p.trim()));
      return sisa.length ? ' (' + sisa.join(', ') + ')' : '';
    }).replace(/\s{2,}/g, ' ').trim();
  }
  function rekapListHtml(baris) {
    const cari = rekapCari.trim().toLowerCase();
    const list = baris.filter((r) => !cari || r.nama.toLowerCase().includes(cari));
    if (!list.length) return '<p class="sub">Tidak ada nama yang cocok.</p>';
    return list.map((r) => {
      const w = warnaNilai(r.skor), k = rekapGrup + '|' + r.nrp + '|' + r.nama, d = r.detail || {};
      const chips = rekapJenis === 'harian' ? [['CW', d.cw], ['Masuk', d.masuk], ['Pulang', d.pulang]].filter((x) => x[1])
        .map((x) => '<span class="lv ' + esc(x[1][1]) + '"><small>' + x[0] + '</small>' + esc(tanpaNilai(x[1][0])) + '</span>').join('') : '';
      const buka = rekapBuka[k] ? '<div class="rk-isi">' + urutHtml(d.urut, rekapJenis === 'harian') + r.unsur.map((u) => u.v == null ? '' :
        '<div class="unsur-bar"><span>' + esc(u.n) + '</span><b>' + u.v + '</b><i><em class="' + warnaNilai(u.v) + '" style="width:' +
        Math.max(2, Math.min(100, u.v)) + '%"></em></i></div>').join('') +
        (r.catatan.length ? '<ul class="cat-nilai">' + r.catatan.map((c) => '<li>' + esc(tanpaNilai(c)) + '</li>').join('') + '</ul>'
          : d.kejadian && d.kejadian.length ? '' : '<p class="sub ok-nilai">✓ Tidak ada catatan</p>') +
        kejadianHtml(d.kejadian, true, rekapJenis === 'harian') + '</div>' : '';
      return '<div class="rk-row' + (rekapBuka[k] ? ' buka' : '') + '" data-k="' + esc(k) + '" role="button" tabindex="0" aria-expanded="' + (rekapBuka[k] ? 'true' : 'false') + '"><div class="rk-top">' +
        '<span class="rk-no">' + (r.peringkat || '–') + '</span><div class="rk-nama"><b>' + (d.urut && d.urut.teladan ? '★ ' : '') + esc(r.nama) +
        (rekapSub === 'semua' && r.phl ? ' <span class="badge k">PHL</span>' : '') + '</b>' +
        (d.ket ? '<small>' + esc(d.ket) + '</small>' : '') +
        (d.urut && d.urut.kunci ? '<small class="rk-kunci">⚠️ PALSU – diurutkan di bawah</small>' : '') + '</div><span class="rk-skor ' + w + '">' + String(r.skor).replace('.', ',') +
        '<small>' + esc(r.predikat) + '</small></span></div>' + (chips ? '<div class="chips-hari">' + chips + '</div>' : '') + buka + '</div>';
    }).join('');
  }
  // NRP admin (ADMIN_NRP di server) membuka Rekap Admin dengan kode admin; kode salah ditolak server
  let masukAdminJalan = false;
  function renderAdminMasuk() {
    $('adminMasukView').innerHTML = '<section class="card"><h2 class="t">Masuk sebagai Admin</h2>' +
      '<p class="sub">Ketik <b>kode admin</b> untuk membuka Rekap Admin (rekap per simpul, teks WhatsApp) dan Rekap Integritas. ' +
      'Kode diatur lewat menu spreadsheet: CW PAGI APP → Atur Kode Admin Aplikasi.</p>' +
      '<div class="pin-wrap" style="margin-bottom:10px"><input id="kodeAdmin" class="search" style="margin:0" type="password" autocomplete="off" placeholder="Kode admin" aria-label="Kode admin">' +
      '<button id="btnKodeToggle" type="button" class="pin-toggle" aria-label="Tampilkan kode admin" aria-pressed="false">Lihat</button></div>' +
      '<button id="btnKodeAdmin" type="button" class="btn primary block">Buka Rekap Admin</button></section>';
  }
  async function masukAdmin() {
    if (masukAdminJalan) return;
    const k = ($('kodeAdmin') && $('kodeAdmin').value || '').trim();
    if (!k) return toast('Ketik kode admin dulu');
    masukAdminJalan = true;
    const btn = $('btnKodeAdmin');
    if (btn) { btn.disabled = true; btn.textContent = 'Memeriksa…'; }
    const kodeLama = kode;
    kode = k;
    mode = 'rekap';
    rekap = null; rekapAt = 0;
    pemb = null; pembAt = 0;
    pant = null; pantAt = 0;
    try {
      await reload();
      if (data && data.role === 'admin') {
        store('cw_kode', k);
      } else {
        kode = kodeLama;
        mode = 'adminMasuk';
        render();
        sesuaikanGps();
      }
    } finally {
      masukAdminJalan = false;
      const b2 = $('btnKodeAdmin');
      if (b2) { b2.disabled = false; b2.textContent = 'Buka Rekap Admin'; }
    }
  }
  $('adminMasukView').addEventListener('click', (e) => {
    if (e.target.id === 'btnKodeAdmin') return masukAdmin();
    if (e.target.id === 'btnKodeToggle') {
      const inp = $('kodeAdmin');
      if (!inp) return;
      const lihat = inp.type === 'password';
      inp.type = lihat ? 'text' : 'password';
      e.target.textContent = lihat ? 'Tutup' : 'Lihat';
      e.target.setAttribute('aria-label', lihat ? 'Sembunyikan kode admin' : 'Tampilkan kode admin');
      e.target.setAttribute('aria-pressed', lihat ? 'true' : 'false');
    }
  });
  $('adminMasukView').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'kodeAdmin') masukAdmin(); });

  function renderRekapInt() {
    const v = $('rekapIntView');
    const ada = jenisAda(rekap && !rekap.error ? rekap : null);
    if (!ada.includes(rekapJenis) && rekap && !rekap.error) rekapJenis = 'harian';
    const seg = '<div class="seg">' + ada.map((j) =>
      '<button data-j="' + j + '"' + (j === rekapJenis ? ' class="on"' : '') + '>' + JENIS_NILAI[j] + '</button>').join('') + '</div>';
    const kaki = '<div class="switch"><button class="link muted-link" data-a="muatRekap">' +
      (rekapMuat && rekap ? '⟳ memperbarui…' : '⟳ Muat ulang') + '</button> · ' + gantiBtn() + '</div>';
    let isi;
    const P = rekap && !rekap.error ? rekap[rekapJenis] : null;
    const grupAda = P ? Object.keys(NAMA_GRUP).filter((g) => P[g]) : [];
    if (!rekap) isi = '<p class="sub">' + (rekapMuat ? 'Memuat rekap…' : 'Ketuk Muat ulang untuk melihat rekap.') + '</p>';
    else if (rekap.error) isi = '<div class="gps out"><b>' + esc(rekap.error) + '</b></div>';
    else if (!P || !grupAda.length) isi = '<p class="sub">Belum ada rekap ' + JENIS_NILAI[rekapJenis].toLowerCase() + '. Nilai dihitung setiap pagi ±07.30 dan sore ±15.15.</p>';
    else {
      const grup = grupAda;
      if (!grup.includes(rekapGrup)) rekapGrup = grup[0];
      const G = P[rekapGrup];
      const seg2 = grup.length > 1 ? '<div class="seg seg2">' + grup.map((g) => '<button data-g="' + g + '"' + (g === rekapGrup ? ' class="on"' : '') + '>' +
        NAMA_GRUP[g] + ' (' + P[g].baris.length + ')</button>').join('') + '</div>' : '';
      // Polri / PHL hanya bila server mengirim tanda phl dan keduanya ada
      let jmlPhl = 0, jmlPolri = 0;
      G.baris.forEach((r) => { if (r.phl) jmlPhl++; else if (r.phl === false) jmlPolri++; });
      const bisaPisah = rekapGrup === 'satpas' && jmlPhl > 0 && jmlPolri > 0;
      const subAktif = bisaPisah ? (NAMA_SUB[rekapSub] ? rekapSub : 'polri') : 'semua';
      const jmlSub = { polri: jmlPolri, phl: jmlPhl, semua: G.baris.length };
      const baris = subRekap(G, subAktif);
      const seg3 = bisaPisah ? '<div class="seg seg2">' + Object.keys(NAMA_SUB).map((s) => '<button data-s="' + s + '"' + (s === subAktif ? ' class="on"' : '') + '>' +
        NAMA_SUB[s] + ' (' + jmlSub[s] + ')</button>').join('') + '</div>' : '';
      const judul = NAMA_GRUP[rekapGrup] + (bisaPisah && subAktif !== 'semua' ? ' – ' + NAMA_SUB[subAktif] : '');
      const skor = baris.map((r) => r.skor);
      const rata = skor.length ? Math.round(skor.reduce((a, b) => a + b, 0) / skor.length * 10) / 10 : 0;
      const hit = { 'Sangat Baik': 0, 'Baik': 0, 'Cukup': 0, 'Kurang': 0 };
      baris.forEach((r) => { if (r.predikat in hit) hit[r.predikat]++; });
      const kls = { 'Sangat Baik': 'sb', 'Baik': 'b', 'Cukup': 'c', 'Kurang': 'k' };
      const sebaran = '<div class="sebaran">' + Object.keys(hit).filter((p) => hit[p]).map((p) =>
        '<i class="' + kls[p] + '" style="flex:' + hit[p] + '"></i>').join('') + '</div><div class="sebaran-ket">' +
        Object.keys(hit).map((p) => '<span><i class="' + kls[p] + '"></i>' + p + ' <b>' + hit[p] + '</b></span>').join('') + '</div>';
      // ★ Teladan (Urutan.gs: hanya rekap mingguan / bulanan) → kartu gambar & teks WhatsApp apresiasi
      const teladan = baris.filter((r) => r.detail && r.detail.urut && r.detail.urut.teladan);
      rekapTeladan = { list: teladan, judul, periode: G.periode, jenis: rekapJenis };
      const tombolTeladan = rekapJenis === 'harian' ? '' : teladan.length
        ? '<button class="btn teladan-btn" data-a="kartuTeladan">★ Kartu & teks WA Teladan (' + teladan.length + ')</button>'
        : '<p class="foot-nilai">Belum ada ★ Teladan pada periode ini.</p>';
      isi = seg2 + seg3 + '<div class="skor-box"><div class="ring ' + warnaNilai(rata) + '" style="--p:' + rata + '"><b>' +
        String(rata).replace('.', ',') + '</b><small>rata-rata</small></div><div class="skor-ket"><b>' + esc(judul) + '</b>' +
        '<div class="sub">' + esc(G.periode) + (G.sementara ? ' <span class="badge far">sementara</span>' : '') + '</div>' +
        '<div class="sub">' + baris.length + ' dinilai · diperbarui ' + esc(G.diperbarui) + '</div></div></div>' + sebaran + tombolTeladan +
        '<input class="note-in rk-cari" id="rekapCari" placeholder="Cari nama…" aria-label="Cari nama anggota" value="' + esc(rekapCari) + '">' +
        '<p class="foot-nilai">Urut peringkat; skor sama diurutkan dari hari sempurna, hari beruntun, lalu kedatangan lebih awal. ★ = Teladan. ' +
        'Ketuk nama untuk melihat rincian.</p>' +
        '<div id="rkList">' + rekapListHtml(baris) + '</div>';
      if (ada.length < 3) isi += '<p class="foot-nilai">Rekap mingguan dan bulanan muncul setelah final ' +
        '(mingguan: Minggu pukul ±00.00, sesudah Senin–Sabtu selesai; bulanan: sesudah akhir bulan).</p>';
    }
    v.innerHTML = '<section class="card nilai"><div class="who"><div><b>Rekap Integritas</b><div class="loc">' +
      esc(data.nama || '') + (data.role === 'admin' ? ' · admin' : ' · pengawas') + '</div></div></div>' + seg + isi + kaki + '</section>';
  }

  // ---------- Apresiasi ★ Teladan: kartu gambar (canvas) + teks WhatsApp, penyeimbang positif tab Pembinaan ----------
  let rekapTeladan = null;
  function teksTeladan(t) {
    return ['*★ APRESIASI TELADAN INTEGRITAS*', '*SATLANTAS POLRESTA BANYUWANGI*', t.judul + ' · ' + t.periode, '',
      'Selamat kepada personel yang meraih nilai sempurna dengan seluruh hari dinilai sempurna:']
      .concat(t.list.map((r, i) => (i + 1) + '. ' + r.nama + (r.detail && r.detail.ket ? ' (' + r.detail.ket + ')' : '')))
      .concat(['', 'Terima kasih atas disiplin dan integritasnya. Pertahankan! 👏']).join('\n');
  }
  function gambarLogo() {
    return new Promise((selesai) => { const i = new Image(); i.onload = () => selesai(i); i.onerror = () => selesai(null); i.src = 'logo.png'; });
  }
  // kartu 1080×1350 (rasio 4:5, pas untuk WhatsApp); nama lebih dari 12 diringkas "+n lainnya"
  async function kartuTeladan(t) {
    try { await document.fonts.load('800 60px "Plus Jakarta Sans"'); } catch (e) { /* pakai font cadangan */ }
    const W = 1080, H = 1350, c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d'), F = '"Plus Jakarta Sans", system-ui, sans-serif';
    const bg = g.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#26508a'); bg.addColorStop(0.55, '#0f2341'); bg.addColorStop(1, '#0a1830');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#f2b632'; g.lineWidth = 10; g.strokeRect(36, 36, W - 72, H - 72);
    const logo = await gambarLogo();
    if (logo) g.drawImage(logo, W / 2 - 50, 80, 100, 100 * logo.height / logo.width);
    g.textAlign = 'center'; g.fillStyle = '#f2b632';
    g.font = '800 120px ' + F; g.fillText('★', W / 2, 330);
    g.font = '800 64px ' + F; g.fillText('TELADAN INTEGRITAS', W / 2, 420);
    g.fillStyle = '#c4d2e8'; g.font = '600 34px ' + F;
    g.fillText(t.judul, W / 2, 478, W - 160);
    g.fillText(t.periode, W / 2, 526, W - 160);
    const tampil = t.list.slice(0, 12), sisa = t.list.length - tampil.length;
    const rapat = tampil.length > 8;
    const tinggi = rapat ? 44 : 64;
    const yMulai = rapat ? 600 : 630;
    g.fillStyle = '#ffffff'; g.font = '700 ' + (rapat ? 30 : 46) + 'px ' + F;
    tampil.forEach((r, i) => g.fillText(r.nama, W / 2, yMulai + i * tinggi, W - 200));
    if (sisa > 0) { g.fillStyle = '#c4d2e8'; g.font = '600 30px ' + F; g.fillText('+' + sisa + ' lainnya', W / 2, yMulai + tampil.length * tinggi); }
    g.fillStyle = '#f2b632'; g.font = '700 34px ' + F;
    g.fillText('Terima kasih atas disiplin & integritasnya', W / 2, H - 150, W - 160);
    g.fillStyle = '#c4d2e8'; g.font = '600 30px ' + F;
    g.fillText('Satpas Polresta Banyuwangi', W / 2, H - 90);
    return new Promise((selesai) => c.toBlob(selesai, 'image/png'));
  }
  async function bukaKartuTeladan() {
    const t = rekapTeladan;
    if (!t || !t.list.length) return;
    const teks = teksTeladan(t);
    const el = document.createElement('div');
    el.className = 'ios-sheet';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', 'Apresiasi Teladan');
    el.innerHTML = '<div class="card ios-card kartu-teladan"><h2>★ Apresiasi Teladan</h2><p class="sub">Membuat kartu…</p>' +
      '<div class="actions kt-aksi"><button class="btn" data-k="tutup">Tutup</button></div></div>';
    document.body.appendChild(el);
    const tutup = ikatTutupOverlay(() => { el.remove(); if (url) URL.revokeObjectURL(url); });
    let url = '', blob = null;
    el.addEventListener('click', async (e) => {
      if (e.target === el) return tutup();
      const b = e.target.closest('[data-k]');
      if (!b) return;
      if (b.dataset.k === 'tutup') return tutup();
      if (b.dataset.k === 'salin') {
        try {
          await navigator.clipboard.writeText(teks);
          toast('✓ Teks disalin');
        } catch (x) {
          const ta = el.querySelector('textarea');
          if (ta) { ta.select(); try { document.execCommand('copy'); toast('✓ Teks disalin'); return; } catch (y) { /* gagal */ } }
          toast('Tidak bisa menyalin otomatis');
        }
      }
      if (b.dataset.k === 'bagikan' && blob && url) {
        const file = new File([blob], 'teladan.png', { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          try { await navigator.share({ files: [file], text: teks }); } catch (x) { /* dibatalkan */ }
        } else {
          const a = document.createElement('a'); a.href = url; a.download = 'teladan.png'; a.click();
          toast('Gambar diunduh — kirim lewat WhatsApp');
        }
      }
    });
    blob = await kartuTeladan(t);
    if (!el.isConnected) return;
    if (!blob) {
      el.querySelector('.kartu-teladan').innerHTML = '<h2>★ Apresiasi Teladan</h2>' +
        '<p class="sub">Gambar kartu tidak bisa dibuat di browser ini, tetapi teks WhatsApp tetap bisa dikirim.</p>' +
        '<textarea readonly rows="6">' + esc(teks) + '</textarea>' +
        '<div class="actions kt-aksi"><a class="btn wa-btn" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=' + encodeURIComponent(teks) + '">Kirim teks ke WhatsApp</a></div>' +
        '<div class="actions kt-aksi"><button class="btn" data-k="salin">Salin teks</button><button class="btn" data-k="tutup">Tutup</button></div>';
      return;
    }
    url = URL.createObjectURL(blob);
    el.querySelector('.kartu-teladan').innerHTML = '<h2>★ Apresiasi Teladan</h2><img class="kt-img" src="' + url + '" alt="Kartu Teladan">' +
      '<textarea readonly rows="6">' + esc(teks) + '</textarea>' +
      '<div class="actions kt-aksi"><button class="btn primary" data-k="bagikan">Bagikan gambar</button>' +
      '<a class="btn wa-btn" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=' + encodeURIComponent(teks) + '">Kirim teks ke WhatsApp</a></div>' +
      '<div class="actions kt-aksi"><button class="btn" data-k="salin">Salin teks</button><button class="btn" data-k="tutup">Tutup</button></div>';
  }

  // ---------- Pembinaan: peringatan dini untuk pengawas / admin (server Pembinaan.gs, tanda data.pembinaan) ----------
  // anggota yang skor mingguan finalnya turun 2 minggu berturut-turut; anggota sendiri tidak melihat daftar ini
  let pemb = null, pembMuat = false, pembAt = 0;
  const pembBuka = {};
  function bisaPembinaan(d) { return !!(d && d.pembinaan && (d.pengawas || d.role === 'admin')); }
  function bacaCachePembinaan() {
    try {
      const c = JSON.parse(load('cw_pembinaan_d') || 'null');
      if (c && c.pin === pin && c.v) { pemb = c.v; pembAt = c.at; }
    } catch (e) { /* abaikan */ }
  }
  function pembPerluMuat() { return !pemb || pemb.error || Date.now() - pembAt > NILAI_SEGAR_MS; }
  async function muatPembinaan() {
    if (pembMuat) return;
    pembMuat = true;
    if (mode === 'pembinaan') renderPembinaan();
    const pinMuat = pin;
    try {
      const v = await postBaca('pembinaan');
      if (pinMuat !== pin) return;
      pemb = v;
      if (!v.error) { pembAt = Date.now(); store('cw_pembinaan_d', JSON.stringify({ pin, at: pembAt, v })); }
    } catch (err) {
      if (pemb && !pemb.error) toast('Gagal memperbarui daftar pembinaan — menampilkan daftar tersimpan');
      else pemb = { error: 'Gagal memuat daftar pembinaan. Periksa sinyal internet lalu ketuk Muat ulang.' };
    } finally {
      pembMuat = false;
    }
    if (mode === 'pembinaan') renderPembinaan();
  }
  function renderPembinaan() {
    const v = $('pembinaanView');
    const kaki = '<div class="switch"><button class="link muted-link" data-a="muatPembinaan">' +
      (pembMuat && pemb ? '⟳ memperbarui…' : '⟳ Muat ulang') + '</button> · ' + gantiBtn() + '</div>';
    let isi;
    if (!pemb) isi = '<p class="sub">' + (pembMuat ? 'Memuat daftar pembinaan…' : 'Ketuk Muat ulang untuk melihat daftar.') + '</p>';
    else if (pemb.error) isi = '<div class="gps out"><b>' + esc(pemb.error) + '</b></div>';
    else {
      const daftar = pemb.daftar || [], mg = pemb.minggu || [];
      const rentang = mg.length ? 'minggu ' + tglPendek(mg[0]) + ' – ' + tglPendek(mg[mg.length - 1]) : '';
      const kepala = '<div class="skor-box"><div class="ring ' + (daftar.length ? 'k' : 'sb') + '" style="--p:100"><b>' + daftar.length +
        '</b><small>anggota</small></div><div class="skor-ket"><b>' + (daftar.length ? 'Perlu pembinaan' : 'Tidak ada yang perlu dibina') + '</b>' +
        '<div class="sub">' + esc(pemb.aturan || 'Skor mingguan final turun 2 minggu berturut-turut') + '</div>' +
        (rentang ? '<div class="sub">' + esc(rentang) + (pemb.diperbarui ? ' · diperbarui ' + esc(pemb.diperbarui) : '') + '</div>' : '') + '</div></div>';
      const list = daftar.length ? daftar.map((r) => {
        const k = r.nrp + '|' + r.nama, sk = Array.isArray(r.skor) && r.skor.length ? r.skor : [0], akhir = sk[sk.length - 1];
        const tren = sk.map((s, i) => '<span class="pb-s ' + warnaNilai(s) + '">' + String(s).replace('.', ',') + '</span>' +
          (i < sk.length - 1 ? ' <span class="pb-panah">↘</span> ' : '')).join('');
        const buka = pembBuka[k] ? '<div class="rk-isi">' +
          (r.unsur ? '<p class="sub">Unsur paling turun: <b>' + esc(r.unsur) + '</b></p>' : '') +
          (r.catatan && r.catatan.length ? '<ul class="cat-nilai">' + r.catatan.map((c) => '<li>' + esc(tanpaNilai(c)) + '</li>').join('') + '</ul>'
            : '<p class="sub">Tidak ada catatan di minggu terakhir.</p>') + '</div>' : '';
        return '<div class="rk-row' + (pembBuka[k] ? ' buka' : '') + '" data-k="' + esc(k) + '" role="button" tabindex="0" aria-expanded="' + (pembBuka[k] ? 'true' : 'false') + '"><div class="rk-top">' +
          '<span class="rk-no">−' + Math.round(r.turun) + '</span><div class="rk-nama"><b>' + esc(r.nama) + '</b>' +
          '<small>' + (r.pokja ? esc(r.pokja) + ' · ' : '') + tren + '</small></div>' +
          '<span class="rk-skor ' + warnaNilai(akhir) + '">' + String(akhir).replace('.', ',') + '<small>' + esc(r.predikat || '') + '</small></span></div>' + buka + '</div>';
      }).join('') : '<p class="sub ok-nilai">✓ Tidak ada anggota dengan skor turun 2 minggu berturut-turut.</p>';
      isi = kepala + (daftar.length ? '<p class="foot-nilai">Urut dari penurunan terbesar. Angka kiri = total turun. Ketuk nama untuk melihat rincian.</p>' : '') +
        list + '<p class="foot-nilai">Hanya terlihat oleh pengawas dan admin. Dihitung dari rekap mingguan final (Minggu ±00.00).</p>';
    }
    v.innerHTML = '<section class="card nilai"><div class="who"><div><b>Peringatan Dini Pembinaan</b><div class="loc">' +
      esc(data.nama || '') + (data.role === 'admin' ? ' · admin' : ' · pengawas') + '</div></div></div>' + isi + kaki + '</section>';
  }
  $('pembinaanView').addEventListener('click', (e) => {
    const b = e.target.closest('[data-a],.rk-row');
    if (!b) return;
    if (b.dataset.a === 'muatPembinaan') return muatPembinaan();
    if (b.dataset.a === 'keluar') return logout();
    if (b.dataset.k) { pembBuka[b.dataset.k] = !pembBuka[b.dataset.k]; return renderPembinaan(); }
  });

  // ---------- Pantauan: hari ini, pola mencurigakan, tunggakan persetujuan (server Pantauan.gs, tanda data.pantauan) ----------
  // pengawas hanya melihat anggota Satpas; admin melihat Satpas dan CW Pagi. Keputusan bisa langsung diketuk di sini
  // (server Keputusan.gs menulis ke sel spreadsheet yang sama: VERIFIKASI, CEK FOTO, KEPUTUSAN, IZINKAN HP BARU).
  const PANTAU_SEGAR_MS = 2 * 60 * 1000;
  const BAGIAN_PANTAU = { hari: 'Hari ini', pola: 'Mencurigakan', foto: 'Cek foto', setuju: 'Persetujuan' };
  // label pendek chip CEK FOTO (nilai yang dikirim tetap teks lengkap dari server)
  const LABEL_CEK_FOTO = { 'SESUAI': '✓ Sesuai', 'WAJAH TIDAK JELAS': 'Wajah tidak jelas', 'SERAGAM TIDAK SESUAI': 'Seragam tidak sesuai',
    'FOTO LAYAR / FOTO LAMA': 'Foto layar / lama', 'TIDAK SESUAI': 'Tidak sesuai' };
  // keputusan yang diketuk di HP: kunci → {nilai, at, kirim} (kirim = sedang dikirim di belakang).
  // Sekali ketuk: yang diputuskan langsung hilang dari daftar menunggu dan disimpan di HP (cw_putus), jadi tidak
  // muncul lagi walau data server / cache belum diperbarui. Gagal terkirim → muncul lagi dengan pesan.
  const PUTUS_SIMPAN_MS = 3 * 86400000;
  const putus = {}, refPutus = {};
  try {
    const c = JSON.parse(load('cw_putus') || '{}');
    Object.keys(c).forEach((k) => { if (c[k] && Date.now() - c[k].at < PUTUS_SIMPAN_MS) putus[k] = { nilai: c[k].nilai, at: c[k].at }; });
  } catch (e) { /* abaikan */ }
  function simpanPutus() {
    const c = {};
    Object.keys(putus).forEach((k) => { if (!putus[k].kirim && Date.now() - putus[k].at < PUTUS_SIMPAN_MS) c[k] = { nilai: putus[k].nilai, at: putus[k].at }; });
    store('cw_putus', JSON.stringify(c));
  }
  // kunci menyertakan jenis (verif/foto/setuju/hp) agar keputusan verifikasi ⚠️ tidak ikut menyembunyikan foto yang belum dicek
  function kunciRef(jenis, ref) {
    const dasar = ref.sumber === 'HP' ? 'HP|' + ref.nrp + '|' + (ref.dicoba || '') : ref.sumber + '|' + ref.ms + '|' + ref.nama;
    return jenis + '|' + dasar;
  }
  function sudahPutus(jenis, ref) { return !!ref && !!putus[kunciRef(jenis, ref)]; }
  function refHp(h) { return { sumber: 'HP', nrp: h.nrp, dicoba: h.dicoba, nama: h.nama }; }
  // tombol keputusan; sekarang = isian yang sudah ada di sheet (disorot)
  function tombolPutus(jenis, ref, pilihan, sekarang, label) {
    if (!ref) return '';
    const k = kunciRef(jenis, ref), p = putus[k];
    refPutus[k] = ref;
    const aktif = p ? p.nilai : sekarang;
    return '<div class="pt-putus">' + pilihan.map((v) => '<button data-p="' + jenis + '" data-r="' + esc(k) + '" data-v="' + esc(v) + '"' +
      ' class="pt-b pt-' + esc(v.split(' ')[0].toLowerCase()) + (aktif === v ? ' on' : '') + '"' + (p && p.kirim ? ' disabled' : '') + '>' +
      esc(label ? label[v] || v : v) + '</button>').join('') + (p && p.kirim ? '<span class="pt-kirim">menyimpan…</span>' : p ? '<span class="pt-ok">✓ tersimpan</span>' : '') + '</div>';
  }
  async function kirimPutusan(jenis, k, nilai) {
    const ref = refPutus[k];
    if (!ref || (putus[k] && putus[k].kirim)) return;
    const pinMuat = pin;
    const lama = putus[k];
    putus[k] = { nilai, at: Date.now(), kirim: true };
    renderPantauan();   // langsung hilang dari daftar menunggu; pengiriman berjalan di belakang
    const out = await postLapor({ pin, kode, action: 'putuskan', jenis, nilai, ref });
    if (pinMuat !== pin || !data) return;   // sudah keluar / ganti akun selagi mengirim
    if (out.putus || out.error) {
      if (lama) putus[k] = lama; else delete putus[k];
      toast((out.putus ? 'Sinyal putus' : 'Gagal: ' + out.error) + ' — keputusan ' + (ref.nama || '') + ' belum tersimpan, ketuk lagi');
    } else {
      putus[k] = { nilai, at: Date.now() };
      simpanPutus();
      toast('✓ ' + (ref.nama ? ref.nama + ': ' : '') + (jenis === 'hp' ? 'HP baru diizinkan' : (LABEL_CEK_FOTO[nilai] || nilai) + ' tersimpan'));
    }
    if (mode === 'pantauan') renderPantauan();
  }
  let pant = null, pantMuat = false, pantAt = 0, pantBagian = 'hari', pantRiwayat = false;
  // Polri dan PHL Satpas ditampilkan terpisah (server mengirim tanda phl per orang)
  let pantKel = load('cw_pantau_kel') === 'phl' ? 'phl' : 'polri';
  const pantBuka = {};
  function bisaPantauan(d) { return !!(d && d.pantauan && (d.pengawas || d.role === 'admin')); }
  function bacaCachePantauan() {
    try {
      const c = JSON.parse(load('cw_pantauan_d') || 'null');
      if (c && c.pin === pin && c.v) { pant = c.v; pantAt = c.at; }
    } catch (e) { /* abaikan */ }
  }
  function pantPerluMuat() { return !pant || pant.error || Date.now() - pantAt > PANTAU_SEGAR_MS; }
  async function muatPantauan() {
    if (pantMuat) return;
    pantMuat = true;
    if (mode === 'pantauan') renderPantauan();
    const pinMuat = pin;
    try {
      const v = await postBaca('pantauan');
      if (pinMuat !== pin) return;
      pant = v;
      if (!v.error) { pantAt = Date.now(); store('cw_pantauan_d', JSON.stringify({ pin, at: pantAt, v })); }
    } catch (err) {
      if (pant && !pant.error) toast('Gagal memperbarui pantauan — menampilkan data tersimpan');
      else pant = { error: 'Gagal memuat pantauan. Periksa sinyal internet lalu ketuk Muat ulang.' };
    } finally {
      pantMuat = false;
    }
    if (mode === 'pantauan') renderPantauan();
  }
  // tautan dari server (peta / foto / sheet) hanya bila https
  function tautanPantau(url, teks) { return /^https:\/\//.test(String(url || '')) ? ' <a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + teks + '</a>' : ''; }
  const STATUS_CK = {
    belum: ['Belum masuk', 'th'], izin_tolak: ['Izin ditolak', 'th'], izin_menunggu: ['Izin menunggu', 'far'], terlambat: ['Terlambat', 'far'],
    nanti: ['Belum waktunya', 'k'], hadir: ['Hadir', 'ok'], keluar: ['Keluar tugas', 'ok'], pulang: ['Pulang', 'ok'], izin: ['Izin', 'k']
  };
  const STATUS_CW = {
    belum: ['Belum datang', 'th'], nihil: ['⚠️ Diperiksa', 'th'], datang: ['Datang', 'ok'], nanti: ['Belum waktunya', 'k'],
    tidak: ['Tidak hadir', 'far'], tinggal: ['Tinggalkan lokasi', 'ok'], selesai: ['Selesai', 'ok'], kode: ['', 'k']
  };
  const JENIS_POLA = { lokasi: '⚠️ Perlu diputuskan', luar: 'Di luar radius', foto: 'Cek foto', mirip: 'Posisi nyaris sama', tunda: 'Laporan tertunda' };
  function pantBaris(nama, sub, badge, kls, bawah, badge2) {
    return '<div class="rk-row pt-row"><div class="rk-top"><div class="rk-nama"><b>' + nama + '</b><small>' + sub + '</small></div>' +
      '<span class="pt-badges">' + (badge2 ? '<span class="badge far">' + esc(badge2) + '</span>' : '') +
      '<span class="badge ' + kls + '">' + esc(badge) + '</span></span></div>' + (bawah || '') + '</div>';
  }
  // chip ringkasan Hari ini bisa diketuk untuk menyaring daftar (ketuk lagi = semua). Terlambat = siapa pun yang
  // terlambat masuk / datang hari ini, termasuk yang sudah pulang / selesai (tanda "terlambat N mnt" di barisnya).
  const pantSaring = { ck: '', cw: '' };
  const SARING = {
    ck: { hadir: (b) => !!b.masuk, terlambat: (b) => b.telat > 0, belum: (b) => b.status === 'belum', izin: (b) => /^izin/.test(b.status) },
    cw: { datang: (b) => !!b.datang, selesai: (b) => b.status === 'selesai' || b.status === 'tinggal', terlambat: (b) => b.telat > 0,
      belum: (b) => b.status === 'belum', tidak: (b) => b.status === 'tidak' }
  };
  function chipsSaring(bag, isi) {
    return '<div class="chips-hari">' + isi.map((x) => '<button class="lv ' + x[2] + (pantSaring[bag] === x[3] ? ' pilih' : '') +
      '" data-saring="' + bag + '|' + x[3] + '"><small>' + x[0] + '</small>' + x[1] + '</button>').join('') + '</div>';
  }
  function saringBaris(bag, baris, label) {
    const f = pantSaring[bag] && SARING[bag][pantSaring[bag]];
    if (!f) return { baris, ket: '' };
    const hasil = baris.filter(f);
    return { baris: hasil, ket: '<p class="foot-nilai pt-saring">Menampilkan ' + hasil.length + ' ' + esc(label[pantSaring[bag]]) +
      ' · <button class="link" data-saring="' + bag + '|' + pantSaring[bag] + '">tampilkan semua</button></p>' };
  }
  // Polri / PHL: hanya bila server mengirim tanda phl (Pantauan.gs dengan PANTAU_HANYA_RESMI)
  function pisahKel() { return !!pant && pant.hanyaResmi !== undefined; }
  function cocokKel(o, kel) { return !pisahKel() || ((kel || pantKel) === 'phl') === !!o.phl; }
  function diKel(o) { return cocokKel(o, pantKel); }
  function namaKel() { return pisahKel() ? ' – ' + (pantKel === 'phl' ? 'PHL' : 'Polri') : ''; }
  // ringkasan dihitung dari baris kelompok yang tampil (sama dengan hitungan server)
  function ringkasCk(baris) {
    const r = { hadir: 0, terlambat: 0, belum: 0, izin: 0, total: baris.length };
    baris.forEach((b) => { if (b.masuk) r.hadir++; if (b.telat) r.terlambat++; if (b.status === 'belum') r.belum++; if (/^izin/.test(b.status)) r.izin++; });
    return r;
  }
  function ringkasCw(baris) {
    const r = { datang: 0, selesai: 0, terlambat: 0, belum: 0, tidak: 0, total: baris.length };
    baris.forEach((b) => {
      if (b.datang) r.datang++;
      if (b.status === 'selesai' || b.status === 'tinggal') r.selesai++;
      if (b.telat) r.terlambat++;
      if (b.status === 'belum') r.belum++;
      if (b.status === 'tidak') r.tidak++;
    });
    return r;
  }
  function pantHariIni(h) {
    let isi = '';
    const ck = h.ceklok || {};
    isi += '<h3 class="pt-judul">Ceklok Satpas' + namaKel() + '</h3>';
    if (ck.error) isi += '<div class="gps out"><b>' + esc(ck.error) + '</b></div>';
    else if (ck.libur) isi += '<p class="sub">Hari ini libur Ceklok Satpas (' + esc(ck.libur) + ').</p>';
    else {
      const semua = (ck.baris || []).filter(diKel), r = ringkasCk(semua);
      isi += chipsSaring('ck', [['Hadir', r.hadir + ' / ' + r.total, 'ok', 'hadir'], ['Terlambat', r.terlambat, r.terlambat ? 'warn' : 'na', 'terlambat'],
        ['Belum masuk', r.belum, r.belum ? 'bad' : 'na', 'belum'], ['Izin', r.izin, 'na', 'izin']]);
      if (!semua.length) isi += '<p class="sub">Tidak ada anggota di kelompok ini.</p>';
      const sr = saringBaris('ck', semua, { hadir: 'yang sudah masuk', terlambat: 'yang terlambat masuk', belum: 'yang belum masuk', izin: 'yang izin' });
      isi += sr.ket + sr.baris.map((b) => {
        const s = STATUS_CK[b.status] || [b.status, 'k'];
        const sub = [b.pokja, b.masuk ? 'masuk ' + b.masuk + (b.telat ? ' (+' + b.telat + ' mnt)' : '') : '', b.pulang ? 'pulang ' + b.pulang : '', b.ket]
          .filter(Boolean).map(esc).join(' · ');
        return pantBaris(esc(b.nama) + (b.peringatan ? ' ⚠️' : '') + (b.ujiCoba ? ' <span class="badge k">uji coba</span>' : ''), sub,
          s[0] + (b.status === 'terlambat' ? ' ' + b.telat + ' mnt' : b.status === 'izin' || b.status === 'izin_menunggu' ? ' ' + (b.ket || '') : ''), s[1], '',
          b.telat && b.status !== 'terlambat' ? 'terlambat ' + b.telat + ' mnt' : '');
      }).join('');
    }
    // CW Pagi hanya diikuti Polri: bagian ini tidak tampil di kelompok PHL bila kosong
    const cwBaris = h.cw && !h.cw.error && !h.cw.libur ? (h.cw.baris || []).filter(diKel) : [];
    if (h.cw && (pantKel !== 'phl' || cwBaris.length || !pisahKel())) {
      const cw = h.cw;
      isi += '<h3 class="pt-judul">CW Pagi' + namaKel() + '</h3>';
      if (cw.error) isi += '<div class="gps out"><b>' + esc(cw.error) + '</b></div>';
      else if (cw.libur) isi += '<p class="sub">' + esc(cw.libur) + '.</p>';
      else {
        const r = ringkasCw(cwBaris);
        isi += chipsSaring('cw', [['Datang', r.datang + ' / ' + r.total, 'ok', 'datang'], ['Selesai', r.selesai, 'na', 'selesai'],
          ['Terlambat', r.terlambat, r.terlambat ? 'warn' : 'na', 'terlambat'], ['Belum datang', r.belum, r.belum ? 'bad' : 'na', 'belum'],
          ['Tidak hadir', r.tidak, 'na', 'tidak']]);
        if (cw.batasDatang) isi += '<p class="foot-nilai">Belum datang = lewat batas Lapor Datang ' + esc(cw.batasDatang) + ' tanpa laporan.</p>';
        const sr = saringBaris('cw', cwBaris, { datang: 'yang sudah datang', selesai: 'yang sudah selesai', terlambat: 'yang terlambat datang',
          belum: 'yang belum datang', tidak: 'yang tidak hadir' });
        isi += sr.ket + sr.baris.map((b) => {
          const s = STATUS_CW[b.status] || [b.status, 'k'];
          const sub = [b.lokasi, b.datang ? 'datang ' + b.datang + (b.telat ? ' (+' + b.telat + ' mnt)' : '') : '', b.selesai ? 'selesai ' + b.selesai : '',
            b.status === 'tinggal' ? b.ket : ''].filter(Boolean).map(esc).join(' · ');
          return pantBaris(esc(b.petugas), sub, (s[0] || b.ket) + (b.status === 'tidak' ? ' (' + b.kode + ')' : ''), s[1], '',
            b.telat ? 'terlambat ' + b.telat + ' mnt' : '');
        }).join('');
      }
    }
    return isi;
  }
  // ⚠️ lokasi yang belum diputuskan (di sheet maupun di HP ini) = perlu keputusan; selebihnya hanya informasi
  function lokasiMenunggu(x) { return x.jenis === 'lokasi' && !x.verif && !sudahPutus('verif', x.ref); }
  function polaPerlu(o) { return (o.kejadian || []).some(lokasiMenunggu); }
  function pantPola(p) {
    if (p.error) return '<div class="gps out"><b>' + esc(p.error) + '</b></div>';
    const daftar = (p.daftar || []).filter(diKel);
    if (!daftar.length) return '<p class="sub ok-nilai">✓ Tidak ada pola mencurigakan dalam ' + (p.hari || 7) + ' hari terakhir.</p>';
    const perlu = daftar.filter(polaPerlu), lain = daftar.filter((o) => !polaPerlu(o));
    return '<h3 class="pt-judul">Perlu keputusan ASLI / PALSU (' + perlu.length + ')</h3>' +
      (perlu.length ? '<p class="foot-nilai">' + (p.hari || 7) + ' hari terakhir · urut dari yang paling perlu dicek. Angka kiri = bobot. ' +
        'Ketuk nama, lalu sekali ketuk ASLI / PALSU — langsung tersimpan.</p>' + perlu.map(barisPola).join('')
        : '<p class="sub ok-nilai">✓ Semua ⚠️ lokasi sudah diputuskan.</p>') +
      (lain.length ? '<div class="switch"><button class="link muted-link" data-a="riwayatPola">' + (pantRiwayat ? '▴ Sembunyikan' : '▾ Lihat') +
        ' sudah diputuskan / informasi (' + lain.length + ')</button></div>' + (pantRiwayat ? lain.map(barisPola).join('') : '') : '') +
      '<p class="foot-nilai">Kejadian yang sudah diverifikasi ASLI tidak dihitung. ⚠️ yang tidak diputuskan otomatis ASLI pada hitungan ' +
      '±07.30 sehari sesudahnya. Keputusan ditulis ke kolom VERIFIKASI / CEK FOTO di LOG LAPOR / LOG CEKLOK.</p>';
  }
  function barisPola(o) {
      const k = 'pola|' + (o.nrp || '') + '|' + o.nama;   // nama bisa kembar, NRP tidak
      const ring = Object.keys(o.ringkas || {}).map((j) => (JENIS_POLA[j] || j) + ' ' + o.ringkas[j]).join(' · ');
      const buka = pantBuka[k] ? '<div class="rk-isi"><ul class="cat-nilai">' + (o.kejadian || []).map((x) =>
        '<li><b>' + esc(tglPendek(x.tgl) + (x.jam ? ' ' + x.jam : '')) + '</b> · ' + esc(x.sumber === 'CEKLOK' ? 'Ceklok' : 'CW') + ' · ' + esc(x.ket) +
        tautanPantau(x.peta, 'peta') + tautanPantau(x.foto, 'foto') +
        (x.jenis === 'lokasi' ? tombolPutus('verif', x.ref, ['ASLI', 'PALSU'], x.verif)
          : x.jenis === 'foto' ? tombolPutus('foto', x.ref, pant.cekFoto || Object.keys(LABEL_CEK_FOTO), x.cekFoto, LABEL_CEK_FOTO) : '') + '</li>').join('') + '</ul></div>' : '';
      return '<div class="rk-row' + (pantBuka[k] ? ' buka' : '') + '" data-k="' + esc(k) + '" role="button" tabindex="0" aria-expanded="' + (pantBuka[k] ? 'true' : 'false') + '"><div class="rk-top"><span class="rk-no">' + o.bobot + '</span>' +
        '<div class="rk-nama"><b>' + esc(o.nama) + '</b><small>' + esc(ring) + '</small></div></div>' + buka + '</div>';
  }
  // foto yang belum diisi CEK FOTO, terbaru dulu, dikelompokkan per tanggal (server Pantauan.gs: pant.foto)
  function fotoMenunggu(kel) { return (pant.foto || []).filter((f) => cocokKel(f, kel) && !sudahPutus('foto', f.ref)); }
  function pantFoto(list) {
    const hariFoto = pant.fotoHari || 3, simpanFoto = pant.fotoSimpan || 3;
    if (!list.length) return '<p class="sub ok-nilai">✓ Semua foto ' + hariFoto + ' hari terakhir sudah dicek.</p>';
    let html = '<p class="foot-nilai">' + list.length + ' foto belum dicek · foto disimpan ' + simpanFoto + ' hari lalu terhapus otomatis. Buka foto, lalu sekali ketuk ' +
      'penilaiannya — langsung tersimpan dan hilang dari daftar.</p>', tgl = '';
    list.forEach((f) => {
      if (f.tgl !== tgl) { tgl = f.tgl; html += '<h3 class="pt-judul">' + esc(tglPendek(tgl)) + '</h3>'; }
      html += '<div class="rk-row pt-row"><div class="rk-nama"><b>' + esc(f.nama) + (f.ragu ? ' ⚠️' : '') + '</b><small>' +
        esc(f.tahap + ' · ' + f.jam + (f.sumber === 'CW' ? ' · CW' : '')) + tautanPantau(f.foto, '📷 buka foto') + '</small></div>' +
        tombolPutus('foto', f.ref, pant.cekFoto || Object.keys(LABEL_CEK_FOTO), '', LABEL_CEK_FOTO) + '</div>';
    });
    return html;
  }
  function setujuMenunggu(s, kel) { return (s.menunggu || []).filter((r) => cocokKel(r, kel) && !sudahPutus('setuju', r.ref)); }
  function hpMenunggu(kel) { return (pant.hp || []).filter((h) => cocokKel(h, kel) && !sudahPutus('hp', refHp(h))); }
  // persetujuan cukup diputuskan di HP (tanpa membuka spreadsheet PERSETUJUAN)
  function pantSetuju(s) {
    if (s.error) return '<div class="gps out"><b>' + esc(s.error) + '</b></div>';
    const menunggu = setujuMenunggu(s);
    let isi = '<h3 class="pt-judul">Menunggu keputusan (' + menunggu.length + ')</h3>';
    isi += menunggu.length ? menunggu.map((r) => pantBaris(esc(r.nama),
      [tglPendek(r.tgl), r.jenis === 'CEKLOK' ? 'Ceklok' : 'CW', r.pengajuan, r.ket].filter(Boolean).map(esc).join(' · '),
      r.umur ? r.umur + ' hari' : 'hari ini', r.umur >= 2 ? 'th' : r.umur ? 'far' : 'k', tombolPutus('setuju', r.ref, ['SETUJU', 'TOLAK'], ''))).join('') +
      '<p class="foot-nilai">Sekali ketuk SETUJU / TOLAK langsung tersimpan — tidak perlu membuka spreadsheet. Putuskan setiap hari sebelum 15.00; ' +
      'selama belum SETUJU, dihitung tidak hadir / pulang cepat.</p>'
      : '<p class="sub ok-nilai">✓ Tidak ada pengajuan yang menunggu.</p>';
    const hp = hpMenunggu();
    if (hp.length) {
      isi += '<h3 class="pt-judul">HP baru menunggu izin (' + hp.length + ')</h3>' + hp.map((h) => pantBaris(esc(h.nama),
        esc('NRP ' + h.nrp + ' · dicoba ' + h.dicoba), 'ganti HP?', 'far',
        tombolPutus('hp', refHp(h), ['YA'], '', { YA: '📱 Izinkan HP baru' }))).join('') +
        '<p class="foot-nilai">Izinkan hanya bila anggota memang berganti HP / data browser terhapus. Bila tidak, kemungkinan titip absen.</p>';
    }
    const sering = (s.sering || []).filter(diKel);
    isi += '<h3 class="pt-judul">Sering mengajukan (bulan ini)</h3>';
    isi += sering.length ? sering.map((r) => pantBaris(esc(r.nama),
      'setuju ' + r.setuju + ' · tolak ' + r.tolak + ' · menunggu ' + r.menunggu, r.jumlah + ' kali', r.jumlah >= 5 ? 'th' : 'far')).join('')
      : '<p class="sub">Belum ada yang mengajukan 3 kali atau lebih bulan ini.</p>';
    return isi;
  }
  // angka merah di tombol = yang masih perlu tindakan (yang sudah diputuskan tidak dihitung lagi)
  function angkaPantau(kel) {
    const h = pant.hariIni || {};
    const belum = (x) => (x && !x.error && !x.libur ? (x.baris || []).filter((b) => cocokKel(b, kel) && b.status === 'belum').length : 0);
    return {
      hari: belum(h.ceklok) + belum(h.cw),
      pola: pant.pola && pant.pola.daftar ? pant.pola.daftar.filter((o) => cocokKel(o, kel) && polaPerlu(o)).length : 0,
      foto: fotoMenunggu(kel).length,
      setuju: setujuMenunggu(pant.persetujuan || {}, kel).length + hpMenunggu(kel).length
    };
  }
  function renderPantauan() {
    const v = $('pantauanView');
    const kaki = '<div class="switch"><button class="link muted-link" data-a="muatPantauan">' +
      (pantMuat && pant ? '⟳ memperbarui…' : '⟳ Muat ulang') + '</button> · ' + gantiBtn() + '</div>';
    let isi;
    if (!pant) isi = '<p class="sub">' + (pantMuat ? 'Memuat pantauan…' : 'Ketuk Muat ulang untuk melihat pantauan.') + '</p>';
    else if (pant.error) isi = '<div class="gps out"><b>' + esc(pant.error) + '</b></div>';
    else {
      // Polri / PHL: angka di tombol = total yang perlu tindakan di kelompok itu
      let segKel = '';
      if (pisahKel()) {
        segKel = '<div class="seg">' + ['polri', 'phl'].map((g) => {
          const a = angkaPantau(g), n = a.hari + a.pola + a.foto + a.setuju;
          return '<button data-kel="' + g + '"' + (g === pantKel ? ' class="on"' : '') + '>' + (g === 'phl' ? 'PHL Satpas' : 'Polri') +
            (n ? ' <span class="badge th">' + n + '</span>' : '') + '</button>';
        }).join('') + '</div>';
      }
      const angka = angkaPantau(pantKel);
      // server lama (sebelum Keputusan.gs) tidak mengirim daftar foto: bagian Cek foto disembunyikan
      const bagian = Object.keys(BAGIAN_PANTAU).filter((j) => j !== 'foto' || Array.isArray(pant.foto));
      if (!bagian.includes(pantBagian)) pantBagian = 'hari';
      const seg = '<div class="seg' + (segKel ? ' seg2' : '') + '">' + bagian.map((j) => '<button data-j="' + j + '"' + (j === pantBagian ? ' class="on"' : '') + '>' +
        BAGIAN_PANTAU[j] + (angka[j] ? ' <span class="badge th">' + angka[j] + '</span>' : '') + '</button>').join('') + '</div>';
      isi = segKel + seg + (pantBagian === 'pola' ? pantPola(pant.pola || {}) : pantBagian === 'foto' ? pantFoto(fotoMenunggu())
        : pantBagian === 'setuju' ? pantSetuju(pant.persetujuan || {}) : pantHariIni(pant.hariIni || {})) +
        '<p class="foot-nilai">Hanya terlihat oleh pengawas dan admin' + (pant.lingkup === 'satpas' ? ' · cakupan: anggota Satpas' : '') +
        (pant.hanyaResmi ? ' · hanya anggota yang sudah resmi memakai aplikasi' : '') + ' · diperbarui ' + esc(pant.diperbarui || '') + '</p>';
    }
    v.innerHTML = '<section class="card nilai"><div class="who"><div><b>Pantauan</b><div class="loc">' +
      esc(data.nama || '') + (data.role === 'admin' ? ' · admin' : ' · pengawas') + '</div></div></div>' + isi + kaki + '</section>';
  }
  $('pantauanView').addEventListener('click', (e) => {
    const b = e.target.closest('[data-p],[data-a],[data-j],[data-kel],[data-saring],.rk-row[data-k]');
    if (!b || e.target.closest('a')) return;
    if (b.dataset.p) return kirimPutusan(b.dataset.p, b.dataset.r, b.dataset.v);
    if (b.dataset.a === 'muatPantauan') return muatPantauan();
    if (b.dataset.a === 'keluar') return logout();
    if (b.dataset.a === 'riwayatPola') { pantRiwayat = !pantRiwayat; return renderPantauan(); }
    if (b.dataset.saring) {
      const [bag, k] = b.dataset.saring.split('|');
      pantSaring[bag] = pantSaring[bag] === k ? '' : k;
      return renderPantauan();
    }
    if (b.dataset.kel) { pantKel = b.dataset.kel; store('cw_pantau_kel', pantKel); return renderPantauan(); }
    if (b.dataset.j) { pantBagian = b.dataset.j; return renderPantauan(); }
    if (b.dataset.k) { pantBuka[b.dataset.k] = !pantBuka[b.dataset.k]; return renderPantauan(); }
  });

  async function fetchData(day) {
    return postBaca('data', day ? { day } : null);
  }

  function dirtyCount() { return Object.keys(edits).length + Object.keys(noteEdits).length; }
  function pendingRows() { return data.rows.filter((r) => edits[r.row] === PENDING); }

  // lembar ringkasan sebelum Simpan: tiap perubahan "nama: lama → baru"; mengganti isian yang sudah ada ditandai ⚠️
  function konfirmasiSimpan() {
    const label = (c) => !c ? 'kosong' : c === 'H' ? 'Hadir' : labelOf(c);
    const baris = data.rows.filter((r) => edits[r.row] !== undefined).map((r) => {
      const ganti = !!r.status;
      return '<li class="' + (ganti ? 'ks-ganti' : '') + '"><b>' + esc(r.no) + '. ' + esc(r.petugas) + '</b><br>' + esc(label(r.status)) + ' → <b>' +
        esc(label(edits[r.row])) + '</b>' + (ganti ? ' <span class="badge far">⚠️ mengubah isian</span>' : '') +
        (dariAplikasi(r) ? ' <span class="badge th">sudah lapor di aplikasi</span>' : '') + '</li>';
    });
    const nCat = Object.keys(noteEdits).length;
    const nGanti = data.rows.filter((r) => edits[r.row] !== undefined && r.status).length;
    return new Promise((selesai) => {
      const el = document.createElement('div');
      el.className = 'ios-sheet';
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-modal', 'true');
      el.setAttribute('aria-label', 'Periksa sebelum menyimpan');
      el.innerHTML = '<div class="card ios-card konfirmasi"><h2>Periksa sebelum menyimpan</h2>' +
        '<p class="sub">' + esc(dateLabel()) + ' · ' + baris.length + ' status' + (nCat ? ' · ' + nCat + ' catatan' : '') + '</p>' +
        (nGanti ? '<p class="need-msg">' + nGanti + ' baris mengubah isian yang sudah ada. Pastikan benar.</p>' : '') +
        (baris.length ? '<ol class="ks-list">' + baris.join('') + '</ol>' : '') +
        '<div class="actions"><button class="btn" data-k="batal">Periksa lagi</button><button class="btn primary" data-k="ya">Ya, simpan</button></div></div>';
      document.body.appendChild(el);
      let jawab = false;
      const tutup = ikatTutupOverlay(() => { el.remove(); selesai(jawab); });
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-k]');
        if (e.target !== el && !b) return;
        jawab = !!b && b.dataset.k === 'ya';
        tutup();
      });
    });
  }

  let saving = false;
  async function saveData() {
    if (saving) return;
    const pend = pendingRows();
    if (pend.length) {
      // buka simpul yang dilipat agar baris yang belum lengkap terlihat
      pend.forEach((r) => { delete closed[r.wilayah || '-']; });
      showNeed = true;
      render();
      toast('Ketuk alasan (Sakit / Izin / …) untuk ' + pend.map((r) => r.petugas).join(', '));
      const el = document.querySelector('.person[data-row="' + pend[0].row + '"]');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    // koreksi isian yang dilaporkan anggota sendiri: alasan wajib di catatan
    const tanpaAlasan = data.rows.filter((r) => koreksi[r.row] && edits[r.row] !== undefined && noteOf(r).trim() === savedNote(r).trim());
    if (tanpaAlasan.length) {
      tanpaAlasan.forEach((r) => { delete closed[r.wilayah || '-']; });
      render();
      toast('Tulis alasan koreksi di catatan untuk ' + tanpaAlasan.map((r) => r.petugas).join(', '));
      const el = document.querySelector('.person[data-row="' + tanpaAlasan[0].row + '"] input');
      if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.focus(); }
      return;
    }
    if (!dirtyCount()) return;
    // ringkasan perubahan dulu: operator memeriksa sebelum benar-benar disimpan (cegah salah ketuk Hadir / Tidak)
    const d1 = data;
    if (!(await konfirmasiSimpan()) || data !== d1) return;
    const updates = Object.keys(edits).map((row) => ({ row: Number(row), code: edits[row] }));
    const notes = Object.keys(noteEdits).map((no) => ({ no, note: noteEdits[no] }));
    if (!updates.length && !notes.length) return;
    // sekali ketuk Simpan: perubahan langsung diterapkan ke tampilan dan dikirim di belakang (tanpa memuat ulang
    // seluruh data). Hadir pada ⚠️ Nihil = ⚠️ diputuskan ASLI di server, tandanya hilang dan tidak muncul lagi.
    const d0 = data, kodeLama = {}, catLama = {}, kirimEdits = edits, kirimNotes = noteEdits;
    const kirimKoreksi = Object.assign({}, koreksi);
    d0.rows.forEach((r) => {
      if (kirimEdits[r.row] === undefined) return;
      kodeLama[r.row] = r.status;
      r.status = kirimEdits[r.row];
      const l = r.status === 'H' && (d0.lapor || {})[String(r.no)];
      if (l && l.diperiksa) { l.diperiksaLama = true; l.diperiksa = false; }
    });
    Object.keys(kirimNotes).forEach((no) => { catLama[no] = d0.catatan[no]; d0.catatan[no] = kirimNotes[no]; });
    edits = {}; noteEdits = {}; showNeed = false;
    Object.keys(koreksi).forEach((k) => delete koreksi[k]);
    saving = true;
    $('btnSave').disabled = true;
    render();
    toast('⟳ Menyimpan…');
    let out;
    try {
      if (!sahHp(HP_ID)) await hpSiap;
      // text/plain agar tidak memicu CORS preflight ke Apps Script
      out = await fetchJson(API, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ hp: HP_ID, pin, kode, day: d0.day, updates, notes })
      }, POST_TIMEOUT_MS);
    } catch (err) {
      out = { error: err && err.message ? err.message : 'sinyal putus' };
    } finally {
      saving = false;
      $('btnSave').disabled = false;
    }
    if (out.error) {
      // kembalikan perubahan yang belum ditimpa isian baru agar bisa disimpan ulang
      d0.rows.forEach((r) => {
        if (!(r.row in kodeLama)) return;
        if (d0 === data && edits[r.row] === undefined) edits[r.row] = kirimEdits[r.row];
        r.status = kodeLama[r.row];
        const l = (d0.lapor || {})[String(r.no)];
        if (l && l.diperiksaLama) { l.diperiksa = true; delete l.diperiksaLama; }
      });
      if (d0 === data) Object.assign(koreksi, kirimKoreksi);
      Object.keys(catLama).forEach((no) => {
        if (d0 === data && noteEdits[no] === undefined) noteEdits[no] = kirimNotes[no];
        d0.catatan[no] = catLama[no];
      });
      toast('Gagal menyimpan: ' + out.error + ' — ketuk Simpan lagi');
    } else {
      toast(notes.length && out.notes === undefined ? 'Status tersimpan, tetapi catatan belum — Code.gs perlu diperbarui' : '✓ Laporan tersimpan');
      if (d0.day === d0.today) simpanCache(d0);
      if (out.asli) pantAt = 0;   // ⚠️ jadi ASLI: Pantauan dimuat ulang saat dibuka
      // server menolak mengosongkan H hasil Lapor Selesai: tampilkan lagi isian sebenarnya
      if (out.dijaga) {
        toast(out.dijaga + ' baris tetap Hadir (sudah Lapor Selesai di aplikasi)');
        if (d0 === data && !dirtyCount()) return reload(d0.day);
      }
    }
    if (d0 === data && mode === 'rekap') render();
  }

  let reloadSeq = 0;
  async function reload(day) {
    const seq = ++reloadSeq, pinMuat = pin;
    $('btnReload').disabled = true;
    memuat = true;
    if (data && mode === 'lapor' && !sending) renderLapor(); else if (!data) renderMemuat();
    try {
      const d = await fetchData(day);
      if (seq !== reloadSeq || pinMuat !== pin) return;   // sudah keluar / ganti NRP / ada permintaan lebih baru
      memuat = false;
      if (d.error) {
        if (d.error === 'PIN salah') return showLogin('NRP tidak terdaftar');
        if (/Kode admin/.test(d.error)) {
          // kode salah/terkunci: tetap masuk sebagai anggota tanpa Rekap
          kode = ''; store('cw_kode', ''); mintaAdmin = false;
          toast(d.error);
          return reload(day);
        }
        if (/NRP|plotting/.test(d.error)) return showLogin(d.error);
        throw new Error(d.error);
      }
      const jagaEdit = !!data && data.day === d.day && mode === 'rekap' && dirtyCount() > 0;
      data = d;
      dataTgl = tglLokal();
      if (!day || day === d.today) simpanCache(d);
      if (d.now != null) jamSync = { now: d.now, at: Date.now(), perf: performance.now() };
      if (d.serverMs) aturJam(d.serverMs, d.jamTanda, performance.now());
      // tombol Rekap dihapus: Lapor CW (CW Pagi) dan, untuk anggota Satpas, Ceklok Satpas
      $('mode').hidden = false;
      mode = mode === 'adminMasuk' && d.bisaAdmin && d.role !== 'admin' ? 'adminMasuk'
        : mode === 'pembinaan' && bisaPembinaan(d) ? 'pembinaan'
        : mode === 'pantauan' && bisaPantauan(d) ? 'pantauan'
        : d.pengawas ? 'rekapInt'
        : d.role === 'admin' && ['rekap', 'rekapInt', 'nilai'].includes(mode) ? mode
        : d.role === 'admin' && !d.me && !d.ceklok ? 'rekap'
        : mode === 'nilai' ? 'nilai'
        : d.ceklok && (mode === 'ceklok' || !d.me || hanyaCeklok(d)) ? 'ceklok'
        : 'lapor';
      me = d.me ? String(d.me) : '';
      mintaAdmin = false;
      if (!jagaEdit) {
        edits = {};
        noteEdits = {};
        Object.keys(koreksi).forEach((k) => delete koreksi[k]);
        showNeed = false;
      }
      // data terbaru tiba saat anggota sedang mengetik / ada editan Rekap: tampilan tidak menimpa form aktif
      if (!sedangMengetik() && !jagaEdit) render();
      if (mode === 'rekapInt' && rekapPerluMuat()) muatRekap();
      if (mode === 'pembinaan' && pembPerluMuat()) muatPembinaan();
      if (mode === 'pantauan' && pantPerluMuat()) muatPantauan();
      // siapkan Nilai Saya di latar belakang agar tab itu langsung tampil saat diketuk
      if (!d.pengawas && nilaiPerluMuat()) setTimeout(muatNilai, 1500);
      sesuaikanGps();
    } catch (err) {
      if (seq !== reloadSeq || pinMuat !== pin) return;
      memuat = false;
      toast('Gagal memuat: ' + err.message);
      if (data && mode === 'lapor' && !sending) renderLapor();
      else if (!data) {
        $('laporView').hidden = false;
        $('laporView').innerHTML = '<section class="card"><div class="gps out"><b>Gagal memuat data</b>' +
          esc(!navigator.onLine ? 'Tidak ada sinyal internet. Data dimuat otomatis saat sinyal kembali.' : err.message || 'Periksa sinyal internet lalu coba lagi.') + '</div>' +
          '<div class="actions" style="margin-top:12px"><button class="btn primary" data-a="cobaMuat">⟳ Coba lagi</button>' +
          '<button class="btn" data-a="keluar">Keluar</button></div></section>';
      }
    } finally {
      if (seq === reloadSeq) {
        memuat = false;
        $('btnReload').disabled = false;
      }
    }
  }

  // belum ada data tersimpan: tampilkan tanda memuat, bukan layar kosong
  function renderMemuat() {
    $('laporView').hidden = false;
    $('laporView').innerHTML = '<section class="card"><div class="gps"><b>⟳ Memuat data…</b>' +
      'Mengambil jadwal & titik plotting dari server (biasanya 2–5 detik).</div></section>';
  }

  function statusOf(r) { return edits[r.row] !== undefined ? edits[r.row] : r.status; }
  function savedNote(r) { return data.catatan[String(r.no)] || ''; }
  function noteOf(r) { return noteEdits[r.no] !== undefined ? noteEdits[r.no] : savedNote(r); }
  // H = hadir, T = tidak hadir (kode apa pun selain H), K = belum diisi
  function kind(st) { return !st ? 'K' : st === 'H' ? 'H' : 'T'; }
  function reasons() { return data.codes.filter((c) => c.code !== 'H'); }
  function labelOf(st) {
    if (st === PENDING) return 'Tidak hadir';
    const c = data.codes.find((x) => x.code === st);
    return c ? c.label : st;
  }

  function monthIndex() {
    const i = BULAN.findIndex((b) => b.toLowerCase() === String(data.bulan).toLowerCase());
    return i < 0 ? new Date().getMonth() : i;
  }

  function dateLabel() {
    const dt = new Date(Number(data.tahun), monthIndex(), data.day);
    return HARI[dt.getDay()] + ', ' + data.day + ' ' + BULAN[monthIndex()] + ' ' + data.tahun;
  }

  // dihitung per personil (kolom JML PERS), sama dengan rekap di spreadsheet
  function count(rows) {
    const c = { H: 0, T: 0, K: 0, total: 0, alasan: {} };
    rows.forEach((r) => {
      const st = statusOf(r), k = kind(st);
      c[k] += r.jml;
      c.total += r.jml;
      if (k === 'T') c.alasan[labelOf(st)] = (c.alasan[labelOf(st)] || 0) + r.jml;
    });
    return c;
  }

  function groups() {
    const g = {};
    data.rows.forEach((r) => { (g[r.wilayah || '-'] = g[r.wilayah || '-'] || []).push(r); });
    return g;
  }

  function render() {
    if (mode === 'ceklok' && !data.ceklok) mode = 'lapor';
    if (mode === 'lapor' && hanyaCeklok(data)) mode = 'ceklok';
    if (mode === 'pembinaan' && !bisaPembinaan(data)) mode = data.pengawas || data.role === 'admin' ? 'rekapInt' : 'lapor';
    if (mode === 'pantauan' && !bisaPantauan(data)) mode = data.pengawas || data.role === 'admin' ? 'rekapInt' : 'lapor';
    if (data.pengawas && mode !== 'pembinaan' && mode !== 'pantauan') mode = 'rekapInt';
    if ($('btnModeLapor')) $('btnModeLapor').hidden = hanyaCeklok(data) || !!data.pengawas;
    $('btnModeNilai').hidden = !!data.pengawas;
    const admin = data.role === 'admin';
    $('btnModeRekapInt').hidden = !(data.pengawas || admin);
    $('btnModePembinaan').hidden = !bisaPembinaan(data);
    $('btnModePantauan').hidden = !bisaPantauan(data);
    $('btnModeRekap').hidden = !admin;
    $('btnModeAdminMasuk').hidden = !(data.bisaAdmin && !admin);
    if (!admin && mode === 'rekap') mode = 'lapor';
    if (admin && mode === 'adminMasuk') mode = 'rekap';
    $('app').classList.toggle('lebar', (admin || !!data.pengawas) && (mode === 'rekap' || mode === 'rekapInt' || mode === 'pembinaan' || mode === 'pantauan'));
    [...$('mode').children].forEach((b) => {
      const aktif = b.dataset.m === mode;
      b.classList.toggle('on', aktif);
      if (aktif) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    $('btnModeCeklok').hidden = !data.ceklok;
    $('laporView').hidden = mode !== 'lapor';
    $('rekapView').hidden = mode !== 'rekap';
    $('ceklokView').hidden = mode !== 'ceklok';
    $('nilaiView').hidden = mode !== 'nilai';
    $('rekapIntView').hidden = mode !== 'rekapInt';
    $('pembinaanView').hidden = mode !== 'pembinaan';
    $('pantauanView').hidden = mode !== 'pantauan';
    $('adminMasukView').hidden = mode !== 'adminMasuk';
    if (mode === 'adminMasuk') {
      $('saveBar').hidden = true;
      return renderAdminMasuk();
    }
    if (mode === 'rekapInt') {
      $('saveBar').hidden = true;
      return renderRekapInt();
    }
    if (mode === 'pembinaan') {
      $('saveBar').hidden = true;
      return renderPembinaan();
    }
    if (mode === 'pantauan') {
      $('saveBar').hidden = true;
      return renderPantauan();
    }
    if (mode === 'nilai') {
      $('saveBar').hidden = true;
      return renderNilai();
    }
    if (mode === 'ceklok') {
      $('saveBar').hidden = true;
      if (data.today && data.day !== data.today && navigator.onLine) return reload(data.today);
      return renderCeklok();
    }
    if (mode === 'lapor') {
      $('saveBar').hidden = true;
      // Lapor CW selalu untuk hari ini
      if (data.today && data.day !== data.today) {
        if (navigator.onLine) return reload(data.today);
        $('laporView').innerHTML = '<section class="card"><div class="gps out"><b>Tidak ada sinyal internet</b>' +
          'Data yang sedang dibuka bukan untuk hari ini. Aktifkan internet lalu ketuk Lapor CW lagi.</div>' +
          '<div class="switch" style="margin-top:14px">' + gantiBtn() + '</div></section>';
        return;
      }
      return renderLapor();
    }
    renderRekap();
  }

  function renderRekap() {
    // tanggal
    const sel = $('day');
    sel.innerHTML = '';
    for (let d = 1; d <= data.lastDay; d++) {
      const o = document.createElement('option');
      o.value = d; o.textContent = d + ' ' + BULAN[monthIndex()];
      if (d === data.day) o.selected = true;
      sel.appendChild(o);
    }
    $('prevDay').disabled = data.day <= 1;
    $('nextDay').disabled = data.day >= data.lastDay;
    $('dateLabel').textContent = dateLabel() + ' ▾';

    const c = count(data.rows);
    $('sumH').textContent = c.H;
    $('sumT').textContent = c.T;
    $('sumK').textContent = c.K;
    $('progress').textContent = (c.total - c.K) + '/' + c.total + ' personil terisi';

    renderSimpul();
    renderSaveBar();
    renderWa();
  }

  function renderSimpul() {
    const g = groups();
    const keys = Object.keys(g);
    if (!keys.length) {
      $('simpulList').innerHTML = '<p class="empty">Belum ada data plotting.</p>';
      return;
    }
    $('simpulList').innerHTML = keys.map((w) => {
      const rows = g[w], s = count(rows);
      const pct = (n) => (s.total ? 100 * n / s.total : 0) + '%';
      return '<section class="card simpul' + (closed[w] ? ' closed' : '') + '" data-w="' + esc(w) + '">' +
        '<div class="simpul-head" data-act="toggle" role="button" tabindex="0" aria-expanded="' + (closed[w] ? 'false' : 'true') + '"><h2>' + esc(w) + '</h2>' +
          '<span class="count">' + s.H + ' hadir · ' + s.T + ' tidak' + (s.K ? ' · ' + s.K + ' kosong' : '') + '</span>' +
          '<span class="chev">▾</span></div>' +
        '<div class="bar"><i style="width:' + pct(s.H) + ';background:var(--hadir)"></i>' +
          '<i style="width:' + pct(s.T) + ';background:var(--th)"></i></div>' +
        '<div class="body">' +
          '<div class="simpul-tools"><span class="count">' + s.total + ' personil · ' + rows.length + ' titik</span>' +
            (s.K ? '<button class="link" data-act="allH">✓ Sisanya hadir</button>' : '') + '</div>' +
          rows.map(person).join('') +
        '</div></section>';
    }).join('');
  }

  // baris yang sudah dilaporkan anggota sendiri lewat aplikasi (Lapor Selesai / Tinggalkan Lokasi / tidak hadir, tanpa ⚠️)
  // dikunci di Rekap Admin; mengubahnya lewat "Koreksi" + konfirmasi + catatan alasan wajib. ⚠️ Nihil tetap bisa diketuk.
  const koreksi = {};
  function dariAplikasi(r) {
    const l = (data.lapor || {})[String(r.no)];
    return !!(l && l.st && !l.diperiksa && r.status && (l.st === 'H' ? r.status === 'H' : !!l.tidak));
  }
  function terkunci(r) { return dariAplikasi(r) && !koreksi[r.row]; }
  function person(r) {
    const st = statusOf(r), k = kind(st), note = noteOf(r);
    if (terkunci(r)) {
      return '<div class="person kunci" data-row="' + r.row + '"><div class="line"><div class="info">' +
        '<div class="name">' + esc(r.no) + '. ' + esc(r.petugas) + (r.jml > 1 ? ' · ' + r.jml + ' pers' : '') + '</div>' +
        '<div class="loc">' + esc(r.lokasi) + (r.jam ? ' · ' + esc(r.jam) : '') + '</div>' + laporInfo(r) +
        (note ? '<div class="loc">📝 ' + esc(note) + '</div>' : '') + '</div>' +
        '<div class="kunci-ket"><span class="badge ' + (k === 'H' ? 'ok' : 'th') + '">🔒 ' + esc(k === 'H' ? 'Hadir' : labelOf(st)) + '</span>' +
        '<button class="link muted-link" data-act="koreksi">Koreksi</button></div></div></div>';
    }
    const dirty = edits[r.row] !== undefined || noteEdits[r.no] !== undefined;
    const showNote = k === 'T' || note || openNote[r.no];
    const chips = k === 'T'
      ? (st === PENDING ? '<p class="need-msg">Wajib: ketuk salah satu alasan di bawah ini</p>' : '') +
        '<div class="chips' + (st === PENDING ? ' need' : '') + '">' + reasons().map((c) =>
          '<button data-act="code" data-v="' + esc(c.code) + '"' + (st === c.code ? ' class="on"' : '') + '>' +
          esc(c.label) + '</button>').join('') + '</div>'
      : '';
    return '<div class="person' + (dirty ? ' dirty' : '') + (showNeed && st === PENDING ? ' need' : '') +
      '" data-row="' + r.row + '">' +
      '<div class="line"><div class="info">' +
        '<div class="name">' + esc(r.no) + '. ' + esc(r.petugas) + (r.jml > 1 ? ' · ' + r.jml + ' pers' : '') + '</div>' +
        '<div class="loc">' + esc(r.lokasi) + (r.jam ? ' · ' + esc(r.jam) : '') + '</div>' +
        laporInfo(r) + '</div>' +
        '<div class="seg"><button class="h' + (k === 'H' ? ' on' : '') + '" data-act="H">Hadir</button>' +
        '<button class="t' + (k === 'T' ? ' on' : '') + '" data-act="T">Tidak</button></div></div>' +
      (showNote
        ? '<div class="note">' + chips +
            '<input data-act="note" maxlength="300" value="' + esc(note) + '" placeholder="' +
              (k === 'T' ? 'Catatan / pengganti (opsional)…' : 'Catatan (opsional)…') + '">' +
          '</div>'
        : '<button class="add-note" data-act="addNote">+ catatan</button>') +
    '</div>';
  }

  // keterangan laporan mandiri anggota: { datang, selesai, tidak, st } — tiap tahap {jam, dist, peta, foto}
  // baris saya: laporan yang masih di antrean HP dianggap sudah dilakukan (tanda antre), agar langkah berikutnya bisa lanjut
  function laporOf(r) {
    let l = (data.lapor || {})[String(r.no)];
    if (String(r.no) !== String(me)) return l;
    if (ulangCW && l && l.st) l = undefined;   // uji coba: mulai putaran lapor baru
    const q = antreSaya().filter((x) => x.jenis !== 'ceklok');
    if (!q.length) return l;
    const o = Object.assign({}, l);
    q.forEach((x) => {
      const item = { jam: x.jam, antre: true, dist: null };
      if (x.tahap === 'datang') { if (!o.datang) o.datang = item; }
      else if (x.tahap === 'selesai') { o.selesai = item; o.st = o.st || 'H'; }
      else if (x.tahap === 'tinggal') { item.ket = x.body.jenis + ': ' + x.body.note; o.tinggal = item; o.st = o.st || 'H'; }
      else if (!o.st) { o.tidak = item; o.st = x.body.st; }
    });
    o.antre = q.length;
    return o;
  }
  // masa uji coba: laporan / ceklok yang sudah selesai boleh diulang
  let ulangCW = false, ulangCk = false;
  function ulangBtn() {
    return data && data.bebasWaktu ? '<div class="switch" style="margin-top:14px"><button class="btn" data-a="ulangi">🔁 Ulangi (uji coba)</button></div>' : '';
  }
  function adaAntre() { return !!data && antreSaya().length > 0; }
  function antreHtml() {
    let h = '';
    const qSaya = data ? antreSaya() : [];
    if (qSaya.length) {
      const label = qSaya.length > 1 ? qSaya.length + ' laporan' : 'Laporan';
      h += '<div class="step"><div class="gps out"><b>⏳ ' + label + ' tersimpan di HP, belum terkirim</b>' +
        (mengirimAntre ? 'Sedang mengirim…' : 'Akan terkirim otomatis saat ada sinyal. Jangan hapus data browser.') +
        '<div class="mini"><button data-a="kirimAntre"' + (mengirimAntre ? ' disabled' : '') + '>⟳ Kirim sekarang</button></div></div></div>';
    }
    if (pesanAntre) {
      h += '<div class="step"><div class="gps out"><b>✕ ' + esc(pesanAntre) + '</b>Hubungi admin bila perlu.' +
        '<div class="mini"><button data-a="tutupPesanAntre">Tutup</button></div></div></div>';
    }
    return h;
  }
  function radius() { return data.radius || 100; }
  function cekJarak(t) { return !t || t.dist == null ? ' <span class="badge k">jarak belum dicek</span>' : ''; }
  function tautan(t) {
    const ok = (u) => /^https:\/\//.test(String(u || ''));
    return (ok(t.peta) ? ' · <a href="' + esc(t.peta) + '" target="_blank" rel="noopener noreferrer">peta</a>' : '') +
      (ok(t.foto) ? ' · <a href="' + esc(t.foto) + '" target="_blank" rel="noopener noreferrer">📷</a>' : '');
  }
  function laporInfo(r) {
    const l = laporOf(r);
    if (!l) return '';
    // Nihil (lokasi diragukan) tidak punya l.tidak: jatuh ke tampilan datang/selesai di bawah
    if (l.st && l.st !== 'H' && l.tidak) return '<div class="lapor-info">📍 lapor ' + esc(l.tidak.jam) + '</div>';
    const d = l.datang, s = l.selesai;
    let html = d ? '📍 datang ' + esc(d.jam) + tautan(d) : '';
    if (s) html += (html ? ' · ' : '📍 ') + 'selesai ' + esc(s.jam) + tautan(s) + ' <span class="badge ok">✓ lengkap</span>';
    else if (l.tinggal) html += (html ? ' · ' : '') + '🚨 tinggalkan lokasi ' + esc(l.tinggal.jam) + ' <span class="badge far">tugas/kepentingan mendadak</span>' +
      (l.tinggal.ket ? ' ' + esc(l.tinggal.ket) : '');
    else if (d) html += ' <span class="badge far">⏳ belum Lapor Selesai</span>';
    if (l.diperiksa) html += ' <span class="badge far">⚠️ diragukan (lokasi / laporan tertunda), dicatat Nihil</span>';
    return '<div class="lapor-info">' + html + (s || d ? cekJarak(s || d) : '') + '</div>';
  }
  function fmtJarak(m) { return m < 1000 ? Math.round(m) + ' m' : (m / 1000).toFixed(1).replace('.', ',') + ' km'; }

  function renderSaveBar() {
    const n = dirtyCount();
    $('saveBar').hidden = n === 0;
    const pend = pendingRows().length;
    $('saveInfo').textContent = pend
      ? pend + ' personil belum dipilih alasannya'
      : n + ' perubahan belum disimpan';
  }

  function renderWa() {
    const txt = waText();
    $('waText').value = txt;
    $('btnWa').href = 'https://wa.me/?text=' + encodeURIComponent(txt);
  }

  function waText() {
    const ringkas = $('onlyTH').checked;
    const c = count(data.rows);
    const alasan = Object.keys(c.alasan).map((a) => a + ' ' + c.alasan[a]).join(', ');
    const L = [
      '*LAPORAN PENGATURAN PAGI*',
      '*SATLANTAS POLRESTA BANYUWANGI*',
      dateLabel(),
      '',
      'Hadir : ' + c.H + ' dari ' + c.total + ' personil',
      'Tidak hadir : ' + c.T + (alasan ? ' (' + alasan + ')' : '')
    ];
    if (c.K) L.push('⚪ *Belum lapor : ' + c.K + '*');

    const g = groups();
    Object.keys(g).forEach((w) => {
      const rows = g[w], s = count(rows);
      L.push('', '*' + w.toUpperCase() + '* (' + s.H + '/' + s.total + ' hadir)');
      let tulis = 0;
      rows.forEach((r) => {
        const st = statusOf(r), k = kind(st), note = noteOf(r);
        if (ringkas && k === 'H' && !note) return;
        const l = laporOf(r) || {};
        const separuh = k === 'K' && l.datang;   // Lapor Datang tanpa Lapor Selesai: tidak dihitung
        const mark = separuh ? '⏳' : k === 'H' ? '✅' : k === 'T' ? '❌' : '⚪';
        const ket = k === 'T' ? ' : ' + labelOf(st)
          : separuh ? ' : datang ' + l.datang.jam + ', *belum Lapor Selesai*'
          : k === 'K' ? ' : *belum lapor*' : '';
        const waktu = k === 'H' && l.datang && l.selesai ? ' (' + l.datang.jam + '–' + l.selesai.jam + ')' : '';
        L.push(mark + ' ' + r.no + '. ' + r.petugas + ' – ' + r.lokasi + waktu + ket + (note ? ' _(' + note + ')_' : ''));
        tulis++;
      });
      if (ringkas && !tulis) L.push('✅ Semua hadir');
    });
    return L.join('\n');
  }

  function rowByEl(el) {
    const pe = el.closest('.person');
    return pe && data.rows.find((r) => r.row === Number(pe.dataset.row));
  }

  function setStatus(r, code) {
    if (code === r.status) delete edits[r.row]; else edits[r.row] = code;
  }

  function setNote(r, text) {
    if (text === savedNote(r)) delete noteEdits[r.no]; else noteEdits[r.no] = text;
  }

  $('simpulList').addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el || el.dataset.act === 'note') return;
    const act = el.dataset.act;
    const w = el.closest('.simpul').dataset.w;
    const r = rowByEl(el);
    if (act === 'toggle') closed[w] = !closed[w];
    if (act === 'allH') groups()[w].forEach((x) => { if (!statusOf(x)) setStatus(x, 'H'); });
    // Hadir tidak bolak-balik: ketuk Hadir pada baris yang sudah H tidak mengosongkannya (dulu H dari Lapor Selesai
    // ikut terhapus saat admin "mencentang" ulang). Mengganti H tetap bisa lewat Tidak + alasan.
    if (act === 'H') setStatus(r, 'H');
    // Tidak juga tidak bolak-balik: ketuk Tidak pada baris yang sudah tidak hadir tidak mengosongkannya
    if (act === 'T' && kind(statusOf(r)) !== 'T') setStatus(r, PENDING);
    if (act === 'koreksi') {
      if (!confirm(r.petugas + ' sudah melapor sendiri lewat aplikasi (' + (kind(r.status) === 'H' ? 'Hadir' : labelOf(r.status)) +
        ').\n\nUbah isian ini? Alasan koreksi wajib ditulis di catatan.')) return;
      koreksi[r.row] = true;
      openNote[r.no] = true;
    }
    if (act === 'code') setStatus(r, el.dataset.v);
    if (act === 'addNote') openNote[r.no] = true;
    const y = window.scrollY;
    render();
    window.scrollTo(0, y);
    if (act === 'addNote' || act === 'koreksi') {
      const i = document.querySelector('.person[data-row="' + r.row + '"] input');
      if (i) i.focus();
    }
  });
  $('simpulList').addEventListener('input', (e) => {
    if (e.target.dataset.act !== 'note') return;
    const r = rowByEl(e.target);
    setNote(r, e.target.value);
    e.target.closest('.person').classList.toggle('dirty',
      edits[r.row] !== undefined || noteEdits[r.no] !== undefined);
    renderSaveBar();
    renderWa();
  });

  // ---------- Lapor CW (anggota melapor sendiri) ----------
  function newDraft() {
    return { lat: null, lng: null, acc: null, gpsMsg: '', note: '', tidak: false, alasan: '',
      foto: '', fotoMs: 0, kameraGagal: '', posAt: 0, tinggal: false, jenis: '' };
  }
  // PHL Satpas (PANGKAT "PHL" di sheet Data spreadsheet Satpas) tidak ikut CW Pagi: hanya tab Ceklok Satpas.
  // Anggota Polri Satpas melihat Lapor CW + Ceklok Satpas, anggota lain hanya Lapor CW.
  function hanyaCeklok(d) { return !!(d && d.ceklok && /^PHL$/i.test(String(d.ceklok.pangkat || '').trim())); }
  function myRow() { return me && data.rows.find((r) => String(r.no) === String(me)); }
  // personel pos jaga melapor di baris "Pos 12.04 …": tampilkan nama aslinya (dari ANGGOTA)
  function namaSaya(r) { return data.nama || (r && r.petugas) || (data.ceklok && data.ceklok.nama) || ''; }

  function jarakM(a, b) {
    const R = 6371000, rad = Math.PI / 180;
    const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  // ---------- jam lapor: pakai jam server agar tidak bisa diakali dengan mengubah jam HP ----------
  let jamSync = { now: null, at: 0, perf: 0 };
  // jam server (ms) untuk watermark foto & jam lapor. Selang sejak sinkron = yang terbesar dari performance.now()
  // (tidak ikut berubah bila jam HP diubah, tetapi bisa berhenti saat HP tidur) dan jam HP (dev): jam HP yang
  // dimundurkan maupun HP yang tidur tidak membuat jam lapor lebih awal. tanda = tanda tangan server atas ms (Code.gs
  // periksaJamHp_), disimpan di HP agar laporan tertunda sesudah aplikasi dibuka ulang tetap bisa diperiksa server.
  let jamServer = null;   // {ms, perf, dev, tanda}
  function serverNowMs() {
    return jamServer ? jamServer.ms + Math.max(performance.now() - jamServer.perf, Date.now() - jamServer.dev) : null;
  }
  function aturJam(ms, tanda, perf) {
    jamServer = { ms, perf, dev: Date.now() - (performance.now() - perf), tanda: tanda || '' };
    store('cw_jam', JSON.stringify({ ms, dev: jamServer.dev, tanda: jamServer.tanda }));
    // jam HP sudah dibandingkan dengan server: mulai lagi pencatatan jam terbesar (catatJamMaks)
    if (Math.abs(jamServer.dev - ms) < 5 * 60000) { store(JAM_MAKS, String(Date.now())); store(JAM_MUNDUR, ''); }
  }
  function jamSimpan() { try { const j = JSON.parse(load('cw_jam') || 'null'); return j && j.ms && j.dev ? j : null; } catch (e) { return null; } }
  // jam HP yang lebih awal dari jam terbesar yang pernah dilihat aplikasi (> 2 menit) = jam dimundurkan, diingat sampai
  // sinkron jam server berikutnya (dikirim bersama laporan tertunda)
  const JAM_MAKS = 'cw_jam_maks', JAM_MUNDUR = 'cw_jam_mundur';
  function catatJamMaks() {
    const n = Date.now(), m = Number(load(JAM_MAKS) || 0);
    if (m && n < m - 120000) store(JAM_MUNDUR, '1');
    else if (n > m) store(JAM_MAKS, String(n));
  }
  function infoJam() {
    catatJamMaks();
    const j = jamServer || jamSimpan(), mundur = !!load(JAM_MUNDUR);
    if (!j) return { mundur };
    return { tanda: j.tanda || '', perf: jamServer ? Math.round(performance.now() - jamServer.perf) : null, dev: Math.round(Date.now() - j.dev), mundur };
  }
  setInterval(catatJamMaks, 20000);
  catatJamMaks();
  // jam server lewat permintaan ringan (action=jam), tidak menunggu data lengkap; satu permintaan sekaligus
  let jamJalan = null;
  function sinkronJam() {
    if (!jamJalan) {
      const t0 = performance.now();
      jamJalan = fetchJson(API + '?action=jam', undefined, JAM_TIMEOUT_MS).then((d) => {
        if (!d.serverMs) return;
        // separuh waktu perjalanan ditambahkan; data lengkap yang tiba belakangan tetap menimpa
        const perf = performance.now();
        aturJam(d.serverMs + (perf - t0) / 2, d.jamTanda, perf);
        if (d.now != null) jamSync = { now: d.now + (perf - t0) / 120000, at: Date.now(), perf };
      }).catch(() => {}).finally(() => { jamJalan = null; });
    }
    return jamJalan;
  }
  let lastFase = '';
  function menitSekarang() {
    if (jamSync.now == null) { const d = waktuWib(); return d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60; }
    const selangMs = jamSync.perf ? Math.max(performance.now() - jamSync.perf, Date.now() - jamSync.at) : Math.max(0, Date.now() - jamSync.at);
    const m = jamSync.now + selangMs / 60000;
    return ((m % 1440) + 1440) % 1440;
  }
  // sapaan di atas nama (jam server): pagi < 11.00, siang < 15.00, sore < 18.00, lalu malam
  function salamHtml() {
    const m = menitSekarang();
    return '<p class="salam">Selamat ' + (m < 660 ? 'pagi' : m < 900 ? 'siang' : m < 1080 ? 'sore' : 'malam') + ' 👋</p>';
  }
  function jamTeks(m) { m = Math.floor(m); return String(Math.floor(m / 60)).padStart(2, '0') + '.' + String(m % 60).padStart(2, '0'); }
  function J() { return data.jadwal || { buka: 360, batasDatang: 390, mulaiSelesai: 420, tutup: 435 }; }

  // fase Lapor CW: belumBuka → datang → tunggu → selesai → beres; telat/tutup bila waktunya lewat
  // masa uji coba (data.bebasWaktu): tanpa batas jam, datang → selesai → beres
  const KODE_IZIN_CW = ['LD', 'D', 'S', 'I', 'P', 'C', '-'];   // KODE_TIDAK_DINILAI (Code.gs) + cuti
  function fase(r) {
    const l = laporOf(r) || {}, m = menitSekarang(), j = J();
    if (l.st) return 'beres';
    // kode izin / dinas dari admin di baris milik sendiri (baris pos / piket dipakai bersama: tidak berlaku)
    if (!data.bebasWaktu && !data.piket && !l.datang && KODE_IZIN_CW.includes(String(r.status || '').trim().toUpperCase())) return 'izinAdmin';
    // tinggal: Tinggalkan Lokasi (tugas mendadak), kapan saja setelah Lapor Datang
    if (data.bebasWaktu) return draft.tidak ? 'tidak' : draft.tinggal && l.datang ? 'tinggal' : l.datang ? 'selesai' : 'datang';
    if (m < j.buka) return 'belumBuka';
    if (m > j.tutup) return 'tutup';
    if (draft.tidak) return 'tidak';
    if (draft.tinggal && l.datang) return 'tinggal';
    // lewat batas Lapor Datang tetap bisa lapor sampai tutup, tercatat terlambat (nilai Ketepatan Waktu berkurang)
    if (!l.datang) return 'datang';
    return m < j.mulaiSelesai ? 'tunggu' : 'selesai';
  }

  // masa uji coba (data.bebasWaktu): GPS & radius tidak wajib, lokasi tetap dicatat bila ada
  // titik tanpa koordinat: radius tidak bisa dicek, jadi belum bisa lapor (server juga menolak)
  function okLokasi(r) { return data.bebasWaktu || (draft.lat != null && r.lat != null && jarakM(draft, r) <= radius()); }
  function alasanLokasi(r) {
    return draft.lat == null ? 'Lokasi GPS belum didapat'
      : r.lat == null ? 'Koordinat titik ini belum diisi admin. Hubungi admin.' : 'Anda di luar radius ' + radius() + ' m dari titik';
  }

  function gpsHtml(r) {
    if (draft.lat == null) {
      return draft.gpsMsg && draft.gpsMsg !== CARI_GPS ? '<div class="gps"><b>' + esc(draft.gpsMsg) + '</b></div>'
        : '<div class="gps"><b>📡 Mencari lokasi GPS…</b>Biasanya 2–15 detik, lebih cepat di luar ruangan.</div>';
    }
    const peta = '<a href="https://maps.google.com/?q=' + draft.lat.toFixed(6) + ',' + draft.lng.toFixed(6) + '" target="_blank" rel="noopener noreferrer">lihat peta</a>';
    const akurasi = 'akurasi ±' + Math.round(draft.acc) + ' m · ' + peta;
    if (r.lat == null) {
      return '<div class="gps out"><b>✕ Koordinat titik belum diisi admin' + (data.bebasWaktu ? ' (uji coba: tetap bisa lapor)' : ' — belum bisa lapor') + '</b>' +
        'Jarak ke titik tidak bisa dicek. Hubungi admin agar koordinat titik ini diisi. · ' + akurasi + '</div>';
    }
    const d = jarakM(draft, r);
    return d <= radius()
      ? '<div class="gps ok"><b>✓ Di dalam radius titik</b>' + fmtJarak(d) + ' dari titik (maks ' + radius() + ' m) · ' + akurasi + '</div>'
      : '<div class="gps out"><b>✕ Di luar radius' + (data.bebasWaktu ? ' (uji coba: tetap bisa lapor)' : ' — belum bisa lapor') + '</b>' +
        fmtJarak(d) + ' dari titik ' + esc(r.lokasi) +
        ' (maks ' + radius() + ' m). Mendekatlah ke titik lalu ketuk Ambil ulang lokasi. · ' + akurasi + '</div>';
  }

  function info(judul, teks) { return '<div class="step"><div class="gps"><b>' + judul + '</b>' + teks + '</div></div>'; }

  function renderLapor() {
    const v = $('laporView');
    if (!data.today) {
      v.innerHTML = '<section class="card"><h2 class="t">Lapor belum dibuka</h2>' +
        '<p class="sub">Spreadsheet yang terhubung bukan untuk bulan berjalan. Hubungi admin.</p>' +
        '<div class="switch" style="margin-top:14px">' + gantiBtn() + '</div></section>';
      if (!butuhGps()) hentikanGps();
      return;
    }
    if (data.cwLibur) {
      v.innerHTML = '<section class="card"><h2 class="t">Hari ini libur CW Pagi</h2>' +
        '<p class="sub">' + (data.cwLiburKet ? esc(data.cwLiburKet) + '. Tidak perlu lapor dan tidak dinilai.'
          : 'CW Pagi hanya Senin–Jumat, jadi Sabtu dan Minggu tidak perlu lapor dan tidak dinilai.') +
        (data.ceklok ? ' Absen dinas kantor tetap lewat tab <b>Ceklok Satpas</b>.' : '') + '</p>' +
        '<div class="switch" style="margin-top:14px">' + gantiBtn() + '</div></section>';
      if (!butuhGps()) hentikanGps();
      return;
    }
    const r = myRow();
    if (!r) {
      v.innerHTML = '<section class="card"><h2 class="t">Nama Anda tidak ada di plotting hari ini</h2>' +
        '<p class="sub">' + (data.alasanLapor ? esc(data.alasanLapor) : 'Lapor CW hanya untuk personil yang terjadwal di plotting CW Pagi.') +
        (data.ceklok ? ' Untuk absen dinas kantor, buka tab <b>Ceklok Satpas</b>.' : '') + ' ' + gantiBtn() + '</p></section>';
      if (!butuhGps()) hentikanGps();
      return;
    }
    const l = laporOf(r) || {};
    const f = lastFase = fase(r);
    if (f === 'beres') return renderSelesai(r, l);
    if (f === 'izinAdmin') {
      // izin / dinas yang diisi admin di ABSENSI: Lapor CW dikunci (server lapor_ juga menolak)
      v.innerHTML = '<section class="card done t"><div class="ic">📋</div>' +
        '<h2 class="t">Hari ini tercatat ' + esc(r.status === '-' ? 'tidak bertugas CW' : labelOf(r.status)) + '</h2>' +
        '<p class="sub">' + esc(namaSaya(r)) + ' · ' + esc(r.lokasi) + '<br>' + dateLabel() + '</p>' +
        '<p class="sub">Diisi admin di ABSENSI. Lapor CW hari ini tidak perlu; bila keliru, hubungi admin.</p>' +
        '<div class="switch" style="margin-top:14px">' + gantiBtn() + '</div></section>';
      if (!butuhGps()) hentikanGps();
      return;
    }
    const j = J(), m = menitSekarang();
    const jadwalTeks = 'Lapor Datang ' + jamTeks(j.buka) + '–' + jamTeks(j.batasDatang) + ' (lewat itu tercatat terlambat, paling lambat ' + jamTeks(j.tutup) + ')' +
      ', Lapor Selesai ' + jamTeks(j.mulaiSelesai) + '–' + jamTeks(j.tutup) + ', dalam radius ' + radius() + ' m dari titik.';
    const tidakLink = '<div class="switch"><button class="link muted-link" data-a="modeTidak">Tidak bisa hadir hari ini?</button></div>';
    const tinggalLink = '<div class="switch"><button class="btn tinggal" data-a="modeTinggal">🚨 Ada Tugas/Kepentingan? Tinggalkan Lokasi</button></div>';
    const gpsStep = '<div class="step"><h3>Lokasi <small>otomatis</small></h3><div id="gpsBox">' + gpsHtml(r) + luarHtml() + '</div>' +
      '<div class="mini"><button data-a="gps">⟳ Ambil ulang lokasi</button></div></div>';
    const noteStep = '<div class="step"><h3>Catatan <small>opsional</small></h3>' +
      '<input class="note-in" id="laporNote" maxlength="300" placeholder="' +
      (draft.tidak ? 'Mis. digantikan oleh …' : 'Mis. arus padat, ada kecelakaan kecil …') + '" value="' + esc(draft.note) + '"></div>';
    const fotoStep = '<div class="step"><h3>Foto <small>wajib, langsung dari kamera</small></h3><div id="fotoBox">' + fotoHtml() + '</div></div>';
    const tombol = (aksi, label) => '<button class="btn big h" id="btnKirim" data-a="' + aksi + '"' +
      (sending || !okLokasi(r) || !okFoto() ? ' disabled' : '') + '>' + (sending ? 'Mengirim…' : label) + '</button>';

    let body = '';
    if (f === 'belumBuka') body = info('⏰ Lapor dibuka pukul ' + jamTeks(j.buka), jadwalTeks);
    else if (f === 'tutup') {
      body = info('Waktu lapor sudah berakhir (' + jamTeks(j.tutup) + ')', l.datang
        ? 'Anda Lapor Datang pukul ' + esc(l.datang.jam) + ' tetapi tidak Lapor Selesai.'
        : 'Hari ini Anda belum lapor. Hubungi admin bila ada kendala.');
    } else if (f === 'tunggu') {
      body = info(l.datang.antre ? '⏳ Lapor Datang pukul ' + esc(l.datang.jam) + ' (belum terkirim)' : '✓ Lapor Datang tercatat pukul ' + esc(l.datang.jam),
        'Tetap di lokasi. Lapor Selesai dibuka pukul ' + jamTeks(j.mulaiSelesai) + ' (' + Math.max(1, Math.ceil(j.mulaiSelesai - m)) +
        ' menit lagi). Tanpa Lapor Selesai di lokasi, kehadiran tidak dihitung.') + gpsStep + tinggalLink;
    } else if (f === 'datang') {
      const telat = data.bebasWaktu ? 0 : Math.floor(m - j.batasDatang);
      body = info(telat > 0 ? '⚠️ Lapor Datang – terlambat ' + telat + ' menit' : 'Langkah 1 dari 2: Lapor Datang', data.bebasWaktu ? 'Lapor Selesai sesudahnya di titik yang sama.'
        : telat > 0 ? 'Batas pukul ' + jamTeks(j.batasDatang) + ' sudah lewat. Masih bisa lapor sampai ' + jamTeks(j.tutup) +
          ', tercatat <b>terlambat</b> dan nilai Ketepatan Waktu berkurang. Lapor Selesai sesudahnya di titik yang sama (paling lambat ' + jamTeks(j.tutup) + ').'
        : 'Batas pukul ' + jamTeks(j.batasDatang) + '. Lapor Selesai pukul ' +
        jamTeks(j.mulaiSelesai) + '–' + jamTeks(j.tutup) + ' di titik yang sama.') +
        gpsStep + fotoStep + noteStep + tombol('kirimDatang', '📍 Lapor Datang') + tidakLink;
    } else if (f === 'selesai') {
      body = info('Langkah 2 dari 2: Lapor Selesai', 'Datang ' + (l.datang.antre ? 'pukul ' + esc(l.datang.jam) + ' (belum terkirim)' : 'tercatat pukul ' + esc(l.datang.jam)) + '.' +
        (data.bebasWaktu ? '' : ' Batas Lapor Selesai pukul ' + jamTeks(j.tutup) + '.')) +
        gpsStep + fotoStep + noteStep + tombol('kirimSelesai', '✓ Lapor Selesai') + tinggalLink;
    } else if (f === 'tinggal') {
      const jenisList = data.tugasMendadak || JENIS_TUGAS;
      body = info('🚨 Tinggalkan Lokasi – Tugas/Kepentingan Mendadak', 'Datang ' + (l.datang.antre ? 'pukul ' + esc(l.datang.jam) + ' (belum terkirim)' : 'tercatat pukul ' + esc(l.datang.jam)) +
          '. Kehadiran hari ini tetap tercatat (H). Setelah dikirim, Lapor Selesai tidak diperlukan.') +
        '<div class="step"><h3>Jenis tugas / kepentingan <small>wajib</small></h3><div class="chips">' + jenisList.map((j) =>
          '<button data-a="jenis" data-v="' + esc(j) + '"' + (draft.jenis === j ? ' class="on"' : '') + '>' + esc(j) + '</button>').join('') +
        '</div></div>' +
        '<div class="step"><h3>Keterangan singkat <small>wajib</small></h3>' +
        '<input class="note-in" id="laporNote" maxlength="300" placeholder="Mis. laka di Jl. A. Yani depan pasar, perintah Kanit" value="' +
          esc(draft.note) + '"></div>' +
        '<button class="btn big w" data-a="kirimTinggal"' + (sending ? ' disabled' : '') + '>' +
          (sending ? 'Mengirim…' : '🚨 Kirim: Tinggalkan Lokasi') + '</button>' +
        '<div class="switch"><button class="link muted-link" data-a="modeHadir">← Kembali</button></div>';
    } else if (f === 'tidak') {
      body = '<div class="step"><h3>Alasan tidak hadir</h3><div class="chips">' + reasons().map((c) =>
          '<button data-a="alasan" data-v="' + esc(c.code) + '"' + (draft.alasan === c.code ? ' class="on"' : '') + '>' + esc(c.label) + '</button>').join('') +
        '</div></div>' + noteStep +
        '<button class="btn big t" data-a="kirimTidak"' + (sending ? ' disabled' : '') + '>' + (sending ? 'Mengirim…' : 'Kirim: Tidak Hadir') + '</button>' +
        '<div class="switch"><button class="link muted-link" data-a="modeHadir">← Kembali</button></div>';
    }

    v.innerHTML =
      '<section class="card">' +
        '<div class="who"><div>' + salamHtml() + '<b>' + esc(namaSaya(r)) + '</b><div class="loc">' + esc(r.lokasi) + ' · ' + esc(r.wilayah) + (data.piket ? '<br>' + esc(data.piket) : '') + '</div></div>' +
          gantiBtn() + '</div>' +
        '<p class="sub" style="margin:8px 0 0">' + dateLabel() + ' · pukul ' + jamTeks(m) +
          (memuat ? ' · <span class="muted">⟳ memperbarui…</span>' : '') + '</p>' +
        antreHtml() + body +
      '</section>';
    if (!butuhGps()) hentikanGps();
  }

  function renderSelesai(r, l) {
    if (!butuhGps()) hentikanGps();
    // Lapor Selesai Nihil karena ⚠️ yang sudah diputuskan ASLI (tidak lagi diperiksa) = hadir; server lama masih mengirim st N
    const hadir = l.st === 'H' || (l.st === 'N' && !!l.selesai && !l.diperiksa && !l.tidak);
    const note = savedNote(r);
    const d = l.datang, s = l.selesai || l.tinggal, t = l.tidak;
    if (l.antre) {
      // laporan terakhir masih di HP (sinyal putus): belum tercatat di server
      $('laporView').innerHTML =
        '<section class="card done w">' +
          '<div class="ic">⏳</div>' +
          '<h2 class="t">Laporan belum terkirim</h2>' +
          '<p class="sub">' + esc(namaSaya(r)) + ' · ' + esc(r.lokasi) + '<br>' + dateLabel() + '</p>' +
          (t ? '<p class="sub">Tidak hadir (' + esc(labelOf(l.st)) + ') pukul ' + esc(t.jam) + '</p>'
            : '<p class="sub">Datang ' + (d ? esc(d.jam) : '–') + ' · ' + (l.tinggal ? 'Meninggalkan lokasi ' : 'Selesai ') + (s ? esc(s.jam) : '–') + '</p>') +
          antreHtml() +
          ulangBtn() + '<div class="switch" style="margin-top:14px">' + gantiBtn() + '</div>' +
        '</section>';
      return;
    }
    if (l.tinggal && !l.diperiksa) {
      // meninggalkan lokasi karena tugas mendadak: tetap hadir, poin hari ini netral
      $('laporView').innerHTML =
        '<section class="card done w">' +
          '<div class="ic">🚨</div>' +
          '<h2 class="t">Meninggalkan lokasi – tugas/kepentingan mendadak</h2>' +
          '<p class="sub">' + esc(namaSaya(r)) + ' · ' + esc(r.lokasi) + '<br>' + dateLabel() + '</p>' +
          '<p class="sub">Datang ' + (d ? esc(d.jam) : '–') + ' · Meninggalkan lokasi ' + esc(l.tinggal.jam) + '</p>' +
          (l.tinggal.ket ? '<p class="sub">' + esc(l.tinggal.ket) + '</p>' : '') +
          '<span class="badge ok">✓ laporan tercatat</span>' + '<p class="sub" style="margin-top:8px"><span class="badge far">⏳ menunggu verifikasi sistem</span></p>' +
          antreHtml() +
          ulangBtn() + '<div class="switch" style="margin-top:14px">' + gantiBtn() + '</div>' +
        '</section>';
      return;
    }
    if (l.diperiksa && s) {
      // lokasi dicurigai (fake GPS): server mencatat Nihil sampai admin memeriksa
      $('laporView').innerHTML =
        '<section class="card done w">' +
          '<div class="ic">!</div>' +
          '<h2 class="t">Laporan diterima, menunggu verifikasi sistem</h2>' +
          '<p class="sub">' + esc(namaSaya(r)) + ' · ' + esc(r.lokasi) + '<br>' + dateLabel() + '</p>' +
          '<p class="sub">Datang ' + (d ? esc(d.jam) : '–') + ' · ' + (l.tinggal ? 'Meninggalkan lokasi ' : 'Selesai ') + esc(s.jam) + '</p>' +
          '<span class="badge far">⚠️ perlu dicek admin (lokasi / laporan tertunda)</span>' +
          '<p class="sub" style="margin-top:8px">Kehadiran belum dihitung. Bila Anda memang di titik, hubungi admin.</p>' +
          antreHtml() +
          ulangBtn() + '<div class="switch" style="margin-top:14px">' + gantiBtn() + '</div>' +
        '</section>';
      return;
    }
    $('laporView').innerHTML =
      '<section class="card done' + (hadir ? '' : ' t') + '">' +
        '<div class="ic">' + (hadir ? '✓' : '✕') + '</div>' +
        '<h2 class="t">' + (hadir ? 'Kehadiran tercatat' : 'Laporan tidak hadir terkirim') + '</h2>' +
        '<p class="sub">' + esc(namaSaya(r)) + ' · ' + esc(r.lokasi) + '<br>' + dateLabel() + '</p>' +
        (hadir
          ? '<p class="sub">Datang ' + (d ? esc(d.jam) : '–') + ' · Selesai ' + (s ? esc(s.jam) : '–') + '</p>' +
            '<span class="badge ok">✓ lengkap</span>' + cekJarak(s)
          : '<p class="sub">pukul ' + esc(t ? t.jam : '') + '</p><span class="badge th">' + esc(labelOf(l.st)) + '</span>' + '<p class="sub" style="margin-top:8px"><span class="badge far">⏳ menunggu verifikasi sistem</span></p>') +
        (note ? '<p class="sub" style="margin-top:8px">📝 ' + esc(note) + '</p>' : '') +
        antreHtml() +
        ulangBtn() + '<div class="switch" style="margin-top:14px">' + gantiBtn() + '</div>' +
      '</section>';
  }

  // perbarui kotak lokasi & tombol kirim tanpa menggambar ulang form (isian catatan tidak hilang)
  function updateGps() {
    if (!data || mode !== 'lapor') return;   // GPS bisa selesai sebelum data dari server tiba
    // langkah tanpa kotak lokasi (Tinggalkan Lokasi, Tidak Hadir, selesai): jangan gambar ulang seluruh form —
    // GPS dipantau terus (watchPosition, tiap ±1 detik), dan menggambar ulang menutup keyboard saat mengetik keterangan
    if (!myRow() || !$('gpsBox')) return;
    const r = myRow();
    $('gpsBox').innerHTML = gpsHtml(r) + luarHtml();
    if ($('btnKirim')) $('btnKirim').disabled = sending || !okLokasi(r) || !okFoto();
  }

  // ---------- Foto langsung dari kamera (bukan galeri), watermark nama petugas & jam server ----------
  const FOTO_MAKS_MENIT = 9;   // server menolak foto > 10 menit; beri sedikit kelonggaran
  // masa uji coba: bila kamera tidak bisa dibuka, tetap boleh lapor tanpa foto
  function okFoto() { return !!draft.foto || (data.bebasWaktu && !!draft.kameraGagal); }
  // petunjuk isi foto: Datang = petugas di titik, Selesai = kondisi arus terakhir
  function petunjukFoto() {
    if (mode === 'ceklok') {
      return ckFase() === 'pulang' ? 'Foto Ceklok Pulang: tampilkan Anda di kantor Satpas.' : 'Foto Ceklok Masuk: tampilkan Anda di kantor Satpas.';
    }
    return fase(myRow()) === 'datang'
      ? 'Foto Lapor Datang: tampilkan Anda sedang berada di titik pengaturan.'
      : 'Foto Lapor Selesai: wajah Anda dengan kondisi arus lalu lintas terakhir di titik sebagai latar.';
  }
  // pengingat di layar kamera: foto dinilai atasan (kolom CEK FOTO) dan ikut unsur Kejujuran Lokasi & Foto
  function cekFotoHtml() {
    const wajah = true;   // semua foto (termasuk Lapor Selesai) wajib menampilkan wajah pelapor
    const baris = [];
    if (wajah) baris.push('😀 Wajah terlihat jelas');
    baris.push('📍 Ambil langsung di lokasi, jangan memotret layar HP / foto lain');
    return '<ul class="cek-foto">' + baris.map((b) => '<li>' + b + '</li>').join('') + '</ul>';
  }
  function fotoHtml() {
    if (draft.foto) {
      return '<div class="foto-ok"><img src="' + draft.foto + '" alt="Foto lapor"></div>' +
        '<div class="mini"><button data-a="kamera">📷 Ulangi foto</button></div>';
    }
    return '<p class="foto-tip">' + esc(petunjukFoto()) + '</p>' + (draft.kameraGagal
      ? '<div class="gps out"><b>Kamera tidak bisa dibuka</b>' + esc(draft.kameraGagal) +
        (data.bebasWaktu ? '<br><small>Uji coba: tetap bisa lapor tanpa foto.</small>' : '') + '</div>'
      : '') +
      '<button class="btn cam" data-a="kamera">📷 Buka kamera</button>';
  }
  function updateFoto() {
    if (data && mode === 'ceklok') {
      if ($('ckFotoBox')) $('ckFotoBox').innerHTML = fotoHtml();
      if ($('ckKirim')) $('ckKirim').disabled = sending || !okLokasiCk() || !okFoto();
      return;
    }
    if (!data || mode !== 'lapor') return;
    const r = myRow();
    if (!r || !$('fotoBox')) return;
    $('fotoBox').innerHTML = fotoHtml();
    if ($('btnKirim')) $('btnKirim').disabled = sending || !okLokasi(r) || !okFoto();
  }

  function zonaTeks(tz) { return { 'Asia/Jakarta': 'WIB', 'Asia/Makassar': 'WITA', 'Asia/Jayapura': 'WIT' }[tz] || tz; }
  function watermark(ms) {
    const r = myRow(), tz = data.tz || 'Asia/Jakarta', d = new Date(ms);
    const nama = mode === 'ceklok' && data.ceklok ? data.ceklok.nama : namaSaya(r);
    const tgl = new Intl.DateTimeFormat('id-ID', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(d);
    const jam = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(d);
    // cukup nama petugas dan tanggal (jam server); lokasi & koordinat tetap tercatat di LOG LAPOR
    return [mode === 'ceklok' ? nama + ' · Ceklok Satpas' : nama, tgl + ' · ' + jam + ' ' + zonaTeks(tz)];
  }

  // hanya kamera depan ('user'): foto wajib menampilkan wajah pelapor, kamera belakang tidak bisa dipilih.
  // Coba 'exact' dulu; webcam laptop yang tidak melaporkan arah ditolak 'exact', jadi ulangi dengan 'ideal'.
  async function mintaKamera() {
    const ukuran = { width: { ideal: 1280 }, height: { ideal: 960 } };
    try {
      return await navigator.mediaDevices.getUserMedia({ video: Object.assign({ facingMode: { exact: 'user' } }, ukuran), audio: false });
    } catch (err) {
      if (err.name !== 'OverconstrainedError' && err.name !== 'NotFoundError') throw err;
      const s = await navigator.mediaDevices.getUserMedia({ video: Object.assign({ facingMode: { ideal: 'user' } }, ukuran), audio: false });
      // HP yang ternyata memberi kamera belakang: tolak
      const t = s.getVideoTracks()[0], arah = t && t.getSettings && t.getSettings().facingMode;
      if (arah === 'environment') {
        s.getTracks().forEach((x) => x.stop());
        const e = new Error('Kamera depan tidak ditemukan'); e.name = 'KameraDepanTidakAda'; throw e;
      }
      return s;
    }
  }

  let kameraAktif = false;
  let tutupKamera = null;
  async function bukaKamera() {
    if (kameraAktif) return;
    kameraAktif = true;
    try {
      if (serverNowMs() == null) {
        toast('Mengambil jam server…');
        await sinkronJam();
        if (serverNowMs() == null) { kameraAktif = false; return toast('Jam server belum didapat. Periksa sinyal internet lalu ketuk Ambil foto lagi.'); }
      }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        kameraAktif = false;
        draft.kameraGagal = 'HP/browser tidak mendukung kamera';
        return updateFoto();
      }
      let stream;
      try {
        stream = await mintaKamera();
      } catch (err) {
        kameraAktif = false;
        draft.kameraGagal = err.name === 'NotAllowedError'
          ? 'Izin kamera ditolak — izinkan akses kamera untuk situs ini, lalu coba lagi'
          : err.name === 'KameraDepanTidakAda' ? 'Kamera depan tidak ditemukan — foto harus memakai kamera depan'
          : 'Kamera tidak bisa dibuka (' + err.name + ')';
        return updateFoto();
      }
      if (document.hidden || !data || $('app').hidden) {
        stream.getTracks().forEach((t) => t.stop());
        kameraAktif = false;
        return;
      }
      draft.kameraGagal = '';
      const el = document.createElement('div');
      el.className = 'kamera';
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-modal', 'true');
      el.setAttribute('aria-label', 'Kamera foto laporan');
      el.innerHTML = '<div class="kamera-tip">' + esc(petunjukFoto()) + '<div class="cek-isi"></div></div>' +
        '<video playsinline autoplay muted></video><div class="siapkan">Menyiapkan kamera…</div><div class="wm"></div>' +
        '<div class="kamera-bar"><button type="button" class="btn" data-k="batal">Batal</button>' +
        '<button type="button" class="btn h" data-k="jepret">📷 Ambil Foto</button></div>';
      document.body.appendChild(el);
      const video = el.querySelector('video');
      // Kamera (terutama depan) di HP sering mulai dengan resolusi/arah sementara lalu menyesuaikan 1–3 kali
      // (ukuran berganti mendatar ↔ tegak). Pratinjau baru ditampilkan setelah ukurannya stabil ±0,5 detik,
      // agar tidak terlihat berputar-putar; tombol Ambil Foto menunggu sampai siap.
      let tungguStabil = null;
      const tandaiSiap = () => { tungguStabil = null; if (video.videoWidth) el.classList.add('siap'); };
      const belumStabil = () => {
        el.classList.remove('siap');
        clearTimeout(tungguStabil);
        tungguStabil = setTimeout(tandaiSiap, 500);
      };
      video.addEventListener('loadedmetadata', belumStabil);
      video.addEventListener('loadeddata', belumStabil);
      video.addEventListener('playing', belumStabil);
      video.addEventListener('resize', belumStabil);
      const cekCadangan = setInterval(() => {
        if (video.videoWidth && !el.classList.contains('siap') && !tungguStabil) tandaiSiap();
      }, 600);
      const pasang = () => {
        el.classList.remove('siap');
        video.srcObject = stream;
        video.play().catch(() => {});
        el.classList.add('depan');
        el.querySelector('.cek-isi').innerHTML = cekFotoHtml();
      };
      // aplikasi terpasang (layar penuh): kunci tegak selama kamera terbuka agar layar tidak ikut berputar saat HP dimiringkan
      try { screen.orientation.lock('portrait').catch(() => {}); } catch (e) { /* tidak didukung */ }
      pasang();
      const tulis = () => {
        const ms = serverNowMs();
        if (ms != null && data) el.querySelector('.wm').innerHTML = watermark(ms).map(esc).join('<br>');
      };
      tulis();
      const timer = setInterval(tulis, 500);
      const track = stream.getVideoTracks()[0];
      const tutup = ikatTutupOverlay(() => {
        kameraAktif = false;
        tutupKamera = null;
        document.removeEventListener('visibilitychange', onHide);
        if (track) track.onended = null;
        clearInterval(timer); clearInterval(cekCadangan); clearTimeout(tungguStabil);
        stream.getTracks().forEach((t) => t.stop());
        el.remove();
        try { screen.orientation.unlock(); } catch (e) { /* tidak didukung */ }
      });
      tutupKamera = tutup;
      if (track) track.onended = () => { tutup(); toast('Kamera terputus, buka kamera lagi'); };
      const onHide = () => { if (document.hidden) tutup(); };
      document.addEventListener('visibilitychange', onHide);
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-k]');
        if (!b) return;
        if (b.dataset.k === 'batal') return tutup();
        if (!video.videoWidth || !el.classList.contains('siap')) return toast('Kamera belum siap, tunggu sebentar');
        const ms = serverNowMs();
        const hasil = jepret(video, watermark(ms));
        if (!hasil || hasil.indexOf('data:image/') !== 0) return toast('Gagal menangkap foto, coba ketuk Ambil Foto lagi');
        draft.foto = hasil;
        draft.fotoMs = Math.round(ms);
        tutup();
        updateFoto();
      });
    } catch (err) {
      kameraAktif = false;
      throw err;
    }
  }

  // gambar frame kamera + pita watermark di bawah, dikecilkan (maks 1280 px). WebP mutu FOTO_WEBP_MUTU ±40–60% lebih kecil
  // dari JPEG 0,72 dengan watermark tetap tajam (foto disimpan 30 hari di Drive). Browser yang belum bisa membuat WebP
  // (Safari / iPhone lama) mengembalikan PNG dari toDataURL: dipakai JPEG seperti sebelumnya.
  const FOTO_WEBP_MUTU = 0.6;
  function jepret(video, lines) {
    const s = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight));
    const w = Math.round(video.videoWidth * s), h = Math.round(video.videoHeight * s);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.drawImage(video, 0, 0, w, h);
    const fs = Math.max(13, Math.round(w / 42)), pad = Math.round(fs * 0.6), lh = Math.round(fs * 1.35);
    const tinggi = pad * 2 + lh * lines.length;
    g.fillStyle = 'rgba(0, 0, 0, .62)';
    g.fillRect(0, h - tinggi, w, tinggi);
    g.fillStyle = '#fff';
    g.textBaseline = 'top';
    lines.forEach((t, i) => {
      g.font = (i === 0 ? 'bold ' : '') + fs + 'px sans-serif';
      g.fillText(t, pad, h - tinggi + pad + i * lh, w - pad * 2);
    });
    const webp = c.toDataURL('image/webp', FOTO_WEBP_MUTU);
    return webp.indexOf('data:image/webp') === 0 ? webp : c.toDataURL('image/jpeg', 0.72);
  }

  // ---------- GPS: dipantau terus (watchPosition), bukan diminta ulang dari nol ----------
  // Posisi pertama boleh dari cache HP (≤ 30 detik) agar kotak lokasi langsung terisi,
  // lalu makin akurat dengan sendirinya. Saat kirim dipakai posisi pantauan terbaru (≤ 15 detik).
  const GPS_SEGAR_MS = 15000;
  let pantauGps = null;
  let terakhirOk = null;   // status radius terakhir, agar peringatan "di luar radius" tidak berulang

  // ---------- pola GPS untuk deteksi lokasi palsu (dinilai server: cekPolaGps_ di Code.gs) ----------
  // Aplikasi pemalsu lokasi modern mengacak (jitter) koordinat beberapa meter, jadi cek koordinat identik tidak cukup.
  // Dikirim ringkasan sampel 2 menit terakhir: ketelitian yang tidak pernah berubah, ketinggian (altitude) yang tidak
  // ada, koordinat bergeser > 3 m/dtk padahal kecepatan GPS 0 / kosong, lompatan mustahil, dan waktu fix vs jam HP.
  const SAMPEL_MS = 120000;
  let sampelGps = [];
  function catatSampel(pos) {
    const c = pos.coords, t = performance.now();
    const akhir = sampelGps[sampelGps.length - 1];
    if (akhir && pos.timestamp && akhir.ts === pos.timestamp) return;   // posisi yang sama dikirim ulang (cache HP)
    // posisi lama dari cache HP (maximumAge, mis. lokasi rumah sebelum GPS terkunci) bukan sampel saat ini: tanpa ini
    // perpindahan cache → GPS terbaca sebagai "lompatan mustahil" (kasus 28/10, ⚠️ palsu pada Lapor Datang)
    if (pos.timestamp && Date.now() - pos.timestamp > 5000) return;
    sampelGps = sampelGps.filter((s) => t - s.t <= SAMPEL_MS).slice(-119).concat([{ t, ts: pos.timestamp || 0,
      lat: c.latitude, lng: c.longitude, acc: c.accuracy, alt: c.altitude, spd: c.speed, umur: Date.now() - (pos.timestamp || Date.now()) }]);
  }
  function infoGps() {
    const t = performance.now(), s = sampelGps.filter((x) => t - x.t <= SAMPEL_MS);
    if (!s.length) return null;
    let lompat = 0, pasang = 0, diamGeser = 0;
    for (let i = 1; i < s.length; i++) {
      // selang dari waktu fix GPS (bukan waktu diterima aplikasi, yang bisa berdempet saat GPS baru terkunci)
      const a = s[i - 1], b = s[i], dt = (a.ts && b.ts ? b.ts - a.ts : b.t - a.t) / 1000;
      if (dt < 0.5) continue;
      const d = jarakM(a, b);
      pasang++;
      if (a.acc <= 30 && b.acc <= 30 && d > 2 * (a.acc + b.acc)) lompat = Math.max(lompat, d / dt);
      if (!(b.spd > 0.5) && d / dt > 3 && b.acc <= 15) diamGeser++;
    }
    const akhir = s[s.length - 1];
    return { n: s.length, accBeda: new Set(s.map((x) => Math.round(x.acc * 10))).size, adaAlt: s.some((x) => x.alt != null),
      lompat: Math.round(lompat), pasang, diamGeser, umur: Math.round(akhir.umur / 1000) };
  }

  function terimaPosisi(pos) {
    catatSampel(pos);
    draft.lat = pos.coords.latitude; draft.lng = pos.coords.longitude; draft.acc = pos.coords.accuracy;
    draft.posAt = pos.timestamp || Date.now();
    draft.gpsMsg = '';
    pantauLuar();
    if (data && mode === 'ceklok') return updateCkGps();
    if (!data || mode !== 'lapor') return;
    updateGps();
    const r = myRow();
    if (!r) return;
    const ok = okLokasi(r);
    if (!ok && terakhirOk !== false && ['datang', 'tunggu', 'selesai'].includes(fase(r))) {
      toast(r.lat == null ? alasanLokasi(r) : fase(r) === 'tunggu'
        ? 'Anda di luar radius ' + radius() + ' m! Kembali ke titik sebelum Lapor Selesai.'
        : 'Anda di luar radius ' + radius() + ' m dari titik. Laporan belum bisa dikirim.');
    }
    terakhirOk = ok;
  }

  function gagalPosisi(err) {
    if (err.code === 1) {   // izin ditolak: berhenti memantau
      draft.lat = null;
      draft.gpsMsg = 'Izin lokasi ditolak — izinkan akses lokasi untuk situs ini';
      hentikanGps();
    } else if (draft.lat == null) {
      draft.gpsMsg = 'Lokasi belum didapat, pastikan GPS aktif lalu ketuk Ambil ulang lokasi';
    }
    segarkanGps();
  }
  function segarkanGps() { if (mode === 'ceklok') updateCkGps(); else if (mode === 'lapor') updateGps(); }

  function hentikanGps() {
    if (pantauGps != null && navigator.geolocation) navigator.geolocation.clearWatch(pantauGps);
    pantauGps = null;
  }

  // ---------- di luar radius SETELAH Lapor Datang / Ceklok Masuk (server LuarRadius.gs) ----------
  // Tanda merah terus-menerus > 5 menit selama aplikasi terbuka = 1 kejadian, dikirim ke server (disimpan di HP dulu).
  // Kembali ke dalam radius, GPS tidak segar, atau aplikasi ditutup = hitungan mulai dari nol.
  const LUAR_MS = 5 * 60000;
  const LUAR_KIRIM = 'cw_luar';
  let luar = null;   // {jenis, mulai, jarak, tercatat}
  // dihitung di tab mana pun (Lapor CW, Ceklok Satpas, Nilai Saya): pindah tab tidak menghentikan pantauan
  function statusLuar() {
    if (!data || draft.lat == null || !draft.posAt || Date.now() - draft.posAt > 120000) return null;
    const r = myRow();
    if (r && r.lat != null && ['tunggu', 'selesai', 'tinggal'].includes(fase(r))) {
      return { jenis: 'cw', d: jarakM(draft, r), maks: radius() };
    }
    // sesudah jam pulang dinas tidak dipantau lagi (lupa Ceklok Pulang lalu pulang bukan pelanggaran lokasi)
    if (data.ceklok && !data.ceklok.bebasLokasi && ['pulang', 'keluar'].includes(ckFase()) && !lewatJamPulang()) {
      return { jenis: 'ceklok', d: jarakM(draft, data.ceklok), maks: data.ceklok.radius };
    }
    return null;
  }
  function lewatJamPulang() {
    const c = data && data.ceklok, m = menitSekarang();
    return !!(c && c.pulang != null && m != null && m >= c.pulang);
  }
  // masih wajib berada di titik (setelah Lapor Datang) / kantor (setelah Ceklok Masuk): GPS harus tetap dipantau
  function wajibDipantau() {
    if (!data) return false;
    const r = myRow();
    if (r && ['tunggu', 'selesai', 'tinggal'].includes(fase(r))) return true;
    return !!(data.ceklok && !data.ceklok.bebasLokasi && ['pulang', 'keluar'].includes(ckFase()) && !lewatJamPulang());
  }
  // GPS presisi tinggi hanya menyala saat benar-benar dibutuhkan (hemat baterai di layar selesai / libur / pengawas)
  function butuhGps() {
    if (!data || $('app').hidden || data.pengawas) return false;
    if (wajibDipantau()) return true;
    if (mode === 'lapor' && data.today && !data.cwLibur) {
      const r = myRow();
      return !!r && ['datang', 'tunggu', 'selesai'].includes(fase(r));
    }
    if (mode === 'ceklok' && data.ceklok) {
      const f = ckFase();
      return f === 'masuk' || (f === 'pulang' && bukaPulangCk() == null);
    }
    return false;
  }
  function sesuaikanGps() { if (butuhGps()) ambilLokasi(); else hentikanGps(); }
  function pantauLuar() {
    const s = statusLuar();
    if (!s || s.d <= s.maks) { luar = null; return; }
    const now = Date.now();
    if (!luar || luar.jenis !== s.jenis) {
      luar = { jenis: s.jenis, mulai: now, jarak: s.d };
      if (s.jenis === 'ceklok') toast('Anda di luar kantor Satpas. Kembali sebelum 5 menit agar tidak tercatat.');
    }
    luar.jarak = Math.max(luar.jarak, s.d);
    if (luar.tercatat || now - luar.mulai < LUAR_MS) return;
    luar.tercatat = true;
    toast('⚠️ Di luar radius lebih dari 5 menit — tercatat untuk diperiksa');
    const body = {
      pin, kode, action: 'luarRadius', jenis: luar.jenis,
      mulaiMs: Math.round((serverNowMs() || now) - (now - luar.mulai)), durasiMnt: Math.floor((now - luar.mulai) / 60000),
      jarak: Math.round(luar.jarak), acc: Math.round(draft.acc || 0), lat: draft.lat, lng: draft.lng,
      idKirim: now.toString(36) + Math.random().toString(36).slice(2, 10)
    };
    try { localStorage.setItem(LUAR_KIRIM, JSON.stringify(bacaLuar().concat([body]))); kirimLuar(); }
    catch (e) { postLapor(body); }
  }
  function bacaLuar() {
    try {
      const list = JSON.parse(load(LUAR_KIRIM) || '[]');
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  }
  function bersihkanLuarLama() {
    const batas = Date.now() - 24 * 3600000;
    const list = bacaLuar(), baru = list.filter((x) => x && (!x.mulaiMs || x.mulaiMs >= batas));
    if (baru.length !== list.length) {
      try { if (baru.length) localStorage.setItem(LUAR_KIRIM, JSON.stringify(baru)); else localStorage.removeItem(LUAR_KIRIM); } catch (e) { /* abaikan */ }
    }
  }
  // satu pengiriman sekaligus: 'online', layar dibuka lagi dan kejadian baru bisa memanggil bersamaan
  let mengirimLuar = false;
  async function kirimLuar() {
    if (mengirimLuar) return;
    mengirimLuar = true;
    try {
      for (let b = bacaLuar()[0]; b; b = bacaLuar()[0]) {
        const out = await postLapor(b);
        if (out.putus) return;
        const sisa = bacaLuar().filter((x) => x.idKirim !== b.idKirim);
        try {
          if (sisa.length) localStorage.setItem(LUAR_KIRIM, JSON.stringify(sisa));
          else localStorage.removeItem(LUAR_KIRIM);
        } catch (e) { return; }
      }
    } finally {
      mengirimLuar = false;
    }
  }
  // keterangan di kotak lokasi selama hitungan berjalan
  function luarHtml() {
    if (!luar) return '';
    const mnt = Math.floor((Date.now() - luar.mulai) / 60000);
    return '<div class="gps out"><b>' + (luar.tercatat ? '⚠️ Di luar radius lebih dari 5 menit — sudah tercatat'
      : '⏱️ Di luar radius ' + mnt + ' menit') + '</b>' + (luar.tercatat ? 'Kembali ke ' + (luar.jenis === 'ceklok' ? 'kantor Satpas.' : 'titik plotting.')
      : 'Kembali ke ' + (luar.jenis === 'ceklok' ? 'kantor Satpas' : 'titik plotting') + ' sebelum 5 menit agar tidak tercatat.') + '</div>';
  }
  setInterval(() => { pantauLuar(); if (luar) segarkanGps(); }, 30000);
  window.addEventListener('online', () => kirimLuar());

  function ambilLokasi(manual) {
    if (!navigator.geolocation) { draft.gpsMsg = 'HP/browser tidak mendukung GPS'; segarkanGps(); return; }
    if (manual) {
      hentikanGps();
      draft.gpsMsg = CARI_GPS;
      const box = $(mode === 'ceklok' ? 'ckGpsBox' : 'gpsBox');
      if (box) box.innerHTML = '<div class="gps"><b>📡 Mencari lokasi GPS…</b></div>';
    } else if (pantauGps != null) {
      return;   // sudah dipantau
    } else if (draft.lat == null) {
      draft.gpsMsg = CARI_GPS;
    }
    pantauGps = navigator.geolocation.watchPosition(terimaPosisi, gagalPosisi,
      { enableHighAccuracy: true, maximumAge: manual ? 0 : 30000, timeout: 20000 });
  }

  // lokasi saat kirim: posisi pantauan bila masih segar; bila tidak, minta posisi baru (maks 10 detik)
  function lokasiBaru() {
    return new Promise((selesai) => {
      if (draft.posAt && Date.now() - draft.posAt <= GPS_SEGAR_MS) return selesai();
      if (!navigator.geolocation) return selesai();
      navigator.geolocation.getCurrentPosition((pos) => {
        catatSampel(pos);
        draft.lat = pos.coords.latitude; draft.lng = pos.coords.longitude; draft.acc = pos.coords.accuracy;
        draft.posAt = pos.timestamp || Date.now();
        selesai();
      }, () => selesai(), { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 });
    });
  }

  // posisi yang terlalu lama tidak dipakai untuk laporan yang wajib di titik / kantor
  const LOKASI_MAKS_MS = 120000;
  function lokasiLama() { return draft.lat != null && !(draft.posAt && Date.now() - draft.posAt <= LOKASI_MAKS_MS); }
  function lupakanLokasiLama() {
    if (lokasiLama()) Object.assign(draft, { lat: null, lng: null, acc: null, posAt: 0, gpsMsg: CARI_GPS });
  }
  function pastikanLokasiBaru() {
    if (data.bebasWaktu || !lokasiLama()) return;
    lupakanLokasiLama();
    ambilLokasi(true);
    throw new Error('Lokasi terbaru belum didapat. Pastikan GPS aktif, tunggu kotak lokasi hijau, lalu kirim lagi.');
  }

  // aplikasi dibiarkan terbuka melewati tengah malam: muat ulang otomatis saat tanggal berganti
  let reloadHariAt = 0;
  function cekGantiHari(paksa) {
    if (!data || !dataTgl || dataTgl === tglLokal() || dirtyCount() || sending || memuat) return false;
    if (!paksa && Date.now() - reloadHariAt < 120000) return false;
    reloadHariAt = Date.now();
    bersihkanAntreLama();
    bersihkanLuarLama();
    ulangCW = false; ulangCk = false;
    // layar anggota: tampilan kemarin ("sudah lapor") dibuang dulu, agar tidak disangka laporan hari ini bila sinyal tidak ada
    if (['lapor', 'ceklok', 'nilai'].includes(mode)) {
      data = null; dataTgl = ''; draft = newDraft();
      hentikanGps();
      $('ceklokView').hidden = true; $('nilaiView').hidden = true;
    } else if (!navigator.onLine) return false;
    reload();
    return true;
  }
  // data belum ada (dibuka tanpa sinyal / ganti hari): muat sendiri begitu sinyal kembali atau aplikasi dibuka lagi
  function muatBilaKosong() { if (!data && pin && !memuat && navigator.onLine && !$('app').hidden) reload(); }

  // aplikasi disembunyikan (layar mati / pindah aplikasi): hentikan pantauan, lanjutkan saat dibuka lagi
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hentikanGps(); luar = null; sampelGps = []; }
    else {
      // HP sempat tidur: performance.now() bisa tertinggal, jam server disinkronkan lagi bila ada sinyal
      if (navigator.onLine) sinkronJam();
      kirimLuar();
      lupakanLokasiLama();
      if (!cekGantiHari(true)) { muatBilaKosong(); sesuaikanGps(); }
      kirimAntre();
    }
  });

  async function kirimLapor(tahap, st) {
    const r = myRow();
    sending = true;
    renderLapor();
    try {
      // datang/selesai: wajib lokasi segar di radius + foto; tinggal: lokasi terakhir (bila ada) tanpa menunggu GPS
      const pakaiLokasi = tahap === 'datang' || tahap === 'selesai';
      const kirimGps = pakaiLokasi || tahap === 'tinggal';
      if (pakaiLokasi) {
        await lokasiBaru();
        pastikanLokasiBaru();
        if (!okLokasi(r)) throw new Error(alasanLokasi(r));
      }
      const body = {
        pin, kode, action: 'lapor', tahap, no: r.no, st,
        lat: kirimGps ? draft.lat : null, lng: kirimGps ? draft.lng : null, acc: kirimGps ? draft.acc : null,
        foto: pakaiLokasi ? draft.foto : '', fotoMs: pakaiLokasi ? draft.fotoMs : 0,
        jenis: tahap === 'tinggal' ? draft.jenis : '',
        note: draft.note.trim(),
        idKirim: Date.now().toString(36) + Math.random().toString(36).slice(2, 10),
        waktuMs: Math.round(serverNowMs() || Date.now()),   // jam lapor asli, dipakai server bila terkirim tertunda
        jam: infoJam(), gps: pakaiLokasi ? infoGps() : null
      };
      // simpan di HP dulu (IndexedDB): bila sinyal putus atau aplikasi tertutup, laporan tidak hilang
      await antreSiap;
      const sebelumnya = antreSaya().length;
      const tersimpan = await tambahAntre({ pin, tgl: tglLokal(), tahap, jam: jamTeks(menitSekarang()), body });
      const kosongkanDraft = () => {
        const lat = draft.lat, lng = draft.lng, acc = draft.acc, posAt = draft.posAt;
        draft = newDraft();
        if (tahap === 'datang') Object.assign(draft, { lat, lng, acc, posAt }); // lokasi tetap dipakai untuk pantauan
      };
      if (sebelumnya && tersimpan) {
        // masih ada laporan tertunda: kirim berurutan (Datang dulu, baru Selesai)
        kosongkanDraft();
        sending = false;
        toast('Laporan disimpan di HP, dikirim setelah laporan sebelumnya terkirim');
        renderLapor();
        return kirimAntre();
      }
      const out = await postLapor(body);
      if (out.putus) {
        if (!tersimpan) throw new Error('sinyal putus dan memori HP penuh, laporan belum tersimpan. Coba lagi.');
        kosongkanDraft();
        sending = false;
        renderLapor();
        window.scrollTo(0, 0);
        toast('Sinyal putus — laporan disimpan di HP dan terkirim otomatis saat ada sinyal');
        return;
      }
      await buangAntre(body.idKirim);
      if (out.error) throw new Error(out.error);
      if (out.jam === undefined) throw new Error('Code.gs belum diperbarui untuk fitur Lapor');
      // hasil langsung dicatat di data HP: layar tidak sempat balik ke form lama saat reload berjalan di belakang
      data.lapor = Object.assign({}, data.lapor);
      const ls = Object.assign({}, data.lapor[String(r.no)] || {});
      if (ulangCW && ls.st) Object.keys(ls).forEach((k) => delete ls[k]);
      const itemL = { jam: out.jam, dist: out.dist, foto: out.foto || '' };
      if (tahap === 'datang') { ls.datang = itemL; if (out.diperiksa) ls.diperiksa = true; }
      else if (tahap === 'selesai') { ls.selesai = itemL; ls.st = out.diperiksa ? 'N' : 'H'; if (out.diperiksa) ls.diperiksa = true; }
      else if (tahap === 'tinggal') { itemL.ket = body.jenis + ': ' + body.note; ls.tinggal = itemL; ls.st = out.diperiksa ? 'N' : 'H'; if (out.diperiksa) ls.diperiksa = true; }
      else { ls.tidak = itemL; ls.st = body.st; }
      data.lapor[String(r.no)] = ls;
      if (data.day === data.today) simpanCache(data);
      kosongkanDraft();
      if (tahap === 'datang' || tahap === 'tidak') ulangCW = false;
      toast(out.diperiksa ? 'Laporan tercatat pukul ' + out.jam + ', menunggu verifikasi sistem'
        : tahap === 'datang' ? '✓ Lapor Datang tercatat pukul ' + out.jam
        : tahap === 'selesai' ? '✓ Lapor Selesai pukul ' + out.jam + ' — kehadiran dihitung'
        : tahap === 'tinggal' ? '✓ Tercatat meninggalkan lokasi pukul ' + out.jam + ' — kehadiran tetap dihitung'
        : '✓ Laporan terkirim pukul ' + out.jam);
      sending = false;
      renderLapor();
      window.scrollTo(0, 0);
      reload(data.today);   // data lengkap diperbarui di belakang, tidak ditunggu
    } catch (err) {
      sending = false;
      renderLapor();
      toast('Gagal mengirim: ' + err.message);
    }
  }

  // ---------- Ceklok Satpas: absen masuk & pulang dinas di kantor Satpas ----------
  const ck = { tidak: false, alasan: '', note: '', keluar: false, jenis: '', lembur: '' };   // isian Ceklok yang belum dikirim
  // menit lembur bila Ceklok Pulang sekarang (0 = bukan lembur); batas & minimum dari server
  function menitLembur(m) {
    const c = data.ceklok;
    if (c.pulang == null) return 0;
    const x = Math.floor(m - c.pulang);
    return x >= (c.lemburMin || 30) ? x : 0;
  }
  function durTeks(m) { return (m >= 60 ? Math.floor(m / 60) + ' j ' : '') + (m % 60) + ' m'; }
  let lastCkFase = '';
  // ceklok hari ini dari server + yang masih di antrean HP
  function ckHari() {
    const dasar = data.ceklok.hariIni || {};
    const h = Object.assign({}, ulangCk && (dasar.pulang || dasar.keluar || dasar.tidak) ? {} : dasar);
    antreSaya().filter((x) => x.jenis === 'ceklok').forEach((x) => {
      const item = { jam: x.jam, antre: true };
      if (x.tahap === 'masuk' && !h.masuk) h.masuk = item;
      else if (x.tahap === 'pulang' && !h.pulang) h.pulang = item;
      else if (x.tahap === 'keluar' && !h.keluar) h.keluar = Object.assign(item, { ket: x.body.jenis + ': ' + x.body.note });
      else if (x.tahap === 'tidak' && !h.tidak) h.tidak = Object.assign(item, { kode: x.body.st });
    });
    return h;
  }
  // fase: libur / belumBuka → masuk → pulang → beres; izin; tutup bila waktunya lewat
  function ckFase() {
    const c = data.ceklok, h = ckHari(), m = menitSekarang(), bebas = data.bebasWaktu;
    if (h.tidak) return 'izin';
    if (h.pulang || h.keluar) return 'beres';
    if (!c.kerja && !bebas) return 'libur';
    if (h.masuk) return !bebas && m > (c.tutupLembur || c.tutup) ? 'tutupPulang' : ck.keluar ? 'keluar' : 'pulang';
    if (ck.tidak) return 'tidak';
    if (!bebas && m < c.buka) return 'belumBuka';
    if (!bebas && m > c.tutup) return 'tutup';
    return 'masuk';
  }
  // Ceklok Pulang (tombol & pengingat) baru tampil 30 menit sebelum jam pulang dinas (c.pulang dari server, ikut CEKLOK_KHUSUS)
  const PULANG_BUKA = { 1: 750, 2: 750, 3: 750, 4: 750, 5: 690, 6: 690 };
  function bukaPulangCk() {
    if (data.bebasWaktu) return null;
    const c = data.ceklok || {};
    const b = c.pulang != null ? c.pulang - 30 : PULANG_BUKA[new Date((serverNowMs() || Date.now()) + 7 * 3600000).getUTCDay()];
    return b != null && menitSekarang() < b ? b : null;
  }
  function okLokasiCk() { const c = data.ceklok; return data.bebasWaktu || (draft.lat != null && (c.bebasLokasi || jarakM(draft, c) <= c.radius)); }
  function labelIzin(k) { const c = (data.ceklok.izin || []).find((x) => x.code === k); return c ? c.label : k; }

  function gpsCkHtml() {
    const c = data.ceklok;
    if (draft.lat == null) {
      return draft.gpsMsg && draft.gpsMsg !== CARI_GPS ? '<div class="gps"><b>' + esc(draft.gpsMsg) + '</b></div>'
        : '<div class="gps"><b>📡 Mencari lokasi GPS…</b>Biasanya 2–15 detik.</div>';
    }
    const peta = '<a href="https://maps.google.com/?q=' + draft.lat.toFixed(6) + ',' + draft.lng.toFixed(6) + '" target="_blank" rel="noopener noreferrer">lihat peta</a>';
    const akurasi = 'akurasi ±' + Math.round(draft.acc) + ' m · ' + peta;
    const d = jarakM(draft, c);
    if (c.bebasLokasi) return '<div class="gps ok"><b>✓ Lokasi tercatat</b>' + esc(c.khusus || 'Ceklok khusus') +
      ': boleh ceklok di lokasi tugas (tanpa batas radius kantor), lokasi & foto tetap dicatat · ' + akurasi + '</div>';
    return d <= c.radius
      ? '<div class="gps ok"><b>✓ Di kantor Satpas</b>' + fmtJarak(d) + ' dari titik ceklok (maks ' + c.radius + ' m) · ' + akurasi + '</div>'
      : '<div class="gps out"><b>✕ Di luar kantor Satpas' + (data.bebasWaktu ? ' (uji coba: tetap bisa ceklok)' : ' — belum bisa ceklok') + '</b>' +
        fmtJarak(d) + ' dari titik ceklok (maks ' + c.radius + ' m). Mendekatlah lalu ketuk Ambil ulang lokasi. · ' + akurasi + '</div>';
  }
  function updateCkGps() {
    if (!data || mode !== 'ceklok' || !data.ceklok) return;
    if ($('ckLuarBox')) $('ckLuarBox').innerHTML = luarHtml();
    if (!$('ckGpsBox')) return;
    $('ckGpsBox').innerHTML = gpsCkHtml() + luarHtml();
    if ($('ckKirim')) $('ckKirim').disabled = sending || !okLokasiCk() || !okFoto();
  }

  function renderCeklok() {
    const v = $('ceklokView'), c = data.ceklok, h = ckHari(), m = menitSekarang();
    const f = lastCkFase = ckFase();
    const jamDinas = c.masuk != null ? jamTeks(c.masuk) + '–' + jamTeks(c.pulang) : '';
    const kepala = '<div class="who"><div>' + salamHtml() + '<b>' + esc(c.nama) + '</b><div class="loc">Kantor Satpas' + (c.pokja ? ' · Pokja ' + esc(c.pokja) : '') +
      '</div></div>' + gantiBtn() + '</div>' +
      '<p class="sub" style="margin:8px 0 0">' + dateLabel() + ' · pukul ' + jamTeks(m) + (c.kerja && jamDinas ? ' · jam dinas ' + jamDinas : '') +
      (memuat ? ' · <span class="muted">⟳ memperbarui…</span>' : '') + '</p>';
    const tunda = (x) => (x.antre ? ' <span class="badge far">⏳ belum terkirim</span>' : '');
    const kartuSelesai = (kelas, ic, judul, isi) => {
      v.innerHTML = '<section class="card done' + kelas + '"><div class="ic">' + ic + '</div><h2 class="t">' + judul + '</h2>' +
        '<p class="sub">' + esc(c.nama) + ' · Kantor Satpas<br>' + dateLabel() + '</p>' + isi + antreHtml() +
        ulangBtn() + '<div class="switch" style="margin-top:14px">' + gantiBtn() + '</div></section>';
      if (!butuhGps()) hentikanGps();
    };
    // pulang / keluar tanpa data masuk (isian manual admin): tetap tampil, tidak error
    const hm = h.masuk || { jam: '–' };
    if (f === 'beres' && h.keluar) {
      return kartuSelesai(' w', '🚨', 'Meninggalkan kantor – tugas/kepentingan mendadak',
        '<p class="sub">Masuk ' + esc(hm.jam) + tunda(hm) + ' · Keluar ' + esc(h.keluar.jam) + tunda(h.keluar) + '</p>' +
        (h.keluar.ket ? '<p class="sub">' + esc(h.keluar.ket) + '</p>' : '') + '<span class="badge ok">✓ ceklok hari ini selesai</span>' + '<p class="sub" style="margin-top:8px"><span class="badge far">⏳ menunggu verifikasi sistem</span></p>');
    }
    if (f === 'beres') {
      const ragu = hm.peringatan || (h.pulang && h.pulang.peringatan);
      const telat = hm.selisih > 0 ? ' <span class="badge far">terlambat ' + hm.selisih + ' mnt</span>' : '';
      const cepat = h.pulang.selisih > 0 ? ' <span class="badge far">pulang cepat ' + h.pulang.selisih + ' mnt</span>' : '';
      const p = String(h.pulang.jam).split(/[.:]/), lm = c.pulang != null ? Number(p[0]) * 60 + Number(p[1]) - c.pulang : 0;
      const lemburBadge = lm >= (c.lemburMin || 30) ? ' <span class="badge th">lembur ' + durTeks(lm) + '</span>' : '';
      return kartuSelesai(ragu ? ' w' : '', ragu ? '!' : '✓', ragu ? 'Ceklok diterima, lokasi perlu diverifikasi sistem' : 'Ceklok hari ini lengkap',
        '<p class="sub">Masuk ' + esc(hm.jam) + tunda(hm) + telat + ' · Pulang ' + esc(h.pulang.jam) + tunda(h.pulang) + cepat + lemburBadge + '</p>' +
        (ragu ? '<span class="badge far">⚠️ lokasi diragukan</span>' : '<span class="badge ok">✓ lengkap</span>'));
    }
    if (f === 'izin' && h.tidak.admin) {
      // rapat / dinas / izin yang dicatat admin (server: sheet IZIN DINAS SATPAS)
      return kartuSelesai(' t', '📋', 'Tercatat ' + esc(labelIzin(h.tidak.kode)) + ' oleh admin',
        (h.tidak.ket ? '<p class="sub">' + esc(h.tidak.ket) + '</p>' : '') + '<p class="sub">Hari ini tidak perlu Ceklok Satpas.</p>');
    }
    if (f === 'izin') {
      return kartuSelesai(' t', '✕', 'Tidak masuk: ' + esc(labelIzin(h.tidak.kode)), '<p class="sub">dilaporkan pukul ' + esc(h.tidak.jam) + tunda(h.tidak) + '</p>' + '<p class="sub" style="margin-top:8px"><span class="badge far">⏳ menunggu verifikasi sistem</span></p>');
    }

    const gpsStep = '<div class="step"><h3>Lokasi <small>otomatis</small></h3><div id="ckGpsBox">' + gpsCkHtml() + luarHtml() + '</div>' +
      '<div class="mini"><button data-a="gps">⟳ Ambil ulang lokasi</button></div></div>';
    const fotoStep = '<div class="step"><h3>Foto <small>wajib, langsung dari kamera</small></h3><div id="ckFotoBox">' + fotoHtml() + '</div></div>';
    const noteStep = (wajib) => '<div class="step"><h3>' + (wajib ? 'Keterangan <small>wajib</small>' : 'Catatan <small>opsional</small>') + '</h3>' +
      '<input class="note-in" id="ckNote" maxlength="300" placeholder="' + (wajib ? 'Mis. sakit demam, surat dokter menyusul' : 'Mis. apel pagi, piket loket') +
      '" value="' + esc(ck.note) + '"></div>';
    const tombol = (aksi, label, kelas) => '<button class="btn big ' + kelas + '" id="ckKirim" data-a="' + aksi + '"' +
      (sending || !okLokasiCk() || !okFoto() ? ' disabled' : '') + '>' + (sending ? 'Mengirim…' : label) + '</button>';
    const tidakLink = '<div class="switch"><button class="link muted-link" data-a="ckModeTidak">Tidak masuk hari ini?</button></div>';

    let body = '';
    if (f === 'libur') body = info('🏖️ Hari ini libur', esc(c.libur || 'Hari libur') + '. Tidak perlu ceklok.');
    else if (f === 'belumBuka') body = info('⏰ Ceklok dibuka pukul ' + jamTeks(c.buka), 'Jam masuk ' + jamTeks(c.masuk) + '.') + tidakLink;
    else if (f === 'tutup') body = info('Waktu ceklok sudah berakhir (' + jamTeks(c.tutup) + ')', 'Hari ini Anda belum ceklok. Hubungi admin bila ada kendala.');
    else if (f === 'tutupPulang') {
      body = info('Waktu ceklok sudah berakhir (' + jamTeks(c.tutupLembur || c.tutup) + ')', 'Masuk tercatat pukul ' + esc(h.masuk.jam) + ' tanpa Ceklok Pulang.');
    } else if (f === 'masuk') {
      const telat = c.masuk != null ? Math.floor(m - c.masuk) : 0;
      body = info(telat > 0 && !data.bebasWaktu ? '⚠️ Ceklok Masuk – sudah lewat ' + telat + ' menit' : 'Ceklok Masuk',
        (c.masuk != null ? 'Jam masuk ' + jamTeks(c.masuk) + (telat > 0 ? '. Ceklok sekarang tercatat terlambat.' : '.') : 'Hari ini tidak ada jam dinas (uji coba).') +
        ' Ceklok dalam radius ' + c.radius + ' m dari kantor Satpas.') +
        gpsStep + fotoStep + noteStep(false) + tombol('ckMasuk', '🏢 Ceklok Masuk', 'h') + tidakLink;
    } else if (f === 'pulang') {
      const cepat = c.pulang != null ? Math.ceil(c.pulang - m) : 0;
      const lembur = menitLembur(m);
      const batas = c.tutupLembur || c.tutup;
      const tungguPulang = bukaPulangCk();
      const lemburStep = lembur ? '<div class="step"><h3>Alasan lembur <small>wajib</small></h3>' +
        '<input class="note-in" id="ckLembur" maxlength="200" placeholder="Mis. pelayanan SIM membludak, ujian praktik susulan" value="' + esc(ck.lembur) + '"></div>' : '';
      if (tungguPulang != null) {
        body = info('✓ Masuk pukul ' + esc(h.masuk.jam) + (h.masuk.antre ? ' (belum terkirim)' : ''),
          'Ceklok Pulang dibuka pukul ' + jamTeks(tungguPulang) + (c.pulang != null ? ' (jam pulang ' + jamTeks(c.pulang) + ')' : '') + '.') +
          '<div id="ckLuarBox">' + luarHtml() + '</div>' +
          '<div class="switch"><button class="btn tinggal" data-a="ckModeKeluar">🚨 Ada Tugas/Kepentingan? Tinggalkan Kantor</button></div>';
      } else body = info('✓ Masuk pukul ' + esc(h.masuk.jam) + (h.masuk.antre ? ' (belum terkirim)' : ''),
        c.pulang != null && cepat > 0 ? 'Jam pulang ' + jamTeks(c.pulang) + '. Ceklok Pulang sekarang tercatat <b>pulang cepat ' + cepat + ' menit</b>.'
          : lembur ? 'Jam pulang ' + jamTeks(c.pulang) + '. Ceklok Pulang sekarang tercatat <b>lembur ' + durTeks(lembur) + '</b> (tidak mengurangi nilai; bonus lembur setelah diverifikasi sistem). Isi alasan lembur. Batas pukul ' + jamTeks(batas) + '.'
          : 'Silakan Ceklok Pulang' + (c.pulang != null ? ' (jam pulang ' + jamTeks(c.pulang) + ')' : '') + '. Bila lembur, Ceklok Pulang masih bisa sampai pukul ' + jamTeks(batas) + '.') +
        gpsStep + fotoStep + lemburStep + noteStep(false) + tombol('ckPulang', lembur ? '🏠 Ceklok Pulang (lembur)' : '🏠 Ceklok Pulang', cepat > 0 ? 'w' : 'h') +
        '<div class="switch"><button class="btn tinggal" data-a="ckModeKeluar">🚨 Ada Tugas/Kepentingan? Tinggalkan Kantor</button></div>';
    } else if (f === 'keluar') {
      const jenisList = c.tugasMendadak || JENIS_TUGAS;
      body = info('🚨 Tinggalkan Kantor – Tugas/Kepentingan Mendadak', 'Masuk tercatat pukul ' + esc(h.masuk.jam) +
          '. Ceklok hari ini selesai dan dihitung lengkap setelah diverifikasi sistem. Ceklok Pulang tidak diperlukan lagi.') +
        '<div class="step"><h3>Jenis tugas / kepentingan <small>wajib</small></h3><div class="chips">' + jenisList.map((x) =>
          '<button data-a="ckJenis" data-v="' + esc(x) + '"' + (ck.jenis === x ? ' class="on"' : '') + '>' + esc(x) + '</button>').join('') +
        '</div></div>' +
        '<div class="step"><h3>Keterangan singkat <small>wajib</small></h3>' +
        '<input class="note-in" id="ckNote" maxlength="300" placeholder="Mis. perintah Kasat, pengawalan ke Pendopo" value="' + esc(ck.note) + '"></div>' +
        '<button class="btn big w" data-a="ckKirimKeluar"' + (sending ? ' disabled' : '') + '>' + (sending ? 'Mengirim…' : '🚨 Kirim: Tinggalkan Kantor') + '</button>' +
        '<div class="switch"><button class="link muted-link" data-a="ckModeKembali">← Kembali</button></div>';
    } else if (f === 'tidak') {
      body = '<div class="step"><h3>Alasan tidak masuk</h3><div class="chips">' + (c.izin || []).map((x) =>
          '<button data-a="ckAlasan" data-v="' + esc(x.code) + '"' + (ck.alasan === x.code ? ' class="on"' : '') + '>' + esc(x.label) + '</button>').join('') +
        '</div></div>' + noteStep(true) +
        '<button class="btn big t" data-a="ckKirimTidak"' + (sending ? ' disabled' : '') + '>' + (sending ? 'Mengirim…' : 'Kirim: Tidak Masuk') + '</button>' +
        '<div class="switch"><button class="link muted-link" data-a="ckModeHadir">← Kembali</button></div>';
    }
    v.innerHTML = '<section class="card">' + kepala + antreHtml() + body + '</section>';
    if (!butuhGps()) hentikanGps();
  }

  async function kirimCeklok(tahap, st) {
    const c = data.ceklok;
    sending = true;
    renderCeklok();
    try {
      const pakaiLokasi = tahap === 'masuk' || tahap === 'pulang';
      const kirimGps = pakaiLokasi || tahap === 'keluar';
      if (pakaiLokasi) {
        await lokasiBaru();
        pastikanLokasiBaru();
        if (!okLokasiCk()) throw new Error(draft.lat == null ? 'Lokasi GPS belum didapat' : 'Anda di luar radius ' + c.radius + ' m dari kantor Satpas');
      }
      const body = {
        pin, kode, action: 'ceklok', tahap, st: st || '', jenis: tahap === 'keluar' ? ck.jenis : '',
        lat: kirimGps ? draft.lat : null, lng: kirimGps ? draft.lng : null, acc: kirimGps ? draft.acc : null,
        foto: pakaiLokasi ? draft.foto : '', fotoMs: pakaiLokasi ? draft.fotoMs : 0,
        note: ck.note.trim(), alasanLembur: tahap === 'pulang' ? ck.lembur.trim() : '',
        idKirim: Date.now().toString(36) + Math.random().toString(36).slice(2, 10),
        waktuMs: Math.round(serverNowMs() || Date.now()),
        jam: infoJam(), gps: pakaiLokasi ? infoGps() : null
      };
      // sama dengan Lapor: disimpan di HP dulu (IndexedDB), terkirim otomatis bila sinyal putus
      await antreSiap;
      const sebelumnya = antreSaya().length;
      const tersimpan = await tambahAntre({ pin, tgl: tglLokal(), jenis: 'ceklok', tahap, jam: jamTeks(menitSekarang()), body });
      const kosongkan = () => {
        const lat = draft.lat, lng = draft.lng, acc = draft.acc, posAt = draft.posAt;
        draft = newDraft();
        Object.assign(draft, { lat, lng, acc, posAt });
        Object.assign(ck, { tidak: false, alasan: '', note: '', keluar: false, jenis: '', lembur: '' });
      };
      if (sebelumnya && tersimpan) {
        kosongkan();
        sending = false;
        toast('Ceklok disimpan di HP, dikirim setelah laporan sebelumnya terkirim');
        renderCeklok();
        return kirimAntre();
      }
      const out = await postLapor(body);
      if (out.putus) {
        if (!tersimpan) throw new Error('sinyal putus dan memori HP penuh, ceklok belum tersimpan. Coba lagi.');
        kosongkan();
        sending = false;
        renderCeklok();
        window.scrollTo(0, 0);
        toast('Sinyal putus — ceklok disimpan di HP dan terkirim otomatis saat ada sinyal');
        return;
      }
      await buangAntre(body.idKirim);
      if (out.error) throw new Error(out.error);
      if (out.jam === undefined) throw new Error('Code.gs belum diperbarui untuk Ceklok Satpas');
      // hasil langsung dicatat di data HP: kartu selesai tampil tanpa menunggu muat ulang seluruh data
      const hi = data.ceklok.hariIni = Object.assign({}, data.ceklok.hariIni);
      if (ulangCk && (tahap === 'masuk' || tahap === 'tidak')) ['masuk', 'pulang', 'keluar', 'tidak'].forEach((k) => delete hi[k]);
      const item = { jam: out.jam, dist: out.dist, selisih: out.selisih || 0, peringatan: out.diperiksa ? '⚠️' : '' };
      if (tahap === 'keluar') item.ket = ck.jenis + ': ' + ck.note.trim();
      if (tahap === 'tidak') item.kode = body.st;
      hi[tahap] = item;
      if (!data.today || data.day === data.today) simpanCache(data);
      kosongkan();
      if (tahap === 'masuk' || tahap === 'tidak') ulangCk = false;
      toast(out.diperiksa ? 'Ceklok tercatat pukul ' + out.jam + ', lokasi perlu diverifikasi sistem'
        : tahap === 'masuk' ? '✓ Ceklok Masuk pukul ' + out.jam + (out.selisih ? ' — terlambat ' + out.selisih + ' menit' : '')
        : tahap === 'pulang' ? '✓ Ceklok Pulang pukul ' + out.jam + (out.selisih ? ' — pulang cepat ' + out.selisih + ' menit' : out.lembur ? ' — lembur ' + durTeks(out.lembur) + (out.lemburTunggu ? ', menunggu verifikasi sistem' : '') : '')
        : tahap === 'keluar' ? '✓ Tercatat meninggalkan kantor pukul ' + out.jam + ' — ceklok hari ini selesai'
        : '✓ Laporan tidak masuk terkirim');
      sending = false;
      renderCeklok();
      window.scrollTo(0, 0);
      reload(data.today);   // data lengkap diperbarui di belakang, tidak ditunggu
    } catch (err) {
      sending = false;
      renderCeklok();
      toast('Gagal mengirim: ' + err.message);
    }
  }

  $('ceklokView').addEventListener('click', (e) => {
    const el = e.target.closest('[data-a]');
    if (!el || sending) return;
    const a = el.dataset.a;
    if (a === 'keluar') return logout();
    if (a === 'gps') return ambilLokasi(true);
    if (a === 'kamera') return bukaKamera();
    if (a === 'kirimAntre') { if (!navigator.onLine) return toast('Belum ada sinyal internet'); kirimAntre(); return renderCeklok(); }
    if (a === 'tutupPesanAntre') aturPesanAntre(pin, '');
    if (a === 'ulangi') { ulangCk = true; draft.foto = ''; Object.assign(ck, { tidak: false, keluar: false }); ambilLokasi(); }
    if (a === 'ckModeTidak') ck.tidak = true;
    if (a === 'ckModeHadir') ck.tidak = false;
    if (a === 'ckModeKeluar') { ck.keluar = true; window.scrollTo(0, 0); }
    if (a === 'ckModeKembali') ck.keluar = false;
    if (a === 'ckJenis') ck.jenis = el.dataset.v;
    if (a === 'ckKirimKeluar') {
      if (!ck.jenis) return toast('Pilih jenis tugas / kepentingan dulu');
      if (ck.note.trim().length < 3) return toast('Isi keterangan singkat tugas / kepentingan');
      return kirimCeklok('keluar');
    }
    if (a === 'ckAlasan') ck.alasan = el.dataset.v;
    if (a === 'ckMasuk' || a === 'ckPulang') {
      if (!okLokasiCk()) return toast(draft.lat == null ? 'Lokasi GPS belum didapat' : 'Anda di luar radius ' + data.ceklok.radius + ' m dari kantor Satpas');
      if (draft.foto && serverNowMs() - draft.fotoMs > FOTO_MAKS_MENIT * 60000) {
        draft.foto = '';
        updateFoto();
        return toast('Foto sudah terlalu lama, ambil ulang foto');
      }
      if (!okFoto()) return toast('Ambil foto dari kamera dulu');
      if (a === 'ckPulang' && menitLembur(menitSekarang()) && ck.lembur.trim().length < 3) return toast('Isi alasan lembur dulu');
      return kirimCeklok(a === 'ckMasuk' ? 'masuk' : 'pulang');
    }
    if (a === 'ckKirimTidak') {
      if (!ck.alasan) return toast('Ketuk salah satu alasan dulu');
      if (ck.note.trim().length < 3) return toast('Isi keterangan singkat alasan tidak masuk');
      return kirimCeklok('tidak', ck.alasan);
    }
    renderCeklok();
  });
  $('rekapIntView').addEventListener('click', (e) => {
    const b = e.target.closest('[data-j],[data-g],[data-s],[data-a],.rk-row');
    if (!b) return;
    if (b.dataset.j) { rekapJenis = b.dataset.j; store('cw_rkj', rekapJenis); return renderRekapInt(); }
    if (b.dataset.g) { rekapGrup = b.dataset.g; store('cw_rkg', rekapGrup); return renderRekapInt(); }
    if (b.dataset.s) { rekapSub = b.dataset.s; store('cw_rks', rekapSub); return renderRekapInt(); }
    if (b.dataset.a === 'muatRekap') return muatRekap();
    if (b.dataset.a === 'kartuTeladan') return bukaKartuTeladan();
    if (b.dataset.a === 'keluar') return logout();
    if (b.dataset.k) { rekapBuka[b.dataset.k] = !rekapBuka[b.dataset.k]; return renderRekapInt(); }
  });
  $('rekapIntView').addEventListener('input', (e) => {
    if (e.target.id !== 'rekapCari') return;
    rekapCari = e.target.value;
    const P = rekap && rekap[rekapJenis];
    if (P && P[rekapGrup] && $('rkList')) {
      const subAktif = rekapGrup === 'satpas' && NAMA_SUB[rekapSub] ? rekapSub : 'semua';
      $('rkList').innerHTML = rekapListHtml(subRekap(P[rekapGrup], subAktif));
    }
  });
  $('nilaiView').addEventListener('click', (e) => {
    const b = e.target.closest('[data-j],[data-a]');
    if (!b) return;
    if (b.dataset.j) { nilaiJenis = b.dataset.j; kejSemua = false; store('cw_nilai', nilaiJenis); return renderNilai(); }
    if (b.dataset.a === 'kejSemua') { kejSemua = true; return renderNilai(); }
    if (b.dataset.a === 'muatNilai') return muatNilai();
    if (b.dataset.a === 'keluar') return logout();
  });
  $('ceklokView').addEventListener('input', (e) => {
    if (e.target.id === 'ckNote') ck.note = e.target.value;
    if (e.target.id === 'ckLembur') ck.lembur = e.target.value;
  });

  $('laporView').addEventListener('click', (e) => {
    const el = e.target.closest('[data-a]');
    if (!el || sending) return;
    const a = el.dataset.a;
    if (a === 'keluar') return logout();
    if (a === 'cobaMuat') return reload();
    if (a === 'gps') return ambilLokasi(true);
    if (a === 'kirimAntre') { if (!navigator.onLine) return toast('Belum ada sinyal internet'); kirimAntre(); return renderLapor(); }
    if (a === 'tutupPesanAntre') aturPesanAntre(pin, '');
    if (a === 'kamera') return bukaKamera();
    if (a === 'ulangi') { ulangCW = true; draft.foto = ''; draft.tidak = false; draft.tinggal = false; ambilLokasi(); }
    if (a === 'modeTidak') draft.tidak = true;
    if (a === 'modeTinggal') { draft.tinggal = true; window.scrollTo(0, 0); }
    if (a === 'modeHadir') { draft.tidak = false; draft.tinggal = false; }
    if (a === 'alasan') draft.alasan = el.dataset.v;
    if (a === 'jenis') draft.jenis = el.dataset.v;
    if (a === 'kirimTinggal') {
      if (!draft.jenis) return toast('Pilih jenis tugas / kepentingan dulu');
      if (draft.note.trim().length < 3) return toast('Isi keterangan singkat tugas / kepentingan');
      return kirimLapor('tinggal', 'H');
    }
    if (a === 'kirimDatang' || a === 'kirimSelesai') {
      const r = myRow();
      if (!okLokasi(r)) return toast(alasanLokasi(r));
      if (draft.foto && serverNowMs() - draft.fotoMs > FOTO_MAKS_MENIT * 60000) {
        draft.foto = '';
        updateFoto();
        return toast('Foto sudah terlalu lama, ambil ulang foto');
      }
      if (!okFoto()) return toast('Ambil foto dari kamera dulu');
      return kirimLapor(a === 'kirimDatang' ? 'datang' : 'selesai', 'H');
    }
    if (a === 'kirimTidak') {
      if (!draft.alasan) return toast('Ketuk salah satu alasan dulu');
      return kirimLapor('tidak', draft.alasan);
    }
    renderLapor();
  });

  // ---------- Pengingat Lapor CW & Ceklok Satpas ----------
  // Banner di atas menu bila Lapor Datang / Lapor Selesai / Ceklok Masuk / Ceklok Pulang waktunya dan belum dilakukan.
  // Bila izin notifikasi diberikan, pengingat yang sama juga muncul sebagai notifikasi HP (sekali per kejadian per hari).
  // Berjalan selama aplikasi terbuka atau masih di latar belakang; aplikasi yang ditutup sepenuhnya tidak bisa memberi notifikasi.
  // Tidak aktif di masa uji coba (data.bebasWaktu) dan di hari libur.
  function butuhPengingat() {
    if (!data || $('app').hidden || data.bebasWaktu || data.pengawas) return null;
    const m = menitSekarang(), j = J();
    const r = !data.cwLibur && data.today && !hanyaCeklok(data) ? myRow() : null;
    if (r && fase(r) !== 'izinAdmin') {
      const l = laporOf(r) || {};
      if (!l.st && !l.datang && m >= j.buka && m <= j.tutup) {
        return m <= j.batasDatang
          ? { kunci: 'datang', mode: 'lapor', judul: 'Belum Lapor Datang', teks: 'Lapor Datang di titik tugas, batas tanpa terlambat pukul ' + jamTeks(j.batasDatang) + '.' }
          : { kunci: 'datang2', mode: 'lapor', judul: 'Segera Lapor Datang', teks: 'Sudah lewat ' + jamTeks(j.batasDatang) + ', laporan tercatat terlambat. Batas akhir pukul ' + jamTeks(j.tutup) + '.' };
      }
      if (!l.st && l.datang && m >= j.mulaiSelesai && m <= j.tutup) {
        return { kunci: 'selesai', mode: 'lapor', judul: 'Saatnya Lapor Selesai', teks: 'Buka tab Lapor CW, batas pukul ' + jamTeks(j.tutup) + '.' };
      }
    }
    const c = data.ceklok;
    if (c && c.kerja && c.masuk != null) {
      const f = ckFase();
      if (f === 'masuk' && m >= c.buka) {
        return m <= c.masuk
          ? { kunci: 'masuk', mode: 'ceklok', judul: 'Belum Ceklok Masuk', teks: 'Jam masuk pukul ' + jamTeks(c.masuk) + '.' }
          : { kunci: 'masuk2', mode: 'ceklok', judul: 'Segera Ceklok Masuk', teks: 'Sudah lewat jam masuk ' + jamTeks(c.masuk) + ', ceklok sekarang tercatat terlambat.' };
      }
      if (f === 'pulang' && c.pulang != null && m >= c.pulang && bukaPulangCk() == null && m <= (c.tutupLembur || c.tutup)) {
        return { kunci: 'pulang', mode: 'ceklok', judul: 'Jangan lupa Ceklok Pulang', teks: 'Jam pulang pukul ' + jamTeks(c.pulang) + '. Ceklok Pulang sebelum meninggalkan kantor (lembur: isi alasan).' };
      }
    }
    return null;
  }
  // Tombol Aktifkan langsung menyalakan pengingat di aplikasi (tanpa jendela izin browser): getar + bunyi singkat saat
  // pengingat baru muncul. Notifikasi HP di luar aplikasi hanya bila izin notifikasi situs sudah diberikan di browser.
  function pingAktif() { try { return localStorage.getItem('cw_ping_aktif') === '1'; } catch (e) { return false; } }
  let audioPing = null;
  function bunyiPing() {
    try {
      audioPing = audioPing || new (window.AudioContext || window.webkitAudioContext)();
      if (audioPing.state === 'suspended') audioPing.resume();
      [0, 0.35].forEach((t) => {
        const o = audioPing.createOscillator(), g = audioPing.createGain();
        o.frequency.value = 880; g.gain.value = 0.2;
        o.connect(g); g.connect(audioPing.destination);
        o.start(audioPing.currentTime + t); o.stop(audioPing.currentTime + t + 0.2);
      });
    } catch (e) { /* abaikan */ }
  }
  function aktifkanPing() {
    try { localStorage.setItem('cw_ping_aktif', '1'); } catch (x) { /* abaikan */ }
    bunyiPing();   // ketukan ini sekaligus membuka izin bunyi di halaman
    if (navigator.vibrate) navigator.vibrate(150);
    toast('🔔 Pengingat aktif');
    cekPengingat();
  }
  function peringatkan(p) {
    try {
      // tanggal lokal HP (bukan UTC) + NRP agar di HP bersama pengingat tidak saling menekan
      const hari = tglLokal(), kunci = 'cw_ping_' + (pin || '_') + '_' + p.kunci + '_' + hari;
      if (localStorage.getItem(kunci)) return;
      // buang tanda pengingat hari-hari sebelumnya agar memori HP tidak menumpuk
      Object.keys(localStorage).filter((k) => /^cw_ping_.+_\d/.test(k) && !k.endsWith('_' + hari)).forEach((k) => localStorage.removeItem(k));
      localStorage.setItem(kunci, '1');
    } catch (e) { return; }
    if (pingAktif()) { if (navigator.vibrate) navigator.vibrate([300, 150, 300]); bunyiPing(); }
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const opsi = { body: p.teks, icon: 'icon-192.png', tag: 'cw-' + p.kunci, data: { tab: p.mode }, vibrate: [200, 100, 200] };
    if (navigator.serviceWorker && navigator.serviceWorker.ready) {
      navigator.serviceWorker.ready.then((reg) => reg.showNotification(p.judul, opsi)).catch(() => { try { new Notification(p.judul, opsi); } catch (e) { /* abaikan */ } });
    } else { try { new Notification(p.judul, opsi); } catch (e) { /* abaikan */ } }
  }
  let lastPingHtml = '';
  function cekPengingat() {
    let el = $('pengingat');
    if (!el) {
      el = document.createElement('div');
      el.id = 'pengingat';
      el.hidden = true;
      $('mode').insertAdjacentElement('afterend', el);
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-ping]');
        if (!b) return;
        if (b.dataset.ping === 'aktif') {
          aktifkanPing();
        } else if (b.dataset.ping === 'tutup') {
          try { localStorage.setItem('cw_ping_nanti', '1'); } catch (x) { /* abaikan */ }
          cekPengingat();
        } else {
          const tab = document.querySelector('#mode button[data-m="' + b.dataset.ping + '"]');
          if (tab) tab.click();
        }
      });
    }
    const p = butuhPengingat();
    let tolak = false;
    try { tolak = !!localStorage.getItem('cw_ping_nanti'); } catch (e) { /* abaikan */ }
    let html = '';
    if (p) {
      peringatkan(p);
      const tombolBuka = mode !== p.mode ? '<button class="btn" data-ping="' + p.mode + '">' + (p.mode === 'ceklok' ? 'Buka Ceklok Satpas' : 'Buka Lapor CW') + '</button>' : '';
      const tombolAktif = !pingAktif() ? '<button class="btn" data-ping="aktif">🔔 Aktifkan pengingat</button>' : '';
      html = '<div class="step"><div class="gps far"><b>⏰ ' + esc(p.judul) + '</b>' + esc(p.teks) +
        (tombolBuka || tombolAktif ? '<div style="margin-top:8px">' + [tombolBuka, tombolAktif].filter(Boolean).join(' ') + '</div>' : '') + '</div></div>';
    } else if (!pingAktif() && !tolak && !$('app').hidden && data && !data.pengawas) {
      html = '<div class="step"><div class="gps"><b>🔔 Aktifkan pengingat</b>HP bergetar dan berbunyi bila Lapor / Ceklok belum dilakukan. ' +
        '<div style="margin-top:8px"><button class="btn" data-ping="aktif">Aktifkan</button> <button class="btn" data-ping="tutup">Nanti</button></div></div></div>';
    }
    if (html) {
      if (html !== lastPingHtml) { el.innerHTML = html; lastPingHtml = html; }
      el.hidden = false;
    } else {
      el.hidden = true;
    }
  }
  setInterval(cekPengingat, 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) cekPengingat(); });
  let pingKlikTimer = 0;
  document.addEventListener('click', () => { clearTimeout(pingKlikTimer); pingKlikTimer = setTimeout(cekPengingat, 700); });
  setTimeout(cekPengingat, 2500);

  // jam berjalan: ganti fase otomatis (mis. 07.00 → Lapor Selesai) dan segarkan lokasi tiap menit
  let detak = 0;
  setInterval(() => {
    if (!data || $('app').hidden || sending || document.hidden) return;
    if (cekGantiHari(false)) return;
    if (adaAntre()) kirimAntre();
    if (mode === 'ceklok' && data.ceklok) {
      const f = ckFase();
      const ganti = f !== lastCkFase;
      // sedang mengetik: tunggu sampai selesai (keyboard HP tidak ditutup), fase baru tampil di detak berikutnya
      if (!sedangMengetik() && (ganti || ['masuk', 'pulang'].includes(f))) renderCeklok();
      if (ganti) sesuaikanGps();
      if (++detak % 3 === 0 && butuhGps()) ambilLokasi();
      return;
    }
    if (mode !== 'lapor') return;
    const r = myRow();
    if (!r) return;
    const f = fase(r);
    const ganti = f !== lastFase;
    if (!sedangMengetik() && (ganti || f === 'tunggu')) renderLapor();
    if (ganti) sesuaikanGps();
    if (++detak % 3 === 0 && butuhGps()) ambilLokasi();
  }, 20000);
  $('laporView').addEventListener('input', (e) => { if (e.target.id === 'laporNote') draft.note = e.target.value; });
  // aksesibilitas keyboard (Enter/Spasi) untuk baris akordeon yang bisa dibuka-tutup
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const el = e.target;
    if (!el || !el.matches || !el.matches('[role="button"][tabindex="0"]')) return;
    e.preventDefault();
    el.click();
  });
  $('mode').onclick = (e) => {
    const b = e.target.closest('button');
    // pindah tab tidak menunggu data server: tampilkan data yang ada, pembaruan berjalan di belakang
    if (!b || sending) return;
    // Rekap Integritas: rekap tersimpan langsung tampil, server hanya bila perlu (atau tab diketuk lagi)
    if (b.dataset.m === 'rekapInt' && data) {
      const ulang = mode === 'rekapInt';
      mode = 'rekapInt';
      sesuaikanGps();
      render();
      window.scrollTo(0, 0);
      return ulang || rekapPerluMuat() ? muatRekap() : undefined;
    }
    // Pembinaan: daftar tersimpan langsung tampil, server hanya bila perlu (atau tab diketuk lagi)
    if (b.dataset.m === 'pembinaan' && data) {
      const ulang = mode === 'pembinaan';
      mode = 'pembinaan';
      sesuaikanGps();
      render();
      window.scrollTo(0, 0);
      return ulang || pembPerluMuat() ? muatPembinaan() : undefined;
    }
    // Pantauan: data tersimpan langsung tampil, diperbarui dari server bila lebih dari 2 menit (atau tab diketuk lagi)
    if (b.dataset.m === 'pantauan' && data) {
      const ulang = mode === 'pantauan';
      mode = 'pantauan';
      sesuaikanGps();
      render();
      window.scrollTo(0, 0);
      return ulang || pantPerluMuat() ? muatPantauan() : undefined;
    }
    // Nilai Saya: tidak memakai GPS / kamera; nilai tersimpan langsung tampil, server hanya bila perlu
    if (b.dataset.m === 'nilai' && data) {
      const ulang = mode === 'nilai';
      mode = 'nilai';
      store('cw_mode', 'nilai');
      sesuaikanGps();   // pantauan di luar radius tetap berjalan selama tab Nilai Saya dibuka; kalau tidak wajib, matikan GPS
      render();
      window.scrollTo(0, 0);
      return ulang || nilaiPerluMuat() ? muatNilai() : undefined;
    }
    if (b.dataset.m === mode && mode === 'adminMasuk') return;
    // ketuk tab aktif (atau saat data gagal dimuat): ambil data terbaru tanpa menghilangkan editan Rekap Admin
    if (!data || b.dataset.m === mode) {
      if (memuat) return;
      if (mode === 'rekap' && data) {
        if (dirtyCount() && data.day !== data.today && !confirm('Perubahan rekap yang belum disimpan akan hilang. Lanjut?')) return;
        return reload(data.day);
      }
      return reload(data && data.today);
    }
    if ((b.dataset.m === 'lapor' || b.dataset.m === 'ceklok') && dirtyCount() && data.day !== data.today &&
      !confirm('Perubahan rekap yang belum disimpan akan hilang. Lanjut?')) return;
    mode = b.dataset.m;
    store('cw_mode', mode);
    draft.foto = ''; draft.fotoMs = 0;
    render();
    sesuaikanGps();
    window.scrollTo(0, 0);
  };

  // anggota: "Keluar" (ganti akun NRP); admin: "Bukan saya" (pilih nama lain)
  function gantiBtn() { return '<button class="link muted-link" data-a="keluar">Keluar</button>'; }

  function logout() {
    if (antreSaya().length && !confirm('Ada laporan yang belum terkirim. Bila keluar, laporan itu baru terkirim setelah Anda masuk lagi dengan NRP yang sama. Keluar?')) return;
    if (tutupKamera) tutupKamera();
    hentikanGps();
    pin = '';
    store('cw_pin', '');
    kode = '';
    store('cw_kode', '');
    store('cw_mode', '');
    store('cw_data', '');
    store('cw_nilai_d', '');
    store('cw_rekap_d', '');
    store('cw_pembinaan_d', '');
    store('cw_pantauan_d', '');
    store('cw_putus', '');
    data = null;
    dataTgl = '';
    me = '';
    mintaAdmin = false;
    edits = {};
    noteEdits = {};
    showNeed = false;
    [koreksi, openNote, closed, rekapBuka, pembBuka, pantBuka, putus, refPutus].forEach((o) => {
      Object.keys(o).forEach((k) => delete o[k]);
    });
    pantSaring.ck = ''; pantSaring.cw = '';
    rekapTeladan = null;
    nilai = null; nilaiAt = 0;
    rekap = null; rekapAt = 0;
    pemb = null; pembAt = 0;
    pant = null; pantAt = 0;
    draft = newDraft();
    sampelGps = [];
    terakhirOk = null;
    Object.assign(ck, { tidak: false, alasan: '', note: '', keluar: false, jenis: '', lembur: '' });
    ulangCW = false; ulangCk = false;
    // pesan / pencarian milik NRP sebelumnya tidak terbawa ke NRP berikutnya di HP yang sama
    pesanAntre = ''; rekapCari = ''; luar = null; kejSemua = false;
    $('pin').value = '';
    $('pin').type = 'password';
    if ($('btnPinToggle')) { $('btnPinToggle').textContent = 'Lihat'; $('btnPinToggle').setAttribute('aria-pressed', 'false'); }
    showLogin('');
  }

  function showLogin(msg) {
    hentikanGps();
    $('app').hidden = true;
    $('saveBar').hidden = true;
    $('login').hidden = false;
    $('loginMsg').textContent = msg || '';
  }

  function goDay(d) {
    if (dirtyCount() && !confirm('Perubahan belum disimpan akan hilang. Lanjut?')) {
      $('day').value = data.day;
      return;
    }
    reload(d);
  }

  $('btnLogin').onclick = () => {
    const masuk = $('pin').value.trim();
    if (!masuk) {
      $('loginMsg').textContent = 'Masukkan NRP terlebih dahulu';
      $('pin').focus();
      return;
    }
    pin = masuk;
    store('cw_pin', pin);
    $('loginMsg').textContent = '';
    $('login').hidden = true;
    mulai();
  };
  if ($('btnPinToggle')) {
    $('btnPinToggle').onclick = () => {
      const lihat = $('pin').type === 'password';
      $('pin').type = lihat ? 'text' : 'password';
      $('btnPinToggle').textContent = lihat ? 'Tutup' : 'Lihat';
      $('btnPinToggle').setAttribute('aria-label', lihat ? 'Sembunyikan NRP' : 'Tampilkan NRP');
      $('btnPinToggle').setAttribute('aria-pressed', lihat ? 'true' : 'false');
    };
  }
  $('pin').onkeydown = (e) => { if (e.key === 'Enter') $('btnLogin').click(); };
  $('day').onchange = (e) => goDay(Number(e.target.value));
  $('prevDay').onclick = () => goDay(data.day - 1);
  $('nextDay').onclick = () => goDay(data.day + 1);
  $('btnReload').onclick = () => goDay(data && data.day);
  $('btnLogout').onclick = () => { if (!dirtyCount() || confirm('Perubahan belum disimpan akan hilang. Keluar?')) logout(); };
  $('btnSave').onclick = saveData;
  $('onlyTH').checked = load('cw_ringkas') === '1';
  $('onlyTH').onchange = () => { store('cw_ringkas', $('onlyTH').checked ? '1' : ''); if (data) renderWa(); };
  $('btnCopy').onclick = async () => {
    try {
      await navigator.clipboard.writeText($('waText').value);
      toast('✓ Teks disalin');
    } catch (e) {
      $('waText').select();
      try {
        if (document.execCommand('copy')) { toast('✓ Teks disalin'); return; }
      } catch (y) { /* gagal */ }
      toast('Tidak bisa menyalin otomatis');
    }
  };
  window.addEventListener('beforeunload', (e) => { if (sending || (data && dirtyCount())) e.preventDefault(); });

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  }

  // ---------- Pasang aplikasi di HP ----------
  const GUIDE = {
    ios: {
      title: 'Pasang di iPhone',
      steps: ['Ketuk tombol <b>Bagikan</b> <span class="ios-share">⬆︎</span> di bawah layar Safari.',
        'Pilih <b>Tambahkan ke Layar Utama</b>.', 'Ketuk <b>Tambah</b> di pojok kanan atas.'],
      note: 'Harus dibuka di Safari. Di Chrome iPhone menu ini tidak tersedia.'
    },
    android: {
      title: 'Pasang di Android',
      steps: ['Ketuk menu <b>⋮</b> di pojok kanan atas browser.',
        'Pilih <b>Instal aplikasi</b> atau <b>Tambahkan ke layar utama</b>.', 'Ketuk <b>Instal</b> / <b>Tambahkan</b>.'],
      note: 'Paling lancar di Google Chrome.'
    }
  };
  let installPrompt = null;
  const ua = navigator.userAgent;
  const isIos = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /android/i.test(ua);
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  let dismissedAt = Number(load('cw_install_tutup')) || 0;
  function canOffer() { return !standalone && Date.now() - dismissedAt > 3 * 24 * 3600 * 1000; }

  function showInstallBar(hint) {
    if (!canOffer()) return;
    if (hint) $('installHint').textContent = hint;
    $('installBar').hidden = false;
  }
  let tutupInstallSheet = null;
  function showGuide(kind) {
    const g = GUIDE[kind];
    $('sheetTitle').textContent = g.title;
    $('sheetSteps').innerHTML = g.steps.map((s) => '<li>' + s + '</li>').join('');
    $('sheetNote').textContent = g.note;
    $('installSheet').hidden = false;
    tutupInstallSheet = ikatTutupOverlay(() => { $('installSheet').hidden = true; tutupInstallSheet = null; });
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    installPrompt = e;
    showInstallBar('Buka langsung dari layar utama, tanpa browser.');
  });
  window.addEventListener('appinstalled', () => { $('installBar').hidden = true; toast('✓ Aplikasi terpasang'); });
  if (isIos) showInstallBar('Ketuk Pasang untuk melihat caranya.');
  // browser Android yang tidak memunculkan dialog instal: tampilkan panduan manual
  else if (isAndroid) setTimeout(() => { if (!installPrompt) showInstallBar('Ketuk Pasang untuk melihat caranya.'); }, 2500);

  $('btnInstall').onclick = async () => {
    if (installPrompt) {
      installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      installPrompt = null;
      if (choice.outcome === 'accepted') $('installBar').hidden = true;
      return;
    }
    showGuide(isIos ? 'ios' : 'android');
  };
  $('btnInstallClose').onclick = () => { $('installBar').hidden = true; dismissedAt = Date.now(); store('cw_install_tutup', String(dismissedAt)); };
  $('btnSheetOk').onclick = () => { if (tutupInstallSheet) tutupInstallSheet(); else $('installSheet').hidden = true; };
  $('installSheet').onclick = (e) => { if (e.target === $('installSheet')) { if (tutupInstallSheet) tutupInstallSheet(); else $('installSheet').hidden = true; } };

  if ('serviceWorker' in navigator) {
    let punyaSw = !!navigator.serviceWorker.controller;
    let bannerSw = false;
    let swCekAt = Date.now();
    function tampilkanUpdateSw() {
      if (bannerSw || !document.body) return;
      bannerSw = true;
      const b = document.createElement('div');
      b.className = 'sw-update';
      b.setAttribute('role', 'status');
      b.innerHTML = '<span>Versi aplikasi baru tersedia.</span>' +
        '<button type="button" class="btn">Muat ulang</button>' +
        '<button type="button" class="sw-tutup" aria-label="Tutup">×</button>';
      const tmbl = b.querySelectorAll('button');
      tmbl[0].onclick = () => {
        if ((sending || dirtyCount()) && !confirm('Ada proses / perubahan yang belum disimpan. Tetap muat ulang?')) return;
        location.reload();
      };
      tmbl[1].onclick = () => b.remove();
      document.body.appendChild(b);
    }
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (punyaSw) tampilkanUpdateSw();
      punyaSw = true;
    });
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').then((reg) => {
        document.addEventListener('visibilitychange', () => {
          if (!document.hidden && navigator.onLine && Date.now() - swCekAt > 30 * 60000) {
            swCekAt = Date.now();
            reg.update().catch(() => {});
          }
        });
      }).catch(() => {});
    });
  }

  // pintasan ikon layar utama (manifest shortcuts: ?tab=lapor|ceklok|nilai)
  const tabParam = (new URLSearchParams(location.search)).get('tab');
  let tabShortcut = ['lapor', 'ceklok', 'nilai'].includes(tabParam) ? tabParam : '';
  if (tabShortcut) {
    try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { /* abaikan */ }
  }

  // buka aplikasi: tampilkan data tersimpan (bila ada) seketika, GPS & data server diambil bersamaan
  function mulai() {
    $('app').hidden = false;
    $('mode').hidden = false;
    const c = bacaCache();
    pesanAntre = bacaPesanAntre()[pin] || '';
    bacaCacheNilai();
    bacaCacheRekap();
    bacaCachePembinaan();
    bacaCachePantauan();
    // laporan tertunda dari hari lain tidak bisa dikirim lagi (server menolak): buang agar memori HP tidak penuh foto
    bersihkanAntreLama();
    bersihkanLuarLama();
    const pilihAwal = tabShortcut || load('cw_mode');
    tabShortcut = '';
    mode = pilihAwal === 'nilai' ? 'nilai' : pilihAwal === 'ceklok' && (!c || c.ceklok) ? 'ceklok' : 'lapor';
    if (c) {
      data = c;
      dataTgl = tglLokal();
      me = c.me ? String(c.me) : '';
      if (c.ceklok && !c.me && mode === 'lapor') mode = 'ceklok';
      if (c.pengawas) mode = 'rekapInt';
      render();
      sesuaikanGps();
    }
    if (!c || !c.pengawas) sinkronJam();
    // ID HP dipulihkan dulu (IndexedDB / Cache Storage) sebelum permintaan pertama ke server; bila ID di localStorage
    // sudah sah, hpSiap tidak mengubahnya (hanya menulis cadangan), jadi data langsung dimuat tanpa menunggu
    (sahHp(HP_ID) ? reload() : hpSiap.then(() => reload())).then(() => antreSiap).then(() => { kirimAntre(); kirimLuar(); });
  }

  if (pin) mulai(); else showLogin();
  // pengaman.js: aplikasi berhasil dimulai (error sesudah ini hanya memunculkan bilah "Muat ulang")
  if (window.CW_PENGAMAN) window.CW_PENGAMAN.siap();
})();
