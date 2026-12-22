// Modul Persediaan & Data Master (Vico).
// Router dipasang di app.js di bawah /api dengan URL resource-first.
// items.service tetap diexport karena dipakai modul Katalog.

module.exports = {
  routes: require("./routes"),
  items: require("./items.service"),
};
