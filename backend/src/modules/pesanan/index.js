// Yang sudah ada: service pembayaran, pergerakan stok, dan alur kerja halaman 07-10.
// routes dipasang di app.js sebagai /api/pesanan.

module.exports = {
  routes: require("./routes"),
  payments: require("./payments.service"),
  stockMovements: require("./stock-movements.service"),
  workflow: require("./workflow.service"),
};
