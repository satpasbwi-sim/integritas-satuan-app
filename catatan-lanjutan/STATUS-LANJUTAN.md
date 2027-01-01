# Status terkini – Aplikasi CW Pagi / Ceklok Satpas

Diperbarui **1 Jan 2027**. Aturan kerja & peta berkas: `CLAUDE.md`. Riwayat rinci: `ARSIP-RIWAYAT.md` (cari kata kunci, jangan dibaca utuh).

## Keadaan sekarang
- Server Apps Script **Versi 79** (1 Jan 2027, ceklok unit), sama dengan isi `apps-script/` di laptop. Bila bermasalah, arahkan kembali ke Versi 78.
- Aplikasi **`cw-pagi-v81`** tayang di GitHub Pages dari cabang `main` (1 Jan 2027): desain baru dan ceklok unit, ditambah 8 perbaikan gangguan lapangan (README bagian 11), belum
  dicoba di HP anggota. NRP anggota sudah dihapus dari README dan berkas uji; masih ada di riwayat git lama.
- Pemilik menyampaikan aplikasi **sementara tidak digunakan**. Data Desember yang kosong bukan kerusakan.
- `UJI_COBA = true`: hanya anggota di `NRP_RESMI` (ModeResmi.gs) yang resmi sejak 26 Okt 2026; data anggota lain direset ±19.00.

## Selesai (ringkas)
- Lapor CW Senin–Jumat, Ceklok Satpas Senin–Sabtu; tanggal di sheet `LIBUR SATPAS` juga libur Lapor CW. Libur 2027 sudah diisi.
- Nilai Saya (alasan potongan, riwayat 7 hari), Rekap Integritas, Kartu Teladan, bonus konsistensi, pengingat.
- Tab Pembinaan dan Pantauan untuk pengawas/admin, termasuk keputusan 1-ketuk. Minggu yang terpotong akhir bulan sudah digabung.
- Pengaman: satu NRP satu HP, izin/tugas mendadak/lembur perlu persetujuan, tanda jam server, pola GPS, laporan tertunda diputuskan atasan.
- Jadwal piket BM dibaca dari sheet `DATA_APP`; pemicu berat dipecah menjadi rantai tahap agar tidak Waktu Habis.
- Antrean foto offline, pemeriksaan otomatis sebelum tayang, laporan error dari HP ke server, rollback (README "Pengaman otomatis").

## Desain baru (tayang 1 Jan 2027, `cw-pagi-v80`)
- Disetujui pemilik. Contoh gambar di Subframe: https://app.subframe.com/899216a01be6. Susunan menu: README "Susunan tampilan".
- Aturan lapor, nilai, dan server tidak berubah. 15 pemeriksaan otomatis lolos; belum dicoba di HP atau akun sungguhan.
- Bila bermasalah, kembalikan ke v79 (commit `fa8d765`) lewat Actions, langkahnya di README bagian rollback.

## Ceklok unit Samsat, Gakkum, Turjagwali (tayang 1 Jan 2027: aplikasi v81, server Versi 79)
- Permintaan pemilik 1 Jan 2027. Aturan & sheet: README "Ceklok unit". Penayangan disetujui pemilik.
- Server: `CeklokUnit.gs` baru; berubah `Code.gs`, `GantiBulan.gs`, `NilaiAplikasi.gs`, `Panduan.gs`. Sudah di `apps-script/` laptop,
  sudah di-deploy (Versi 79). Berkas lama di `apps-script/cadangan-sebelum-ceklok-unit/`.
- Sheet ANGGOTA UNIT (67 orang, nominatif Januari 2027) dan UNIT CEKLOK sudah dibuat di spreadsheet CW Pagi.
- Titik & jam sudah diisi pemilik. Gakkum/Turjagwali mengikuti jadwal piket yang sudah ada, juga di tanggal merah. Piket Laka 1x24 jam.
- Piket BM ceklok di posnya; Patwal menurut jadwal yang ada, jamnya jam unit.
- Semua anggota unit masih uji coba. Ceklok unit belum dinilai dan belum tampil di Pantauan. Belum dicoba di HP sungguhan.
- Titik Pos Karangente (sama dengan kantor Turjagwali) dan Pos Ketapang sudah diisi pemilik.
- [ ] **Pemilik:** tentukan NRP yang menjadi resmi; lengkapi jadwal Patwal (4 anggota Patwal di ANGGOTA UNIT belum ada di tabel PERSONIL).

## Langkah berikutnya
1. [ ] **Pemilik:** jalankan menu 📅 Ganti Bulan di spreadsheet CW Pagi, 1 Januari 2027 atau sesudahnya. Nilai Desember dihitung ulang
   tanpa 24 dan 25 Desember.
2. [ ] **Menunggu jawaban pemilik:** jeda penilaian otomatis selama aplikasi tidak dipakai? Sekarang anggota tetap mendapat skor 0.
3. [ ] **Pemilik:** isi NRP satu anggota di baris terakhir sheet ANGGOTA dan samakan ejaan namanya dengan ABSENSI no. 1. Ia belum bisa login.
4. [ ] Uji login dengan akun anggota, pengawas, dan admin sungguhan (daftar di bawah).

## Belum diuji di lapangan
Tidak ada catatan bahwa hal ini pernah dicek dengan akun atau HP sungguhan:
- [ ] Anggota resmi: ditolak di luar jam/radius/tanpa foto, dan datanya tidak ikut reset ±19.00.
- [ ] Pengawas/admin: tab Pembinaan & Pantauan tampil; satu keputusan tiap jenis tertulis benar di spreadsheet.
- [ ] Anggota resmi yang bertugas di baris pos/piket muncul di Pantauan → Hari ini → CW.
- [ ] Terlambat ceklok memotong nilai Ceklok; bonus lembur muncul setelah SETUJU.
- [ ] Rekap Admin anti salah ketuk di HP operator; foto WebP di iPhone; pola GPS di Android.
- [ ] Setelah ±2 minggu dipakai: apakah tanda "Posisi nyaris sama" (`PANTAU_MIRIP_M`), laporan tertunda, dan pola GPS terlalu sering keliru.
- [ ] Tingkat error di halaman Pemicu Apps Script tetap rendah.

## Belum dikerjakan (tunggu pilihan pemilik)
- **Perlu konfirmasi:** Patwal Cadangan 3 = unit PIKET, Cadangan 4 = unit LEPAS DINAS (`PATWAL_PERAN_PENGGANTI`) masih tebakan.
- Celah kecurangan yang masih terbuka: daftarnya di `TAUTAN-LOKAL.md` (hanya di laptop, jangan ditulis di berkas yang masuk git).
- Cadangan kode server harian ke Drive (`server/Cadangan.gs`, README bagian E) belum dipasang.
- Deploy server otomatis lewat repo privat (`deploy-server/PANDUAN.md`) belum dipasang.
- Pengajuan yang tidak diputuskan 1×24 jam otomatis SETUJU. Sekarang atasan memeriksa sheet PERSETUJUAN sebelum 15.00.
- Usulan: QR dinamis (`SKEMA-QR-DINAMIS.md`), cek kehadiran acak, sidak atasan, bonus inisiatif, ubah bobot nilai, penilaian atasan,
  peringkat & tren, papan penghargaan mingguan.
- Bila semua anggota sudah resmi: `UJI_COBA = false` di Code.gs, lalu deploy.

## Batasan yang diketahui
- Notifikasi tidak muncul bila aplikasi ditutup sepenuhnya.
- LAPORAN HARIAN / REKAP BULANAN (rumus sheet) bisa menampilkan "belum lapor" pada Sabtu/Minggu; abaikan.
- Baris pos/Patwal/Laka dipakai bersama: kode H milik anggota resmi dipertahankan saat reset.
