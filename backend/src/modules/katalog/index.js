// Yang sudah ada: catalog (endpoint publik halaman 01 dan 02),
// customers (halaman 03 Form Pesanan), bookings (halaman 03 kirim,
// dan halaman 05 Cek Status).

module.exports = {
  catalog: require("./catalog.routes"),
  customers: require("./customers.routes"),
  bookings: require("./bookings.routes"),
};