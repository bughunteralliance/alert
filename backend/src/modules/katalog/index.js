// Yang sudah ada: catalog (endpoint publik halaman 01 dan 02),
// customers (halaman 03 Form Pesanan).
// Menyusul: bookings (halaman 04 dan 05).

module.exports = {
  catalog: require("./catalog.routes"),
  customers: require("./customers.routes"),
};