const service = require("./operasional.service");

// GET /api/operasional/cuci
exports.antreanCuci = async (req, res, next) => {
  try {
    res.json({ data: await service.antreanCuci() });
  } catch (err) {
    next(err);
  }
};

// GET /api/operasional/packing
exports.antreanPacking = async (req, res, next) => {
  try {
    res.json({ data: await service.antreanPacking() });
  } catch (err) {
    next(err);
  }
};

// GET /api/operasional/laporan
exports.laporan = async (req, res, next) => {
  try {
    res.json({ data: await service.laporan() });
  } catch (err) {
    next(err);
  }
};
