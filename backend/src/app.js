const express = require("express");
const session = require("express-session");
const path = require("node:path");
const errorHandler = require("./middleware/errorHandler");

const katalog = require("./modules/katalog");
const autentikasi = require("./modules/autentikasi");
const operasional = require("./modules/operasional");
const users = require("./modules/operasional/users.routes");
const roles = require("./modules/operasional/roles.routes");
const pesanan = require("./modules/pesanan");
const persediaan = require("./modules/persediaan");

const app = express();

// Gambar alat dikirim sebagai data URL base64, jadi batas bawaan 100 kb
// dinaikkan. Ukuran per gambar tetap divalidasi di controller (5 MB).
app.use(express.json({ limit: "10mb" }));

// File gambar alat disimpan di volume uploads dan disajikan apa adanya.
app.use("/uploads", express.static(path.join(__dirname, "..", "uploads")));

// Sesi staf disimpan di memori (cukup untuk development).
// Cookie hanya bisa dibaca server (httpOnly), dan secure di production.
app.use(
  session({
    name: "alert.sid",
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    },
  })
);

// ===== Katalog (Alung) =====
// Publik: halaman 01 Katalog dan 02 Detail Alat terbuka tanpa login.
// Data alat diambil dari items.service milik Persediaan, bukan query langsung.
app.use("/api/catalog", katalog.catalog);

// Pelanggan: form halaman 03 juga publik, tanpa login.
// Tanpa baris ini, tabel customers tidak bisa diisi siapa pun.
app.use("/api/customers", katalog.customers);

// Pesanan: halaman 03 mengirim (POST), halaman 05 cek status (GET /:kode).
// Keduanya publik. Pesanan masuk dengan status "Menunggu Konfirmasi" dan
// TIDAK mengunci stok - lihat kepala bookings.service.js.
app.use("/api/bookings", katalog.bookings);

// ===== Operasional (Aang) =====
// Autentikasi staf: login, logout, cek sesi (halaman 06).
app.use("/api/auth", autentikasi.autentikasi);

// Antrean cuci, antrean packing, dan laporan (halaman 12-14).
app.use("/api/operasional", operasional.operasional);

// Resource mentah untuk admin: daftar akun staf dan peran.
app.use("/api/users", users);
app.use("/api/roles", roles);

// ===== Pesanan (Daniel) =====
// Administrasi pesanan dan pembayaran: halaman 07-10.
// URL memakai nama resource, bukan nama modul (AGENTS.md 4.2).
app.use("/api/payments", pesanan.payments);
app.use("/api/stock-movements", pesanan.stockMovements);

// ===== Persediaan (Vico) =====
// URL memakai nama resource, bukan nama modul (AGENTS.md 4.2):
// /api/items, /api/locations, /api/stocks, /api/damaged-items.
app.use("/api", persediaan.routes);

app.use(errorHandler); // harus paling bawah

module.exports = app;
