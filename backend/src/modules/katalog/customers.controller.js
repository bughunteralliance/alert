// Controller pelanggan. Mengikuti pola catalog.controller.js:
// async, try/catch, dan selalu next(err) supaya format galat seragam
// lewat middleware/errorHandler.js.

const customersService = require("./customers.service");

// GET /api/customers/lookup?phone=0812...
//
// Dipakai halaman 03 saat pelanggan mengetik nomor WhatsApp: kalau nomornya
// sudah pernah dipesan, form bisa langsung terisi nama dan jenis pelanggan
// sehingga pelanggan lama tidak perlu mengetik ulang (didukung UNIQUE pada
// kolom phone).
//
// Nomor dinormalisasi di service, jadi pemanggil boleh mengirim format apa
// pun: "0812...", "+62812...", atau "0812-3456-7811".
//
// 200 + data   -> nomor terdaftar
// 200 + data:null -> nomor belum terdaftar, bukan galat. Form lanjut ke
//                   mode pelanggan baru. Sengaja bukan 404 supaya frontend
//                   tidak perlu membedakan "tidak ada" dari "gagal".
// 400          -> nomor tidak bisa dipastikan (telepon rumah, bukan angka)
exports.lookup = async (req, res, next) => {
  try {
    const { phone } = req.query;

    if (!phone) {
      const err = new Error("Parameter phone wajib diisi");
      err.status = 400;
      return next(err);
    }

    const customer = await customersService.findByPhone(phone);

    // Nomor yang formatnya tidak sah juga menghasilkan null dari service.
    // Bedanya dengan "belum terdaftar" perlu dibedakan supaya frontend bisa
    // menampilkan pesan yang tepat: "nomor tidak valid" vs "silakan isi data".
    if (!customer && !customersService.normalizePhone(phone)) {
      const err = new Error("Nomor WhatsApp tidak valid");
      err.status = 400;
      return next(err);
    }

    res.json({ data: customer });
  } catch (err) {
    next(err);
  }
};

// POST /api/customers
//
// Membuat pelanggan baru dari form halaman 03. Nomor dinormalisasi sebelum
// disimpan, jadi duplikat dalam format berbeda tetap ditolak (409), bukan
// melahirkan baris pelanggan kedua.
//
// 201 -> berhasil, mengembalikan id dan nomor kanonik
// 400 -> data tidak lengkap atau nomor tidak valid
// 409 -> nomor sudah terdaftar
exports.create = async (req, res, next) => {
  try {
    const { name, phone, type, organizationName, address } = req.body || {};

    if (!name || !String(name).trim()) {
      const err = new Error("Nama pemesan wajib diisi");
      err.status = 400;
      return next(err);
    }

    const hasil = await customersService.create({
      name: String(name).trim(),
      phone,
      type,
      organizationName,
      address,
    });

    res.status(201).json({ data: hasil });
  } catch (err) {
    next(err);
  }
};