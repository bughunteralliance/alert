#!/usr/bin/env node
// scripts/uji-booking-code.js
// Uji pembuat kode pesanan. Jalankan: node scripts/uji-booking-code.js
//
// Kenapa perlu berkas uji sendiri: format ALT- + 6 TIDAK dijaga database.
// chk_booking_code_fmt sudah dihapus sesuai ERD, jadi tidak ada satu pun
// lapisan lain yang menangkap format yang salah. Berkas ini penggantinya.

const kode = require("../src/modules/katalog/booking-code");

let gagal = 0;

function cek(nama, kondisi, detail) {
  if (kondisi) {
    console.log(`  OK    ${nama}`);
  } else {
    console.log(`  GAGAL ${nama}${detail ? " -> " + detail : ""}`);
    gagal += 1;
  }
}

console.log("\n=== 1. format ===");
const contoh = kode.generate();
cek("panjang 10 karakter ('ALT-' + 6)", contoh.length === 10, contoh);
cek("diawali 'ALT-'", contoh.startsWith("ALT-"), contoh);
cek(
  "hanya huruf besar dan angka setelah awalan",
  /^ALT-[A-Z0-9]{6}$/.test(contoh),
  contoh
);

console.log("\n=== 2. karakter ambigu dibuang ===");
const semua = new Set();
for (let i = 0; i < 20000; i += 1) {
  for (const ch of kode.generate().slice(4)) semua.add(ch);
}
cek("tidak ada 'I'", !semua.has("I"));
cek("tidak ada 'O'", !semua.has("O"));
cek("tidak ada '0'", !semua.has("0"));
cek("tidak ada '1'", !semua.has("1"));

console.log("\n=== 3. distribusi karakter ===");
// 256 habis dibagi 32, jadi seharusnya rata. Kalau ALFABET diubah ke panjang
// yang tidak membagi 256, uji ini akan menangkap biasnya.
const hitung = new Map();
const N = 200000;
for (let i = 0; i < N; i += 1) {
  for (const ch of kode.generate().slice(4)) {
    hitung.set(ch, (hitung.get(ch) || 0) + 1);
  }
}
const total = N * 6;
const harapan = total / 32;
const menyimpang = [...hitung.entries()].filter(
  ([, n]) => Math.abs(n - harapan) / harapan > 0.05
);
cek(
  `32 karakter terpakai (${hitung.size})`,
  hitung.size === 32,
  `${hitung.size} karakter`
);
cek(
  "semua frekuensi dalam 5% dari rata-rata",
  menyimpang.length === 0,
  menyimpang.map(([c, n]) => `${c}=${n}`).join(", ")
);

console.log("\n=== 4. tabrakan sesuai peluang (bukan nol) ===");
// Uji ini sempat kugagalkan dengan asumsi yang salah: kuharap 100.000 kode
// harus unik semua. Itu keliru. Dengan ruang 32^6 = 1.073.741.824 dan
// 100.000 percobaan, peluang ADA tabrakan 99.05% (paradoks ulang tahun), dan
// harapan jumlah tabrakannya 4.66. Jadi 3 tabrakan itu NORMAL.
//
// Yang sebenarnya perlu dibuktikan: laju tabrakan tidak lebih buruk daripada
// peluang acak murni. Kalau generatenya bias, tabrakannya jauh lebih banyak.
const NSAMPEL = 100000;
const RUANG = Math.pow(kode.ALFABET.length, kode.PANJANG);
const set = new Set();
for (let i = 0; i < NSAMPEL; i += 1) set.add(kode.generate());
const tabrakan = NSAMPEL - set.size;
const harapanTabrakan = (NSAMPEL * (NSAMPEL - 1)) / (2 * RUANG);
cek(
  `tabrakan (${tabrakan}) dalam 2x harapan acak (${harapanTabrakan.toFixed(2)})`,
  tabrakan <= harapanTabrakan * 2 + 2,
  `${tabrakan} vs harapan ${harapanTabrakan.toFixed(2)}`
);

// Untuk pemakaian nyata, tabrakan praktis nol. Angka ini yang penting:
// 7,3e-2% = 1 dalam 1375. Kalau tabrakan terjadi, insertDenganKodeBaru()
// mencoba ulang maksimal 5 kali, jadi peluang pesanan gagal total
// kira-kira (7,3e-4)^5, yaitu praktis tidak pernah.
const m = 1250; // 300 mahasiswa x ~4 pesanan setahun
const peluang = 1 - Math.exp(-(m * (m - 1)) / (2 * RUANG));
cek(
  `peluang tabrakan untuk ${m} pesanan < 1%`,
  peluang < 0.01,
  `${(peluang * 100).toFixed(4)}%`
);
console.log(
  `       ruang kode ${RUANG.toLocaleString("id-ID")}, ` +
    `peluang tabrakan ${(peluang * 100).toExponential(2)}%`
);

console.log("\n=== 5. isValid ===");
cek("menerima keluaran sendiri", kode.isValid(kode.generate()));
cek("menolak huruf kecil", !kode.isValid("alt-abc234"));
cek("menolak tanpa awalan", !kode.isValid("ABC234"));
cek("menolak panjang kurang", !kode.isValid("ALT-ABC23"));
cek("menolak panjang lebih", !kode.isValid("ALT-ABC2345"));
cek("menolak karakter ambigu I", !kode.isValid("ALT-IIIIII"));
cek("menolak karakter ambigu 0", !kode.isValid("ALT-000000"));
cek("menolak non-string", !kode.isValid(12345));

console.log("\n=== 6. acak, bukan berurutan ===");
const a = kode.generate();
const b = kode.generate();
cek("dua panggilan berturut beda", a !== b, `${a} / ${b}`);
const unikAwal = new Set([kode.generate()[4], kode.generate()[4], kode.generate()[4]]);
cek("karakter pertama bervariasi", unikAwal.size > 1);

console.log(`\n${gagal === 0 ? "SEMUA LOLOS" : `${gagal} GAGAL`}\n`);
process.exit(gagal === 0 ? 0 : 1);