const express = require("express");
const session = require("express-session");
const errorHandler = require("./middleware/errorHandler");

const katalog = require("./modules/katalog");
const autentikasi = require("./modules/autentikasi");
// const pesanan     = require("./modules/pesanan");
// const persediaan  = require("./modules/persediaan");
// const operasional = require("./modules/operasional");

const app = express();
app.use(express.json());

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

// ===== Operasional (Aang) =====
// Autentikasi staf: login, logout, cek sesi (halaman 06).
app.use("/api/auth", autentikasi.autentikasi);

// ===== Pesanan (Daniel) =====
// ===== Persediaan (Vico) =====

app.use(errorHandler); // harus paling bawah

module.exports = app;