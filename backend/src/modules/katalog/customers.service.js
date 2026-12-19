// modules/katalog/customers.service.js
// PEMILIK: Alung (modul Katalog & Pesanan Online)
//
// Pintu resmi untuk tabel `customers`. Endpoint halaman 03 memakai ini.
//
// Nomor telepon WAJIB lewat normalizePhone() sebelum masuk database.
// Alasannya bukan kerapian: satu orang yang sama bisa mengirim nomor dalam
// beberapa format ("0812...", "+62812...", "0812-3456-7811", "62812...").
// Tanpa normalisasi, UNIQUE uq_customers_phone meloloskan semuanya sebagai
// baris berbeda, sehingga satu pelanggan tercatat berkali-kali dan riwayat
// sewanya terpecah. Sudah diuji di MySQL 8: BIGINT maupun VARCHAR tanpa
// normalisasi sama-sama gagal menangkap kasus ini.

const pool = require("../../db/pool");

// Bentuk kanonik yang disimpan: 08 diikuti 8 sampai 11 angka.
// Total 10 sampai 13 digit, sesuai panjang nomor HP Indonesia.
const KANONIK = /^08\d{8,11}$/;

// Ubah nomor apa pun ke bentuk kanonik, atau kembalikan null kalau tidak bisa
// dipastikan. Mengembalikan null lebih aman daripada menebak: nomor yang
// salah tersimpan akan gagal dihubungi admin, dan tidak ada cara
// memperbaikinya tanpa bertanya ke pelanggan.
//
// Input yang diterima:
//   "081234567811"        -> sudah kanonik
//   "+6281234567811"      -> buang +62, ganti 0
//   "6281234567811"       -> buang 62, ganti 0
//   "81234567811"         -> tambah 0 di depan
//   "0812-3456-7811"      -> buang tanda hubung
//   "0812 3456 7811"      -> buang spasi
//   "(0812) 3456-7811"    -> buang kurung
//
// Ditolak (null): nomor telepon rumah berkode area (021, 031, ...), nomor
// terlalu pendek/panjang, dan teks yang tidak mengandung angka.
function normalizePhone(input) {
  if (typeof input !== "string") return null;

  const trimmed = input.trim();
  if (!trimmed) return null;

  // '+' di awal menandakan format internasional yang disengaja. Informasi ini
  // dipakai untuk menolak nomor asing: "+1 555..." tidak boleh diam-diam
  // berubah menjadi nomor Indonesia.
  const hasPlus = trimmed.startsWith("+");

  const digits = trimmed.replace(/\D/g, "");
  if (!digits) return null;

  let nomor;

  if (hasPlus) {
    if (!digits.startsWith("62")) return null;
    nomor = "0" + digits.slice(2);
  } else if (digits.startsWith("62")) {
    nomor = "0" + digits.slice(2);
  } else if (digits.startsWith("0")) {
    nomor = digits;
  } else if (digits.startsWith("8")) {
    nomor = "0" + digits;
  } else {
    return null;
  }

  return KANONIK.test(nomor) ? nomor : null;
}

// Bentuk balikan yang disepakati, mengikuti pola items.service.js.
const BENTUK = (row) => ({
  id: row.customer_id,
  name: row.customer_name,
  phone: row.phone,
  type: row.customer_type,
  organizationName: row.organization_name,
  address: row.address,
  createdAt: row.created_at,
});

// Cari pelanggan lewat nomor. Nomor dinormalisasi dulu, jadi pemanggil tidak
// perlu tahu format apa yang dipakai pelanggan saat mendaftar.
exports.findByPhone = async (phone) => {
  const kanonik = normalizePhone(phone);
  if (!kanonik) return null;

  const [rows] = await pool.query(
    `SELECT customer_id, customer_name, phone, customer_type,
            organization_name, address, created_at
     FROM customers
     WHERE phone = ?
     LIMIT 1`,
    [kanonik]
  );

  return rows.length ? BENTUK(rows[0]) : null;
};

// Simpan pelanggan baru. Nomor dinormalisasi sebelum INSERT sehingga UNIQUE
// benar-benar mencegah duplikat, bukan sekadar mencegah duplikat dengan ejaan
// yang kebetulan sama.
exports.create = async ({ name, phone, type, organizationName, address }) => {
  const kanonik = normalizePhone(phone);

  if (!kanonik) {
    const err = new Error("Nomor WhatsApp tidak valid");
    err.status = 400;
    throw err;
  }

  const customerType = type || "Perorangan";

  // chk_customers_org_name menuntut nama badan untuk Instansi/Organisasi.
  // Diperiksa lebih dulu supaya aplikasi memberi pesan yang bisa dibaca,
  // bukan melempar ERROR 3819 dari database ke pengguna.
  if (customerType !== "Perorangan" && !organizationName) {
    const err = new Error("Nama instansi atau organisasi wajib diisi");
    err.status = 400;
    throw err;
  }

  try {
    const [hasil] = await pool.query(
      `INSERT INTO customers
         (customer_name, phone, customer_type, organization_name, address)
       VALUES (?, ?, ?, ?, ?)`,
      [name, kanonik, customerType, organizationName || null, address || null]
    );

    return { id: hasil.insertId, phone: kanonik };
  } catch (err) {
    // 1062 = duplicate entry. Nomor sudah terdaftar dalam bentuk kanonik
    // yang sama, jadi ini pelanggan lama, bukan kesalahan pengguna.
    if (err.code === "ER_DUP_ENTRY") {
      const dup = new Error("Nomor WhatsApp sudah terdaftar");
      dup.status = 409;
      throw dup;
    }
    throw err;
  }
};

exports.normalizePhone = normalizePhone;