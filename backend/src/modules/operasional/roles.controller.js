const service = require("./roles.service");

// GET /api/roles
exports.daftar = async (req, res, next) => {
  try {
    res.json({ data: await service.daftar() });
  } catch (err) {
    next(err);
  }
};
