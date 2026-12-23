// modules/persediaan/controller.js
// Endpoint Data Master & Persediaan: stok per toko (halaman 11),
// data master alat/toko (halaman 15), dan barang rusak (halaman 16).
//
// Nama kolom database mengikuti 01_schema.sql (item_name, location_name,
// stocks.status/qty, damage_id, ...). Nama field di balasan tetap memakai
// bentuk lama yang dibaca halaman frontend (nama, tarif_per_hari, uraian, ...)
// supaya UI tidak perlu diubah semua sekaligus.

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const pool = require("../../db/pool");

const STATUS_STOK = [
  "ready",
  "cuci",
  "packing",
  "tersewa",
  "dialokasikan",
  "rusak",
];

// Status damaged_items yang berarti "sudah ditangani": selain 'dicuci'.
// Tindakan lama di UI (perbaiki/ganti/buang) tetap diterima dan dipetakan.
const TINDAKAN_KE_STATUS = {
  perbaiki: "diperbaiki",
  diperbaiki: "diperbaiki",
  ganti: "dibuang",
  buang: "dibuang",
  dibuang: "dibuang",
};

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
    .slice(0, 60);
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

function validasiNama(value, label, field, max = 100) {
  const nama = String(value ?? "").trim();
  if (!nama) throw httpError(422, `${label} wajib diisi.`, field);
  if (nama.length > max) {
    throw httpError(422, `${label} maksimal ${max} karakter.`, field);
  }
  return nama;
}

// ===== Gambar alat =====
// File disimpan di /app/uploads/items (volume Docker), sedangkan
// items.image_url hanya menyimpan path pendeknya. Browser mengirim gambar
// baru sebagai data URL base64.
const UPLOAD_ITEMS = path.join(__dirname, "..", "..", "..", "uploads", "items");
const EKSTENSI_GAMBAR = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
const MAX_GAMBAR_TAMBAHAN = 4;
const MAX_UKURAN_GAMBAR = 5 * 1024 * 1024;

function isDataGambar(nilai) {
  return typeof nilai === "string" && nilai.startsWith("data:");
}

function simpanGambar(dataUrl, field) {
  const cocok =
    /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(
      String(dataUrl ?? "")
    );
  if (!cocok) {
    throw httpError(422, "Format gambar harus JPEG, PNG, atau WebP.", field);
  }
  const isi = Buffer.from(cocok[2], "base64");
  if (isi.length === 0) throw httpError(422, "Gambar kosong.", field);
  if (isi.length > MAX_UKURAN_GAMBAR) {
    throw httpError(422, "Ukuran gambar maksimal 5 MB.", field);
  }
  fs.mkdirSync(UPLOAD_ITEMS, { recursive: true });
  const nama = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${
    EKSTENSI_GAMBAR[cocok[1]]
  }`;
  fs.writeFileSync(path.join(UPLOAD_ITEMS, nama), isi);
  return `/uploads/items/${nama}`;
}

function hapusFileGambar(urlGambar) {
  const url = String(urlGambar ?? "");
  if (!url.startsWith("/uploads/items/")) return;
  fs.unlink(path.join(UPLOAD_ITEMS, path.basename(url)), () => {});
}

// null = field tidak dikirim, artinya galeri tidak diubah.
function bacaGambarTambahan(nilai) {
  if (nilai === undefined) return null;
  if (!Array.isArray(nilai)) {
    throw httpError(422, "Daftar gambar tambahan tidak valid.", "gambar_tambahan");
  }
  if (nilai.length > MAX_GAMBAR_TAMBAHAN) {
    throw httpError(
      422,
      `Gambar tambahan maksimal ${MAX_GAMBAR_TAMBAHAN}.`,
      "gambar_tambahan"
    );
  }
  return nilai.map((n) => String(n ?? ""));
}

function validasiDeskripsi(value) {
  if (value === undefined || value === null) return null;
  const teks = String(value).trim();
  if (teks.length > 500) {
    throw httpError(422, "Deskripsi maksimal 500 karakter.", "deskripsi");
  }
  return teks || null;
}

async function slugUnik(conn, nama) {
  const base = slugify(nama) || "alat";
  let slug = base;
  let i = 2;
  for (;;) {
    const [rows] = await conn.query(
      "SELECT item_id FROM items WHERE slug = ? LIMIT 1",
      [slug]
    );
    if (rows.length === 0) return slug;
    slug = `${base}-${i}`;
    i += 1;
  }
}

// Bentuk balasan item untuk halaman Data Master.
const ITEM_SELECT = `
  SELECT item_id AS id, slug, item_name AS nama, category AS kategori,
         description AS deskripsi, rental_price AS tarif_per_hari,
         image_url AS gambar, is_package AS is_paket,
         is_consumable AS is_habis_pakai, is_active, created_at, updated_at
  FROM items`;

// Satu item lengkap dengan galeri gambarnya, dipakai balasan simpan.
async function ambilItemLengkap(id) {
  const [rows] = await pool.query(`${ITEM_SELECT} WHERE item_id = ?`, [id]);
  if (rows.length === 0) return null;
  const [galeri] = await pool.query(
    "SELECT image_url FROM item_images WHERE item_id = ? ORDER BY sort_order",
    [id]
  );
  return { ...rows[0], gambar_tambahan: galeri.map((g) => g.image_url) };
}

// Bentuk balasan toko untuk halaman Data Master.
const LOKASI_SELECT = `
  SELECT location_id AS id, location_name AS nama, address AS alamat,
         is_active, created_at, updated_at
  FROM locations`;

// Bentuk balasan barang rusak untuk halaman 16.
// `tindakan` diturunkan dari status supaya filter "belum/selesai" tetap jalan.
const RUSAK_SELECT = `
  SELECT d.damage_id AS id, d.item_id, i.item_name AS item_nama,
         d.location_id, l.location_name AS lokasi_nama,
         d.description AS uraian, d.qty, d.status,
         CASE WHEN d.status = 'dicuci' THEN NULL ELSE d.status END AS tindakan,
         d.created_at AS dilaporkan_pada,
         CASE WHEN d.status = 'dicuci' THEN NULL ELSE d.updated_at END AS ditangani_pada
  FROM damaged_items d
  JOIN items i ON i.item_id = d.item_id
  JOIN locations l ON l.location_id = d.location_id`;

// ==========================================
// STOK
// ==========================================

// stocks menyimpan satu baris per status, sedangkan UI menampilkan satu
// baris per alat x toko dengan kolom per status. Karena itu di-pivot.
// Kombinasi alat x toko dibentuk dengan CROSS JOIN supaya baris yang belum
// punya catatan stok tetap tampil sebagai 0 (DESIGN.md halaman 11).
exports.listStok = async (req, res, next) => {
  try {
    const params = [];
    let where = "";
    if (req.query.location_id !== undefined && req.query.location_id !== "") {
      where = "WHERE k.location_id = ?";
      params.push(parseId(req.query.location_id, "location_id"));
    }
    const [rows] = await pool.query(
      `SELECT k.item_id, i.item_name AS item_nama, i.image_url AS gambar,
              i.category AS kategori, i.is_consumable AS is_habis_pakai,
              k.location_id, l.location_name AS lokasi_nama,
              COALESCE(SUM(CASE WHEN s.status = 'ready'        THEN s.qty END), 0) AS ready,
              COALESCE(SUM(CASE WHEN s.status = 'cuci'         THEN s.qty END), 0) AS cuci,
              COALESCE(SUM(CASE WHEN s.status = 'packing'      THEN s.qty END), 0) AS packing,
              COALESCE(SUM(CASE WHEN s.status = 'tersewa'      THEN s.qty END), 0) AS tersewa,
              COALESCE(SUM(CASE WHEN s.status = 'dialokasikan' THEN s.qty END), 0) AS dialokasikan,
              COALESCE(SUM(CASE WHEN s.status = 'rusak'        THEN s.qty END), 0) AS rusak,
              MAX(s.updated_at) AS updated_at
       FROM (
         SELECT i2.item_id, l2.location_id
         FROM items i2
         CROSS JOIN locations l2
         WHERE i2.is_active = 1 AND l2.is_active = 1
       ) k
       JOIN items i ON i.item_id = k.item_id
       JOIN locations l ON l.location_id = k.location_id
       LEFT JOIN stocks s
         ON s.item_id = k.item_id AND s.location_id = k.location_id
       ${where}
       GROUP BY k.item_id, k.location_id, i.item_name, i.image_url, i.category,
                i.is_consumable, l.location_name
       ORDER BY i.item_name ASC, l.location_name ASC`,
      params
    );
    res.json({ data: rows });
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
      "SELECT item_id, is_active FROM items WHERE item_id = ? FOR UPDATE",
      [itemId]
    );
    if (itemRows.length === 0) throw httpError(404, "Alat tidak ditemukan.");
    if (!itemRows[0].is_active) throw httpError(409, "Alat sudah nonaktif.");

    const [lokasiRows] = await conn.query(
      "SELECT location_id, location_name, is_active FROM locations WHERE location_id IN (?, ?)",
      [dariId, keId]
    );
    const asal = lokasiRows.find((l) => l.location_id === dariId);
    const tujuan = lokasiRows.find((l) => l.location_id === keId);
    if (!asal) throw httpError(404, "Toko asal tidak ditemukan.");
    if (!tujuan) throw httpError(404, "Toko tujuan tidak ditemukan.");
    if (!asal.is_active) throw httpError(409, "Toko asal sudah nonaktif.");
    if (!tujuan.is_active) throw httpError(409, "Toko tujuan sudah nonaktif.");

    const [sumberRows] = await conn.query(
      `SELECT qty FROM stocks
       WHERE item_id = ? AND location_id = ? AND status = ?
       FOR UPDATE`,
      [itemId, dariId, status]
    );
    if (sumberRows.length === 0 || sumberRows[0].qty < jumlah) {
      throw httpError(
        409,
        `Stok ${status} di ${asal.location_name} tidak cukup untuk dipindahkan.`,
        "jumlah"
      );
    }

    // Baris tujuan mungkin belum ada untuk kombinasi ini.
    await conn.query(
      `INSERT IGNORE INTO stocks (item_id, location_id, status, qty)
       VALUES (?, ?, ?, 0)`,
      [itemId, keId, status]
    );
    await conn.query(
      `UPDATE stocks SET qty = qty - ?
       WHERE item_id = ? AND location_id = ? AND status = ?`,
      [jumlah, itemId, dariId, status]
    );
    await conn.query(
      `UPDATE stocks SET qty = qty + ?
       WHERE item_id = ? AND location_id = ? AND status = ?`,
      [jumlah, itemId, keId, status]
    );

    await conn.commit();
    res.json({
      message: `${jumlah} unit dipindahkan dari ${asal.location_name} ke ${tujuan.location_name}.`,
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
    const where = req.query.aktif === "1" ? "WHERE is_active = 1" : "";
    const [rows] = await pool.query(
      `${ITEM_SELECT} ${where}
       ORDER BY is_active DESC, item_name ASC`
    );
    // Galeri diambil sekali untuk semua alat, bukan satu query per alat.
    const [gambarRows] = await pool.query(
      "SELECT item_id, image_url FROM item_images ORDER BY item_id, sort_order"
    );
    const galeri = new Map();
    for (const g of gambarRows) {
      if (!galeri.has(g.item_id)) galeri.set(g.item_id, []);
      galeri.get(g.item_id).push(g.image_url);
    }
    res.json({
      data: rows.map((row) => ({
        ...row,
        gambar_tambahan: galeri.get(row.id) ?? [],
      })),
    });
  } catch (err) {
    next(err);
  }
};

exports.createItem = async (req, res, next) => {
  let conn;
  const fileBaru = [];
  try {
    const nama = validasiNama(req.body.nama, "Nama alat", "nama", 100);
    const tarif = validasiTarif(req.body.tarif_per_hari);
    const kategori = req.body.kategori
      ? String(req.body.kategori).trim().slice(0, 50)
      : null;
    const deskripsi = validasiDeskripsi(req.body.deskripsi);
    const isPaket = parseBool(req.body.is_paket) ? 1 : 0;
    const isHabisPakai = parseBool(req.body.is_habis_pakai) ? 1 : 0;

    if (!isDataGambar(req.body.gambar)) {
      throw httpError(422, "Gambar utama wajib diisi.", "gambar");
    }
    const gambarTambahan = bacaGambarTambahan(req.body.gambar_tambahan) ?? [];
    if (gambarTambahan.some((g) => !isDataGambar(g))) {
      throw httpError(
        422,
        "Gambar tambahan baru harus diunggah.",
        "gambar_tambahan"
      );
    }

    conn = await pool.getConnection();
    await conn.beginTransaction();

    const [duplikat] = await conn.query(
      "SELECT item_id FROM items WHERE LOWER(item_name) = LOWER(?) LIMIT 1",
      [nama]
    );
    if (duplikat.length > 0) {
      throw httpError(409, "Nama alat sudah dipakai.", "nama");
    }

    const slug = await slugUnik(conn, nama);
    const gambar = simpanGambar(req.body.gambar, "gambar");
    fileBaru.push(gambar);
    const [hasil] = await conn.query(
      `INSERT INTO items
         (item_name, slug, category, description, unit, rental_price,
          image_url, is_package, is_consumable)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        nama,
        slug,
        kategori,
        deskripsi,
        isHabisPakai ? "buah" : "hari",
        tarif,
        gambar,
        isPaket,
        isHabisPakai,
      ]
    );
    for (const [i, g] of gambarTambahan.entries()) {
      const url = simpanGambar(g, "gambar_tambahan");
      fileBaru.push(url);
      await conn.query(
        "INSERT INTO item_images (item_id, image_url, sort_order) VALUES (?, ?, ?)",
        [hasil.insertId, url, i]
      );
    }
    // Buat baris stok nol untuk semua toko. Status lain menyusul saat ada
    // perpindahan, jadi tidak perlu enam baris per toko.
    await conn.query(
      `INSERT INTO stocks (item_id, location_id, status, qty)
       SELECT ?, location_id, 'ready', 0 FROM locations`,
      [hasil.insertId]
    );

    await conn.commit();
    res.status(201).json({ data: await ambilItemLengkap(hasil.insertId) });
  } catch (err) {
    if (conn) await conn.rollback().catch(() => {});
    fileBaru.forEach(hapusFileGambar);
    next(err);
  } finally {
    if (conn) conn.release();
  }
};

exports.updateItem = async (req, res, next) => {
  let conn;
  const fileBaru = [];
  const fileLama = [];
  try {
    const id = parseId(req.params.id, "id");
    conn = await pool.getConnection();
    await conn.beginTransaction();

    const [existingRows] = await conn.query(
      "SELECT * FROM items WHERE item_id = ? FOR UPDATE",
      [id]
    );
    if (existingRows.length === 0) throw httpError(404, "Alat tidak ditemukan.");
    const existing = existingRows[0];

    const nama =
      req.body.nama !== undefined
        ? validasiNama(req.body.nama, "Nama alat", "nama", 100)
        : existing.item_name;
    const tarif =
      req.body.tarif_per_hari !== undefined
        ? validasiTarif(req.body.tarif_per_hari)
        : existing.rental_price;
    const kategori =
      req.body.kategori !== undefined
        ? req.body.kategori
          ? String(req.body.kategori).trim().slice(0, 50)
          : null
        : existing.category;
    const deskripsi =
      req.body.deskripsi !== undefined
        ? validasiDeskripsi(req.body.deskripsi)
        : existing.description;
    const isPaket =
      req.body.is_paket !== undefined
        ? parseBool(req.body.is_paket)
          ? 1
          : 0
        : existing.is_package;
    const isHabisPakai =
      req.body.is_habis_pakai !== undefined
        ? parseBool(req.body.is_habis_pakai)
          ? 1
          : 0
        : existing.is_consumable;
    const isActive =
      req.body.is_active !== undefined
        ? parseBool(req.body.is_active)
          ? 1
          : 0
        : existing.is_active;

    // Gambar utama hanya diganti kalau dikirim data gambar baru. Path lama
    // yang dikirim ulang apa adanya dianggap tidak berubah.
    let gambar = existing.image_url;
    if (req.body.gambar !== undefined && req.body.gambar !== existing.image_url) {
      if (!isDataGambar(req.body.gambar)) {
        throw httpError(422, "Gambar utama wajib diisi.", "gambar");
      }
      gambar = simpanGambar(req.body.gambar, "gambar");
      fileBaru.push(gambar);
      if (existing.image_url) fileLama.push(existing.image_url);
    }

    // Galeri: null = tidak dikirim, berarti tidak diubah. Isi daftar boleh
    // campuran path lama dan data URL baru; urutan daftar = urutan tampil.
    const daftarGaleri = bacaGambarTambahan(req.body.gambar_tambahan);
    let galeriLama = [];
    let galeriBaru = [];
    if (daftarGaleri !== null) {
      const [rows] = await conn.query(
        "SELECT image_url FROM item_images WHERE item_id = ? ORDER BY sort_order",
        [id]
      );
      galeriLama = rows.map((r) => r.image_url);
      for (const g of daftarGaleri) {
        if (isDataGambar(g)) {
          const url = simpanGambar(g, "gambar_tambahan");
          fileBaru.push(url);
          galeriBaru.push(url);
        } else {
          if (!galeriLama.includes(g)) {
            throw httpError(
              422,
              "Gambar tambahan tidak dikenal.",
              "gambar_tambahan"
            );
          }
          galeriBaru.push(g);
        }
      }
    }

    if (nama.toLowerCase() !== existing.item_name.toLowerCase()) {
      const [duplikat] = await conn.query(
        "SELECT item_id FROM items WHERE LOWER(item_name) = LOWER(?) AND item_id <> ? LIMIT 1",
        [nama, id]
      );
      if (duplikat.length > 0) {
        throw httpError(409, "Nama alat sudah dipakai.", "nama");
      }
    }

    if (existing.is_active === 1 && isActive === 0) {
      const [dipesan] = await conn.query(
        `SELECT COALESCE(SUM(qty), 0) AS jumlah
         FROM stocks
         WHERE item_id = ? AND status IN ('tersewa', 'dialokasikan')`,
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
       SET item_name = ?, category = ?, description = ?, rental_price = ?,
           image_url = ?, is_package = ?, is_consumable = ?, is_active = ?
       WHERE item_id = ?`,
      [
        nama,
        kategori,
        deskripsi,
        tarif,
        gambar,
        isPaket,
        isHabisPakai,
        isActive,
        id,
      ]
    );

    if (daftarGaleri !== null) {
      await conn.query("DELETE FROM item_images WHERE item_id = ?", [id]);
      for (const [i, g] of galeriBaru.entries()) {
        await conn.query(
          "INSERT INTO item_images (item_id, image_url, sort_order) VALUES (?, ?, ?)",
          [id, g, i]
        );
      }
      fileLama.push(...galeriLama.filter((g) => !galeriBaru.includes(g)));
    }

    await conn.commit();
    fileLama.forEach(hapusFileGambar);
    res.json({ data: await ambilItemLengkap(id) });
  } catch (err) {
    if (conn) await conn.rollback().catch(() => {});
    fileBaru.forEach(hapusFileGambar);
    next(err);
  } finally {
    if (conn) conn.release();
  }
};

exports.deleteItem = async (req, res, next) => {
  let conn;
  try {
    const id = parseId(req.params.id, "id");
    conn = await pool.getConnection();
    await conn.beginTransaction();

    const [itemRows] = await conn.query(
      "SELECT item_name, image_url FROM items WHERE item_id = ? FOR UPDATE",
      [id]
    );
    if (itemRows.length === 0) throw httpError(404, "Alat tidak ditemukan.");
    const nama = itemRows[0].item_name;
    const [galeri] = await conn.query(
      "SELECT image_url FROM item_images WHERE item_id = ?",
      [id]
    );

    const [stok] = await conn.query(
      "SELECT COALESCE(SUM(qty), 0) AS jumlah FROM stocks WHERE item_id = ?",
      [id]
    );
    if (Number(stok[0].jumlah) > 0) {
      throw httpError(
        409,
        `Stok alat ${nama} masih ada (${stok[0].jumlah} unit). Kosongkan stok dulu sebelum menghapus.`
      );
    }
    const [detail] = await conn.query(
      "SELECT COUNT(*) AS jumlah FROM booking_details WHERE item_id = ?",
      [id]
    );
    if (Number(detail[0].jumlah) > 0) {
      throw httpError(
        409,
        `Alat ${nama} masih tercatat di detail pesanan dan tidak bisa dihapus. Nonaktifkan saja.`
      );
    }
    const [gerak] = await conn.query(
      "SELECT COUNT(*) AS jumlah FROM stock_movements WHERE item_id = ?",
      [id]
    );
    if (Number(gerak[0].jumlah) > 0) {
      throw httpError(
        409,
        `Alat ${nama} punya riwayat pergerakan stok dan tidak bisa dihapus. Nonaktifkan saja.`
      );
    }
    const [rusak] = await conn.query(
      "SELECT COUNT(*) AS jumlah FROM damaged_items WHERE item_id = ?",
      [id]
    );
    if (Number(rusak[0].jumlah) > 0) {
      throw httpError(
        409,
        `Alat ${nama} masih punya catatan barang rusak dan tidak bisa dihapus. Nonaktifkan saja.`
      );
    }

    // Baris stok nol (dibuat otomatis per toko) aman ikut dihapus.
    await conn.query("DELETE FROM stocks WHERE item_id = ?", [id]);
    await conn.query("DELETE FROM items WHERE item_id = ?", [id]);

    await conn.commit();
    // File gambar baru dihapus setelah datanya benar-benar hilang.
    hapusFileGambar(itemRows[0].image_url);
    galeri.forEach((g) => hapusFileGambar(g.image_url));
    res.json({ message: `Alat ${nama} dihapus.` });
  } catch (err) {
    if (conn) await conn.rollback().catch(() => {});
    if (err && err.errno === 1451) {
      return next(
        httpError(409, "Alat masih dipakai data lain dan tidak bisa dihapus. Nonaktifkan saja.")
      );
    }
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
      `${LOKASI_SELECT} ${where}
       ORDER BY is_active DESC, location_name ASC`
    );
    res.json({ data: rows });
  } catch (err) {
    next(err);
  }
};

exports.createLokasi = async (req, res, next) => {
  let conn;
  try {
    const nama = validasiNama(req.body.nama, "Nama toko", "nama", 80);
    const alamat = req.body.alamat
      ? String(req.body.alamat).trim().slice(0, 255)
      : null;

    conn = await pool.getConnection();
    await conn.beginTransaction();

    const [duplikat] = await conn.query(
      "SELECT location_id FROM locations WHERE LOWER(location_name) = LOWER(?) LIMIT 1",
      [nama]
    );
    if (duplikat.length > 0) {
      throw httpError(409, "Nama toko sudah dipakai.", "nama");
    }

    const [hasil] = await conn.query(
      "INSERT INTO locations (location_name, address) VALUES (?, ?)",
      [nama, alamat]
    );
    // Buat baris stok nol untuk semua alat di toko baru.
    await conn.query(
      `INSERT INTO stocks (item_id, location_id, status, qty)
       SELECT item_id, ?, 'ready', 0 FROM items`,
      [hasil.insertId]
    );

    await conn.commit();
    const [rows] = await pool.query(`${LOKASI_SELECT} WHERE location_id = ?`, [hasil.insertId]);
    res.status(201).json({ data: rows[0] });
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
      "SELECT * FROM locations WHERE location_id = ? FOR UPDATE",
      [id]
    );
    if (existingRows.length === 0) throw httpError(404, "Toko tidak ditemukan.");
    const existing = existingRows[0];

    const nama =
      req.body.nama !== undefined
        ? validasiNama(req.body.nama, "Nama toko", "nama", 80)
        : existing.location_name;
    const alamat =
      req.body.alamat !== undefined
        ? req.body.alamat
          ? String(req.body.alamat).trim().slice(0, 255)
          : null
        : existing.address;
    const isActive =
      req.body.is_active !== undefined
        ? parseBool(req.body.is_active)
          ? 1
          : 0
        : existing.is_active;

    if (nama.toLowerCase() !== existing.location_name.toLowerCase()) {
      const [duplikat] = await conn.query(
        "SELECT location_id FROM locations WHERE LOWER(location_name) = LOWER(?) AND location_id <> ? LIMIT 1",
        [nama, id]
      );
      if (duplikat.length > 0) {
        throw httpError(409, "Nama toko sudah dipakai.", "nama");
      }
    }

    if (existing.is_active === 1 && isActive === 0) {
      const [sisa] = await conn.query(
        `SELECT COALESCE(SUM(qty), 0) AS jumlah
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
      "UPDATE locations SET location_name = ?, address = ?, is_active = ? WHERE location_id = ?",
      [nama, alamat, isActive, id]
    );

    await conn.commit();
    const [rows] = await pool.query(`${LOKASI_SELECT} WHERE location_id = ?`, [id]);
    res.json({ data: rows[0] });
  } catch (err) {
    if (conn) await conn.rollback().catch(() => {});
    next(err);
  } finally {
    if (conn) conn.release();
  }
};

exports.deleteLokasi = async (req, res, next) => {
  let conn;
  try {
    const id = parseId(req.params.id, "id");
    conn = await pool.getConnection();
    await conn.beginTransaction();

    const [lokasiRows] = await conn.query(
      "SELECT location_name FROM locations WHERE location_id = ? FOR UPDATE",
      [id]
    );
    if (lokasiRows.length === 0) throw httpError(404, "Toko tidak ditemukan.");
    const nama = lokasiRows[0].location_name;

    const [stok] = await conn.query(
      "SELECT COALESCE(SUM(qty), 0) AS jumlah FROM stocks WHERE location_id = ?",
      [id]
    );
    if (Number(stok[0].jumlah) > 0) {
      throw httpError(
        409,
        `Stok di ${nama} masih ada (${stok[0].jumlah} unit). Pindahkan atau kosongkan stok dulu sebelum menghapus.`
      );
    }
    const [pesanan] = await conn.query(
      "SELECT COUNT(*) AS jumlah FROM bookings WHERE pickup_location_id = ?",
      [id]
    );
    if (Number(pesanan[0].jumlah) > 0) {
      throw httpError(
        409,
        `Toko ${nama} masih dipakai di pesanan dan tidak bisa dihapus. Nonaktifkan saja.`
      );
    }
    const [detail] = await conn.query(
      "SELECT COUNT(*) AS jumlah FROM booking_details WHERE location_id = ?",
      [id]
    );
    if (Number(detail[0].jumlah) > 0) {
      throw httpError(
        409,
        `Toko ${nama} masih tercatat di detail pesanan dan tidak bisa dihapus. Nonaktifkan saja.`
      );
    }
    const [gerak] = await conn.query(
      "SELECT COUNT(*) AS jumlah FROM stock_movements WHERE location_id = ?",
      [id]
    );
    if (Number(gerak[0].jumlah) > 0) {
      throw httpError(
        409,
        `Toko ${nama} punya riwayat pergerakan stok dan tidak bisa dihapus. Nonaktifkan saja.`
      );
    }
    const [rusak] = await conn.query(
      "SELECT COUNT(*) AS jumlah FROM damaged_items WHERE location_id = ?",
      [id]
    );
    if (Number(rusak[0].jumlah) > 0) {
      throw httpError(
        409,
        `Toko ${nama} masih punya catatan barang rusak dan tidak bisa dihapus. Nonaktifkan saja.`
      );
    }

    // Baris stok nol (dibuat otomatis per alat) aman ikut dihapus.
    await conn.query("DELETE FROM stocks WHERE location_id = ?", [id]);
    await conn.query("DELETE FROM locations WHERE location_id = ?", [id]);

    await conn.commit();
    res.json({ message: `Toko ${nama} dihapus.` });
  } catch (err) {
    if (conn) await conn.rollback().catch(() => {});
    if (err && err.errno === 1451) {
      return next(
        httpError(409, "Toko masih dipakai data lain dan tidak bisa dihapus. Nonaktifkan saja.")
      );
    }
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
    if (req.query.status === "belum") where = "WHERE d.status = 'dicuci'";
    if (req.query.status === "selesai") where = "WHERE d.status <> 'dicuci'";
    const [rows] = await pool.query(
      `${RUSAK_SELECT}
       ${where}
       ORDER BY (d.status = 'dicuci') DESC, d.created_at DESC, d.damage_id DESC`
    );
    res.json({ data: rows });
  } catch (err) {
    next(err);
  }
};

// Dipakai dialog pisah rusak (13b): satu request berisi daftar unit rusak.
// Satu unit = satu baris damaged_items dengan qty 1.
exports.createRusak = async (req, res, next) => {
  let conn;
  try {
    const itemId = parseId(req.body.item_id, "item_id");
    const locationId = parseId(req.body.location_id, "location_id");
    let units = req.body.units ?? req.body.unit;
    if (!Array.isArray(units)) {
      if (req.body.uraian !== undefined) {
        units = [{ uraian: req.body.uraian }];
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
      return { uraian: uraian.slice(0, 150) };
    });

    conn = await pool.getConnection();
    await conn.beginTransaction();

    const [itemRows] = await conn.query(
      "SELECT item_id, is_active FROM items WHERE item_id = ?",
      [itemId]
    );
    if (itemRows.length === 0) throw httpError(404, "Alat tidak ditemukan.");
    if (!itemRows[0].is_active) throw httpError(409, "Alat sudah nonaktif.");
    const [lokasiRows] = await conn.query(
      "SELECT location_id, is_active FROM locations WHERE location_id = ?",
      [locationId]
    );
    if (lokasiRows.length === 0) throw httpError(404, "Toko tidak ditemukan.");
    if (!lokasiRows[0].is_active) throw httpError(409, "Toko sudah nonaktif.");

    await conn.query(
      `INSERT INTO stocks (item_id, location_id, status, qty)
       VALUES (?, ?, 'rusak', ?)
       ON DUPLICATE KEY UPDATE qty = qty + VALUES(qty)`,
      [itemId, locationId, bersih.length]
    );

    const ids = [];
    for (const u of bersih) {
      const [hasil] = await conn.query(
        `INSERT INTO damaged_items
           (item_id, location_id, qty, description, status, reported_by)
         VALUES (?, ?, 1, ?, 'dicuci', ?)`,
        [itemId, locationId, u.uraian, req.session.user.id]
      );
      ids.push(hasil.insertId);
    }

    await conn.commit();
    const placeholders = ids.map(() => "?").join(",");
    const [rows] = await pool.query(
      `${RUSAK_SELECT} WHERE d.damage_id IN (${placeholders})
       ORDER BY d.damage_id ASC`,
      ids
    );
    res.status(201).json({ data: rows });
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
    const statusBaru = TINDAKAN_KE_STATUS[tindakan];
    if (!statusBaru) {
      throw httpError(422, "Tindakan penanganan tidak dikenal.", "tindakan");
    }

    conn = await pool.getConnection();
    await conn.beginTransaction();

    const [rows] = await conn.query(
      "SELECT * FROM damaged_items WHERE damage_id = ? FOR UPDATE",
      [id]
    );
    if (rows.length === 0) throw httpError(404, "Data barang rusak tidak ditemukan.");
    const rusak = rows[0];
    if (rusak.status !== "dicuci") {
      throw httpError(409, "Barang rusak ini sudah ditangani.");
    }

    await conn.query(
      "UPDATE damaged_items SET status = ? WHERE damage_id = ?",
      [statusBaru, id]
    );

    // Kurangi stok rusak. GREATEST mencegah angka negatif karena CHECK qty >= 0.
    await conn.query(
      `UPDATE stocks SET qty = GREATEST(qty - 1, 0)
       WHERE item_id = ? AND location_id = ? AND status = 'rusak'`,
      [rusak.item_id, rusak.location_id]
    );
    if (statusBaru === "diperbaiki") {
      await conn.query(
        `INSERT INTO stocks (item_id, location_id, status, qty)
         VALUES (?, ?, 'ready', 1)
         ON DUPLICATE KEY UPDATE qty = qty + 1`,
        [rusak.item_id, rusak.location_id]
      );
    }

    await conn.commit();
    const [hasil] = await pool.query(`${RUSAK_SELECT} WHERE d.damage_id = ?`, [id]);
    res.json({ data: hasil[0] });
  } catch (err) {
    if (conn) await conn.rollback().catch(() => {});
    next(err);
  } finally {
    if (conn) conn.release();
  }
};
