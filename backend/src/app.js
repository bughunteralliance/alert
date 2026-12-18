const express = require("express");
const errorHandler = require("./middleware/errorHandler");

const katalog = require("./modules/katalog");
// const pesanan     = require("./modules/pesanan");
// const persediaan  = require("./modules/persediaan");
// const operasional = require("./modules/operasional");

const app = express();
app.use(express.json());

// ===== Katalog (Alung) =====
// Publik: halaman 01 Katalog dan 02 Detail Alat terbuka tanpa login.
// Data alat diambil dari items.service milik Persediaan, bukan query langsung.
app.use("/api/catalog", katalog.catalog);

// ===== Pesanan (Daniel) =====
// ===== Persediaan (Vico) =====
// ===== Operasional (Aang) =====

app.use(errorHandler); // harus paling bawah

module.exports = app;