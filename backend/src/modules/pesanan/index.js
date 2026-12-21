// Modul pesanan (Daniel): administrasi pesanan, pembayaran, dan pergerakan unit.
// Router dipasang di app.js sebagai /api/payments dan /api/stock-movements.

module.exports = {
  payments: require("./payments.routes"),
  stockMovements: require("./stock-movements.routes"),
  paymentsService: require("./payments.service"),
  stockMovementsService: require("./stock-movements.service"),
  workflow: require("./workflow.service"),
};
