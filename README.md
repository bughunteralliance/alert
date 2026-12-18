# ALERT - Sistem Informasi Penyewaan & Manajemen Stok Alat Outdoor

Sistem informasi untuk mengelola penyewaan perlengkapan outdoor dan inventaris multi-lokasi.

## Tim Pengembang

| Nama | NIM | Modul | Branch |
|------|-----|-------|--------|
| Alung Kurnia Sandi | 23083000144 | Katalog & Pesanan Online | `feature/alung-katalog` |
| Daniel E. H Marpaung | 23083000079 | Administrasi Pesanan & Pembayaran | `feature/daniel-pesanan` |
| Revandika Vico I | 23083000135 | Persediaan & Data Master | `feature/vico-persediaan` |
| Aang Maulana S | 23083000139 | Autentikasi, Operasional & Pelaporan | `feature/aang-operasional` |

## Tech Stack

- **Frontend:** React 19 + Vite 8 + React Router 7
- **Backend:** Express 5 (ESM) + mysql2 + express-session + bcryptjs
- **Database:** MySQL 8.4
- **Container:** Docker Compose (web, api, db)

## Wireframe & Dokumentasi

- **Wireframe Penpot:** [https://design.penpot.app/?screen=viewer&file-id=b91b2e38-9f03-8106-8009-1335af5dcc3d&page-id=b91b2e38-9f03-8106-8009-1335af5dcc3e&section=interactions&index=0&share=true&share-id=e2eb6635-6f49-4747-90c4-74304169d14c](https://design.penpot.app/?screen=viewer&file-id=b91b2e38-9f03-8106-8009-1335af5dcc3d&page-id=b91b2e38-9f03-8106-8009-1335af5dcc3e&section=interactions&index=0&share=true&share-id=e2eb6635-6f49-4747-90c4-74304169d14c)
- **Repository:** https://github.com/bughunteralliance/alert

## Struktur Project

```
alert/
├─ compose.yaml              # Docker Compose configuration
├─ frontend/                 # React application
│  ├─ src/
│  │  ├─ pages/             # 16 halaman wireframe
│  │  ├─ components/
│  │  ├─ layouts/
│  │  ├─ auth/
│  │  ├─ api/
│  │  ├─ main.jsx
│  │  ├─ router.jsx
│  │  └─ styles/
│  ├─ vite.config.js        # Proxy /api → api:3100
│  └─ package.json
├─ backend/                  # Express API
│  ├─ src/
│  │  ├─ app.js
│  │  ├─ server.js
│  │  ├─ db/pool.js
│  │  ├─ middleware/
│  │  └─ modules/
│  │     ├─ katalog/
│  │     ├─ pesanan/
│  │     ├─ persediaan/
│  │     └─ operasional/
│  └─ package.json
└─ database/
   ├─ 01_schema.sql         # DDL lengkap
   ├─ 02_seed.sql           # Data awal
   ├─ 03_uji_integritas.sql
   └─ 04_daniel_pembayaran.sql  # DDL payments & stock_movements (Daniel)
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

```bash
# Import schema & seed data
mysql -u root -p < database/01_schema.sql
mysql -u root -p < database/02_seed.sql
```

### Environment Variables

Buat file `.env` di folder `backend/` (copy dari `.env.example`):

```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=alert_db
PORT=3100
NODE_ENV=development
SESSION_SECRET=your-secret-key
```

### Run Development

```bash
# Backend (port 3100)
cd backend
npm run dev

# Frontend (port 5173)
cd frontend
npm run dev
```

Akses aplikasi di `http://localhost:5173`

## Konvensi Pengembangan

### Penamaan
- **Tabel/kolom:** `snake_case` plural (`booking_details`, `rental_start`)
- **PK/FK:** `<entitas>_id` (`booking_id`)
- **Fungsi/variabel:** `camelCase` (`hitungDenda()`)
- **Komponen React:** `PascalCase.jsx` (`InboxPesanan.jsx`)
- **Route API:** `/api/<modul>/<aksi>`
- **Route UI:** kebab-case Indonesia (`/pesanan/:bookingCode`)

### Git Workflow
- **Branch:** `feature/<nama>-<modul>`
- **Commit:** `<tipe>: <ringkasan> ≤72 char`
  - `feat:` fitur baru
  - `fix:` perbaikan bug
  - `docs:` dokumentasi
  - `refactor:` refactoring kode
  - `test:` menambah test

### Status Pesanan (Single Source of Truth)
- `menunggu`
- `teralokasi`
- `dikonfirmasi`
- `diserahkan`
- `kembali`
- `selesai`
- `dibatalkan`

## Pembagian Modul

### Modul Katalog & Pesanan Online (Alung)
- **Tabel:** `customers`, `bookings`, `booking_details`
- **Halaman:** 01-05 (Katalog, Detail, Form, Konfirmasi, Cek Status)

### Modul Administrasi Pesanan & Pembayaran (Daniel)
- **Tabel:** `payments`, `stock_movements`
- **Halaman:** 07-10 (Inbox, Detail & DP, Serah Terima, Pengembalian)
- **DDL:** `database/04_daniel_pembayaran.sql`

### Modul Persediaan & Data Master (Vico)
- **Tabel:** `items`, `locations`, `stocks`, `damaged_items`
- **Halaman:** 11, 15-16 (Stok per Toko, Data Master, Barang Rusak)

### Modul Autentikasi, Operasional & Pelaporan (Aang)
- **Tabel:** `roles`, `users`
- **Halaman:** 06, 12-14 (Login, Antrean Cuci/Packing, Laporan)

## Lisensi

Project tugas kuliah - Program Studi Sistem Informasi
