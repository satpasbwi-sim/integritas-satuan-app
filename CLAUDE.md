# Aplikasi Laporan Integritas (CW Pagi & Ceklok Satpas)

Aplikasi web (PWA) Satlantas Polresta Banyuwangi: anggota melapor hadir dengan NRP, GPS, dan foto; pengawas/admin memantau dan menilai.
HP → `web/` (GitHub Pages) → Apps Script `/exec` → Google Sheets + Drive. Gunakan bahasa Indonesia sederhana dengan pemilik.

## Mulai di sini
1. Baca `catatan-lanjutan/STATUS-LANJUTAN.md` (keadaan sekarang dan langkah berikutnya). Itu cukup untuk mulai.
2. Berkas lain dibuka hanya bila tugas memerlukannya. Pemilik berganti akun Claude, jadi catatan di folder ini adalah sumber utamanya.

## Hemat token
- Jangan baca utuh: `apps-script/Code.gs` (3.100 baris), `web/app.js` (3.400), `README.md` (760), `catatan-lanjutan/ARSIP-RIWAYAT.md`.
  Cari dengan grep nama fungsi atau judul `##`, lalu baca bagian itu saja.
- Abaikan `apps-script/cadangan-*`, `apps-script/arsip-sekali-jalan`, `_arsip-lokal/`, dan PDF, kecuali diminta.

## Letak berkas
| Berkas | Isi |
| --- | --- |
| `web/app.js`, `index.html`, `style.css` | Tampilan & logika aplikasi |
| `web/sw.js`, `pengaman.js`, `config.js` | Cache/offline, pemulihan error, URL `/exec` |
| `apps-script/Code.gs` | Server utama (di editor bernama `Kode.gs`): login, lapor, ceklok, penilaian Satpas, pemicu |
| `apps-script/ModeResmi.gs` | Daftar anggota resmi (`NRP_RESMI`) dan hari libur CW |
| `apps-script/Pantauan.gs`, `Keputusan.gs`, `Pembinaan.gs` | Tab pengawas/admin |
| `apps-script/PenilaianCw.gs`, `Integritas*.gs`, `NilaiAplikasi.gs`, `Urutan.gs` | Perhitungan nilai |
| `apps-script/GantiBulan.gs`, `JadwalPiket.gs`, `ResetUjiCoba.gs`, `Notifikasi.gs` | Pekerjaan bulanan & terjadwal |
| `README.md` | Aturan lapor/nilai, isi sheet, rollback, masalah umum |
| `catatan-lanjutan/TAUTAN-LOKAL.md` | Tautan spreadsheet & Apps Script (hanya di laptop) |

## Aturan kerja
- **Repo GitHub publik.** Jangan pernah commit `apps-script/`, tautan spreadsheet, nama/NRP anggota, kata sandi, atau kode admin.
  Tambahkan berkas ke git satu per satu, bukan `git add .`.
- **Push ke `main` langsung menayangkan aplikasi.** Push dan deploy hanya setelah pemilik setuju. Begitu juga hapus data dan kirim pesan.
  Pekerjaan lain langsung dikerjakan tanpa bertanya.
- Mengubah `web/`: naikkan versi `CACHE` di `web/sw.js`, lalu `node --check web/app.js`.
- Mengubah server: salin dulu berkas lama ke `apps-script/cadangan-sebelum-<nama>/`. Berkas yang ada di `catatan-lanjutan/server/` ikut disamakan.
- Menambah/mengubah penilaian: sesuaikan juga teks di `Panduan.gs` dan README.

## Deploy server (setelah disetujui)
Laptop memakai Node 16 dan clasp **2.4.2** (jangan versi terbaru), sudah login akun Google satuan.
1. Di folder sementara di luar repo: buat `.clasp.json` (ID skrip dari `TAUTAN-LOKAL.md`), lalu `clasp pull`. Bandingkan dengan
   `apps-script/`; bila berbeda, ada yang mengubah online, jangan ditimpa.
2. Salin berkas yang berubah (`X.gs` → `X.js`, `Code.gs` → `Kode.js`), lalu `clasp push`.
3. `clasp deploy -i <ID deployment di web/config.js> -d "<keterangan>"`. URL `/exec` harus tetap sama.
4. Cek `/exec?action=jam` menjawab. Cara lewat editor browser: `ARSIP-RIWAYAT.md`, bagian "Cara deploy".

## Sebelum selesai
Perbarui `STATUS-LANJUTAN.md`: ubah isinya, jangan menumpuk riwayat (maksimal ±70 baris). Detail panjang masuk `ARSIP-RIWAYAT.md`.
