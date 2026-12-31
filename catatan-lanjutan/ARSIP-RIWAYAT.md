# Arsip riwayat pekerjaan (24 Okt – 31 Des 2026)

> Salinan utuh STATUS-LANJUTAN.md sebelum diringkas 31 Des 2026. **Tidak perlu dibaca untuk melanjutkan pekerjaan**: cari kata kunci
> saja (grep) bila butuh alasan atau detail suatu perubahan. Status yang berlaku ada di STATUS-LANJUTAN.md.
> Satu-satunya perubahan: dua NRP anggota diganti `[NRP]` karena repo publik.

---

# Status & pekerjaan lanjutan – Aplikasi CW Pagi / Ceklok Satpas

Dibuat 24 Okt 2026. Simpan di folder proyek supaya sesi berikutnya (akun Claude / email lain) bisa melanjutkan.
Tidak berisi kata sandi atau kode rahasia.

## Cara melanjutkan di akun / sesi baru
1. Buka folder `C:\Users\LENOVO\Downloads\cw-pagi-app` di Claude Code (Desktop).
2. Tulis: "Baca catatan-lanjutan/STATUS-LANJUTAN.md lalu lanjutkan bagian BELUM DIKERJAKAN yang saya pilih."
3. Browser panel Claude harus login Google **satpasbwi@gmail.com** (akun pemilik Apps Script / spreadsheet). Akun Claude boleh berbeda;
   yang menentukan akses adalah login Google di browser panel, bukan email Claude.
4. Memori sesi lama ada di `C:\Users\LENOVO\.claude\projects\C--Users-LENOVO-Downloads-cw-pagi-app\memory\` (bisa tidak ikut bila
   akun berganti; isi pokoknya sudah diringkas di sini).

## Tautan penting
- Apps Script, spreadsheet CW Pagi'26, dan Absensi Satpas'26: lihat `catatan-lanjutan/TAUTAN-LOKAL.md` (hanya di laptop, tidak
  di-push ke GitHub karena repo publik dan spreadsheet berisi data anggota). Bila file itu tidak ada: buka Google Drive akun
  satpasbwi@gmail.com, atau Apps Script → Ekstensi dari spreadsheet CW Pagi'26.
- Aplikasi anggota: https://satpasbwi-sim.github.io/integritas-satuan-app/ (repo satpasbwi-sim/integritas-satuan-app, cabang main)
- Rincian teknis lengkap: `README.md` (bagian "Mode resmi bertahap per NRP", "CW Pagi hanya Senin–Jumat", "Bonus konsistensi & pengingat")

## Sudah selesai & aktif (per 24 Okt 2026)
| Hal | Keterangan | Posisi |
| --- | --- | --- |
| Mode resmi per NRP | Mulai **26/10/2026** hanya NRP/kode di `NRP_RESMI` (ModeResmi.gs) yang resmi; lainnya tetap uji coba (reset ±19.00). Data sebelum 26/10 dihapus semua. | Server |
| CW Pagi Senin–Jumat | Mulai 26/10 Sabtu/Minggu tidak ada Lapor CW dan tidak dinilai; Ceklok Satpas tetap Senin–Sabtu. | Server + aplikasi |
| Bonus konsistensi | Mingguan/bulanan, ≥5 hari dinilai & ≥90% hari sempurna → +2 skor (maks 100, tidak bila ⚠️ PALSU). | Server |
| Pengingat | Banner + notifikasi (bila diizinkan) untuk Lapor Datang/Selesai & Ceklok Masuk/Pulang; hanya saat aplikasi terbuka/di latar belakang. | Aplikasi |
| Sheet PANDUAN | Ditulis ulang lewat `Panduan.gs` (fungsi `perbaruiPanduan`). Diperbarui 24 Okt 2026 malam untuk hari pertama resmi: jam Lapor Datang (06.15 / 06.30 / 07.15), PERSETUJUAN harian sebelum 15.00, verifikasi ⚠️ sebelum ±07.30 (bukti lemah otomatis ASLI), CEK FOTO, foto 3 hari, LUAR RADIUS, laporan tertunda ≤20 mnt, bagian mode resmi dibalik, tab Pembinaan, Ganti Bulan sebelum 06.00 (juga teks 🩺 Cek di Kode.gs; tanpa deploy baru). | Spreadsheet |
| Deploy server | **Versi 66** (27 Okt 2026, 14.30; jam server ringan `action=jam` di awal doGet Code.gs, tanpa PIN & tanpa membaca sheet). Versi 65 (26 Okt 2026, 19.46; Ceklok lebih ringan: `folderFoto_(nama)` mengingat ID folder di Script Properties + `CEKLOK_BACA_BARIS` = 3000 baris terakhir LOG CEKLOK, Code.gs; berisi juga perbaikan Versi 64). Versi 64 (19.42; Pantauan: CW anggota resmi yang bertugas di baris pos / Piket BM / Patwal / Laka tetap tampil, `pantauBarisPos_` di Pantauan.gs). Versi 63 (16.22; laporan tertunda ditandai ⚠️ untuk diputuskan atasan: `teksTunda_` di Code.gs + Panduan.gs). Versi 62 (16.13; bonus lembur perlu SETUJU atasan mulai 27/10 + luar radius Ceklok tidak dihitung sesudah jam pulang: Code.gs, Persetujuan.gs, LuarRadius.gs, Pantauan.gs, Panduan.gs). Versi 61 (15.32; mulai 27/10 Ceklok Masuk terlambat juga memotong nilai Ceklok Satpas hari itu: `TGL_TELAT_CEKLOK` di Code.gs + Panduan.gs). Versi 60 (14.38; Rekap Admin tidak bisa mengosongkan H hasil Lapor Selesai + `pulihkanAbsensiDariLog` di Keputusan.gs). Versi 59 (13.42; Pantauan hanya NRP resmi + Polri/PHL, simpan 1x Rekap Admin → ASLI: Pantauan.gs + Keputusan.gs + Code.gs). Versi 58 (07.37; riwayat 7 hari Nilai Saya: `riwayatSaya_` + `ujiRiwayat` di NilaiAplikasi.gs). Versi 57 (06.19; keputusan atasan 1-ketuk: `Keputusan.gs` + Pantauan.gs + 1 baris doPost). Versi 56 (05.50; B4 alasan potongan per kejadian: `Kejadian.gs` + Code.gs / PenilaianCw.gs / NilaiAplikasi.gs). Versi 55 (24 Okt 2026, 21.12; Pantauan pengawas & admin: `Pantauan.gs` + `action=pantauan` dan tanda `pantauan: true` untuk pengawas/admin di Kode.gs). Versi 54 (20.36; Peringatan dini pembinaan: `Pembinaan.gs` + `action=pembinaan` dan tanda `pembinaan: true` untuk pengawas/admin di Kode.gs). Versi 53 (14.49): CEK FOTO TIDAK SESUAI −30. Versi 52 (14.10): perbaikan baris ABSENSI tanpa NRP ("Pos 12.04 …", "Patwal R4", "3 Pers Laka") tetap diperlakukan uji coba, dan INTEGRITAS HARIAN menulis "Uji coba – data sudah direset" untuk anggota uji coba. | Apps Script |
| Aplikasi (GitHub Pages) | Commit `76fba4d`, cache service worker `cw-pagi-v39`. | GitHub |

## BELUM DIKERJAKAN / BELUM DIUJI
- 31 Des 2026: **Pemeriksaan menjelang ganti tahun** (server online = salinan laptop Versi 77, situs = commit `19a2c33`, uji browser 7 skenario lolos).
  - [x] `LIBUR SATPAS`: ditambah 26 tanggal libur nasional & cuti bersama 2027 (SKB 3 Menteri, sumber Setneg & Kemenko PMK). Sebelumnya hanya sampai 25/12/2026.
  - [x] **Pembinaan.gs: minggu terpotong akhir bulan** (`gabungMingguPembinaan_`). Dua baris RIWAYAT untuk minggu yang sama kini digabung (rata-rata tertimbang hari dinilai); dulu baris terakhir menang sehingga daftar Pembinaan bisa kosong. **Terpasang di Apps Script Versi 78** (31 Des 2026). Cadangan: `apps-script/cadangan-sebelum-minggu-terpotong/`.
  - [ ] Ganti Bulan Desember → Januari: 1 Januari 2027 atau sesudahnya (aplikasi sedang tidak dipakai; bulan lalu baru dijalankan 1 Des 19.16, jadi pagi itu Lapor CW tertutup).
  - [x] **Libur nasional = libur Lapor CW** (keputusan pemilik 31 Des 2026): `cwLibur_` juga membaca `LIBUR SATPAS` (`liburNasionalCw_`, ModeResmi.gs; Code.gs, Pantauan.gs, IntegritasHarian.gs; aplikasi `cw-pagi-v78`). **Terpasang di Apps Script Versi 78**, aplikasi `cw-pagi-v78` ditayangkan lewat `main` (31 Des 2026). Cadangan: `apps-script/cadangan-sebelum-cw-libur-nasional/`.
  - [ ] ANGGOTA baris terakhir tanpa NRP dan ejaannya beda dengan ABSENSI no. 1: anggota itu belum bisa login.
  - Pemilik menyampaikan 31 Des 2026: aplikasi **sementara tidak digunakan** (LOG LAPOR Desember kosong, Ceklok hanya 3 orang).
- 7 Des 2026: **Audit & perbaikan menyeluruh PWA (`cw-pagi-v77`), Apps Script (Versi 77), dan spreadsheet `Absensi Satpas'26`**:
  - **Spreadsheet `Absensi Satpas'26`:** pulihkan baris rusak `RIWAYAT REKAP MINGGUAN!A2:Q2` ke data akurat `26 Oktober 2026 – 31 Oktober 2026` (`24` dinilai, skor `53,5`); rapikan header & lebar kolom `IZIN DINAS SATPAS`; hapus tab usang `INTEGRITAS BULANAN` (960 baris duplikat uji coba 20 Okt) dan 48 baris sampah (`12–18 Okt` & kosong `26 Okt–1 Nov`) di `RIWAYAT INTEGRITAS MINGGUAN`.
  - **Apps Script (Versi 77, cadangan `apps-script/cadangan-sebelum-audit-7des/`):** helper `sheetDataSatpas_()` tak peka huruf besar/kecil di `Code.gs`, `CekPerbaiki.gs`, `RekapCetak.gs` (perbaiki `cekDataSatpas_`, `beriNomorPhl`, `rapikanSheetSatpas` terhadap tab `'DATA'`); `parseTanggalSheet_()` di `liburSatpas_`/`izinAdminSatpas_`; cegah baris kosong di `simpanRiwayatRekap_()` + perbaiki label `Kehadiran CW` & koma persen (`Rekapitulasi.gs`); perbarui `TATA_KELOMPOK_SATPAS` (`TataSheet.gs`); normalisasi tanggal kolom `SAMPAI` di `NilaiAplikasi.gs`.
  - **PWA (`web/`, `cw-pagi-v77`):** pisahkan kunci keputusan `kunciRef(jenis, ref)` di Pantauan (cegah `ASLI/PALSU` menyembunyikan `Cek foto`), guard `reloadSeq`/`pinMuat`/`saving` + pulihkan `koreksi` saat rollback, jam monotonik `menitSekarang()`, banner luar radius 5 menit tetap tampil & tidak berkedip, perbaiki tumpang-tindih canvas Kartu Teladan, toggle Lihat/Tutup kode admin, tutup kamera & bersihkan seluruh state saat `logout()`, perbaiki kontras WCAG AA mode gelap & tombol WA, naikkan `z-index` toast di atas kamera/modal, cegah loop reload `pengaman.js`, serta perbaiki redirect navigasi & offline SWR `sw.js`.
- 4 Des 2026: **Perbaikan & pencegahan jangka panjang Piket BM** (Apps Script **Versi 75 → 76** terpasang via `clasp` di URL `/exec` tetap sama, cadangan `apps-script/cadangan-sebelum-perbaikan-piket-bm/`; zona waktu spreadsheet `Piket BM` diubah `America/Los_Angeles` → `Asia/Jakarta`).
  - **Akar masalah:** sejak 24 Nov 2026 spreadsheet `Piket BM` diubah ke tata letak dashboard berumus (`D3 =DATE(...TODAY()...)`, nama personel berumus, dan header kolom tanggal `TANGGAL (NOVEMBER 2026 - DESEMBER 2026)` / `TANGGAL (DESEMBER 2026)`). Kode lama memakai regex exact `/^TANGGAL$/i`, sehingga `bacaBlokPiket_` menemukan 0 blok dan pemicu ±00.30 melempar error setiap hari, sementara `bacaPiket_` juga mengembalikan kosong (`JADWAL PIKET HARIAN` tidak mencatat 12 personel BM sejak 24 Nov). Selain itu, zona waktu spreadsheet `Piket BM` masih `America/Los_Angeles` (terlambat 15 jam dari WIB), sehingga `TODAY()` baru berganti pukul 15.00 WIB.
  - **Perbaikan & pencegahan (Versi 76):**
    - Spreadsheet `Piket BM`: ditambahkan sheet tabel datar **`DATA_APP`** (`TANGGAL | POS | SHIFT | NAMA | NRP`, 336 baris aktif + 56 baris siap pakai Pos Sukowidi, tabel master NRP `G1:H13`, `0` error rumus) serta **7 proteksi peringatan (*warning-only*)** pada `D3:D4`, `AP1:AT4`, 4 baris header blok, dan sheet `DATA_APP` (kolom `G2:H30` bebas diisi untuk mutasi NRP).
    - `Code.gs`/`Kode.js`, `JadwalPiket.gs`, `JadwalNilai.gs`, `Pantauan.gs`: sumber utama membaca `DATA_APP` (tahan rombak tampilan/judul dashboard) dengan **fallback otomatis** ke sheet `Piket BM` (`kepalaTglPiket_()` mendukung `TANGGAL` maupun `TANGGAL (...)`); pencocokan personel **prioritas NRP lalu nama**; mode rumus otomatis dilindungi (tidak pernah menimpa `D3`/nama); **auto-heal zona waktu** ke `Asia/Jakarta` bila bergeser; `cekKesiapan_()` menampilkan sumber aktif, mengecek kesesuaian TZ WIB, dan mengingatkan bila ada personel `DATA_APP` tanpa NRP; `JadwalNilai.gs` mensyaratkan `jP.orang.length > 0`. Terverifikasi uji kesetaraan 336/336 shift + 5 skenario ketahanan + smoke test `/exec`.
- 3 Des 2026: **Paket 1–4 diterapkan dan AKTIF** (aplikasi PWA `sw v76` + strict CSP + POST auth + CI Playwright 7 skenario; server Apps Script **Versi 74** terpasang lewat `clasp` + pemicu `kabarErrorAplikasi` aktif; `/exec` terverifikasi sehat).
  - **Paket 4 (Keamanan & Performa PWA + Server Versi 74, `cw-pagi-v76`):**
    - `Kode.gs` (Versi 74, cadangan `apps-script/cadangan-sebelum-paket-4/`): ekstrak `layaniBaca_()` agar pembacaan `data`/`nilai`/`rekap`/`pembinaan`/`pantauan` dilayani lewat `POST` body (`text/plain`), tetap kompatibel mundur dengan `doGet` untuk cache HP lama.
    - `web/app.js`: migrasi seluruh pembacaan terautentikasi (`fetchData`, `muatNilai`, `muatRekap`, `muatPembinaan`, `muatPantauan`) ke `postBaca()` (`POST` body) sehingga NRP & kode admin tidak pernah muncul di URL / riwayat browser; aktivasi `#fontCss` tanpa `onload` inline.
    - `web/index.html`: tambah `<meta http-equiv="Content-Security-Policy">` ketat (`script-src 'self'` tanpa `unsafe-inline`), hapus handler inline `onload`, tambah dimensi eksplisit `width`/`height` pada logo & ikon instal (cegah CLS).
    - `web/sw.js` (`cw-pagi-v76`): tambah cache Google Fonts (`cw-fonts`: Cache-First `.woff2` `fonts.gstatic.com`, Stale-While-Revalidate CSS `fonts.googleapis.com`).
    - `.github/scripts/cek-aplikasi.mjs`: dukung mock `GET` + `POST` body, gagal otomatis bila ada pelanggaran CSP (`securitypolicyviolation`) atau `pin=`/`kode=` bocor ke URL query.
  - **Paket 3 (Antrean IndexedDB + Uji CI Playwright, `cw-pagi-v75`):**
    - `web/app.js`: antrean foto offline dipindah ke IndexedDB (`cw-antre`, store `items`) agar bebas batas kuota 5 MB `localStorage`, lengkap dengan migrasi otomatis dari `cw_antre` lama, cermin memori sinkron untuk render, pembersihan antrean hari kemarin di IndexedDB, serta fallback aman ke `localStorage` bila IndexedDB diblokir. Cache `web/sw.js` dinaikkan ke `cw-pagi-v75`.
    - `.github/scripts/cek-aplikasi.mjs`: diperluas menjadi 7 skenario Playwright (validasi ikon & shortcuts `manifest.json`, login kosong + toggle NRP, server error tiruan, Anggota Satpas Polri 3 tab, PHL khusus Ceklok, Pengawas dalam mode gelap 3 tab + sub-bagian Pantauan, Admin Rekap + WA, serta migrasi antrean `localStorage` → IndexedDB `cw-antre`), tetap kompatibel untuk rollback ke commit lama.
  - **Paket 1 (PWA `web/`, `cw-pagi-v74`, commit `55bbbb8`):** timeout `fetchJson()` (`AbortController`), pembaruan optimistik `kirimLapor()` + `posAt` terjaga, guard & fallback `bukaKamera()` + tombol Back/Esc overlay, hemat baterai GPS (`butuhGps`/`sesuaikanGps`), perbaikan `logout()` & login kosong & layar gagal muat, `sw.js` timeout 3 detik + fallback 5xx + banner update dalam aplikasi, perbaikan kontras dark mode, proteksi kunci `cw_jam*`/`cw_putus`/`cw_err_kirim` di `pengaman.js`, dan `shortcuts` di `manifest.json`.
  - **Paket 2 (Server Apps Script **Versi 73**, cadangan `apps-script/cadangan-sebelum-paket-2/` & `apps-script/cadangan-online-sebelum-paket-2/`):**
    - `Kode.gs`: validasi ulang anti-dobel di dalam `LockService` pada `lapor_()` & `ceklok_()` + hapus foto yatim (`hapusFotoOrphan_`), tolak foto korup/>3 MB pada mode resmi, sanitasi formula injection (`amanTeksSel_`) pada catatan `LOG LAPOR` / `LOG CEKLOK` / `CATATAN`, lengkapi `d.nama`/`d.piket`/`d.bisaAdmin` admin di `doGet` & `auth_`, sambungkan `action=logError` di `doPost`, serta satukan `nowMs` di `getData_`.
    - `Persetujuan.gs`: sanitasi formula injection pada kolom `KETERANGAN` di `catatPengajuan_()`.
    - `Keputusan.gs` (juga di `catatan-lanjutan/server/`): panggil `hapusCachePantau_()` di `izinkanHpBaru_()`.
    - `ErrorAplikasi.gs` (terpasang di Apps Script): tambahkan `LockService` pada `terimaErrorAplikasi_()` agar aman saat lonjakan error bersamaan; pemicu `pasangPemicuErrorAplikasi` sudah dijalankan (`kabarErrorAplikasi` harian ±19.30).
    - [x] **Deploy ke Apps Script Versi 73** selesai via `clasp` (URL `/exec` tetap sama) & pemicu `kabarErrorAplikasi` terpasang.
- 25 Nov 2026: **Perbaikan bug prioritas tinggi & sedang diterapkan** (Apps Script **Versi 71** & **Versi 72** terpasang,
  `/exec?action=jam` terverifikasi; aplikasi GitHub Pages cache `cw-pagi-v72`, commit `c16daa4`).
  - **Prioritas tinggi (Versi 71 + `cw-pagi-v71`):** antrean offline PHL & tanpa plotting (`adaAntre()` tanpa syarat `me`),
    jam & auto-reload PWA lintas tengah malam (`sinkronJam`, `menitSekarang` mod 1440, `cekGantiHari`), Rekap Cetak Ceklok
    memakai `ceklokHari_` agar izin admin `IZIN DINAS SATPAS` tidak tercatat `TK` (`RekapCetak.gs`), `LockService` + tulis-sebelum-hapus
    di `catatNilaiApp_()` (`NilaiAplikasi.gs`), serta pengamanan foto bukti ⚠️ / CEK FOTO ke subfolder `Bukti Pelanggaran`
    saat `gantiBulan_()` / `arsipLogLapor_()` / `hapusFotoLama()` (`Code.gs`, `GantiBulan.gs`). Cadangan: `apps-script/cadangan-sebelum-perbaikan-prioritas/`.
  - **Prioritas sedang (Versi 72 + `cw-pagi-v72`):** `PEMBINAAN_MIN_HARI` aktif lewat kolom ke-18 `HARI DINILAI` di
    `RIWAYAT INTEGRITAS MINGGUAN` + fallback parse `CATATAN` & cache `pembinaan_v2` (`IntegritasMingguan.gs`, `Pembinaan.gs`),
    `bukaPulangCk()` memakai `c.pulang - 30` untuk `CEKLOK_KHUSUS` (`web/app.js`), `getCatatan_`/`saveCatatan_` isolasi per `yyyy-MM`
    zona waktu spreadsheet (`Code.gs`), penghindaran timeout `gantiBulan_()` via `selesaiGantiBulan()` (`GantiBulan.gs`),
    pemantauan 5 pemicu di `PEMICU_HARIAN` (`Notifikasi.gs`), `tanpaCatat` di rantai reset + pembersihan `PERSETUJUAN` & `LUAR RADIUS`
    uji coba (`ResetUjiCoba.gs`, `Code.gs`), serta normalisasi `nrp` di `ceklokHari_()`. Cadangan: `apps-script/cadangan-sebelum-prioritas-sedang/`.
- 13 Nov 2026: **Waktu Habis pemicu diperbaiki** (editor/Head, tersimpan; tanpa deploy baru karena pemicu memakai Head;
  Web App Versi 70 tidak berubah). Masalah: hitungIntegritasSore ±15.15 Waktu Habis 8, 9, 11, 13 Nov; hitungDurasiPoin
  8 Nov; rekapHarianBerkala 7 Nov (biasanya ±280 dtk); resetUjiCoba 6 Nov (memanggil hitungan pagi/sore).
  1. **Rantai pemicu** (Code.gs, `RANTAI`): tiap pekerjaan berat dipecah per tahap, tiap tahap eksekusi sendiri lewat pemicu
     sekali-jalan (jeda 20 dtk; pemicu cadangan 7 mnt dipasang sebelum tahap mulai, jadi rantai tetap lanjut bila satu tahap
     habis waktu). Status: Script Properties `rantai|<nama>`; log "rantai <nama> tahap i/n (...)".
     - pagi = hitungDurasiPoin (pemicu, menu, reset uji coba): durasi → satpas → cw → mingguanSatpas (+RIWAYAT bila kemarin
       Minggu) → mingguanCw → harianSatpas → harianCw. Pemicu lanjutan `lanjutDurasiPoin`.
     - sore = hitungIntegritasSore: satpas → cw → mingguanSatpas → mingguanCw (`lanjutIntegritasSore`).
     - berkala = rekapHarianBerkala: harianSatpas (+sheet INTEGRITAS HARIAN) → harianCw (`lanjutRekapBerkala`;
       IntegritasHarian.gs `rekapHarianBerkalaBagian_`, `hitungIntegritasHarian` kini menerima `ekstra.bagian`).
     - Ganti Bulan memakai `hitungDurasiPoinLangsung` (semua dalam satu eksekusi, GantiBulan.gs).
  2. **Akar lambat**: `ceklokHari_` menyisir seluruh LOG CEKLOK + `Utilities.formatDate` per baris untuk tiap anggota × hari.
     Kini `indeksCeklok_` (indeks tanggal|NRP sekali per array baris). Uji kesetaraan Node 75 kasus 0 beda. Bagian ceklok
     tahap mingguan 11 dtk → 1 dtk (sebelumnya pernah 228 dtk saat layanan Google lambat).
  Uji 13 Nov: berkala 28+28 dtk; pagi 9/47/63/259*/18/25/17 dtk (*sebelum indeks); mingguanSatpas lewat pemicu sesudah
  indeks 20 dtk. Diagnosis tetap terpasang: `ukur_` + "rincian per anggota" di hitungIntegritasSatpas, `ujiTahapRantai` /
  `ujiTahapLewatPemicu` (sekarang: pagi tahap 4). Teks menu Hitung ulang (RekapCetak.gs) disesuaikan.
  Cadangan: `apps-script/cadangan-sebelum-sore-berantai/`, `apps-script/cadangan-sebelum-rantai-pagi-berkala/`.
  - [ ] Pantau tingkat error di halaman Pemicu beberapa hari (angka lama masih terbawa: sore 57%, pagi & berkala 14%).
- 7 Nov 2026: pemicu `rekapMingguanMinggu` (Minggu ±00.00, IntegritasMingguan.gs) terpasang; rekap mingguan final dirilis Minggu.
- 7 Nov 2026: **Versi 70** diterapkan (05.42): Lapor CW dikunci pada hari izin/dinas (laporan Tidak hadir sendiri atau kode
  S/I/C/D/P/LD/- admin di ABSENSI, baris milik sendiri), Ceklok dikunci + dinilai izin sah dari sheet IZIN DINAS SATPAS
  (spreadsheet Absensi Satpas; dibuat otomatis saat pertama dibaca: izinAdminSatpas_ di Code.gs), getLapor_ ASLI → H,
  hitungIntegritasSore lebih ringan. Aplikasi commit 657251d, cache cw-pagi-v66.
- 6 Nov 2026 cek kesehatan: semua pemicu Selesai kecuali hitungIntegritasSore 5 Nov (Waktu Habis 360 dtk, error 28,57%).
  Diperbaiki di editor (tersimpan): INTEGRITAS HARIAN tidak dihitung lagi di 15.15 (sudah oleh rekapHarianBerkala 15.30),
  hitungIntegritasSatpas dibungkus try, siapJadwal_ dipakai ulang dalam satu eksekusi (JadwalNilai.gs). Cek tingkat error
  pemicu di halaman Pemicu beberapa hari ke depan. PerbaikiData.gs di editor berisi "File sementara: cek arah login Laka"
  (beda dengan salinan lokal sejak sebelum 28 Okt).
- 2 Nov 2026: rekap mingguan 26 Okt–1 Nov kosong karena dihitung Senin sesudah Ganti Bulan (hari Oktober sudah diarsip)
  dan hasil kosong menimpa nilai. Diperbaiki di editor (tersimpan, pemicu sudah memakai): NilaiAplikasi.gs tidak menimpa
  dengan hasil kosong, IntegritasMingguan.gs tidak menyimpan riwayat kosong, GantiBulan.gs menulis mingguan final bagian
  bulan lama. Pemulihan `pulihkanMingguanOktober2026` (IntegritasMingguan.gs) SUDAH dijalankan 2 Nov 14.11: 35 baris mingguan final
  (24 satpas + 11 cw). Baris kosong "26 Oktober 2026 – 1 November 2026" di RIWAYAT
  INTEGRITAS MINGGUAN masih ada (hapus manual bila setuju). Server web: Versi 70 belum diterapkan (getLapor_ ASLI → H).
### Dipilih untuk dikerjakan
- [x] Peringatan dini pembinaan (skor mingguan turun 2 minggu berturut-turut, tab Pembinaan untuk pengawas/admin):
  server terpasang di Apps Script **Versi 54** (24 Okt 2026); `ujiPembinaan` jalan (daftar masih kosong).
  - [ ] Gabungkan PR #1 (`web/`, cache `cw-pagi-v45`) ke `main` setelah disetujui pemilik, lalu cek: pengawas/admin
    melihat tombol **Pembinaan**, anggota biasa tidak.
- [x] Pantauan pengawas & admin (tab **Pantauan**: Hari ini · Mencurigakan · Persetujuan), rancangan di
  `catatan-lanjutan/PANTAUAN-PENGAWAS.md`. Server terpasang **Versi 55** (24 Okt 2026); `ujiPantauan` jalan.
  - [ ] Aplikasi (`web/`, cache `cw-pagi-v46`) di branch `claude/pantauan-pengawas` (dibuat di atas PR #1): push & gabungkan
    setelah disetujui pemilik, lalu cek dengan akun pengawas / admin sungguhan.
  - [ ] Setelah 2 minggu data resmi: cek apakah tanda "Posisi nyaris sama" banyak yang keliru (`PANTAU_MIRIP_M`).

- [x] **B4 Alasan potongan per kejadian** di Nilai Saya (26 Okt 2026): bagian "Penyebab nilai berkurang", per tanggal +
  label unsur, mis. "Rabu, 28 Okt · Ketepatan waktu · Ceklok Masuk terlambat 3 mnt (pukul 07.33)". Tanpa angka aturan nilai
  (sesuai kebijakan aplikasi). Juga tampil di rincian nama pada Rekap Integritas (pengawas/admin).
  - Server **TERPASANG Versi 56** (26 Okt 2026, 05.50). `ujiKejadian` (Kejadian.gs, hanya menghitung, tidak menulis) jalan
    tanpa error: satpas 24 dinilai, CW 50 dinilai, 0 kejadian (hari resmi pertama belum ditutup). Kejadian pertama
    muncul setelah hitungan terjadwal ±07.30 / 09.00. `/exec?pin=00000001` → "PIN salah" (sehat).
  - [ ] Cek siang 26/10: sheet NILAI APLIKASI kolom DETAIL berisi `"kejadian"` untuk anggota yang terlambat / belum lapor.
  - Server: file baru `Kejadian.gs` (salinan di `catatan-lanjutan/server/`); perubahan di `Code.gs`
    (`hitungIntegritasSatpas`: `fotoCwKej`/`fotoCkKej`, `kejadian` per anggota, `kejadian:` di `hasil.push`),
    `PenilaianCw.gs` (sama, kelompok CW) dan `NilaiAplikasi.gs` (`detail.kejadian`). Cadangan sebelum perubahan:
    `apps-script/cadangan-sebelum-B4/` (tidak di-git, Code.gs memuat NRP admin).
  - Aplikasi (`web/`, cache `cw-pagi-v50`) **tayang** 26 Okt 2026 pagi: branch `claude/pantauan-pengawas` di-push dan
    `main` di-fast-forward ke `47c0bbe` (termasuk PR #1 Pembinaan & tab Pantauan). Tanpa `detail.kejadian` tampilan tetap seperti dulu.
  - Setelah deploy: jalankan Hitung sekarang (atau tunggu hitungan terjadwal) agar NILAI APLIKASI berisi kejadian;
    cek di Nilai Saya satu anggota yang punya catatan.

- [x] **Keputusan atasan 1-ketuk di tab Pantauan** (26 Okt 2026): server **Versi 57** (06.19; `ujiPantauan` jalan tanpa error,
  GET & POST `/exec` sehat) dan aplikasi cache `cw-pagi-v51` **tayang** (`main` = `fa618fd`).
  - [ ] Cek dengan akun pengawas/admin sungguhan: satu keputusan tiap jenis, lalu lihat sel & catatan selnya di spreadsheet.
  - Mencurigakan: tombol ASLI / PALSU (⚠️) dan chip CEK FOTO di rincian kejadian. Bagian baru **Cek foto**: foto 3 hari
    terakhir yang belum dicek (maks 150, terbaru dulu) + chip CEK FOTO. Persetujuan: tombol SETUJU / TOLAK + daftar
    **HP baru menunggu izin** dengan tombol "Izinkan HP baru".
  - Server: file baru `Keputusan.gs` (aksi POST `putuskan`; salinan di `catatan-lanjutan/server/`), `Code.gs` (1 baris
    di doPost), `Pantauan.gs` (ref baris, daftar foto & HP, kunci cache `pantauan2|`). Cadangan: `apps-script/cadangan-sebelum-keputusan/`.
  - Menulis ke sel yang sama dengan isian manual + catatan sel "Lewat aplikasi oleh …" (jejak audit). Pengawas hanya data
    Satpas (LOG CEKLOK, pengajuan CEKLOK, HP anggota Satpas); admin semua. Baris dicari ulang lewat WAKTU + NAMA.
  - ASLI/PALSU Lapor CW langsung menyinkronkan ABSENSI N ↔ H (`verifikasiCw_`).
  - Aplikasi `web/` cache `cw-pagi-v51`. Server lama: bagian Cek foto & tombol tidak tampil (aman dipasang lebih dulu).

- [x] **HP_ID rangkap tiga + Riwayat 7 hari + Kartu Teladan** (26 Okt 2026): server **Versi 58** (07.37; `ujiRiwayat` jalan
  tanpa error) dan aplikasi cache `cw-pagi-v52` **tayang** (`main` = `44b8a17`).
  - [ ] Cek Nilai Saya satu anggota yang sudah lapor hari ini: bagian Riwayat 7 hari tampil.
  - HP_ID disimpan di localStorage + IndexedDB `cw-id` + Cache Storage `cw-id` (sw.js tidak menghapusnya), dipulihkan
    sebelum permintaan pertama; `navigator.storage.persist()`. Tidak menolong "Hapus data situs" (ketiganya ikut terhapus).
  - Nilai Saya: "Riwayat 7 hari terakhir" (jam, tahap, terlambat/pulang cepat, tertunda, status lokasi ⚠️ tanpa alasan,
    status CEK FOTO). Server: `riwayatSaya_` di `NilaiAplikasi.gs` (salinan di `catatan-lanjutan/server/`), field `riwayat`
    di `action=nilai`. Cadangan: `apps-script/cadangan-sebelum-riwayat/`.
  - Rekap Integritas (mingguan/bulanan): tombol "★ Kartu & teks WA Teladan" → gambar PNG 1080×1350 (bagikan / unduh) +
    teks WhatsApp. Hanya aplikasi, tanpa perubahan server.
  - Aplikasi `web/` cache `cw-pagi-v52`.

- [x] **Pantauan & Rekap Admin: 1x simpan, tidak muncul lagi; hanya NRP resmi; Polri / PHL terpisah** (26 Okt 2026):
  server **Versi 59** (13.42; `ujiPantauan` jalan: Ceklok 24 anggota resmi, CW 11 baris). Aplikasi cache `cw-pagi-v53`
  **tayang** (`main` = `c45b23b`, 26 Okt 2026).
  - Rekap Admin: Simpan langsung diterapkan di layar & dikirim di belakang (tanpa memuat ulang seluruh data); gagal →
    perubahan dikembalikan. Hadir pada baris ⚠️ Nihil = VERIFIKASI ASLI saat itu juga (`asliDariRekap_` di Keputusan.gs,
    dipanggil doPost Code.gs), tanda "⚠️ lokasi diragukan" hilang (`diperiksa` hanya bila VERIFIKASI ≠ ASLI).
  - Pantauan: keputusan (ASLI/PALSU, CEK FOTO, SETUJU/TOLAK, izinkan HP) langsung hilang dari daftar menunggu, dikirim
    di belakang, dan disimpan di HP (`cw_putus`, 3 hari) sehingga tidak muncul lagi walau data server belum diperbarui.
    Angka merah = yang masih perlu tindakan. Mencurigakan dipisah "Perlu keputusan" / "sudah diputuskan & informasi".
  - Persetujuan: tanpa tautan sheet PERSETUJUAN (cukup di HP).
  - Hanya NRP_RESMI (`PANTAU_HANYA_RESMI = true` di Pantauan.gs; `false` = semua anggota). Tombol Polri / PHL Satpas
    (PHL = pangkat PHL di Data Satpas). Kunci cache `pantauan3|` (`hapusCachePantau_`).
  - Cadangan: `apps-script/cadangan-sebelum-pantauan-resmi/`. Salinan di `catatan-lanjutan/server/`.
  - [ ] Cek dengan akun admin / pengawas sungguhan.

- [x] **H dari Lapor Selesai hilang di ABSENSI** (26 Okt 2026): tombol Hadir di Rekap Admin dulu bolak-balik, sehingga ketuk
  ulang mengosongkan H dan anggota tercatat "tidak lapor CW" (mis. NRP [NRP]). Sel ABSENSI 26 dipulihkan dari LOG LAPOR
  (no 3, 7, 26, 37, 39, 43 = H) lewat `pulihkanAbsensiDariLog`. Server **Versi 60**: doPost menolak mengosongkan H yang punya
  Lapor Selesai / Tinggalkan Lokasi (`kodeLaporHari_`); aplikasi cache `cw-pagi-v54` **tayang** (`main` = `80a394e`):
  Hadir tidak lagi bolak-balik. Cadangan: `apps-script/cadangan-sebelum-jaga-absensi/`.
  - Bila terjadi lagi: jalankan `pulihkanAbsensiDariLog` (tanpa argumen = hari ini) dari editor, hanya mengisi sel kosong.

- [x] **Rekap Admin anti salah ketuk** (26 Okt 2026): cache `cw-pagi-v55` **tayang** (`main` = `0f367cd`). Baris yang sudah lapor
  sendiri lewat aplikasi dikunci 🔒 (ubah lewat "Koreksi" + konfirmasi + alasan wajib di catatan); Hadir & Tidak tidak
  bolak-balik; Simpan menampilkan ringkasan perubahan (lama → baru, ⚠️ bila mengubah isian) sebelum dikirim.
  - [ ] Cek dengan HP operator sungguhan (buka ulang aplikasi agar v55 termuat).

- [x] **Terlambat ceklok ikut memotong nilai Ceklok Satpas** (disetujui 26 Okt 2026, berlaku mulai **27/10/2026**): server **Versi 61**.
  Ceklok Masuk terlambat memakai tingkat yang sama dengan pulang cepat (≤15 mnt 90 · 16–60 mnt 70 · >60 mnt 50); bila hari itu
  juga pulang cepat dipakai yang terendah. Ketepatan waktu tetap dipotong seperti biasa. Alasan: sebelumnya terlambat hanya memotong
  Ketepatan (bobot 10) sehingga anggota yang ikut CW nyaris tidak terasa (contoh 26/10: terlambat 85 mnt tetap 91,2), sedangkan
  anggota tanpa CW lebih terasa. Sheet PANDUAN diperbarui. Cadangan: `apps-script/cadangan-sebelum-telat-ceklok/`.
  - [ ] Cek 27/10 sore: anggota yang terlambat ceklok mendapat nilai Ceklok Satpas 90 / 70 / 50 di NILAI APLIKASI (kolom UNSUR).

- [x] **Celah lupa Ceklok Pulang ditutup** (26 Okt 2026, server **Versi 62**, aplikasi cache `cw-pagi-v57`):
  - Mulai **27/10**, Ceklok Pulang lembur (≥30 mnt sesudah jam pulang) dicatat sebagai pengajuan "Lembur" di sheet PERSETUJUAN
    (`TGL_LEMBUR_SETUJU` di Code.gs). Bonus lembur & menit lembur penentu urutan baru dihitung setelah atasan SETUJU di
    Pantauan → Persetujuan; menunggu = catatan "lembur menunggu persetujuan", TOLAK = tanpa bonus. Pulang tetap 100.
    Lembur tidak ikut daftar "Sering mengajukan".
  - Luar radius Ceklok: aplikasi berhenti memantau pada jam pulang dinas; server tidak mencatat kejadian yang 5 menitnya genap
    sesudah jam pulang (`luarSesudahPulang_`), dan baris lama seperti itu tidak dinilai (`bacaLuarRadius_`).
  - Uji: `ujiKejadian` jalan tanpa error (24 Satpas, 50 CW). Cadangan: `apps-script/cadangan-sebelum-lembur-setuju/`.
  - [ ] Cek 27/10 sore: anggota yang lembur muncul di Pantauan → Persetujuan; setelah SETUJU bonus muncul pada hitungan berikutnya.

- [x] **Laporan tertunda diputuskan atasan** (26 Okt 2026 sore, server **Versi 63**, aplikasi cache `cw-pagi-v58`): Lapor Datang /
  Selesai dan Ceklok Masuk / Pulang yang terkirim tertunda (≥2 mnt, sinyal putus) tetap memakai jam aslinya, tetapi diberi tanda ⚠️
  "laporan tertunda N mnt … jam lapor dari HP belum bisa dipastikan" (bukti lemah). Masuk Pantauan → Mencurigakan: ASLI = normal,
  PALSU = −25 & predikat terkunci, tidak diputuskan = ASLI ±07.30 esok. CW: ABSENSI Nihil sampai ASLI (Rekap Admin: Hadir = ASLI).
  Label Pantauan "⚠️ Perlu diputuskan". Cadangan: `apps-script/cadangan-sebelum-tunda/`.
  - [ ] Pantau seminggu: bila terlalu banyak tertunda karena sinyal memang buruk di titik tertentu, pertimbangkan ambang ≥5 mnt.

- [x] **Pantauan: CW di baris pos / piket** (26 Okt 2026, server **Versi 64**, hanya Pantauan.gs; cadangan
  `apps-script/cadangan-sebelum-cw-pos/`). Anggota resmi yang namanya tidak ada di ABSENSI dicari barisnya seperti login
  (`barisPiket_` → `barisPatwal_` → `barisLaka_`), lalu baris itu tampil dengan nama "Nama · nama baris". Pengawas tidak dihitung.
  `ujiPantauan` jalan tanpa error (26/10 malam masih CW 11 baris: belum ada anggota resmi di baris pos hari itu).
  - [ ] Cek di hari kerja saat anggota resmi (mis. NRP [NRP]) bertugas piket: barisnya muncul di Pantauan → Hari ini → CW.
  - Catatan: Pantauan.gs online sempat kembali ke versi lama (tersimpan ulang dari tab editor sesi lain yang terbuka lebih dulu);
    dipasang ulang dan ikut **Versi 65**. Pelajaran: muat ulang editor tepat sebelum menempel & menyimpan, lalu cek hash SEMUA berkas.

- [x] **Ceklok Satpas lebih cepat** (26 Okt 2026 malam, server **Versi 65**, aplikasi cache `cw-pagi-v59`; cadangan
  `apps-script/cadangan-sebelum-ceklok-cepat/`).
  - Aplikasi: setelah server menjawab, kartu "Ceklok hari ini lengkap" langsung tampil dari jawaban server (dicatat ke
    `data.ceklok.hariIni` + cache HP); muat ulang data lengkap berjalan di belakang (dulu ditunggu 3–10 dtk). Uji lokal
    (server tiruan POST 3 dtk, GET 5 dtk): kartu muncul 3,1 dtk setelah diketuk.
  - Server: folder foto Ceklok / Lapor CW tidak dicari ulang tiap kirim (`izinkanAkses`: 3 dtk → 1 dtk saat ID sudah
    diingat); `ceklok_` membaca 3000 baris terakhir LOG CEKLOK, bukan seluruh log (cek kembar koordinat ±1–2 bulan).
  - GPS segar (≤15 dtk, tunggu maks 10 dtk) sengaja tidak diubah: pengaman lokasi palsu.
  - [ ] Bandingkan durasi doPost Ceklok Pulang di halaman Eksekusi Apps Script (sebelumnya 3–7 dtk).

- [x] **Jam server lebih cepat** (27 Okt 2026, server **Versi 66**, aplikasi cache `cw-pagi-v60`; cadangan
  `apps-script/cadangan-sebelum-jam-cepat/`). Dulu jam server baru didapat bersama data lengkap (3–10 dtk), sehingga
  Ambil foto Lapor CW / Ceklok bisa ditolak "Jam server belum didapat". Kini aplikasi meminta `?action=jam` saat dibuka
  (±2,6 dtk), dan bila belum ada saat Ambil foto diketuk, menunggu permintaan itu dulu (bukan langsung menolak).
  Jam HP sengaja tidak dipakai sebagai pengganti (pengaman jam diakali). Juga: teks "sehingga kehadiran hari ini tidak
  dihitung" dihapus dari pesan Lapor CW yang tidak Lapor Selesai.

### Wajib dicek hari pertama (26/10/2026)
- [ ] Satu NRP resmi: Lapor/Ceklok mengikuti aturan resmi (ditolak di luar jam/radius/tanpa foto).
- [ ] Setelah reset ±19.00, data NRP resmi hari itu masih ada di LOG LAPOR / LOG CEKLOK.
- [ ] Anggota di luar daftar tetap bisa lapor bebas dan datanya direset ±19.00.
- [ ] Pengingat tampil di HP (banner sebelum 06.30 bila belum Lapor Datang; hilang setelah lapor) dan tawaran izin notifikasi muncul.
- [ ] Sabtu 31/10: tab Lapor CW menampilkan "Hari ini libur CW Pagi"; penilaian tidak menghitung Sabtu.
- [ ] Bonus konsistensi baru terlihat setelah satu minggu penuh (minggu 26–30 Okt, final Senin 2 Nov).

### Keterbatasan yang diketahui
- Pengingat tidak bisa memberi notifikasi bila aplikasi ditutup sepenuhnya (butuh server push; tidak ada di Apps Script).
- LAPORAN HARIAN / REKAP BULANAN (rumus di sheet) tidak diubah: Sabtu/Minggu bisa tampak "belum lapor" (abaikan).
- Baris ABSENSI pos jaga / Patwal / Laka dipakai bersama: bila anggota resmi dan uji coba lapor di baris yang sama pada hari yang
  sama, kode H baris itu dipertahankan reset (milik anggota resmi).
- Reset ±19.00 hari ≥ 26/10 tidak lagi menghapus kode H / N di ABSENSI yang tidak berasal dari laporan aplikasi (isian manual admin).
- `UJI_COBA` masih `true` untuk semua. Bila seluruh anggota sudah resmi: ubah ke `false` di Code.gs, deploy.

### Keputusan PERSETUJUAN (24 Okt)
- Dipilih: **atasan memeriksa sheet PERSETUJUAN setiap hari sebelum pukul 15.00** (manual, tanpa keputusan otomatis).
- Belum dipilih / bisa ditambah nanti: pengajuan yang tidak diputuskan dalam 1×24 jam otomatis **SETUJU (otomatis)** dan ditandai di
  🩺 Cek & Perbaiki + rekap pimpinan (saran), atau otomatis SETUJU dengan nilai lebih rendah, atau otomatis TOLAK.

### Usulan yang belum dipilih (dari diskusi 24 Okt)
- A2 Bonus inisiatif lapangan (tugas mendadak disetujui / lembur beralasan).
- A3 Pembobotan ulang `BOBOT_INTEGRITAS` (Code.gs) – butuh keputusan pimpinan, umumkan dulu ke anggota.
- A4 Unsur ke-7 penilaian atasan per kualitas tugas (mis. 10%).
- B1 Peringkat & tren (naik/turun vs minggu lalu) di Nilai Saya.
- B3 Papan penghargaan mingguan (Teladan, Paling konsisten).
- B4 Alasan potongan per kejadian di Nilai Saya ("−6 karena terlambat 3 menit pada 28/10").
- C1 QR dinamis dari tablet kantor untuk Ceklok Masuk/Pulang, beserta usulan peningkatannya: lihat
  `catatan-lanjutan/SKEMA-QR-DINAMIS.md`.

### Audit celah kecurangan (21 Okt) yang belum diterapkan
- 2 cek kehadiran acak selfie · 9 sidak atasan.
- Dikerjakan 28 Okt 2026 (kode server TERSIMPAN di editor Apps Script, dicek hash; **Versi 67 diterapkan pemilik**, /exec menjawab
  jamTanda; web/ di-push commit 1fd58df, cache cw-pagi-v61):
  - 5 piket dinilai dari jadwal: `JadwalNilai.gs` (sheet JADWAL PIKET HARIAN) + PenilaianCw.gs; Patwal Cadangan 3 = unit PIKET,
    Cadangan 4 = unit LEPAS DINAS (`PATWAL_PERAN_PENGGANTI`, Code.gs – **minta pemilik memastikan pemetaan ini**).
    `ujiJadwalNilai` sudah dijalankan: 78 personel CW dinilai tanpa error.
  - 10 foto disimpan 30 hari (`FOTO_SIMPAN_HARI`), aplikasi memotret WebP 0,6 (fallback JPEG), Cek foto Pantauan 7 hari.
  - 8 pola GPS (`cekPolaGps_` + `infoGps` di app.js) – bukti lemah, ambang 2 tanda.
  - 6/7 tanda jam server HMAC (`tandaJam_` / `periksaJamHp_`), jam HP dimundurkan = bukti kuat; rahasia di Script Properties JAM_RAHASIA.
  - Belum diuji di HP sungguhan: WebP di iPhone, pola GPS di Android (ambang mungkin perlu disetel bila banyak ⚠️ palsu).
- Sudah diterapkan: 1 foto wajah Lapor Selesai, 3 satu NRP satu HP, 4 izin/tugas mendadak perlu persetujuan, titik tanpa koordinat ditolak.

## Cara deploy perubahan kode server (ringkas)
Folder `apps-script/` tidak masuk git (ada di .gitignore). Cadangan = folder itu sendiri.
1. Edit `.gs` di `apps-script/`, cek sintaks (`node --check` pada salinan .js).
2. Buka editor Apps Script (login satpasbwi@gmail.com). Terapkan perubahan ke model monaco lewat patch lama→baru,
   cocokkan hash isi (x = x*31 + charCode |0) sebelum & sesudah dengan file lokal. File baru: tombol + → Skrip → ganti nama.
3. Ctrl+S, pastikan "Disimpan ke Drive". Terapkan → Kelola deployment → pensil → Versi: **Versi baru** → deskripsi → Terapkan.
   URL /exec tidak berubah. Cek: `.../exec?pin=00000001` harus menjawab `{"error":"PIN salah"}`.
4. Aplikasi (folder `web/`): commit & push ke `main`; naikkan versi cache di `web/sw.js`. Push hanya setelah disetujui pemilik.

## Peta file baru dalam pekerjaan ini
- `apps-script/Pantauan.gs` (salinan di `catatan-lanjutan/server/`) – tab Pantauan (`pantauanData_`, `ujiPantauan`; ambang `PANTAU_*`).
- `apps-script/Pembinaan.gs` (salinan di `catatan-lanjutan/server/`) – tab Pembinaan (`pembinaanData_`, `ujiPembinaan`).
- `apps-script/ModeResmi.gs` – NRP_RESMI, TGL_RESMI, `ujiCoba_`, `cwLibur_` (TGL_CW_SENIN_JUMAT).
- `apps-script/Panduan.gs` – isi sheet PANDUAN (jalankan `perbaruiPanduan` setelah mengubah teks).
- `apps-script/Urutan.gs` – `bonusKonsisten_` (BONUS_KONSISTEN, KONSISTEN_MIN_HARI, KONSISTEN_PERSEN).
- `web/app.js` – `cekPengingat`, pesan libur CW.

## Pengaman otomatis (14 Nov 2026)
- [x] Workflow deploy kini punya job **periksa** (`node --check` + buka aplikasi di Chromium, `.github/scripts/cek-aplikasi.mjs`);
  gagal → deploy batal, situs tetap versi lama. Rollback aplikasi: Actions → Run workflow → isi **versi** (kode commit lama).
- [x] `web/pengaman.js` (dimuat sebelum app.js): gagal mulai → buang data simpanan tampilan + muat ulang 1x, lalu layar
  "Aplikasi gagal dibuka"; error sesudah berjalan → bilah "Muat ulang"; 10 error terakhir di `cw_err_log`. Cache `cw-pagi-v69`.
- [x] README bagian "Pengaman otomatis & kembali ke versi sebelumnya" (rollback aplikasi & Apps Script tanpa AI).
- [x] Tayang 14 Nov 2026 (PR #3, `main` = `b2fd8f1`): job periksa & deploy hijau.
- [x] Aplikasi mengirim error ke server (`pengaman.js` → POST `/exec?action=logError`), cache `cw-pagi-v70`.
  - [x] **Server terpasang (Versi 73, 3 Des 2026):** `ErrorAplikasi.gs` (dengan `LockService`) + `action=logError` di `doPost` `Kode.gs`, pemicu `kabarErrorAplikasi` (±19.30) aktif, dan `POST /exec?action=logError` terverifikasi `{"ok":true}`.
- [ ] **Cadangan kode Apps Script ke Drive** (`catatan-lanjutan/server/Cadangan.gs`) belum dipasang: aktifkan Apps Script API,
  tambah 2 cakupan di appsscript.json, jalankan `cadangkanKodeSekarang` lalu `pasangPemicuCadangan` (README bagian E).
- [ ] **Deploy otomatis server (clasp)**: templat & panduan di `deploy-server/` (diuji dengan clasp/server tiruan, belum
  dengan Apps Script sungguhan). Pemilik: buat repo privat `satpasbwi-sim/integritas-server`, ikuti `deploy-server/PANDUAN.md`.
  Sesudah aktif, ErrorAplikasi.gs & Cadangan.gs bisa dipasang lewat repo itu (fungsi pasangPemicu… tetap dijalankan di editor).
