const itemsService = require("../persediaan/items.service");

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

    res.json({ data: item });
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