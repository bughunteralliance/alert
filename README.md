# ALERT - Sistem Informasi Penyewaan & Manajemen Stok Alat Outdoor

Sistem informasi untuk mengelola penyewaan perlengkapan outdoor dan inventaris multi-lokasi.

## Tim Pengembang

| Nama | NIM | Modul | Branch |
|------|-----|-------|--------|
| Alung Kurnia Sandi | 23083000144 | Katalog & Pesanan Online | `features/alung-katalog` |
| Daniel E. H Marpaung | 23083000079 | Administrasi Pesanan & Pembayaran | `features/daniel-pesanan` |
| Revandika Vico I | 23083000135 | Persediaan & Data Master | `features/vico-persediaan` |
| Aang Maulana S | 23083000139 | Autentikasi, Operasional & Pelaporan | `features/aang-operasional` |

## Tech Stack

- **Frontend:** React 19 + Vite 8 + React Router 7
- **Backend:** Express 5 + mysql2 + express-session + bcryptjs (CommonJS)
- **Database:** MySQL 8.0
- **Container:** Docker Compose (frontend, backend, db)

## Wireframe & Dokumentasi

- **Wireframe Penpot:** [https://design.penpot.app/?screen=viewer&file-id=b91b2e38-9f03-8106-8009-1335af5dcc3d&page-id=b91b2e38-9f03-8106-8009-1335af5dcc3e&section=interactions&index=0&share=true&share-id=e2eb6635-6f49-4747-90c4-74304169d14c](https://design.penpot.app/?screen=viewer&file-id=b91b2e38-9f03-8106-8009-1335af5dcc3d&page-id=b91b2e38-9f03-8106-8009-1335af5dcc3e&section=interactions&index=0&share=true&share-id=e2eb6635-6f49-4747-90c4-74304169d14c)
- **Repository:** https://github.com/bughunteralliance/alert

## Struktur Project

> Untuk siapa pun yang mengedit repo ini dengan agent AI, baca **AGENTS.md**
> lebih dulu. Dokumen itu mengikat.

```
alert/
├─ docker-compose.yml        # service: db, backend, frontend
├─ AGENTS.md                 # aturan kerja untuk agent AI
├─ frontend/                 # React application
│  ├─ docs/DESIGN.md         # token dan aturan visual
│  ├─ src/
│  │  ├─ pages/              # satu file per halaman wireframe
│  │  ├─ components/
│  │  ├─ layouts/
│  │  ├─ api/                # pemanggil endpoint
│  │  ├─ styles/             # tokens.css, base.css
│  │  ├─ main.jsx
│  │  └─ App.jsx             # daftar rute (bukan router.jsx)
│  ├─ vite.config.js         # Proxy /api → backend:3100
│  └─ package.json
├─ backend/                  # Express API (CommonJS)
│  ├─ src/
│  │  ├─ app.js              # satu-satunya tempat mount router
│  │  ├─ server.js
│  │  ├─ db/pool.js
│  │  ├─ middleware/
│  │  └─ modules/
│  │     ├─ katalog/         # Alung
│  │     ├─ pesanan/         # Daniel
│  │     ├─ persediaan/      # Vico
│  │     └─ operasional/     # Aang
│  └─ package.json
└─ database/
   ├─ 01_schema.sql          # DDL, saat ini tabel items
   ├─ 02_seed.sql            # sengaja kosong
   └─ dev/                   # seed percobaan, dijalankan manual
```

## Setup Development

### Prerequisites
- Node.js 20+
- MySQL 8.4
- Docker & Docker Compose (optional)

### Install Dependencies

```bash
# Frontend
cd frontend
npm install

# Backend
cd ../backend
npm install
```

### Database Setup

Lewat Docker Compose (cara yang dipakai sehari-hari):

```bash
docker compose up -d --wait
```

MySQL hanya menjalankan `database/*.sql` saat volume masih kosong. Untuk
mengulang dari nol:

```bash
docker compose down -v && docker compose up -d --wait
```

Seed percobaan **tidak** ikut otomatis, jalankan manual:

```bash
PASS=$(grep -E '^DB_PASS=' .env | cut -d= -f2-)
docker compose exec -T db mysql -u root -p"$PASS" alert_db < database/dev/03_seed_dev.sql
```

### Environment Variables

Buat file `.env` di **root** project (copy dari `.env.example`). File itu
sudah masuk `.gitignore`, jangan di-commit.

```env
DB_NAME=alert_db
DB_USER=root
DB_PASS=ubah_password_ini
DB_HOST=db
DB_PORT=3306
PORT=3100
NODE_ENV=development
SESSION_SECRET=ubah_dengan_string_acak_panjang
```

### Run Development

```bash
docker compose up -d --wait
```

| Layanan | Alamat |
|---|---|
| Frontend | http://localhost:5273 |
| API langsung | http://localhost:3100 |
| Database | di dalam Docker, tidak diekspos ke host |

Port frontend digeser ke 5273 karena 5173 dipakai project lain.

**Backend tidak bind-mount.** Setiap kali kode backend berubah, rebuild:

```bash
docker compose build backend && docker compose up -d backend
```

## Konvensi Pengembangan

### Penamaan
- **Tabel/kolom:** `snake_case` plural (`booking_details`, `rental_start`)
- **PK/FK:** `<entitas>_id` (`booking_id`)
- **Fungsi/variabel:** `camelCase` (`hitungDenda()`)
- **Komponen React:** `PascalCase.jsx` (`InboxPesanan.jsx`)
- **Route API:** `/api/<resource>[/:id]` — URL **datar**, tanpa nama modul.
  Contoh `/api/items`, bukan `/api/persediaan/items`. Folder menentukan
  pemilik kode, URL tidak.
- **Route UI:** kebab-case Indonesia (`/alat/:slug`, `/cek`)

### Git Workflow
- **Branch:** `features/<nama>-<modul>` — perhatikan, repo ini memakai
  `features/` (pakai s)
- **Commit:** `<tipe>(<modul>): <ringkasan>` — contoh
  `feat(katalog): tambah endpoint detail alat`
  - **Modul** adalah nama folder di `backend/src/modules/`: `katalog`,
    `pesanan`, `persediaan`, `operasional`. Untuk perubahan lintas modul
    pakai `db`, `docker`, `env`, atau `design` seperti commit yang sudah ada.
  - **Tipe:**
    - `feat` fitur baru
    - `fix` perbaikan bug
    - `docs` dokumentasi
    - `refactor` refactoring kode
    - `test` menambah test
    - `chore` konfigurasi, dependensi, perkakas
  - Acuan lengkap ada di **AGENTS.md** bagian 9.

### Status Pesanan (Single Source of Truth)

`bookings.booking_status` hanya boleh berisi lima nilai di bawah. Daftar ini
sama persis dengan CHECK `chk_booking_status` di `database/01_schema.sql`,
ERD, dan laporan Tugas 6. Ejaan harus persis, termasuk huruf besar.

| Nilai | Arti |
|---|---|
| `Menunggu Konfirmasi` | Pesanan masuk, admin belum memeriksa ketersediaan. Stok belum dikunci. |
| `Terkonfirmasi` | Unit dialokasikan. DP dicatat bila ada. |
| `Aktif` | Barang sudah diserahkan dan sedang dipakai. |
| `Selesai` | Barang kembali dan diterima toko. |
| `Dibatalkan` | Stok tidak tersedia, atau DP dikembalikan. Bisa terjadi di titik mana pun sebelum `Aktif`. |

**Tahap kerja staf tidak menambah status.** Serah terima dan pengembalian
dicatat sebagai tanggal, bukan status baru:

- Serah terima → `pickup_date` terisi
- Pengembalian → `actual_return_date` terisi
- Alokasi unit → `stocks.qty_allocated` (modul persediaan)
- Riwayat keluar-masuk barang → tabel `stock_movements` (modul pesanan)

Alasannya: menambah status berarti menambah nilai CHECK, dan itu berarti
skema menyimpang dari ERD serta laporan Tugas 6 yang sudah dikumpulkan.

## Pembagian Modul

Aturan kepemilikan lengkap ada di **AGENTS.md**. Ringkasnya:

### Modul Katalog & Pesanan Online (Alung) · `backend/src/modules/katalog/`
- **Tabel:** `customers`, `bookings`, `booking_details`
- **Halaman:** 01-05 (Katalog, Detail, Form, Konfirmasi, Cek Status)
- **Status:** tabel `customers` sudah ada, `bookings` dan `booking_details`
  belum; halaman 01 sudah jadi

### Modul Administrasi Pesanan & Pembayaran (Daniel) · `backend/src/modules/pesanan/`
- **Tabel:** `payments`, `stock_movements`
- **Halaman:** 07-10 (Inbox, Detail & DP, Serah Terima, Pengembalian)
- **Status:** backend diporting dari branch pesanan; endpoint `/api/payments`
  dan `/api/stock-movements` jalan, halaman 07-10 belum

### Modul Persediaan & Data Master (Vico) · `backend/src/modules/persediaan/`
- **Tabel:** `items`, `locations`, `stocks`, `damaged_items`
- **Halaman:** 11, 15-16 (Stok per Toko, Data Master, Barang Rusak)
- **Status:** tabel `items` sudah ada, `locations` dan `stocks` belum

### Modul Autentikasi, Operasional & Pelaporan (Aang) · `backend/src/modules/operasional/`
- **Tabel:** `roles`, `users`
- **Halaman:** 06, 12-14 (Login, Antrean Cuci/Packing, Laporan)
- **Status:** belum mulai

## Lisensi

Project tugas kuliah - Program Studi Sistem Informasi
