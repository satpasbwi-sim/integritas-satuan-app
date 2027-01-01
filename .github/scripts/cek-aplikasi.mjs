// Pemeriksaan otomatis sebelum aplikasi tayang (dijalankan GitHub Actions, lihat .github/workflows/pages.yml).
// Bila ada yang gagal, deploy dibatalkan dan situs tetap memakai versi lama yang sehat.
//   1. File yang dipakai index.html, sw.js (SHELL), dan manifest.json (icons & shortcuts) ada di folder web/
//   2. manifest.json berformat JSON yang benar
//   3. Aplikasi dibuka di browser (Chromium) tanpa error JavaScript pada seluruh skenario utama:
//      - layar login (HP baru) + validasi NRP kosong & tombol Lihat/Tutup NRP
//      - sudah login dengan jawaban error server (tahan gagal jaringan)
//      - Anggota Satpas Polri (Lapor CW · Ceklok Satpas · Nilai Saya)
//      - Anggota PHL Satpas (khusus Ceklok Satpas)
//      - Anggota unit (Ceklok Samsat Banyuwangi)
//      - Pengawas dalam mode gelap (Rekap Integritas · Pembinaan · Pantauan)
//      - Admin (Rekap Admin, edit status, teks WhatsApp)
//      - Antrean offline + migrasi localStorage -> IndexedDB ('cw-antre')
//      - Gangguan di lapangan (skenario 8-15): penyimpanan HP macet, laporan tertunda lewat hari, ganti hari tanpa
//        sinyal, HP memakai zona WITA, ketuk notifikasi, berkas lama saat pembaruan, GPS mati, sinyal sangat lambat
// Server Apps Script asli TIDAK dihubungi: semua permintaan ke script.google.com dijawab tiruan.
// Catatan rollback: pemeriksaan fitur baru bersifat adaptif agar rollback ke commit web/ lama tetap lolos.
// Jalankan sendiri: node .github/scripts/cek-aplikasi.mjs   (perlu: npm install playwright)
//   UJI_CHANNEL=msedge  memakai Microsoft Edge yang sudah terpasang di laptop (tanpa mengunduh Chromium)
//   UJI_BAGIAN=1/3      hanya sepertiga skenario pertama; jalankan 1/3, 2/3, 3/3 bersamaan agar cepat selesai
//   UJI_PAKSA=1         skenario 8-15 tetap dijalankan pada kode lama (untuk membuktikan masalahnya)
import { readFileSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { join, extname, normalize } from 'node:path';
import { createRequire } from 'node:module';

const WEB = join(process.cwd(), 'web');
const gagal = [];
const salah = (m) => { gagal.push(m); console.error('✗ ' + m); };
const benar = (m) => console.log('✓ ' + m);

// ---------- 1 & 2: berkas & manifest ----------
const html = readFileSync(join(WEB, 'index.html'), 'utf8');
const appJs = existsSync(join(WEB, 'app.js')) ? readFileSync(join(WEB, 'app.js'), 'utf8') : '';
const rujukan = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1])
  .filter((u) => !/^(https?:|data:|#|mailto:)/.test(u));
const sw = readFileSync(join(WEB, 'sw.js'), 'utf8');
const shell = (sw.match(/SHELL\s*=\s*\[([^\]]*)\]/) || [, ''])[1].match(/'([^']+)'/g) || [];

let manifestIcons = [];
try {
  const m = JSON.parse(readFileSync(join(WEB, 'manifest.json'), 'utf8'));
  benar('manifest.json valid');
  manifestIcons = [
    ...(Array.isArray(m.icons) ? m.icons.map((i) => i && i.src) : []),
    ...(Array.isArray(m.shortcuts) ? m.shortcuts.flatMap((s) => (Array.isArray(s && s.icons) ? s.icons.map((i) => i && i.src) : [])) : [])
  ].filter(Boolean);
} catch (e) {
  salah('manifest.json tidak valid: ' + e.message);
}

for (const f of new Set([...rujukan, ...shell.map((s) => s.slice(1, -1)).filter((s) => s !== './'), ...manifestIcons])) {
  if (existsSync(join(WEB, f))) benar('ada: ' + f); else salah('file tidak ada di web/: ' + f);
}

// ---------- 3: buka aplikasi di browser ----------
const JENIS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const diminta = {};   // berapa kali tiap berkas benar-benar diminta ke server
const server = createServer((req, res) => {
  const jalur = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, '');
  const f = join(WEB, jalur || 'index.html');
  if (!f.startsWith(WEB) || !existsSync(f)) { res.writeHead(404); res.end(); return; }
  diminta[jalur] = (diminta[jalur] || 0) + 1;
  // sama seperti GitHub Pages: browser boleh menyimpan berkas 10 menit
  res.writeHead(200, { 'Content-Type': JENIS[extname(f)] || 'application/octet-stream', 'Cache-Control': 'max-age=600' });
  res.end(readFileSync(f));
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const alamat = 'http://127.0.0.1:' + server.address().port + '/';

const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch(Object.assign(
  { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] },   // kamera tiruan
  process.env.UJI_CHANNEL ? { channel: process.env.UJI_CHANNEL } : {}));

// data tiruan standar sesuai struktur Apps Script
const BULAN_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
function dataDasar() {
  const now = new Date();
  const ms = Date.now();
  return {
    bulan: BULAN_ID[now.getMonth()],
    tahun: String(now.getFullYear()),
    day: now.getDate(),
    lastDay: 31,
    today: now.getDate(),
    cwLibur: false,
    radius: 100,
    jadwal: { buka: 360, batasDatang: 390, mulaiSelesai: 420, tutup: 435 },
    bebasWaktu: false,
    now: 375,
    serverMs: ms,
    jamTanda: ms + '.0123456789abcdef01234567',
    tugasMendadak: ['Perintah pimpinan', 'Pelayanan', 'Rapat/Dinas', 'Keluarga', 'Lainnya'],
    tz: 'Asia/Jakarta',
    codes: [{ code: 'H', label: 'Hadir' }, { code: 'S', label: 'Sakit' }, { code: 'I', label: 'Izin' }, { code: 'D', label: 'Dinas' }],
    rows: [],
    lapor: {},
    catatan: {}
  };
}
function ceklokMock(nama, pangkat) {
  return {
    nama, pangkat, pokja: pangkat === 'PHL' ? 'Pelayanan' : 'Uji Praktik',
    lat: -8.2, lng: 114.37, radius: 100, bebasLokasi: false, khusus: '',
    buka: 420, tutup: 900, tutupLembur: 1260, lemburMin: 30,
    kerja: true, libur: '', masuk: 480, pulang: 780,
    izin: [{ code: 'S', label: 'Sakit' }, { code: 'I', label: 'Izin' }],
    tugasMendadak: ['Perintah pimpinan', 'Pelayanan', 'Lainnya'],
    hariIni: {}
  };
}
const NILAI_MOCK = {
  nama: 'BRIPKA BUDI',
  harian: {
    periode: '3 Des 2026', sampai: '2026-12-03', sementara: true, skor: 92, predikat: 'Sangat Baik', peringkat: 2, jumlah: 24,
    unsur: [{ n: 'Kehadiran CW', v: 100 }, { n: 'Ceklok Satpas', v: 90 }, { n: 'Ketepatan waktu', v: 96 }],
    catatan: ['Terlambat 2 mnt'], diperbarui: '03/12/2026 09.00',
    detail: {
      cw: ['06.10–07.05', 'ok'], masuk: ['08.02 (telat 2 mnt)', 'warn'],
      urut: { hari: 1, h100: 0, beruntun: 0, awal: 5 },
      kejadian: [{ tgl: '2026-12-03', u: 'tepat', t: 'Ceklok Masuk terlambat 2 mnt' }]
    }
  },
  mingguan: {
    periode: '23–29 Nov 2026', sampai: '2026-11-29', sementara: false, skor: 100, predikat: 'Sangat Baik', peringkat: 1, jumlah: 24, jumlah100: 2,
    unsur: [{ n: 'Kehadiran CW', v: 100 }], catatan: [], diperbarui: '30/11/2026 07.30',
    detail: { urut: { hari: 5, h100: 5, beruntun: 5, awal: 10, teladan: true } }
  },
  riwayat: { hari: 7, baris: [{ tgl: '2026-12-03', jam: '06.10', sumber: 'CW', status: 'DATANG', lokasi: 'ok', foto: 'SESUAI', selisih: 0, tunda: 0 }] }
};
const REKAP_MOCK = {
  harian: {
    satpas: {
      periode: '3 Des 2026', sementara: true, diperbarui: '03/12 09.00',
      baris: [
        { nrp: '11111111', nama: 'BRIPKA BUDI', phl: false, skor: 95, predikat: 'Sangat Baik', peringkat: 1, unsur: [{ n: 'Ceklok', v: 100 }], catatan: [], detail: { ket: 'Loket', cw: ['06.10', 'ok'], masuk: ['07.45', 'ok'], urut: { hari: 1, h100: 1, beruntun: 1, awal: 15 } } },
        { nrp: '23', nama: 'ANDI PHL', phl: true, skor: 85, predikat: 'Baik', peringkat: 2, unsur: [{ n: 'Ceklok', v: 85 }], catatan: ['Terlambat'], detail: { ket: 'PHL', masuk: ['08.10', 'warn'] } }
      ]
    }
  }
};
const PEMBINAAN_MOCK = {
  minggu: ['2026-11-16', '2026-11-23'], diperbarui: '30/11 07.30',
  daftar: [{ nrp: '22222222', nama: 'BRIPTU CONTOH', pokja: 'Uji Teori', skor: [92, 84, 76], turun: 16, predikat: 'Cukup', unsur: 'Ketepatan waktu', catatan: ['Terlambat 2x'] }]
};
const PANTAUAN_MOCK = {
  lingkup: 'satpas', hanyaResmi: true, diperbarui: '03/12 09.00', fotoHari: 7, fotoSimpan: 30,
  cekFoto: ['SESUAI', 'WAJAH TIDAK JELAS', 'TIDAK SESUAI'],
  hariIni: {
    ceklok: {
      baris: [
        { nrp: '11111111', nama: 'BRIPKA BUDI', pokja: 'Loket', phl: false, masuk: '07.45', telat: 0, pulang: '', status: 'hadir', ket: '' },
        { nrp: '23', nama: 'ANDI PHL', pokja: 'PHL', phl: true, masuk: '', telat: 0, pulang: '', status: 'belum', ket: '' }
      ]
    }
  },
  pola: {
    hari: 7,
    daftar: [{
      nrp: '11111111', nama: 'BRIPKA BUDI', phl: false, bobot: 3, ringkas: { lokasi: 1 },
      kejadian: [{ tgl: '2026-12-03', jam: '07.45', sumber: 'CEKLOK', jenis: 'lokasi', ket: 'pola GPS', verif: '', ref: { sumber: 'CEKLOK', baris: 2, ms: 1700000000000, nama: 'BRIPKA BUDI' } }]
    }]
  },
  foto: [{ tgl: '2026-12-03', jam: '07.45', sumber: 'CEKLOK', tahap: 'MASUK', nama: 'BRIPKA BUDI', phl: false, foto: 'https://drive.google.com/file/d/12345678901234567890/view', ref: { sumber: 'CEKLOK', baris: 2, ms: 1700000000000, nama: 'BRIPKA BUDI' } }],
  persetujuan: { menunggu: [], sering: [] },
  hp: []
};

const [bagian, dariBagian] = (process.env.UJI_BAGIAN || '1/1').split('/').map(Number);
let urutanUji = 0;
const giliran = () => urutanUji++ % dariBagian === bagian - 1;

async function uji(nama, opsi = {}) {
  if (!giliran()) return;
  const { siapkan, siapkanArg, jawab, aksi, ctxOpsi } = opsi;
  const ctx = await browser.newContext(Object.assign({
    permissions: ['geolocation', 'camera'],
    timezoneId: 'Asia/Jakarta',
    geolocation: { latitude: -8.2, longitude: 114.37 }
  }, ctxOpsi || {}));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', (ev) => {
      window.__csp.push(ev.violatedDirective + ': ' + (ev.blockedURI || ev.sourceFile || 'inline'));
    });
  });
  await page.route(/script\.google(usercontent)?\.com/, async (r) => {
    const req = r.request();
    const url = req.url();
    if (url.includes('action=logError')) {
      errors.push('pengaman.js mengirim error: ' + (req.postData() || '').slice(0, 300));
    }
    const u = new URL(url);
    if (appJs.includes('postBaca') && (u.searchParams.has('pin') || u.searchParams.has('kode'))) {
      errors.push('kredensial NRP/kode bocor ke URL query: ' + url.slice(0, 120));
    }
    let bodyObj = null;
    if (req.method() === 'POST') {
      try { bodyObj = JSON.parse(req.postData() || 'null'); } catch (e) { bodyObj = null; }
    }
    const act = u.searchParams.get('action') || (bodyObj && bodyObj.action) || '';
    const out = jawab ? await jawab(act, req, bodyObj) : { error: 'uji otomatis' };
    if (out === null) return r.abort().catch(() => {});   // null = tanpa sinyal
    return r.fulfill({ contentType: 'application/json', body: JSON.stringify(out) }).catch(() => {});
  });
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  if (siapkan) await page.addInitScript(siapkan, siapkanArg);
  await page.goto(alamat, { waitUntil: 'load' });
  await page.waitForTimeout(1500);

  let ekstraGagal = '';
  try {
    if (aksi) {
      const msg = await aksi(page, ctx);
      if (msg) ekstraGagal = msg;
    }
  } catch (e) {
    ekstraGagal = 'aksi uji gagal: ' + e.message;
  }

  const hasil = await page.evaluate(() => ({
    gagal: !!document.getElementById('cwGagal'),
    login: !document.getElementById('login').hidden,
    app: !document.getElementById('app').hidden,
    csp: window.__csp || [],
    log: window.CW_PENGAMAN ? window.CW_PENGAMAN.log() : 'pengaman.js tidak termuat'
  }));

  if (errors.length) salah(nama + ': error JavaScript: ' + errors.join(' | '));
  else if (hasil.csp.length) salah(nama + ': pelanggaran CSP: ' + hasil.csp.join(' | '));
  else if (ekstraGagal) salah(nama + ': ' + ekstraGagal);
  else if (hasil.gagal) salah(nama + ': layar "Aplikasi gagal dibuka" muncul: ' + JSON.stringify(hasil.log));
  else if (typeof hasil.log === 'string' && html.includes('pengaman.js')) salah(nama + ': ' + hasil.log);
  else if (!hasil.login && !hasil.app) salah(nama + ': layar login maupun aplikasi tidak tampil');
  else benar(nama + ': lolos tanpa error');
  await ctx.close();
}

// Skenario 1: Layar login (HP baru) + validasi NRP kosong & toggle Lihat/Tutup
await uji('Layar login (HP baru)', {
  aksi: async (page) => {
    if (html.includes('btnPinToggle')) {
      await page.click('#btnPinToggle');
      const tipe = await page.getAttribute('#pin', 'type');
      if (tipe !== 'text') return 'toggle NRP tidak mengubah input menjadi text';
      await page.click('#btnPinToggle');
    }
    if (appJs.includes('Masukkan NRP terlebih dahulu')) {
      await page.click('#btnLogin');
      const msg = (await page.textContent('#loginMsg')) || '';
      if (!msg.trim()) return 'login NRP kosong tidak menampilkan pesan peringatan';
    }
    return '';
  }
});

// Skenario 2: Sudah login, server mengembalikan error (tahan gangguan jaringan)
await uji('Sudah login (server error tiruan)', {
  siapkan: () => {
    if (!sessionStorage.getItem('uji')) { sessionStorage.setItem('uji', '1'); localStorage.setItem('cw_pin', '00000000'); }
  }
});

// Skenario 3: Anggota Satpas Polri (Lapor CW + Ceklok Satpas + Nilai Saya)
await uji('Anggota Satpas Polri (Lapor CW, Ceklok, Nilai Saya)', {
  siapkan: () => { localStorage.setItem('cw_pin', '11111111'); },
  jawab: (act) => {
    if (act === 'jam') return { serverMs: Date.now(), jamTanda: Date.now() + '.0123456789abcdef01234567', now: 375 };
    if (act === 'nilai') return NILAI_MOCK;
    return Object.assign(dataDasar(), {
      role: 'anggota', me: '1', nama: 'BRIPKA BUDI',
      rows: [{ row: 7, no: '1', petugas: 'BRIPKA BUDI', lokasi: 'Simpang Lima', wilayah: 'KOTA', jam: '06.00-07.15', jml: 1, status: '', lat: -8.2, lng: 114.37 }],
      ceklok: ceklokMock('BRIPKA BUDI', 'BRIPKA')
    });
  },
  aksi: async (page) => {
    await page.waitForSelector('#laporView:not([hidden])', { timeout: 5000 });
    await page.waitForSelector('#btnModeCeklok:not([hidden])', { timeout: 5000 });
    await page.click('#btnModeCeklok');
    await page.waitForSelector('#ceklokView:not([hidden])', { timeout: 5000 });
    await page.click('#btnModeNilai');
    await page.waitForSelector('#nilaiView:not([hidden])', { timeout: 5000 });
    await page.waitForFunction(() => (document.getElementById('nilaiView')?.textContent || '').includes('Sangat Baik'), { timeout: 5000 });
    return '';
  }
});

// Skenario 4: Anggota PHL Satpas (khusus Ceklok Satpas)
await uji('Anggota PHL Satpas (khusus Ceklok)', {
  siapkan: () => { localStorage.setItem('cw_pin', '23'); },
  jawab: (act) => {
    if (act === 'jam') return { serverMs: Date.now(), jamTanda: Date.now() + '.0123456789abcdef01234567', now: 450 };
    if (act === 'nilai') return NILAI_MOCK;
    return Object.assign(dataDasar(), { role: 'anggota', me: null, nama: 'ANDI PHL', ceklok: ceklokMock('ANDI PHL', 'PHL') });
  },
  aksi: async (page) => {
    await page.waitForSelector('#ceklokView:not([hidden])', { timeout: 5000 });
    if (await page.isVisible('#btnModeLapor')) return 'tab Lapor CW seharusnya tersembunyi untuk PHL';
    return '';
  }
});

// Skenario 4b: anggota unit (Samsat, Gakkum, Turjagwali): ceklok memakai nama unitnya, jam & titik belum diatur tetap jalan
if (/function unitCk\(/.test(appJs)) await uji('Anggota unit (Ceklok Samsat Banyuwangi)', {
  siapkan: () => { localStorage.setItem('cw_pin', '44444444'); },
  jawab: (act) => {
    if (act === 'jam') return { serverMs: Date.now(), jamTanda: Date.now() + '.0123456789abcdef01234567', now: 450 };
    if (act === 'nilai') return NILAI_MOCK;
    return Object.assign(dataDasar(), { role: 'anggota', me: null, nama: 'AIPTU CONTOH',
      ceklok: Object.assign(ceklokMock('AIPTU CONTOH', 'AIPTU'), { unit: 'Samsat Banyuwangi', kantor: 'kantor Samsat Banyuwangi', pokja: 'BA CETAK STNK',
        lat: null, lng: null, bebasLokasi: true, khusus: 'Titik kantor belum diatur', buka: 0, tutup: 1439, tutupLembur: 1439, masuk: null, pulang: null,
        hariIni: { masuk: { jam: '07.20', selisih: 0 } } }) });
  },
  aksi: async (page) => {
    await page.waitForSelector('#ceklokView:not([hidden])', { timeout: 5000 });
    const menu = (await page.textContent('#btnModeCeklok')).trim(), isi = await page.textContent('#ceklokView');
    if (menu !== 'Ceklok Samsat') return 'nama menu: ' + menu;
    if (/Satpas/.test(isi)) return 'layar ceklok unit masih menyebut Satpas';
    if (!isi.includes('Samsat Banyuwangi') || !isi.includes('Kirim Ceklok Pulang') && !isi.includes('Buka kamera')) return 'layar ceklok unit tidak lengkap: ' + isi.slice(0, 200);
    return '';
  }
});

// Skenario 4c: piket malam (19.00-07.00): jam pulang besok tampil 07.00, paginya Ceklok Pulang terbuka
for (const [ket, now, jam] of [['malam', 1200, { buka: 1080, masuk: 1140, pulang: 1860, tutup: 1439, tutupLembur: 2100 }], ['paginya', 410, { buka: -1440, masuk: null, pulang: 420, tutup: -1, tutupLembur: 660 }]]) {
  if (/function unitCk\(/.test(appJs)) await uji('Piket malam Turjagwali, ' + ket, {
    siapkan: () => { localStorage.setItem('cw_pin', '44444444'); },
    jawab: (act) => {
      if (act === 'jam') return { serverMs: Date.now(), jamTanda: Date.now() + '.0123456789abcdef01234567', now };
      if (act === 'nilai') return NILAI_MOCK;
      return Object.assign(dataDasar(), { now, bebasWaktu: false, role: 'anggota', me: null, nama: 'AIPTU CONTOH',
        ceklok: Object.assign(ceklokMock('AIPTU CONTOH', 'AIPTU'), { unit: 'Turjagwali', kantor: 'kantor Turjagwali', pokja: 'BM · Piket Malam' }, jam,
          { hariIni: { masuk: { jam: '18.55', selisih: 0 } } }) });
    },
    aksi: async (page) => {
      await page.waitForSelector('#ceklokView:not([hidden])', { timeout: 5000 });
      const isi = await page.textContent('#ceklokView');
      if (/3[01]\.\d\d|-\d/.test(isi) || !isi.includes('Mulai 07.00')) return 'jam pulang salah: ' + isi.slice(0, 300);
      if (ket === 'paginya' && !isi.includes('Foto belum ada')) return 'Ceklok Pulang belum terbuka: ' + isi.slice(0, 300);
      return '';
    }
  });
}

// Skenario 5: Pengawas (Rekap Integritas · Pembinaan · Pantauan) dalam Mode Gelap + layar desktop
await uji('Pengawas Mode Gelap (Rekap Integritas, Pembinaan, Pantauan)', {
  ctxOpsi: { colorScheme: 'dark', viewport: { width: 1024, height: 800 } },
  siapkan: () => { localStorage.setItem('cw_pin', '33333333'); },
  jawab: (act) => {
    if (act === 'rekap') return REKAP_MOCK;
    if (act === 'pembinaan') return PEMBINAAN_MOCK;
    if (act === 'pantauan') return PANTAUAN_MOCK;
    return Object.assign(dataDasar(), { role: 'pengawas', pengawas: true, pembinaan: true, pantauan: true, me: null, nama: 'IPTU PENGAWAS' });
  },
  aksi: async (page) => {
    await page.waitForSelector('#rekapIntView:not([hidden])', { timeout: 5000 });
    await page.waitForTimeout(500);
    await page.click('#btnModePembinaan');
    await page.waitForSelector('#pembinaanView:not([hidden])', { timeout: 5000 });
    await page.waitForTimeout(400);
    await page.click('#btnModePantauan');
    await page.waitForSelector('#pantauanView:not([hidden])', { timeout: 5000 });
    await page.waitForTimeout(400);
    // uji pindah sub-bagian Pantauan
    for (const tab of ['pola', 'foto', 'setuju', 'hari']) {
      const btn = page.locator('#pantauanView button[data-j="' + tab + '"]');
      // desain 2027: sub-bagian dibuka dari layar utama Pantauan, kembali lewat tombol "Pantauan"
      if (!(await btn.count()) && appJs.includes('wk-daftar')) await page.click('#pantauanView .kembali');
      if (await btn.count()) await btn.click();
    }
    return '';
  }
});

// Skenario 6: Admin (Rekap Admin, edit status, teks WhatsApp)
await uji('Admin (Rekap Admin & teks WA)', {
  siapkan: () => { localStorage.setItem('cw_pin', '44444444'); localStorage.setItem('cw_kode', 'rahasia'); },
  jawab: (act) => {
    if (act === 'jam') return { serverMs: Date.now(), jamTanda: Date.now() + '.0123456789abcdef01234567', now: 375 };
    if (act === 'nilai') return NILAI_MOCK;
    return Object.assign(dataDasar(), {
      role: 'admin', me: '1', nama: 'ADMIN SATPAS', pembinaan: true, pantauan: true,
      rows: [
        { row: 7, no: '1', petugas: 'BRIPKA BUDI', lokasi: 'Simpang Lima', wilayah: 'KOTA', jam: '06.00-07.15', jml: 1, status: '', lat: -8.2, lng: 114.37 },
        { row: 8, no: '2', petugas: 'BRIPTU SITI', lokasi: 'Pasar Rogojampi', wilayah: 'ROGOJAMPI', jam: '06.00-07.15', jml: 1, status: '', lat: -8.3, lng: 114.29 }
      ]
    });
  },
  aksi: async (page) => {
    await page.waitForSelector('#btnModeRekap:not([hidden])', { timeout: 5000 });
    await page.click('#btnModeRekap');
    await page.waitForSelector('#rekapView:not([hidden])', { timeout: 5000 });
    await page.click('#simpulList .person[data-row="7"] button[data-act="H"]');
    if (!(await page.isVisible('#saveBar'))) return 'saveBar tidak muncul setelah mengubah status di Rekap Admin';
    const wa = await page.inputValue('#waText');
    if (!wa.includes('LAPORAN PENGATURAN PAGI')) return 'teks WhatsApp Rekap Admin tidak terbentuk';
    return '';
  }
});

// Skenario 7: Antrean offline + migrasi localStorage -> IndexedDB ('cw-antre')
await uji('Antrean offline & migrasi IndexedDB', {
  siapkan: () => {
    if (sessionStorage.getItem('uji7')) return;
    sessionStorage.setItem('uji7', '1');
    const d = new Date();
    const tgl = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
    localStorage.setItem('cw_pin', '11111111');
    localStorage.setItem('cw_antre', JSON.stringify([{
      pin: '11111111', tgl, tahap: 'datang', jam: '06.12',
      body: { idKirim: 'uji-idb-1', action: 'lapor', tahap: 'datang', foto: 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=' }
    }]));
  },
  jawab: (act) => {
    if (act === 'lapor' || act === 'ceklok') return { error: 'Server sedang sibuk' };
    if (act === 'jam') return { serverMs: Date.now(), jamTanda: Date.now() + '.0123456789abcdef01234567', now: 375 };
    if (act === 'nilai') return NILAI_MOCK;
    return Object.assign(dataDasar(), {
      role: 'anggota', me: '1', nama: 'BRIPKA BUDI',
      rows: [{ row: 7, no: '1', petugas: 'BRIPKA BUDI', lokasi: 'Simpang Lima', wilayah: 'KOTA', jam: '06.00-07.15', jml: 1, status: '', lat: -8.2, lng: 114.37 }]
    });
  },
  aksi: async (page) => {
    await page.waitForSelector('#laporView:not([hidden])', { timeout: 5000 });
    await page.waitForTimeout(800);
    const teks = (await page.textContent('#laporView')) || '';
    if (!teks.includes('tersimpan di HP, belum terkirim')) return 'banner antrean offline tidak tampil';
    if (appJs.includes("'cw-antre'")) {
      const cekIdb = await page.evaluate(() => new Promise((ok) => {
        const lsSisa = localStorage.getItem('cw_antre');
        const req = indexedDB.open('cw-antre', 1);
        req.onerror = () => ok({ err: 'gagal buka IndexedDB' });
        req.onsuccess = () => {
          const tx = req.result.transaction('items', 'readonly');
          const g = tx.objectStore('items').getAll();
          g.onsuccess = () => ok({ lsSisa, jumlah: (g.result || []).length, ids: (g.result || []).map((x) => x.id) });
          g.onerror = () => ok({ err: 'gagal baca IndexedDB' });
        };
      }));
      if (cekIdb.err) return cekIdb.err;
      if (!cekIdb.ids.includes('uji-idb-1')) return 'item antrean belum bermigrasi ke IndexedDB cw-antre';
      if (cekIdb.lsSisa !== null) return 'cw_antre lama di localStorage belum dibersihkan sesudah migrasi';
    }
    return '';
  }
});

// ---------- Skenario 8-15: gangguan yang bisa terjadi di lapangan ----------
const adaUjiLapangan = appJs.includes('muatBilaKosong') || process.env.UJI_PAKSA === '1';
const jamMock = () => ({ serverMs: Date.now(), jamTanda: Date.now() + '.0123456789abcdef01234567', now: 375 });
const dataAnggota = (tambah) => Object.assign(dataDasar(), {
  role: 'anggota', me: '1', nama: 'BRIPKA BUDI',
  rows: [{ row: 7, no: '1', petugas: 'BRIPKA BUDI', lokasi: 'Simpang Lima', wilayah: 'KOTA', jam: '06.00-07.15', jml: 1, status: '', lat: -8.2, lng: 114.37 }]
}, tambah || {});
const teksLapor = async (page) => (await page.textContent('#laporView')) || '';
const tungguTeks = async (page, teks, ms) => {
  for (const batas = Date.now() + (ms || 5000); Date.now() < batas; await page.waitForTimeout(100)) {
    if ((await teksLapor(page)).includes(teks)) return true;
  }
  return false;
};
// jam HP bisa digeser dari uji lewat window.__geser (milidetik)
const jamBisaDigeser = `window.__geser = window.__geser || 0;
  (function () {
    const Asli = Date;
    window.Date = class extends Asli {
      constructor(...a) { if (a.length) super(...a); else super(Asli.now() + window.__geser); }
      static now() { return Asli.now() + window.__geser; }
    };
  })();`;

if (adaUjiLapangan) {
  // Skenario 8: IndexedDB HP macet (open tidak pernah menjawab): laporan tetap terkirim, tidak berhenti di "Mengirim…"
  let terkirim8 = 0;
  await uji('Penyimpanan HP macet: laporan tetap terkirim', {
    siapkan: () => {
      localStorage.setItem('cw_pin', '11111111');
      IDBFactory.prototype.open = () => ({});
    },
    jawab: (act) => {
      if (act === 'jam') return jamMock();
      if (act === 'nilai') return NILAI_MOCK;
      if (act === 'lapor') { terkirim8++; return { ok: true, jam: '06.15' }; }
      return dataAnggota();
    },
    aksi: async (page) => {
      await page.waitForSelector('#laporView [data-a="modeTidak"]', { timeout: 9000 });
      await page.click('#laporView [data-a="modeTidak"]');
      await page.click('#laporView [data-a="alasan"]');
      await page.click('#laporView [data-a="kirimTidak"]');
      for (let i = 0; i < 50 && !terkirim8; i++) await page.waitForTimeout(200);
      return terkirim8 ? '' : 'laporan tidak pernah dikirim (layar berhenti di "Mengirim…")';
    }
  });

  // Skenario 9: laporan tertunda sampai ganti hari: anggota diberi tahu, tidak dibuang diam-diam
  await uji('Laporan tertunda lewat hari: anggota diberi tahu', {
    siapkan: () => {
      if (sessionStorage.getItem('uji9')) return;
      sessionStorage.setItem('uji9', '1');
      const d = new Date(Date.now() - 86400000);
      localStorage.setItem('cw_pin', '11111111');
      localStorage.setItem('cw_antre', JSON.stringify([{
        pin: '11111111', tgl: d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(), tahap: 'datang', jam: '06.12',
        body: { idKirim: 'uji-kemarin', action: 'lapor', tahap: 'datang', foto: '' }
      }]));
    },
    jawab: (act) => (act === 'jam' ? jamMock() : act === 'nilai' ? NILAI_MOCK : dataAnggota()),
    aksi: async (page) => {
      if (!(await tungguTeks(page, 'tidak sempat terkirim'))) return 'laporan kemarin dibuang tanpa pemberitahuan';
      await page.reload({ waitUntil: 'load' });
      if (!(await tungguTeks(page, 'tidak sempat terkirim'))) return 'pemberitahuan hilang setelah aplikasi dibuka ulang';
      await page.click('[data-a="tutupPesanAntre"]');
      await page.reload({ waitUntil: 'load' });
      await page.waitForTimeout(1200);
      return (await teksLapor(page)).includes('tidak sempat terkirim') ? 'pemberitahuan yang sudah ditutup muncul lagi' : '';
    }
  });

  // Skenario 10: HP dibuka besok pagi tanpa sinyal: kartu "sudah lapor" kemarin tidak boleh tampil
  let sinyal10 = true, sudah10 = true;
  await uji('Ganti hari tanpa sinyal: laporan kemarin tidak tampil', {
    siapkan: jamBisaDigeser + "localStorage.setItem('cw_pin', '11111111');",
    jawab: (act) => {
      if (!sinyal10) return null;
      if (act === 'jam') return jamMock();
      if (act === 'nilai') return NILAI_MOCK;
      return dataAnggota(sudah10 ? { lapor: { 1: { datang: { jam: '06.10', dist: 5 }, selesai: { jam: '07.05', dist: 5 }, st: 'H' } } } : {});
    },
    aksi: async (page, ctx) => {
      if (!(await tungguTeks(page, '07.05'))) return 'kartu selesai tidak tampil di awal uji';
      sinyal10 = false; sudah10 = false;
      await ctx.setOffline(true);
      await page.evaluate(() => { window.__geser = 86400000; document.dispatchEvent(new Event('visibilitychange')); });
      await page.waitForTimeout(1200);
      if ((await teksLapor(page)).includes('07.05')) return 'laporan kemarin masih tampil sebagai laporan hari ini';
      sinyal10 = true;
      await ctx.setOffline(false);
      return page.waitForSelector('#laporView [data-a="modeTidak"]', { timeout: 6000 })
        .then(() => '', () => 'data hari ini tidak dimuat otomatis setelah sinyal kembali');
    }
  });

  // Skenario 11: HP menangkap jam WITA (dekat Selat Bali) dan tanpa sinyal: batas lapor tetap memakai WIB
  const kini11 = new Date();
  const jam0705Wib = Date.UTC(kini11.getUTCFullYear(), kini11.getUTCMonth(), kini11.getUTCDate(), 0, 5);
  await uji('HP zona WITA tanpa sinyal: jam lapor tetap WIB', {
    ctxOpsi: { timezoneId: 'Asia/Makassar' },
    siapkan: 'window.__geser = ' + (jam0705Wib - Date.now()) + ';' + jamBisaDigeser +
      "localStorage.setItem('cw_pin', '11111111'); localStorage.setItem('cw_data', " + JSON.stringify(JSON.stringify({
        pin: '11111111', tgl: kini11.getUTCFullYear() + '-' + (kini11.getUTCMonth() + 1) + '-' + kini11.getUTCDate(),
        d: dataAnggota({ lapor: { 1: { datang: { jam: '06.10', dist: 5 } } } })
      })) + ');',
    jawab: () => null,
    aksi: async (page) => ((await page.locator('#laporView [data-a="kirimSelesai"]').count()) ? ''
      : 'pukul 07.05 WIB tombol Lapor Selesai tidak ada (jam bergeser 1 jam)')
  });

  // Skenario 12: ketuk notifikasi pengingat harus membuka aplikasi di tab yang benar
  await uji('Ketuk notifikasi pengingat membuka aplikasi', {
    siapkan: () => { localStorage.setItem('cw_pin', '11111111'); },
    jawab: (act) => (act === 'jam' ? jamMock() : act === 'nilai' ? NILAI_MOCK : dataAnggota()),
    aksi: async (page, ctx) => {
      const w = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker', { timeout: 5000 });
      await page.evaluate(() => navigator.serviceWorker.ready.then(() => 1));
      const buka = await w.evaluate(async () => {
        let url = '', tugas = null;
        self.clients.matchAll = async () => [];
        self.clients.openWindow = async (u) => { url = u; };
        const ev = new Event('notificationclick');
        ev.notification = { close() {}, data: { tab: 'ceklok' } };
        ev.waitUntil = (p) => { tugas = p; };
        self.dispatchEvent(ev);
        await tugas;
        return url;
      });
      return buka.includes('tab=ceklok') ? '' : 'ketukan notifikasi tidak membuka aplikasi';
    }
  });

  // Skenario 13: saat versi baru dipasang, berkas diambil dari server, bukan salinan lama di browser
  if (giliran()) {
    const nama = 'Pembaruan mengambil berkas terbaru';
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    const awal = diminta['style.css'] || 0;
    await page.goto(alamat, { waitUntil: 'load' });
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => 1));
    await page.waitForTimeout(500);
    const n = (diminta['style.css'] || 0) - awal;
    if (n >= 2) benar(nama + ': lolos'); else salah(nama + ': service worker menyimpan salinan lama dari browser (diminta ' + n + 'x)');
    await ctx.close();
  }

  // Skenario 14: GPS tidak memberi posisi baru: laporan tidak dikirim dengan posisi lama
  let terkirim14 = 0;
  await uji('GPS berhenti: posisi lama tidak dikirim', {
    siapkan: jamBisaDigeser + "localStorage.setItem('cw_pin', '11111111');",
    jawab: (act) => {
      if (act === 'jam') return jamMock();
      if (act === 'nilai') return NILAI_MOCK;
      if (act === 'lapor') { terkirim14++; return { ok: true, jam: '06.15' }; }
      return dataAnggota();
    },
    aksi: async (page) => {
      await page.click('#laporView [data-a="kamera"]');
      await page.waitForSelector('.kamera.siap', { timeout: 8000 });
      await page.click('.kamera [data-k="jepret"]');
      await page.waitForSelector('#laporView [data-a="kirimDatang"]:not([disabled])', { timeout: 5000 });
      await page.evaluate(() => {
        Geolocation.prototype.getCurrentPosition = (ok, gagal) => setTimeout(() => gagal({ code: 3 }), 50);
        window.__geser = 180000;   // posisi terakhir sudah 3 menit yang lalu
      });
      await page.click('#laporView [data-a="kirimDatang"]');
      await page.waitForTimeout(1500);
      if (terkirim14) return 'laporan terkirim memakai posisi 3 menit yang lalu';
      return ((await page.textContent('#toast')) || '').includes('Lokasi') ? '' : 'tidak ada pesan lokasi untuk anggota';
    }
  });

  // Skenario 15: sinyal sangat lambat (waktu dipercepat 50x: batas 25 dtk = 0,5 dtk, server menjawab setelah "35 dtk")
  let selesai15 = 0;
  await uji('Sinyal sangat lambat: batas tunggu diperpanjang', {
    siapkan: () => {
      const st = window.setTimeout.bind(window);
      window.setTimeout = (f, ms, ...a) => st(f, ms >= 20000 ? ms / 50 : ms, ...a);
      if (sessionStorage.getItem('uji15')) return;
      sessionStorage.setItem('uji15', '1');
      const d = new Date();
      localStorage.setItem('cw_pin', '11111111');
      localStorage.setItem('cw_antre', JSON.stringify([{
        pin: '11111111', tgl: d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(), tahap: 'datang', jam: '06.12',
        body: { idKirim: 'uji-lambat', action: 'lapor', tahap: 'datang', foto: '' }
      }]));
    },
    jawab: async (act) => {
      if (act === 'jam') return jamMock();
      if (act === 'nilai') return NILAI_MOCK;
      if (act === 'lapor') { await new Promise((ok) => setTimeout(ok, 700)); selesai15++; return { ok: true, jam: '06.12' }; }
      return dataAnggota();
    },
    aksi: async (page) => {
      for (let i = 0; i < 5; i++) {
        const b = page.locator('#laporView [data-a="kirimAntre"]:not([disabled])');
        if (await b.count()) await b.click().catch(() => {});
        await page.waitForTimeout(1300);
        if (!(await teksLapor(page)).includes('belum terkirim')) return '';
      }
      return 'laporan tidak pernah selesai terkirim (' + selesai15 + 'x dijawab server, selalu diputus di 25 detik)';
    }
  });
}

await browser.close();
server.close();

if (gagal.length) {
  console.error('\nPEMERIKSAAN GAGAL (' + gagal.length + '). Aplikasi TIDAK ditayangkan; situs tetap versi sebelumnya.');
  process.exit(1);
}
console.log('\nSemua pemeriksaan lolos.');
