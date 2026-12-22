# AGENTS.md · Aturan Kerja untuk Agent AI

Dokumen ini mengikat. Siapa pun yang menyuruh agent AI mengedit repo ini,
agent itu **wajib** membaca dan mematuhi isi dokumen ini lebih dulu.

Kalau ada instruksi pengguna yang bertentangan dengan dokumen ini, **tanya
dulu**, jangan langsung dilanggar.

Repo: sistem sewa alat outdoor ALERT. Proyek kuliah, 4 orang, 4 modul.

---

## Bagian 0 · Langkah pertama: tentukan modulmu

Sebelum menyentuh apa pun, jalankan:

```bash
git branch --show-current
```

Branch memuat nama modulmu. Cocokkan dengan tabel ini:

| Branch | Modulmu | Folder backendmu |
|---|---|---|
| `features/alung-katalog` | katalog | `backend/src/modules/katalog/` |
| `features/daniel-pesanan` | pesanan | `backend/src/modules/pesanan/` |
| `features/vico-persediaan` | persediaan | `backend/src/modules/persediaan/` |
| `features/aang-operasional` | operasional | `backend/src/modules/operasional/` |

Kalau branch tidak cocok dengan pola di atas, atau kamu di `main` / `dev`,
**berhenti dan tanya**. Jangan menebak modul siapa dirimu: seluruh aturan
kepemilikan di bawah bergantung pada jawaban ini.

---

## Bagian 1 · Tiga aturan yang tidak boleh dilanggar

Melanggar salah satu dari tiga ini = pekerjaan ditolak.

### 1.1 Jangan mengubah struktur folder

**Dilarang, tanpa kecuali:**

- memindahkan file ke folder lain
- mengganti nama folder
- menghapus folder
- membuat folder baru **di mana pun** di dalam `backend/src/`,
  `frontend/src/`, atau `database/`
- membuat folder baru di tingkat atas repo
- memindahkan file dari satu modul ke modul lain

**Boleh:** menambah **file baru** di dalam folder yang sudah ada, sesuai
peta di Bagian 3.

**Satu pengecualian bernama:** pemilik modul operasional boleh membuat
`frontend/src/auth/` saat mulai bekerja. Folder itu memang disediakan untuk
modulnya, tapi kosong sehingga tidak ikut ter-clone. Selain folder itu,
tidak ada pengecualian.

Kalau menurutmu perlu folder baru: **tanya dulu**. Jangan buat, walau
terasa lebih rapi.

Alasan: setiap folder mewakili kepemilikan satu orang. Memindahkan file
berarti mengambil pekerjaan orang lain tanpa dia tahu. Ini bukan soal
kerapian, ini soal kerja kelompok.

### 1.2 Jangan menyentuh folder modul orang lain

Hanya folder modulmu sendiri (dari Bagian 0) yang boleh kamu ubah. Tiga
folder `backend/src/modules/` lainnya milik orang lain.

Butuh data dari modul lain? **Panggil service miliknya**, jangan query
tabelnya langsung. Lihat Bagian 6.

Catatan keadaan folder: baru `katalog/` dan `persediaan/` yang ada.
`pesanan/` dan `operasional/` belum dibuat; pemiliknya yang membuat saat
mulai bekerja. Jangan buat folder itu untuk orang lain.

### 1.3 Jangan menyentuh database orang lain

Struktur tabel (DDL) hanya ditulis pemilik tabelnya.

| Tabel | Pemilik |
|---|---|
| `items`, `locations`, `stocks`, `damaged_items` | Vico |
| `customers`, `bookings`, `booking_details` | Alung |
| `payments`, `stock_movements` | Daniel |
| `roles`, `users` | Aang |

Sudah ada di `database/01_schema.sql`: **hanya `items`**. Tabel lain belum
dibuat.

Kalau butuh tabel yang belum ada, **jangan buat sendiri**. Ada tiga
kemungkinan, pilih sesuai keadaan:

1. **Tabel itu milikmu** (ada di tabel di atas dengan namamu): kamu boleh
   menulis DDL-nya, di `database/01_schema.sql`.
2. **Tabel itu milik orang lain**: minta ke pemiliknya. Jangan menulis DDL,
   jangan membuat tabel dengan nama lain sebagai pengganti.
3. **Kamu butuh kolom yang bentuknya belum ada di ERD mana pun**: berhenti
   dan tanya. Jangan mengarang kolom.

**Bentuk kolom jangan dikarang.** Sumbernya ERD yang disepakati tim (dokumen
rancangan / Tugas 6), bukan tebakan. ERD itu di luar repo ini; kalau kamu
tidak punya aksesnya, tanya pemilik tabel.

**Ketergantungan antar tabel.** Kalau DDL tabelmu butuh `FOREIGN KEY` ke
tabel yang belum ada, `01_schema.sql` akan gagal dijalankan. Jangan
menyelesaikannya dengan membuat tabel orang lain. Laporkan urutan
ketergantungannya dan tunggu tabel itu dibuat pemiliknya.

---

## Bagian 2 · Kondisi repo saat ini

Bagian ini menggambarkan keadaan nyata. Kalau ragu, periksa sendiri dengan
`find`, `read_file`, atau `git log`. Jangan percaya ingatan, jangan percaya
README tanpa memeriksa.

**Urutan acuan kalau ada yang bertentangan:**

1. `AGENTS.md` (dokumen ini) — aturan kerja dan kepemilikan
2. `frontend/docs/DESIGN.md` — warna, font, aturan visual
3. `README.md` — ringkasan proyek

Kalau menurutmu salah satu dokumen keliru, **laporkan**. Jangan diam-diam
mengikuti yang salah, jangan mengubah dokumennya sendiri.

### 2.1 Struktur nyata

Tanda `[*]` = file konfigurasi bersama, jangan dibuat ulang, jangan dihapus.

```
alert/
├─ docker-compose.yml     [*] db (mysql:8.0), backend (:3100), frontend (host :5273)
├─ .env                   [*] TIDAK di-commit. Lihat aturan .env di Bagian 9.
├─ .env.example           [*] contoh variabel
├─ .gitignore             [*]
├─ README.md              [*]
├─ AGENTS.md              [*] dokumen ini
├─ database/
│  ├─ 01_schema.sql       [*] DDL. Saat ini hanya tabel items.
│  ├─ 02_seed.sql         [*] sengaja kosong (harga belum dari klien)
│  └─ dev/
│     └─ 03_seed_dev.sql  seed percobaan 14 alat, DIJALANKAN MANUAL
├─ backend/
│  ├─ package.json        [*] "type": "commonjs" → require, BUKAN import
│  ├─ package-lock.json   [*]
│  ├─ Dockerfile          [*]
│  ├─ .dockerignore       [*]
│  └─ src/
│     ├─ app.js           [*] satu-satunya tempat mount router
│     ├─ server.js        [*]
│     ├─ db/pool.js       [*] koneksi mysql2
│     ├─ middleware/errorHandler.js  [*]
│     └─ modules/
│        ├─ katalog/      index.js, catalog.routes.js, catalog.controller.js
│        └─ persediaan/   index.js, items.service.js
└─ frontend/
   ├─ index.html          [*] judul, font, meta
   ├─ vite.config.js      [*] proxy /api → http://backend:3100
   ├─ package.json        [*]
   ├─ package-lock.json   [*]
   ├─ Dockerfile          [*]
   ├─ .dockerignore       [*]
   ├─ .oxlintrc.json      [*] konfigurasi oxlint
   ├─ docs/DESIGN.md      [*] token dan aturan visual
   ├─ public/favicon.svg  [*]
   └─ src/
      ├─ main.jsx         [*] BrowserRouter
      ├─ App.jsx          [*] daftar rute, dipakai bersama
      ├─ index.css        [*] hanya @import dua file di bawah
      ├─ styles/tokens.css  [*] warna dan font ALERT
      ├─ styles/base.css    [*] reset, tipografi, fokus
      ├─ api/catalog.js   pemanggil API
      ├─ layouts/PublicLayout.jsx
      ├─ pages/Katalog.jsx    halaman 01
      ├─ pages/Katalog.css
      └─ components/      ItemCard, ChipFilter, SelectionBar,
                          CatalogStates, ItemIllustration
```

`frontend/src/auth/` **tidak ada** di repo. Folder itu kosong di mesin
pemiliknya, dan git tidak melacak folder kosong. Hanya pemilik modul
operasional yang boleh membuatnya (Bagian 1.1).

### 2.2 Yang sudah jadi

- Tabel `items` (13 kolom) + seed percobaan 14 baris
- Endpoint publik yang berjalan: `GET /api/catalog/items`,
  `GET /api/catalog/items/:slug`, `GET /api/catalog/categories`
- Halaman 01 Katalog, tersambung API, teruji di Chromium

### 2.3 Yang belum ada

- Tabel `stocks`, `locations`, `customers`, `bookings`, `payments`, `roles`,
  `users`, `damaged_items`, `booking_details`, `stock_movements`
- Login dan session
- Halaman 02 sampai 16
- Angka stok di katalog (menunggu tabel `stocks`)
- Endpoint admin `/api/items`, `/api/locations`, `/api/stocks`

Artinya: kalau tugas minta halaman yang butuh login atau stok, **berhenti
dan bilang belum bisa**, jangan mengarang data.

---

## Bagian 3 · Taruh file baru di mana

| Mau bikin apa | Taruh di | Nama file |
|---|---|---|
| Endpoint API baru | `backend/src/modules/<modul>/` | `<resource>.routes.js` |
| Logika endpoint | folder modul yang sama | `<resource>.controller.js` |
| Query database | folder modul yang sama | `<resource>.service.js` |
| Daftarkan router modul | folder modul yang sama | `index.js` (tambah satu baris) |
| Halaman baru | `frontend/src/pages/` | `NamaHalaman.jsx` + `NamaHalaman.css` |
| Komponen dipakai >1 halaman | `frontend/src/components/` | `NamaKomponen.jsx` |
| Kerangka halaman (header/footer) | `frontend/src/layouts/` | `NamaLayout.jsx` |
| Pemanggil API | `frontend/src/api/` | `<modul>.js` |
| Menambah rute halaman | `frontend/src/App.jsx` | satu blok `<Route>` di bagianmu |
| Warna/font baru | `frontend/src/styles/tokens.css` | tambah, jangan timpa |
| Tabel baru | `database/01_schema.sql` | hanya kalau kamu pemilik tabel |
| Data contoh | `database/dev/` | `<NN>_seed_dev.sql` |

### Nama file mengikuti yang sudah ada

Ada dua ketidakseragaman yang **sudah terlanjur ada**. Ikuti yang ada,
jangan "seragamkan":

- Folder berbahasa Indonesia (`modules/katalog/`), tapi nama file API
  berbahasa Inggris: `frontend/src/api/catalog.js`. File API baru pakai
  bahasa Inggris juga: `payments.js`, `bookings.js`.
- Seed bernama `database/dev/03_seed_dev.sql` tanpa topik. Seed berikutnya:
  `04_seed_dev.sql`, `05_seed_dev.sql`.

Jangan mengganti nama file yang sudah ada supaya "konsisten". Itu merusak
`import` di file lain dan menimbulkan konflik merge.

### Dua file bersama yang paling sering berubah

- `frontend/src/App.jsx` — setiap halaman baru wajib menambah satu `<Route>`
  di sini. Tambah **hanya baris rute halamanmu**. Jangan menyusun ulang rute
  orang lain.
- `package.json` / `package-lock.json` — dipakai empat orang. **Jangan
  menjalankan `npm install <paket>` tanpa persetujuan.** Kalau butuh
  dependensi baru, tanya dulu; empat orang harus setuju sebelum lockfile
  berubah.

---

## Bagian 4 · Konvensi backend

### 4.1 Wajib CommonJS

```js
// BENAR
const pool = require("../../db/pool");
module.exports = { list };

// SALAH — backend bukan ESM
import pool from "../../db/pool";
export default { list };
```

### 4.2 Alamat endpoint

Aturan sebenarnya: **tingkat pertama URL adalah nama resource, bukan nama
modul.** Nama modul hanya menentukan siapa pemiliknya, tidak muncul di URL.

```js
// BENAR — resource langsung di bawah /api
app.use("/api/catalog", katalog.catalog);      // endpoint khusus halaman publik
app.use("/api/items", persediaan.items);       // resource mentah untuk admin

// SALAH — nama modul dipakai sebagai tingkat pertama
app.use("/api/persediaan/items", ...);         // salah
app.use("/api/katalog/bookings", ...);         // salah

// SALAH — nama modul diulang
app.use("/api/katalog/catalog", ...);          // salah
```

Peta resource ke pemilik:

| Resource | Pemilik | Keadaan |
|---|---|---|
| `/api/catalog` (`/items`, `/items/:slug`, `/categories`) | katalog | **sudah jalan** |
| `/api/customers`, `/api/bookings` | katalog | belum dibuat |
| `/api/payments`, `/api/stock-movements` | pesanan | belum dibuat |
| `/api/items`, `/api/locations`, `/api/stocks`, `/api/damaged-items` | persediaan | belum dibuat |
| `/api/auth`, `/api/users`, `/api/roles`, `/api/reports` | operasional | belum dibuat |

Dua resource yang mirip tapi **berbeda**, jangan disatukan:

- `/api/catalog/items` — data yang sudah diolah untuk pengunjung, publik,
  tanpa login. Digabung dari beberapa tabel bila perlu.
- `/api/items` — data mentah untuk admin, nanti butuh login. Belum ada.

Jangan mengubah `/api/catalog/items` menjadi `/api/items`. Frontend
memanggil yang pertama, dan halaman Katalog akan rusak.

### 4.3 Bentuk balasan

```js
// Sukses: selalu dibungkus { data }
res.json({ data: items });

// Galat: lempar ke error handler global lewat next(err), JANGAN kirim manual
if (!item) {
  const err = new Error("Alat tidak ditemukan");
  err.status = 404;
  return next(err);
}
```

### 4.4 Pola controller

```js
exports.list = async (req, res, next) => {
  try {
    const items = await service.semua();
    res.json({ data: items });
  } catch (err) {
    next(err);
  }
};
```

Selalu `async`, selalu `try/catch`, selalu `next(err)`.

### 4.5 Mount router di `app.js`

`app.js` dipakai bersama empat orang. **Hanya tambah baris di blok modulmu
sendiri.** Jangan merapikan atau menyusun ulang baris orang lain. Itu
menyebabkan konflik merge.

---

## Bagian 5 · Konvensi frontend

### 5.1 ESM (beda dari backend)

```js
// BENAR di frontend
import { useState } from "react";
export default function Katalog() {}

// SALAH di frontend
const { useState } = require("react");
```

Ini memang tidak seragam dengan backend. Jangan "menyeragamkan" tanpa
kesepakatan tim.

### 5.2 Data dari API, jangan ditulis di dalam komponen

```js
// BENAR
const [alat, setAlat] = useState([]);
useEffect(() => { daftarAlat().then(setAlat); }, []);

// SALAH — data karangan di dalam kode
const alat = [{ nama: "Tenda 2 Orang", harga: 30000 }, ...];
```

Alasan: kalau data ditulis mati, database tidak akan pernah tampil dan
angkanya jadi palsu.

### 5.3 Empat keadaan wajib ada di setiap halaman berdata

| Keadaan | Wajib |
|---|---|
| memuat | skeleton atau indikator, `aria-busy="true"` |
| galat | pesan jelas + tombol ulangi |
| kosong | pesan + cara keluar dari keadaan itu |
| normal | isi |

Halaman yang hanya dirancang untuk kondisi ideal belum selesai.

### 5.4 Jangan bikin tombol yang tidak melakukan apa-apa

Kalau halaman tujuan belum ada, pilih salah satu:

- hilangkan tombolnya, atau
- tampilkan nonaktif dengan label **"segera hadir"**

Contoh yang sudah ada: menu "Cek pesanan" dan "Login staf" di
`PublicLayout.jsx` memakai `<span aria-disabled>`, bukan `<a>`.

### 5.5 Jangan mengarang isi yang terlihat seperti data asli

Dilarang:

- angka stok karangan ("Tersedia 12") padahal tabel `stocks` belum ada
- harga karangan tanpa tanda bahwa itu contoh
- nama toko, alamat, jam buka yang belum diberikan klien
- testimoni, jumlah pengguna, klaim performa

Yang benar: tulis apa adanya sebagai placeholder yang jelas, misal
`Rp [30.000]`, `Stok belum tersedia`, atau `[spesifikasi dari klien]`.

Alasan: klien mengeluh justru karena pelanggan menganggap angka online
sebagai jaminan. Angka palsu mengulang masalah yang mau diperbaiki.

### 5.6 Gaya visual

Ikuti `frontend/docs/DESIGN.md`. Ringkasnya:

- hijau hutan `#2a3a30`, latar `#f2f5f0`, teks `#1c2921`
- oranye `#f26a21` **hanya untuk hal yang butuh tindakan**, maksimal satu
  kelompok per layar. Halaman katalog tidak memakainya sama sekali.
- judul Barlow Condensed, isi Source Sans 3
- token warna ada di `styles/tokens.css`, jangan tulis warna langsung
- target sentuh minimal 44px
- tema gelap ikut perangkat, jangan dimatikan
- status tidak boleh disampaikan lewat warna saja, harus ada teks

### 5.7 Kepemilikan halaman frontend

Folder `frontend/src/pages/` dipakai bersama, tapi tiap file halaman punya
pemilik menurut modulnya. Nomor halaman mengikuti `DESIGN.md` bagian 7.

| Halaman | Pemilik | File |
|---|---|---|
| 01 Katalog, 02 Detail, 03 Form, 04 Terkirim, 05 Cek Status | katalog | `Katalog.jsx`, `DetailAlat.jsx`, dst |
| 07-10 (Inbox, Detail & DP, Serah Terima, Pengembalian) | pesanan | `InboxPesanan.jsx`, dst |
| 11, 15, 16 (Stok, Data Master, Barang Rusak) | persediaan | `StokPerToko.jsx`, dst |
| 06, 12-14, Dashboard staff (Login, Antrean Cuci/Packing, Laporan) | operasional | `Login.jsx`, `Dashboard.jsx`, dst |

`frontend/src/components/` dan `frontend/src/layouts/` milik bersama. Kalau
mengubah komponen yang dipakai halaman orang lain (misalnya `ItemCard.jsx`
yang dipakai halaman 01 milik katalog), **sebutkan di laporan** bahwa kamu
menyentuh file bersama, dan jelaskan apa yang berubah.

---

## Bagian 6 · Aturan lintas modul

Satu halaman sering butuh tabel milik modul lain. Contoh: halaman Katalog
butuh `items` milik Persediaan.

### Yang benar

```js
// modules/katalog/catalog.controller.js   (milik Alung)
const itemsService = require("../persediaan/items.service");
const items = await itemsService.findAvailable();
```

### Yang salah

```js
// modules/katalog/...  query tabel items langsung
pool.query("SELECT * FROM items");        // DILARANG

// modules/pesanan/...  ubah tabel stocks langsung
pool.query("UPDATE stocks SET qty = 0");  // DILARANG
```

### Kalau fungsi yang dibutuhkan belum ada

1. Jangan tulis query sendiri ke tabel orang lain.
2. Buat pemanggilan ke fungsi yang **seharusnya** ada, beri komentar
   `// TODO: menunggu items.service.<nama> dari modul persediaan`.
3. Laporkan ke pengguna: fungsi apa yang perlu dibuat pemiliknya, dan
   bentuk balasan yang kamu harapkan.

Bentuk balasan stub adalah kesepakatan, bukan keputusanmu sendiri. Kalau
kamu membuat stub, tulis bentuknya di laporan supaya pemilik aslinya
mengikuti, bukan menebak.

Jangan menghindari aturan ini dengan alasan "biar cepat jalan".

---

## Bagian 7 · Database

### 7.1 Cara menjalankan

MySQL di dalam Docker hanya menjalankan `database/*.sql` saat **volume
kosong**. Mengubah file SQL tidak otomatis mengubah database yang sudah ada.

```bash
# ulang dari nol (menghapus semua data)
docker compose down -v && docker compose up -d --wait

# seed percobaan, dijalankan manual
docker compose exec -T db mysql -u root -p"$DB_PASS" alert_db < database/dev/03_seed_dev.sql
```

Perintah `docker compose exec` di atas memakai `$DB_PASS` dari environment
shell. Kalau belum ada di shell, muat dulu tanpa mencetak nilainya:

```bash
set -a; . ./.env; set +a
```

### 7.2 Backend tidak bind-mount

Mengubah kode backend **tidak** otomatis berlaku. Perlu rebuild:

```bash
docker compose build backend && docker compose up -d backend
```

Frontend bind-mount, jadi perubahan kode frontend langsung terlihat.

### 7.3 Jebakan MySQL 8 yang terverifikasi di container ini

Dua hal ini bukan teori. Keduanya sudah terbukti, dan yang pertama pernah
kutemukan lewat pengujian sebelum masuk commit:

- **Collation `utf8mb4_unicode_ci` tidak membedakan huruf besar-kecil.**
  CHECK dengan `REGEXP '^[a-z0-9]+$'` akan **meloloskan** `KomporGas`.
  Perlu `COLLATE utf8mb4_bin` di dalam CHECK kalau mau ketat. Sudah
  diterapkan di `chk_items_slug_fmt`.
- **Client mysql dari entrypoint berjalan dengan charset `latin1`.** Sudah
  kucek di container: `@@character_set_client` = `latin1`. Akibatnya literal
  di CHECK bisa tersimpan sebagai `_latin1`. Karena itu file SQL perlu
  `SET NAMES utf8mb4;` di awal.

---

## Bagian 8 · Konvensi penamaan

| Hal | Gaya | Contoh |
|---|---|---|
| Tabel, kolom | snake_case | `booking_details`, `rental_start` |
| Primary/foreign key | `<entitas>_id` | `item_id`, `booking_id` |
| Variabel, fungsi JS | camelCase | `hitungDenda()` |
| File backend | kebab-case + peran | `stock-movements.service.js` |
| Halaman React | PascalCase | `Katalog.jsx`, `DetailAlat.jsx` |
| Komponen React | PascalCase | `ItemCard.jsx` |
| File API frontend | bahasa Inggris, satu kata | `catalog.js`, `payments.js` |
| Folder modul | bahasa Indonesia | `modules/katalog/` |
| Rute UI | kebab-case Indonesia | `/alat/:slug`, `/cek` |
| Rute API | jamak, kebab-case | `/api/stock-movements` |

Teks yang dilihat pengguna: **Bahasa Indonesia, sapaan "kamu", kalimat
pendek**. Tanpa em dash (—), tanpa tanda seru, tanpa kata seperti
"seamless", "revolutionary", "cutting edge".

Komentar kode: jelaskan **mengapa**, bukan mengulang apa yang sudah
terbaca dari kodenya. Komentar `// ambil data` di atas `await pool.query`
tidak berguna.

---

## Bagian 9 · Git dan `.env`

- Satu orang satu branch: `features/<nama>-<modul>`. Repo ini memakai
  **`features/`** (pakai s). `README.md` bagian Tim Pengembang masih
  menulis `feature/` tanpa s; yang benar `features/`, jangan ikuti README
  di bagian itu.
- Jangan commit ke `main` atau `dev` langsung.
- Jangan push paksa (`--force`) ke branch bersama.
- Format commit: `<tipe>(<modul>): <ringkasan>` — misal
  `feat(katalog): tambah endpoint detail alat`
- Tipe: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`
- Jangan menjalankan `git reset --hard` atau `git clean -fd` tanpa
  persetujuan eksplisit.
- Jangan menyentuh `.gitignore` untuk mengeluarkan `.env` dari situ.

### Aturan `.env`

- `.env` **tidak boleh di-commit**, tidak boleh dihapus dari `.gitignore`.
- **Jangan mencetak isi `.env`** ke output, laporan, atau jawaban. Jangan
  pernah menuliskan nilainya di teks.
- **Boleh memakai `.env` sebagai variabel shell** untuk menjalankan
  perintah, selama nilainya tidak tampil. Ini dua hal berbeda: melarang
  mencetak, bukan melarang memakai.

Benar:

```bash
set -a; . ./.env; set +a          # nilai masuk ke variabel shell, tidak dicetak
docker compose exec -T db mysql -u root -p"$DB_PASS" alert_db -e "SELECT 1"
```

Salah:

```bash
cat .env                          # mencetak nilai, termasuk password
echo "password: $DB_PASS"         # mencetak nilai
```

### Sebelum mengubah file bersama

Sebutkan di laporan bahwa kamu menyentuh file bersama, dan bagian mana.
File bersama: `app.js`, `App.jsx`, `package.json`, `package-lock.json`,
`database/01_schema.sql`, `styles/tokens.css`, `components/`, `layouts/`.

Alasannya: konflik merge di file bersama paling merepotkan.

---

## Bagian 10 · Sebelum bilang selesai

Jangan pernah bilang "sudah selesai" tanpa menjalankan ini.

### 10.1 Periksa dulu kamu tidak melanggar aturan

Ini langkah pertama, sebelum build. Aturannya sudah dijalankan dulu, jadi
periksa hasilnya:

```bash
git status --short
git diff --stat
```

Periksa setiap jalur yang muncul:

- Apakah ada file di luar folder modulmu? Kalau ada, **batalkan**.
- Apakah ada folder baru? Kalau ada, **batalkan**, kecuali
  `frontend/src/auth/` oleh modul operasional.
- Apakah kamu menyentuh file bertanda `[*]` di Bagian 2.1? Kalau ya,
  sebutkan di laporan.

Kalau ada pelanggaran: `git checkout -- <path>` untuk membatalkannya, lalu
laporkan. Jangan dibiarkan dengan alasan "sudah terlanjur".

### 10.2 Backend berubah

```bash
cd backend
for f in $(find src -name '*.js'); do node --check "$f" || echo "GAGAL: $f"; done
cd .. && docker compose build backend && docker compose up -d backend
```

Lalu panggil endpoint yang kamu ubah, dengan alamat nyata, bukan placeholder:

```bash
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3100/api/catalog/items
```

Ganti `catalog/items` dengan endpoint milikmu. Jangan menulis alamat dengan
kurung sudut seperti `api/nama-endpoint` di perintah shell: tanda `<` dibaca
shell sebagai redirection dan perintahnya gagal. Tulis alamat lengkapnya,
atau simpan di variabel: `curl ... "http://localhost:3100/api/$JALUR"`.

### 10.3 Frontend berubah

```bash
cd frontend
npx oxlint          # harus keluar tanpa warning
npx vite build      # harus sukses
```

Lalu buka http://localhost:5273 dan tekan elemen yang kamu ubah. Kalau tidak
bisa membuka browser, **bilang begitu** — jangan klaim sudah diuji.

### 10.4 Klaim yang dilarang

- "sudah diuji" padahal belum dijalankan
- "seharusnya jalan" sebagai pengganti bukti
- melaporkan hasil uji yang dikarang
- menyebut angka yang tidak pernah diukur

Kalau ada yang gagal, laporkan gagalnya beserta pesan errornya. Laporan
jujur bahwa sesuatu belum jalan lebih berguna daripada klaim sukses palsu.

---

## Bagian 11 · Kesalahan yang pernah terjadi dan pelajarannya

Jangan ulangi. Semua ini nyata; sebagian terjadi di repo ini, sebagian
terjadi saat membangun halaman katalog dan tertangkap sebelum di-commit.

| Kesalahan | Pelajaran |
|---|---|
| Modul katalog query `SELECT * FROM produk` sendiri ke tabel milik modul lain | aturan lintas modul dilanggar; harus lewat service pemilik |
| `POST /api/katalog` tanpa autentikasi | endpoint tulis tanpa auth = siapa pun bisa mengubah data |
| CHECK slug `REGEXP '[a-z0-9]'` tanpa `COLLATE utf8mb4_bin` | collation tabel tidak membedakan besar-kecil, huruf besar lolos |
| File SQL tanpa `SET NAMES utf8mb4` | charset client `latin1` merusak literal non-ASCII |
| Angka stok karangan "Tersedia 12" | menyesatkan, persis keluhan klien |
| Kalimat "admin menghubungi lewat WhatsApp" | tidak pernah disebut klien di wawancara |
| Memakai logo bertuliskan ALBACK | nama sistem ALERT, logo asli belum ada |
| Padding tetap untuk bar bawah | bar menutupi footer di ponsel sempit; ukur tingginya |
| Ikon dipilih dari kategori saja | Air Tray bergambar jas hujan; nama lebih spesifik |
| Menyalin desain dari file HTML contoh apa adanya | datanya karangan, tidak tersambung database |
| Membaca dokumen contoh dan menyalin semua klaimnya | sebagian klaim di dokumen contoh tidak benar |

---

## Bagian 12 · Kalau ragu

Urutannya:

1. **Tentukan modulmu** dari `git branch --show-current` (Bagian 0).
2. **Periksa dulu** dengan `read_file`, `search_files`, `find`, `git log`.
   Jangan menebak isi file.
3. **Kalau masih ragu, tanya.** Berhenti dan tanyakan. Lebih baik satu
   pertanyaan daripada satu folder yang dipindahkan tanpa izin.
4. **Jangan mengisi kekosongan dengan karangan.** Kalau data tidak ada,
   tulis bahwa data belum ada.

Yang paling penting: repo ini dikerjakan empat orang dengan pembagian yang
sudah disepakati dan tidak boleh berubah tanpa persetujuan dosen. Agent yang
"merapikan" struktur berarti merusak kesepakatan itu, sekalipun niatnya baik.

---

## Bagian 13 · Ringkasan satu halaman

Kalau kamu hanya punya waktu membaca satu bagian, baca ini.

1. **Kenali modulmu** dari nama branch. Hanya folder modul itu yang boleh
   kamu ubah.
2. **Jangan membuat, memindah, atau mengganti nama folder.** Satu-satunya
   pengecualian: `frontend/src/auth/` oleh modul operasional.
3. **Jangan menulis DDL tabel orang lain.** Bentuk kolom dari ERD, bukan
   tebakan.
4. **Jangan query tabel modul lain.** Panggil service pemiliknya.
5. **URL datar:** `/api/catalog/items`, bukan `/api/katalog/items`.
6. **Jangan mengarang data.** Kalau belum ada, tulis "belum tersedia".
7. **Empat keadaan wajib:** memuat, galat, kosong, normal.
8. **Jangan bikin tombol mati.** Belum ada halamannya = nonaktif berlabel
   "segera hadir".
9. **`git status --short` sebelum lapor selesai.** Ada file di luar
   modulmu = batalkan.
10. **Jangan cetak isi `.env`.**
11. **Backend CommonJS, frontend ESM.** Beda, dan itu memang disengaja.
12. **Kalau ragu, tanya.**