// Status pesanan diturunkan dari ringkasan pembayaran dan pergerakan unit,
// karena booking_status belum tersedia lewat API (menunggu modul katalog).
export function statusPesanan(row) {
  if (row.returnedAt) return "selesai";
  if (row.handedOverAt) return "aktif";
  if (row.dpPaidAt) return "terkonfirmasi";
  return "menunggu";
}
