const itemsService = require("../persediaan/items.service");
const stocksReader = require("./stocks.reader");
const galleryReader = require("./gallery.reader");

// GET /api/catalog/items
exports.listItems = async (req, res, next) => {
  try {
    const items = await itemsService.findAvailable({
      category: req.query.category,
    });

    // Badge stok di kartu katalog butuh total ready, tapi hanya angka totalnya.
    // Kalau pembacaan stok gagal, daftar tetap dikirim dengan totalReady: null:
    // kartu yang tidak tahu stoknya lebih jujur daripada kartu berlabel "0".
    let totalReady = new Map();
    let stokTerbaca = true;
    try {
      totalReady = await stocksReader.totalReadyBanyak(items.map((i) => i.id));
    } catch {
      stokTerbaca = false;
    }

    const data = items.map((item) => ({
      ...item,
      totalReady: stokTerbaca ? totalReady.get(item.id) ?? 0 : null,
    }));

    res.json({ data });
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

    // Halaman detail publik hanya menampilkan satu angka: total ready semua
    // toko. Rincian per toko (ready/cuci/packing) milik staf, jadi tidak ikut
    // dikirim ke endpoint publik. Kalau pembacaan gagal, totalReady: null —
    // halaman membedakan "belum tahu" dari "nol ready".
    let totalReady = null;
    try {
      const peta = await stocksReader.totalReadyBanyak([item.id]);
      totalReady = peta.get(item.id) ?? 0;
    } catch {
      totalReady = null;
    }

    // Galeri foto tambahan (foto ke-2 sampai ke-5). Gagal baca galeri hanya
    // membuat slot foto kosong lagi, bukan menyembunyikan alatnya; `images: null`
    // dibedakan dari array kosong supaya frontend tidak menyalahkan klien.
    let images = [];
    try {
      images = await galleryReader.gambarTambahan(item.id);
    } catch {
      images = null;
    }

    res.json({ data: { ...item, totalReady, images } });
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
