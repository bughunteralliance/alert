// Modul Operasional (Aang): antrean cuci, antrean packing, dan laporan.
// Tahap ini baru endpoint baca. Aksi (selesai cuci/packing, catat rusak)
// menyusul setelah alur pesanan dan persediaan tersedia.

module.exports = {
  operasional: require("./operasional.routes"),
};
