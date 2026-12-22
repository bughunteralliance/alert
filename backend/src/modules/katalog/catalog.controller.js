const itemsService = require("../persediaan/items.service");
const stocksReader = require("./stocks.reader");

// GET /api/catalog/items
exports.listItems = async (req, res, next) => {
  try {
    const items = await itemsService.findAvailable({
      category: req.query.category,
    });
    res.json({ data: items });
  } catch (err) {
    next(err);
  }
};

// GET /api/catalog/items/:slug
exports.getItem = async (req, res, next) => {
  try {
    const item = await itemsService.findBySlug(req.params.slug);

    // 404 eksplisit, bukan data kosong: halaman 02 punya state
    // "tidak ditemukan" yang berbeda dari "belum memuat".
    if (!item) {
      const err = new Error("Alat tidak ditemukan");
      err.status = 404;
      return next(err);
    }

    // Stok per toko ditempel di sini, bukan di dalam items.service.js.
    // Berkas itu milik modul Persediaan dan bentuk return-nya sudah
    // disepakati tidak boleh berubah, supaya modul pemakai tidak ikut
    // diubah saat isinya berganti. Menambah kunci di controller membuat
    // kontrak itu tetap utuh.
    //
    // Kalau pembacaan stok gagal, halaman tetap bisa menampilkan alatnya.
    // Stok yang tidak terbaca bukan alasan menyembunyikan seluruh halaman,
    // dan `stocks: null` membuat frontend membedakan "belum tahu" dari
    // "nol ready".
    let stocks = null;
    try {
      stocks = await stocksReader.readyPerLokasi(item.id);
    } catch {
      stocks = null;
    }

    const totalReady = stocks
      ? stocks.reduce((jumlah, s) => jumlah + s.qtyReady, 0)
      : null;

    res.json({ data: { ...item, stocks, totalReady } });
  } catch (err) {
    next(err);
  }
};

// GET /api/catalog/categories
exports.listCategories = async (req, res, next) => {
  try {
    const categories = await itemsService.listCategories();
    res.json({ data: categories });
  } catch (err) {
    next(err);
  }
};
