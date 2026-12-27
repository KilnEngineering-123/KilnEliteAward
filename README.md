# Kiln Elite Award 2026

Website voting, perhitungan pemenang, voucher, dan undian doorprize untuk Reduction Kiln Department.

- **Tampilan:** GitHub Pages (`index.html`, `css/`, `js/`, `assets/`)
- **Backend:** Google Apps Script (`backend/`)
- **Database:** Google Sheets, struktur 16 sheet tidak diubah

| Halaman | Alamat |
|---|---|
| Halaman pembuka dan login voter | `#/welcome` |
| Voting Arena | `#/vote` |
| Receipt dan voucher | `#/receipt` |
| Admin Dashboard | `#/admin` |
| Kontrol undian | `#/admin/roulette` |
| Live Display (publik) | `#/live` |

> Repository ini publik. Jangan pernah mengunggah file Excel database, daftar PIN, NIK, atau daftar karyawan ke sini.

---

## Pemasangan

Kerjakan berurutan. Langkah 1–7 memakai **mode simulasi**, jadi data asli tidak tersentuh.

### 1. Siapkan Google Sheets

1. Bila masih berupa Excel: unggah ke Google Drive, buka dengan Google Sheets, lalu pilih **File → Simpan sebagai Google Spreadsheet**.
2. Klik **Bagikan → Akses umum → Dibatasi**. Sistem menolak masuk produksi selama file ini masih bisa dibuka lewat link.
3. Salin ID spreadsheet dari alamatnya, yaitu bagian di antara `/d/` dan `/edit`.

### 2. Tempel kode Apps Script

Buka project Apps Script Anda dengan akun Google yang sama dengan pemilik spreadsheet.

1. Hapus isi `Kode.gs`, lalu tempel seluruh isi `backend-satu-file/Kode.gs`.
2. Klik **+ → HTML**, beri nama `Bridge` (tanpa `.html`), lalu tempel isi `backend-satu-file/Bridge.html`.
3. Buka **Setelan project** (ikon roda gigi), centang **Tampilkan file manifes "appsscript.json" di editor**, kembali ke editor, lalu ganti isi `appsscript.json` dengan `backend-satu-file/appsscript.json`.
4. Simpan.

`backend/` berisi kode yang sama tetapi dipisah per layanan. Pakai salah satu saja, jangan keduanya.

### 3. Isi Script Properties

**Setelan project → Properti skrip → Tambahkan properti skrip**

| Properti | Nilai |
|---|---|
| `SPREADSHEET_ID` | ID dari langkah 1 |
| `ALLOWED_ORIGINS` | `https://kilnengineering-123.github.io` (huruf kecil, tanpa garis miring di akhir) |

Kunci pengaman PIN dibuat otomatis di sini. Jangan dihapus: bila hilang, semua PIN dan kata sandi admin tidak berlaku lagi.

### 4. Periksa dan buat simulasi

Di editor, pilih nama fungsi di bagian atas, lalu klik **Jalankan**.

1. `langkah1_PeriksaDanSiapkan`. Saat pertama kali, Google meminta izin. Bila muncul "Google belum memverifikasi aplikasi ini", pilih **Lanjutan → Buka project**. Hasil yang benar di log: 79 karyawan aktif, 79 voter, 49 nominee, 79 voucher, bobot 5-3-1.
2. `langkah2_BuatSimulasi`. Fungsi ini membuat salinan spreadsheet bernama **[SIMULASI]** dan menampilkan dua akun admin uji di log. Catat keduanya.

### 5. Deploy Web App

1. **Terapkan → Deployment baru → Aplikasi web**
2. **Jalankan sebagai:** Saya. **Yang memiliki akses:** Siapa saja.
3. Klik **Terapkan**, lalu salin URL yang diakhiri `/exec`.

Setiap kali kode diubah: **Terapkan → Kelola deployment → ikon pensil → Versi: Versi baru → Terapkan**. URL-nya tetap sama. Jangan membuat deployment baru, karena URL-nya berubah.

### 6. Pasang website di GitHub

1. Buka `js/config.js`, lalu tempel URL `/exec` di antara tanda kutip `API_URL`.
2. Di repository, pilih **Add file → Upload files**, seret semua isi folder ini (termasuk `css`, `js`, `assets`), lalu **Commit changes**.
3. **Settings → Pages → Source: Deploy from a branch → main → / (root) → Save**.
4. Tunggu 1–2 menit, lalu buka `https://kilnengineering-123.github.io/KilnEliteAward/`. Pita kuning "Mode simulasi" harus terlihat.

### 7. Uji dengan data simulasi

| Yang diuji | Caranya |
|---|---|
| PIN | Masuk ke `#/admin` dengan admin simulasi, buka **PIN Management → Terbitkan PIN** |
| Voting | Buka website dari HP, masuk dengan salah satu NIK dan PIN simulasi, isi 12 kategori, kirim |
| Suara massal | Jalankan `simulasi_IsiSuaraAcak` (mengisi semua voter kecuali 5 orang, bisa memakan 1–3 menit) |
| Skor | Jalankan `simulasi_FaseValidasi`, lalu **Award Approval → Hitung pemenang → Setujui semua** |
| Undian | Jalankan `simulasi_FasePengumuman`, buka **Roulette Control** di laptop dan **Live Display** di HP |
| Manual Override | Ajukan sebagai admin A, lalu setujui sebagai admin B di browser lain |

Menjalankan `langkah2_BuatSimulasi` lagi akan memulai simulasi baru dari nol. Setelah fase simulasi digeser, admin perlu masuk lagi.

### 8. Tetapkan admin sebenarnya

Di sheet `ADMIN_ACCESS` pada spreadsheet **asli**, untuk setiap admin:

1. Cocokkan identitas orangnya dengan `EMPLOYEE_MASTER`.
2. Isi `Confirmed_Employee_ID` dengan NIK yang sudah dikonfirmasi.
3. Isi `Admin_Role` dan ubah `Access_Status` menjadi `ACTIVE`.
4. Isi `Verified_By` dan `Verified_At`.

Siapkan **minimal dua admin**, karena Manual Override wajib disetujui admin kedua.

| Peran | Akses |
|---|---|
| `SUPER_ADMIN` | Semua, termasuk menyetujui pemenang |
| `COMMITTEE` | Semua kecuali PIN dan persetujuan pemenang |
| `PIN_OFFICER` | Dashboard, direktori, pemantauan, PIN |
| `VIEWER` | Dashboard dan pemantauan |

### 9. Aktifkan produksi (sebelum 1 Januari 2027)

1. Jalankan `aktifkanProduksi`. Fungsi ini menolak bila spreadsheet masih publik, data tidak konsisten, atau belum ada admin aktif. Setelah berhasil, pita simulasi hilang dan mode ini tidak bisa dikembalikan ke simulasi.
2. Jalankan `buatKodeAktivasiAdmin`, lalu berikan kode di log langsung ke masing-masing admin. Kode berlaku 24 jam.
3. Admin membuka `#/admin → Aktivasi pertama` dan membuat kata sandinya sendiri.
4. Buka **PIN Management → Terbitkan PIN**, lalu langsung cetak slip atau unduh daftarnya. PIN tidak bisa ditampilkan lagi setelah tab ditutup.
5. Bagikan PIN satu per satu secara pribadi, dan hapus file daftarnya setelah selesai.

---

## Selama acara

**1–7 Januari: voting.** Pantau di **Voter Monitoring**. Tombol **Salin daftar yang belum** menyiapkan teks pengingat. PIN hilang diatasi dengan **Reset PIN**. Voting ditutup otomatis 7 Januari pukul 23.59 WIB, yaitu 8 Januari pukul 00.59 WITA.

**8–14 Januari: validasi.** Periksa **Voting Validation**, buka **Award Approval → Hitung pemenang**, putuskan nilai yang sama, lalu setujui 15 penghargaan.

**15 Januari: pengumuman.**

1. Di laptop, buka **Award Approval → Mulai pengumuman** untuk tayangan 12 pemenang kategori dan 3 Grand Winner.
2. Buka **Live Display** di jendela yang dibagikan ke panggilan video grup WhatsApp. Tekan F11 untuk layar penuh dan nyalakan ikon suara.
3. Kendalikan undian dari **Roulette Control** di jendela atau perangkat lain: **Prepare Roulette → Start Roulette → Confirm Winner**, lima kali.

Jangan membagikan layar halaman Voucher Management, karena memuat pasangan voucher dan nama. Link Live Display boleh dibagikan, tetapi untuk banyak penonton sebaiknya lewat screen sharing. Akun Google membatasi sekitar 30 permintaan bersamaan.

**Backup.** Jalankan `backupSekarang` minimal sekali sehari. Rekap untuk laporan ada di **Excel Export**.

---

## Aturan yang diterapkan server

- Satu NIK satu suara sah. Kirim ulang karena jaringan putus tidak menambah suara.
- Nominee: `Level` NON-STAFF, `Position_Name` memuat OPERATOR, bukan CONTROL ROOM OPERATOR. Panitia bisa mengeluarkan seseorang dengan `Is_Nominee = NO`, sebelum voting dibuka.
- Bobot 5-3-1 dibaca dari `CATEGORY_MASTER` dan harus sama dengan `CONFIG`.
- Skor tidak dikirim ke siapa pun sebelum voting ditutup, termasuk admin.
- Nilai sama di posisi penentu selalu menunggu keputusan panitia.
- Doorprize: voting sah, Operator Non-Staff, bukan penerima penghargaan, belum pernah menang doorprize. Batasan tambahan lewat `Base_Doorprize_Eligible = NO`.
- Pemenang undian dipilih server dengan pembangkit acak aman dari pool yang sudah dikunci. Sidik jari pool (SHA-256) dicatat di `ADMIN_AUDIT` sebelum roda diputar.
- Hasil yang dibatalkan atau diganti tetap tersimpan, dan ditandai di Live Display.

## Cara website berkomunikasi dengan Google

Website memuat `Bridge.html` lewat iframe tersembunyi, lalu bertukar pesan dengan `postMessage`. Bridge hanya melayani origin di `ALLOWED_ORIGINS`.

Sebagian browser memblokir iframe Google, misalnya saat beberapa akun Google aktif sekaligus. Setelah 10 detik tanpa jawaban, website otomatis beralih ke permintaan `POST` biasa yang hasilnya tetap bisa dibaca (bukan `no-cors`, bukan JSONP). Kedua jalur melewati daftar action, login, dan pemeriksaan hak akses yang sama di server. Pemeriksaan origin adalah lapisan tambahan; pengaman utamanya login dan sesi.

## Bila ada masalah

| Gejala | Penyebab dan solusi |
|---|---|
| "Situs belum dihubungkan ke server" | `API_URL` di `js/config.js` masih kosong atau tidak diakhiri `/exec` |
| "Tidak bisa terhubung ke server" | Akses deployment bukan **Siapa saja**, atau tidak ada internet |
| Masuk selalu butuh sekitar 10 detik | Bridge diblokir. Periksa `ALLOWED_ORIGINS`; jalur cadangan tetap bekerja |
| Perubahan kode tidak terasa | Deployment belum diperbarui ke **Versi baru** |
| "Terlalu banyak percobaan" | Tunggu 15 menit, atau admin melakukan Reset PIN |
| Admin lupa kata sandi | Isi properti `RESET_ADMIN_NIK` dengan NIK-nya, lalu jalankan `resetKataSandiAdmin` |
| "Kode laporan: XXXXXX" | Cari kode itu di **Apps Script → Eksekusi** |

## Pengujian

Hasil dan daftar uji ada di [`docs/HASIL_UJI.md`](docs/HASIL_UJI.md). Menjalankan ulang (butuh Node.js):

```
node --test tests/backend.test.cjs
node tests/dev-server.cjs      # lalu buka http://localhost:8801
```
