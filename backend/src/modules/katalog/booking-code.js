// modules/katalog/booking-code.js
// PEMILIK: Alung (modul Katalog & Pesanan Online)
//
// Pembuat kode pesanan, format `ALT-` + 6 karakter alfanumerik huruf besar,
// mengikuti DESIGN.md bagian 10 dan wireframe 04/05.
//
// KENAPA FORMAT INI DIJAGA DI KODE, BUKAN DI DATABASE:
// `chk_booking_code_fmt` sempat dipasang di 01_schema.sql lalu DIHAPUS.
// Alasannya, ERD tidak memintanya dan DDL tidak boleh lebih ketat dari
// rancangan yang disepakati. Sudah diuji ke MySQL 8: kolom booking_code
// sekarang menerima 'apa-saja' maupun 'alt7k2m9x' tanpa protes.
//
// Konsekuensinya seluruh penjagaan format ada di berkas ini. Kalau fungsi ini
// salah, tidak ada satu pun lapisan lain yang menangkapnya. Karena itu
// generatenya diuji terpisah lewat scripts/uji-booking-code.js.
//
// KENAPA BUKAN NOMOR URUT:
// Nomor urut memungkinkan siapa pun menebak pesanan orang lain hanya dengan
// mencoba angka berikutnya. Endpoint cek status (halaman 05) publik dan tanpa
// login, jadi kode pesanan adalah satu-satunya yang melindungi data pesanan.
//
// Ruang tebakan: 36^6 = 2.176.782.336 kemungkinan. Cukup besar, tetapi TIDAK
// menggantikan rate limit. Rate limit belum ada dan tercatat sebagai utang
// di ALERT - Utang Teknis.md.

// Tanpa I, O, 0, dan 1. Alasannya bukan keindahan: pelanggan membaca kode ini
// dari layar lalu mengetiknya ulang, kadang dari catatan tangan. I/1 dan O/0
// adalah dua pasangan yang paling sering tertukar. Mengeluarkannya memangkas
// ruang tebakan menjadi 32^6 = 1.073.741.824, masih jauh di atas kebutuhan,
// dan menukar sebagian entropi dengan peluang salah ketik yang jauh lebih kecil.
const ALFABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const PANJANG = 6;
const AWALAN = "ALT-";
const POLA = new RegExp(`^${AWALAN}[${ALFABET}]{${PANJANG}}$`);

// Kriptografis, bukan Math.random(). Math.random() bisa diprediksi kalau
// penyerang tahu beberapa keluaran berurutan, dan kode pesanan adalah satu-
// satunya pelindung data pesanan di endpoint publik.
const crypto = require("crypto");

// Satu kode. Tidak menjamin unik; keunikan dijaga oleh indeks
// uq_bookings_code di database, dan pemanggil wajib mencoba ulang saat
// bentrok. Lihat bookings.service.js -> buatKodeUnik().
function generate() {
  const byte = crypto.randomBytes(PANJANG);
  let hasil = AWALAN;

  for (let i = 0; i < PANJANG; i += 1) {
    // Modulo dari byte (0-255) ke panjang alfabet (32). 256 habis dibagi 32,
    // jadi tidak ada bias distribusi di sini. Kalau ALFABET diubah menjadi
    // panjang yang tidak membagi 256, bagian ini perlu rejection sampling:
    // tanpa itu sebagian karakter muncul lebih sering daripada yang lain.
    hasil += ALFABET[byte[i] % ALFABET.length];
  }

  return hasil;
}

// Dipakai pemeriksaan sisi server saat pelanggan memasukkan kode di halaman 05.
// Sengaja ketat: tidak menerima huruf kecil dan tidak menerima spasi. Kode yang
// diketik pelanggan dinormalisasi lebih dulu oleh pemanggil (trim + uppercase),
// bukan dilonggarkan di sini.
function isValid(kode) {
  return typeof kode === "string" && POLA.test(kode);
}

module.exports = { generate, isValid, ALFABET, PANJANG, AWALAN };