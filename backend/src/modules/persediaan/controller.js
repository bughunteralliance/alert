const pool = require("../../db/pool");

const STATUS_STOK = [
  "ready",
  "cuci",
  "packing",
  "tersewa",
  "dialokasikan",
  "rusak",
];

const TINDAKAN_RUSAK = ["perbaiki", "ganti", "buang"];
const TINGKAT_RUSAK = ["ringan", "berat"];

function httpError(status, message, field) {
  const err = new Error(message);
  err.status = status;
  if (field) err.field = field;
  return err;
}

function parseId(value, label) {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) {
    throw httpError(422, `${label} tidak valid.`, label);
  }
  return n;
}

function parseBool(value) {
  return value === true || value === 1 || value === "1" || value === "true";
}

function slugify(text) {
  return String(text)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 140);
}

function validasiTarif(value) {
  if (value === undefined || value === null || value === "") {
    throw httpError(422, "Tarif sewa wajib diisi.", "tarif_per_hari");
  }
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0) {
    throw httpError(422, "Tarif sewa harus angka bulat 0 atau lebih.", "tarif_per_hari");
  }
  return n;
}

function validasiNama(value, label, field) {
  const nama = String(value ?? "").trim();
  if (!nama) throw httpError(422, `${label} wajib diisi.`, field);
  if (nama.length > 120) throw httpError(422, `${label} maksimal 120 karakter.`, field);
  return nama;
}

async function slugUnik(conn, nama) {
  const base = slugify(nama) || "alat";
  let slug = base;
  let i = 2;
  for (;;) {
    const [rows] = await conn.query("SELECT id FROM items WHERE slug = ? LIMIT 1", [slug]);
    if (rows.length === 0) return slug;
    slug = `${base}-${i}`;
    i += 1;
  }
}

// ==========================================
// STOK
// ==========================================

exports.listStok = async (req, res, next) => {
  try {
    const params = [];
    let where = "WHERE i.is_active = 1 AND l.is_active = 1";
    if (req.query.location_id !== undefined && req.query.location_id !== "") {
      const lokasiId = parseId(req.query.location_id, "location_id");
      where += " AND s.location_id = ?";
      params.push(lokasiId);
    }
    const [rows] = await pool.query(
      `SELECT s.id, s.item_id, i.nama AS item_nama, i.kategori, i.is_habis_pakai,
              s.location_id, l.nama AS lokasi_nama,
              s.ready, s.cuci, s.packing, s.tersewa, s.dialokasikan, s.rusak,
              s.updated_at
       FROM stocks s
       JOIN items i ON i.id = s.item_id
       JOIN locations l ON l.id = s.location_id
       ${where}
       ORDER BY i.nama ASC, l.nama ASC`,
      params
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
};

exports.pindahStok = async (req, res, next) => {
  let conn;
  try {
    const itemId = parseId(req.body.item_id, "item_id");
    const dariId = parseId(req.body.from_location_id, "from_location_id");
    const keId = parseId(req.body.to_location_id, "to_location_id");
    const status = String(req.body.status ?? "");
    const jumlah = Number(req.body.jumlah);

    if (!STATUS_STOK.includes(status)) {
      throw httpError(422, "Status stok tidak dikenal.", "status");
    }
    if (dariId === keId) {
      throw httpError(422, "Toko asal dan toko tujuan harus berbeda.", "to_location_id");
    }
    if (!Number.isInteger(jumlah) || jumlah < 1) {
      throw httpError(422, "Jumlah harus angka bulat minimal 1.", "jumlah");
    }

    conn = await pool.getConnection();
    await conn.beginTransaction();

    const [itemRows] = await conn.query(
      "SELECT id, is_active FROM items WHERE id = ? FOR UPDATE",
      [itemId]
    );
    if (itemRows.length === 0) throw httpError(404, "Alat tidak ditemukan.");
    if (!itemRows[0].is_active) throw httpError(409, "Alat sudah nonaktif.");

    const [lokasiRows] = await conn.query(
      "SELECT id, nama, is_active FROM locations WHERE id IN (?, ?)",
      [dariId, keId]
    );
    const asal = lokasiRows.find((l) => l.id === dariId);
    const tujuan = lokasiRows.find((l) => l.id === keId);
    if (!asal) throw httpError(404, "Toko asal tidak ditemukan.");
    if (!tujuan) throw httpError(404, "Toko tujuan tidak ditemukan.");
    if (!asal.is_active) throw httpError(409, "Toko asal sudah nonaktif.");
    if (!tujuan.is_active) throw httpError(409, "Toko tujuan sudah nonaktif.");

    const [sumberRows] = await conn.query(
      `SELECT ${status} AS jumlah FROM stocks WHERE item_id = ? AND location_id = ? FOR UPDATE`,
      [itemId, dariId]
    );
    if (sumberRows.length === 0 || sumberRows[0].jumlah < jumlah) {
      throw httpError(
        409,
        `Stok ${status} di ${asal.nama} tidak cukup untuk dipindahkan.`,
        "jumlah"
      );
    }

    await conn.query(
      "INSERT IGNORE INTO stocks (item_id, location_id) VALUES (?, ?)",
      [itemId, keId]
    );
    await conn.query(
      `UPDATE stocks SET ${status} = ${status} - ? WHERE item_id = ? AND location_id = ?`,
      [jumlah, itemId, dariId]
    );
    await conn.query(
      `UPDATE stocks SET ${status} = ${status} + ? WHERE item_id = ? AND location_id = ?`,
      [jumlah, itemId, keId]
    );

    await conn.commit();
    res.json({
      message: `${jumlah} unit dipindahkan dari ${asal.nama} ke ${tujuan.nama}.`,
    });
  } catch (err) {
    if (conn) await conn.rollback().catch(() => {});
    next(err);
  } finally {
    if (conn) conn.release();
  }
};

// ==========================================
// ITEMS (DATA MASTER ALAT)
// ==========================================

exports.listItems = async (req, res, next) => {
  try {
    const params = [];
    let where = "";
    if (req.query.aktif === "1") where = "WHERE is_active = 1";
    const [rows] = await pool.query(
      `SELECT id, slug, nama, kategori, spesifikasi, tarif_per_hari,
              is_paket, is_habis_pakai, is_active, created_at, updated_at
       FROM items ${where}
       ORDER BY is_active DESC, nama ASC`,
      params
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
};

exports.createItem = async (req, res, next) => {
  let conn;
  try {
    const nama = validasiNama(req.body.nama, "Nama alat", "nama");
    const tarif = validasiTarif(req.body.tarif_per_hari);
    const kategori = req.body.kategori ? String(req.body.kategori).trim().slice(0, 60) : null;
    const spesifikasi = req.body.spesifikasi
      ? String(req.body.spesifikasi).trim().slice(0, 255)
      : null;
    const isPaket = parseBool(req.body.is_paket) ? 1 : 0;
    const isHabisPakai = parseBool(req.body.is_habis_pakai) ? 1 : 0;

    conn = await pool.getConnection();
    await conn.beginTransaction();

    const [duplikat] = await conn.query(
      "SELECT id FROM items WHERE LOWER(nama) = LOWER(?) LIMIT 1",
      [nama]
    );
    if (duplikat.length > 0) {
      throw httpError(409, "Nama alat sudah dipakai.", "nama");
    }

    const slug = await slugUnik(conn, nama);
    const [hasil] = await conn.query(
      `INSERT INTO items (slug, nama, kategori, spesifikasi, tarif_per_hari, is_paket, is_habis_pakai)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [slug, nama, kategori, spesifikasi, tarif, isPaket, isHabisPakai]
    );
    // Buat baris stok nol untuk semua toko.
    await conn.query(
      "INSERT INTO stocks (item_id, location_id) SELECT ?, id FROM locations",
      [hasil.insertId]
    );

    await conn.commit();
    const [rows] = await pool.query("SELECT * FROM items WHERE id = ?", [hasil.insertId]);
    res.status(201).json(rows[0]);
  } catch (err) {
    if (conn) await conn.rollback().catch(() => {});
    next(err);
  } finally {
    if (conn) conn.release();
  }
};

exports.updateItem = async (req, res, next) => {
  let conn;
  try {
    const id = parseId(req.params.id, "id");
    conn = await pool.getConnection();
    await conn.beginTransaction();

    const [existingRows] = await conn.query(
      "SELECT * FROM items WHERE id = ? FOR UPDATE",
      [id]
    );
    if (existingRows.length === 0) throw httpError(404, "Alat tidak ditemukan.");
    const existing = existingRows[0];

    const nama =
      req.body.nama !== undefined
        ? validasiNama(req.body.nama, "Nama alat", "nama")
        : existing.nama;
    const tarif =
      req.body.tarif_per_hari !== undefined
        ? validasiTarif(req.body.tarif_per_hari)
        : existing.tarif_per_hari;
    const kategori =
      req.body.kategori !== undefined
        ? req.body.kategori
          ? String(req.body.kategori).trim().slice(0, 60)
          : null
        : existing.kategori;
    const spesifikasi =
      req.body.spesifikasi !== undefined
        ? req.body.spesifikasi
          ? String(req.body.spesifikasi).trim().slice(0, 255)
          : null
        : existing.spesifikasi;
    const isPaket =
      req.body.is_paket !== undefined
        ? parseBool(req.body.is_paket)
          ? 1
          : 0
        : existing.is_paket;
    const isHabisPakai =
      req.body.is_habis_pakai !== undefined
        ? parseBool(req.body.is_habis_pakai)
          ? 1
          : 0
        : existing.is_habis_pakai;
    const isActive =
      req.body.is_active !== undefined
        ? parseBool(req.body.is_active)
          ? 1
          : 0
        : existing.is_active;

    if (nama.toLowerCase() !== existing.nama.toLowerCase()) {
      const [duplikat] = await conn.query(
        "SELECT id FROM items WHERE LOWER(nama) = LOWER(?) AND id <> ? LIMIT 1",
        [nama, id]
      );
      if (duplikat.length > 0) {
        throw httpError(409, "Nama alat sudah dipakai.", "nama");
      }
    }

    if (existing.is_active === 1 && isActive === 0) {
      const [dipesan] = await conn.query(
        `SELECT COALESCE(SUM(tersewa + dialokasikan), 0) AS jumlah
         FROM stocks WHERE item_id = ?`,
        [id]
      );
      if (Number(dipesan[0].jumlah) > 0) {
        throw httpError(
          409,
          "Alat masih dipesan atau disewa. Selesaikan pesanan dulu sebelum menonaktifkan.",
          "is_active"
        );
      }
    }

    await conn.query(
      `UPDATE items
       SET nama = ?, kategori = ?, spesifikasi = ?, tarif_per_hari = ?,
           is_paket = ?, is_habis_pakai = ?, is_active = ?
       WHERE id = ?`,
      [nama, kategori, spesifikasi, tarif, isPaket, isHabisPakai, isActive, id]
    );

    await conn.commit();
    const [rows] = await pool.query("SELECT * FROM items WHERE id = ?", [id]);
    res.json(rows[0]);
  } catch (err) {
    if (conn) await conn.rollback().catch(() => {});
    next(err);
  } finally {
    if (conn) conn.release();
  }
};

// ==========================================
// LOCATIONS (DATA MASTER TOKO)
// ==========================================

exports.listLokasi = async (req, res, next) => {
  try {
    const where = req.query.aktif === "1" ? "WHERE is_active = 1" : "";
    const [rows] = await pool.query(
      `SELECT id, nama, alamat, telepon, is_active, created_at, updated_at
       FROM locations ${where}
       ORDER BY is_active DESC, nama ASC`
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
};

exports.createLokasi = async (req, res, next) => {
  let conn;
  try {
    const nama = validasiNama(req.body.nama, "Nama toko", "nama");
    const alamat = req.body.alamat ? String(req.body.alamat).trim().slice(0, 255) : null;
    const telepon = req.body.telepon ? String(req.body.telepon).trim().slice(0, 30) : null;

    conn = await pool.getConnection();
    await conn.beginTransaction();

    const [duplikat] = await conn.query(
      "SELECT id FROM locations WHERE LOWER(nama) = LOWER(?) LIMIT 1",
      [nama]
    );
    if (duplikat.length > 0) {
      throw httpError(409, "Nama toko sudah dipakai.", "nama");
    }

    const [hasil] = await conn.query(
      "INSERT INTO locations (nama, alamat, telepon) VALUES (?, ?, ?)",
      [nama, alamat, telepon]
    );
    // Buat baris stok nol untuk semua alat di toko baru.
    await conn.query(
      "INSERT INTO stocks (item_id, location_id) SELECT id, ? FROM items",
      [hasil.insertId]
    );

    await conn.commit();
    const [rows] = await pool.query("SELECT * FROM locations WHERE id = ?", [hasil.insertId]);
    res.status(201).json(rows[0]);
  } catch (err) {
    if (conn) await conn.rollback().catch(() => {});
    next(err);
  } finally {
    if (conn) conn.release();
  }
};

exports.updateLokasi = async (req, res, next) => {
  let conn;
  try {
    const id = parseId(req.params.id, "id");
    conn = await pool.getConnection();
    await conn.beginTransaction();

    const [existingRows] = await conn.query(
      "SELECT * FROM locations WHERE id = ? FOR UPDATE",
      [id]
    );
    if (existingRows.length === 0) throw httpError(404, "Toko tidak ditemukan.");
    const existing = existingRows[0];

    const nama =
      req.body.nama !== undefined
        ? validasiNama(req.body.nama, "Nama toko", "nama")
        : existing.nama;
    const alamat =
      req.body.alamat !== undefined
        ? req.body.alamat
          ? String(req.body.alamat).trim().slice(0, 255)
          : null
        : existing.alamat;
    const telepon =
      req.body.telepon !== undefined
        ? req.body.telepon
          ? String(req.body.telepon).trim().slice(0, 30)
          : null
        : existing.telepon;
    const isActive =
      req.body.is_active !== undefined
        ? parseBool(req.body.is_active)
          ? 1
          : 0
        : existing.is_active;

    if (nama.toLowerCase() !== existing.nama.toLowerCase()) {
      const [duplikat] = await conn.query(
        "SELECT id FROM locations WHERE LOWER(nama) = LOWER(?) AND id <> ? LIMIT 1",
        [nama, id]
      );
      if (duplikat.length > 0) {
        throw httpError(409, "Nama toko sudah dipakai.", "nama");
      }
    }

    if (existing.is_active === 1 && isActive === 0) {
      const [sisa] = await conn.query(
        `SELECT COALESCE(SUM(ready + cuci + packing + tersewa + dialokasikan + rusak), 0) AS jumlah
         FROM stocks WHERE location_id = ?`,
        [id]
      );
      if (Number(sisa[0].jumlah) > 0) {
        throw httpError(
          409,
          "Toko masih punya stok. Pindahkan atau kosongkan stok dulu sebelum menonaktifkan.",
          "is_active"
        );
      }
    }

    await conn.query(
      "UPDATE locations SET nama = ?, alamat = ?, telepon = ?, is_active = ? WHERE id = ?",
      [nama, alamat, telepon, isActive, id]
    );

    await conn.commit();
    const [rows] = await pool.query("SELECT * FROM locations WHERE id = ?", [id]);
    res.json(rows[0]);
  } catch (err) {
    if (conn) await conn.rollback().catch(() => {});
    next(err);
  } finally {
    if (conn) conn.release();
  }
};

// ==========================================
// BARANG RUSAK
// ==========================================

exports.listRusak = async (req, res, next) => {
  try {
    let where = "";
    const params = [];
    if (req.query.status === "belum") where = "WHERE d.tindakan IS NULL";
    if (req.query.status === "selesai") where = "WHERE d.tindakan IS NOT NULL";
    const [rows] = await pool.query(
      `SELECT d.id, d.item_id, i.nama AS item_nama,
              d.location_id, l.nama AS lokasi_nama,
              d.uraian, d.tingkat, d.tindakan, d.catatan,
              d.dilaporkan_pada, d.ditangani_pada
       FROM damaged_items d
       JOIN items i ON i.id = d.item_id
       JOIN locations l ON l.id = d.location_id
       ${where}
       ORDER BY (d.tindakan IS NULL) DESC, d.dilaporkan_pada DESC, d.id DESC`,
      params
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
};

// Dipakai dialog pisah rusak (13b): satu request berisi daftar unit rusak.
exports.createRusak = async (req, res, next) => {
  let conn;
  try {
    const itemId = parseId(req.body.item_id, "item_id");
    const locationId = parseId(req.body.location_id, "location_id");
    let units = req.body.units ?? req.body.unit;
    if (!Array.isArray(units)) {
      if (req.body.uraian !== undefined) {
        units = [{ uraian: req.body.uraian, tingkat: req.body.tingkat }];
      } else {
        units = [];
      }
    }
    if (units.length === 0) {
      throw httpError(422, "Minimal satu unit rusak harus dicatat.", "units");
    }
    if (units.length > 50) {
      throw httpError(422, "Maksimal 50 unit dalam satu pencatatan.", "units");
    }
    const bersih = units.map((u, idx) => {
      const uraian = String(u?.uraian ?? "").trim();
      if (!uraian) {
        throw httpError(422, `Uraian unit ke-${idx + 1} wajib diisi.`, `units.${idx}.uraian`);
      }
      if (!TINGKAT_RUSAK.includes(u?.tingkat)) {
        throw httpError(
          422,
          `Tingkat kerusakan unit ke-${idx + 1} harus ringan atau berat.`,
          `units.${idx}.tingkat`
        );
      }
      return { uraian: uraian.slice(0, 255), tingkat: u.tingkat };
    });

    conn = await pool.getConnection();
    await conn.beginTransaction();

    const [itemRows] = await conn.query("SELECT id, is_active FROM items WHERE id = ?", [itemId]);
    if (itemRows.length === 0) throw httpError(404, "Alat tidak ditemukan.");
    if (!itemRows[0].is_active) throw httpError(409, "Alat sudah nonaktif.");
    const [lokasiRows] = await conn.query(
      "SELECT id, is_active FROM locations WHERE id = ?",
      [locationId]
    );
    if (lokasiRows.length === 0) throw httpError(404, "Toko tidak ditemukan.");
    if (!lokasiRows[0].is_active) throw httpError(409, "Toko sudah nonaktif.");

    await conn.query(
      `INSERT INTO stocks (item_id, location_id, rusak) VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE rusak = rusak + VALUES(rusak)`,
      [itemId, locationId, bersih.length]
    );

    const ids = [];
    for (const u of bersih) {
      const [hasil] = await conn.query(
        `INSERT INTO damaged_items (item_id, location_id, uraian, tingkat)
         VALUES (?, ?, ?, ?)`,
        [itemId, locationId, u.uraian, u.tingkat]
      );
      ids.push(hasil.insertId);
    }

    await conn.commit();
    const placeholders = ids.map(() => "?").join(",");
    const [rows] = await pool.query(
      `SELECT d.id, d.item_id, i.nama AS item_nama,
              d.location_id, l.nama AS lokasi_nama,
              d.uraian, d.tingkat, d.tindakan, d.catatan,
              d.dilaporkan_pada, d.ditangani_pada
       FROM damaged_items d
       JOIN items i ON i.id = d.item_id
       JOIN locations l ON l.id = d.location_id
       WHERE d.id IN (${placeholders})
       ORDER BY d.id ASC`,
      ids
    );
    res.status(201).json(rows);
  } catch (err) {
    if (conn) await conn.rollback().catch(() => {});
    next(err);
  } finally {
    if (conn) conn.release();
  }
};

exports.tanganiRusak = async (req, res, next) => {
  let conn;
  try {
    const id = parseId(req.params.id, "id");
    const tindakan = String(req.body.tindakan ?? "");
    if (!tindakan) {
      throw httpError(422, "Pilih tindakan penanganan dulu.", "tindakan");
    }
    if (!TINDAKAN_RUSAK.includes(tindakan)) {
      throw httpError(422, "Tindakan penanganan tidak dikenal.", "tindakan");
    }
    let catatan = null;
    if (req.body.catatan !== undefined && req.body.catatan !== null) {
      catatan = String(req.body.catatan).trim();
      if (catatan.length > 255) {
        throw httpError(422, "Catatan maksimal 255 karakter.", "catatan");
      }
      if (!catatan) catatan = null;
    }

    conn = await pool.getConnection();
    await conn.beginTransaction();

    const [rows] = await conn.query(
      "SELECT * FROM damaged_items WHERE id = ? FOR UPDATE",
      [id]
    );
    if (rows.length === 0) throw httpError(404, "Data barang rusak tidak ditemukan.");
    const rusak = rows[0];
    if (rusak.tindakan !== null) {
      throw httpError(409, "Barang rusak ini sudah ditangani.");
    }

    await conn.query(
      `UPDATE damaged_items
       SET tindakan = ?, catatan = ?, ditangani_pada = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [tindakan, catatan, id]
    );

    const [stokRows] = await conn.query(
      `SELECT rusak FROM stocks
       WHERE item_id = ? AND location_id = ? FOR UPDATE`,
      [rusak.item_id, rusak.location_id]
    );
    if (stokRows.length > 0) {
      const kurangi = Math.min(1, Math.max(0, stokRows[0].rusak));
      if (tindakan === "perbaiki") {
        await conn.query(
          `UPDATE stocks
           SET rusak = rusak - ?, ready = ready + ?
           WHERE item_id = ? AND location_id = ?`,
          [kurangi, kurangi, rusak.item_id, rusak.location_id]
        );
      } else {
        await conn.query(
          `UPDATE stocks SET rusak = rusak - ?
           WHERE item_id = ? AND location_id = ?`,
          [kurangi, rusak.item_id, rusak.location_id]
        );
      }
    }

    await conn.commit();
    const [hasil] = await pool.query(
      `SELECT d.id, d.item_id, i.nama AS item_nama,
              d.location_id, l.nama AS lokasi_nama,
              d.uraian, d.tingkat, d.tindakan, d.catatan,
              d.dilaporkan_pada, d.ditangani_pada
       FROM damaged_items d
       JOIN items i ON i.id = d.item_id
       JOIN locations l ON l.id = d.location_id
       WHERE d.id = ?`,
      [id]
    );
    res.json(hasil[0]);
  } catch (err) {
    if (conn) await conn.rollback().catch(() => {});
    next(err);
  } finally {
    if (conn) conn.release();
  }
};
