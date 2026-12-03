// Pemeriksaan otomatis sebelum aplikasi tayang (dijalankan GitHub Actions, lihat .github/workflows/pages.yml).
// Bila ada yang gagal, deploy dibatalkan dan situs tetap memakai versi lama yang sehat.
//   1. File yang dipakai index.html, sw.js (SHELL), dan manifest.json (icons & shortcuts) ada di folder web/
//   2. manifest.json berformat JSON yang benar
//   3. Aplikasi dibuka di browser (Chromium) tanpa error JavaScript pada seluruh skenario utama:
//      - layar login (HP baru) + validasi NRP kosong & tombol Lihat/Tutup NRP
//      - sudah login dengan jawaban error server (tahan gagal jaringan)
//      - Anggota Satpas Polri (Lapor CW · Ceklok Satpas · Nilai Saya)
//      - Anggota PHL Satpas (khusus Ceklok Satpas)
//      - Pengawas dalam mode gelap (Rekap Integritas · Pembinaan · Pantauan)
//      - Admin (Rekap Admin, edit status, teks WhatsApp)
//      - Antrean offline + migrasi localStorage -> IndexedDB ('cw-antre')
// Server Apps Script asli TIDAK dihubungi: semua permintaan ke script.google.com dijawab tiruan.
// Catatan rollback: pemeriksaan fitur baru bersifat adaptif agar rollback ke commit web/ lama tetap lolos.
// Jalankan sendiri: node .github/scripts/cek-aplikasi.mjs   (perlu: npm install playwright)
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
const server = createServer((req, res) => {
  const jalur = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, '');
  const f = join(WEB, jalur || 'index.html');
  if (!f.startsWith(WEB) || !existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': JENIS[extname(f)] || 'application/octet-stream' });
  res.end(readFileSync(f));
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const alamat = 'http://127.0.0.1:' + server.address().port + '/';

const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();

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

async function uji(nama, opsi = {}) {
  const { siapkan, jawab, aksi, ctxOpsi } = opsi;
  const ctx = await browser.newContext(Object.assign({
    permissions: ['geolocation'],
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
  await page.route(/script\.google(usercontent)?\.com/, (r) => {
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
    const out = jawab ? jawab(act, req, bodyObj) : { error: 'uji otomatis' };
    return r.fulfill({ contentType: 'application/json', body: JSON.stringify(out) });
  });
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  if (siapkan) await page.addInitScript(siapkan);
  await page.goto(alamat, { waitUntil: 'load' });
  await page.waitForTimeout(1500);

  let ekstraGagal = '';
  try {
    if (aksi) {
      const msg = await aksi(page);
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

// Skenario 5: Pengawas (Rekap Integritas · Pembinaan · Pantauan) dalam Mode Gelap + layar desktop
await uji('Pengawas Mode Gelap (Rekap Integritas, Pembinaan, Pantauan)', {
  ctxOpsi: { colorScheme: 'dark', viewport: { width: 1024, height: 800 } },
  siapkan: () => { localStorage.setItem('cw_pin', '86071494'); },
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
      if (await btn.count()) await btn.click();
    }
    return '';
  }
});

// Skenario 6: Admin (Rekap Admin, edit status, teks WhatsApp)
await uji('Admin (Rekap Admin & teks WA)', {
  siapkan: () => { localStorage.setItem('cw_pin', '87040654'); localStorage.setItem('cw_kode', 'rahasia'); },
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

await browser.close();
server.close();

if (gagal.length) {
  console.error('\nPEMERIKSAAN GAGAL (' + gagal.length + '). Aplikasi TIDAK ditayangkan; situs tetap versi sebelumnya.');
  process.exit(1);
}
console.log('\nSemua pemeriksaan lolos.');
