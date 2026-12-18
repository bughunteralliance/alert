// Label peran staf untuk ditampilkan di UI.
// Nilai peran mengikuti DESIGN.md bagian 5.3.

const LABEL_PERAN = {
  admin: "Admin",
  tim_cuci: "Tim cuci",
  tim_packing: "Tim packing",
  pemilik: "Pemilik",
  kepala_gudang: "Kepala gudang",
};

export function labelPeran(role) {
  return LABEL_PERAN[role] || role;
}
