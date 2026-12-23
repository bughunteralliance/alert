// modules/katalog/bookings.controller.js
// PEMILIK: Alung (modul Katalog & Pesanan Online)
//
// Mengikuti pola customers.controller.js: async, try/catch, next(err) supaya
// format galat seragam lewat middleware/errorHandler.js.

const bookingsService = require("./bookings.service");

// POST /api/bookings
//
// Membuat pesanan dari form halaman 03. Berlaku untuk pelanggan tanpa login,
// jadi endpoint ini publik.
//
// Badan permintaan:
//   {
//     "customerId": 4,                 -> hasil POST /api/customers, atau id
//                                         pelanggan lama dari /api/customers/lookup
//     "locationId": 1,                 -> toko pengambilan, dipilih di form
//     "rentalStart": "2026-12-25",     -> YYYY-MM-DD, minimal 2 hari dari hari ini
//     "rentalEnd": "2026-12-27",
//     "items": [ { "itemId": 1, "quantity": 2 } ],
//     "note": "opsional, belum disimpan"
//   }
//
// Balasan 201:
//   { data: { code, status, estimatedTotal, items: [...] } }
//
// Status dan pesan galat:
//   400 -> bentuk data salah, tanggal terlalu dekat, alat tidak ada/nonaktif
//   409 -> stok ready tidak cukup di toko yang dipilih
//   500 -> kode pesanan gagal dibuat unik (praktis tidak terjadi)
//
// Perhatikan: 409 pada endpoint ini berarti "peringatan", bukan penolakan
// permanen dalam arti stok terkunci. Stok tidak pernah dikunci oleh pesanan
// berstatus "Menunggu Konfirmasi". Lihat kepala bookings.service.js.
exports.create = async (req, res, next) => {
  try {
    const { customerId, locationId, rentalStart, rentalEnd, items, note } =
      req.body || {};

    if (!customerId) {
      const err = new Error("Pelanggan wajib diisi");
      err.status = 400;
      return next(err);
    }

    if (!locationId) {
      const err = new Error("Toko pengambilan wajib dipilih");
      err.status = 400;
      return next(err);
    }

    const hasil = await bookingsService.buat({
      customerId,
      locationId,
      rentalStart,
      rentalEnd,
      items,
      note,
    });

    res.status(201).json({ data: hasil });
  } catch (err) {
    next(err);
  }
};

// GET /api/bookings/:kode
//
// Dipakai halaman 05 Cek Status Pesanan. Publik, tanpa login: kode pesanan
// berfungsi sebagai kunci.
//
// 200 + data     -> pesanan ditemukan
// 404            -> kode tidak terdaftar, ATAU bentuknya tidak sah. Keduanya
//                   dijawab sama supaya tidak ada cara membedakan "kode tidak
//                   ada" dari "format kode salah" - pembeda itu bisa dipakai
//                   menebak kode yang ada.
//
// Belum ada rate limit. Wireframe 03 menyebutnya sebagai pengaman wajib
// ("tanpa itu satu orang bisa membanjiri"), dan halaman 05 juga menyebut
// "terlalu banyak percobaan". Tercatat sebagai utang.
exports.show = async (req, res, next) => {
  try {
    const pesanan = await bookingsService.cariByKode(req.params.kode);

    if (!pesanan) {
      const err = new Error("Pesanan tidak ditemukan");
      err.status = 404;
      return next(err);
    }

    res.json({ data: pesanan });
  } catch (err) {
    next(err);
  }
};