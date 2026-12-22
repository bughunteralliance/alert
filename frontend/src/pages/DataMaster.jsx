import { useCallback, useEffect, useRef, useState } from "react";
import StaffLayout from "../layouts/StaffLayout";
import { api, formatRupiah, kirim } from "../api/persediaan";
import "./Persediaan.css";

function StatusAktif({ aktif }) {
  return (
    <span className="status-teks">
      <span
        className={`dot ${aktif ? "dot-ready" : "dot-off"}`}
        aria-hidden="true"
      />
      {aktif ? "Aktif" : "Nonaktif"}
    </span>
  );
}

function FormError({ id, pesan }) {
  if (!pesan) return null;
  return (
    <p id={id} className="field-error" role="alert">
      {pesan}
    </p>
  );
}

const MAX_GAMBAR_TAMBAHAN = 4;

// File gambar dikecilkan dulu di browser supaya payload dan penyimpanan
// tidak membengkak. Hasilnya data URL JPEG yang dikirim ke backend.
function fileKeDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("File harus berupa gambar."));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Gambar tidak valid."));
      img.onload = () => {
        const skala = Math.min(1, 1000 / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * skala));
        canvas.height = Math.max(1, Math.round(img.height * skala));
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.8));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export default function DataMaster() {
  const [tab, setTab] = useState("alat");
  const [items, setItems] = useState([]);
  const [lokasi, setLokasi] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pesan, setPesan] = useState("");
  const [aksiErr, setAksiErr] = useState("");
  const [prosesId, setProsesId] = useState(null);

  const dialogRef = useRef(null);
  const [mode, setMode] = useState(null); // { jenis: 'alat' | 'toko', id: number | null }
  const [form, setForm] = useState({});
  const [fieldErrors, setFieldErrors] = useState({});
  const [formErr, setFormErr] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);

  const dialogHapusRef = useRef(null);
  const [hapusTarget, setHapusTarget] = useState(null); // { jenis, id, nama }
  const [hapusErr, setHapusErr] = useState("");
  const [menghapus, setMenghapus] = useState(false);

  const muat = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [dataItems, dataLokasi] = await Promise.all([
        api("/items"),
        api("/locations"),
      ]);
      setItems(dataItems);
      setLokasi(dataLokasi);
    } catch (err) {
      setError(err.message || "Gagal memuat data master. Coba lagi.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Memuat data dari server saat halaman dibuka memang menyinkronkan dengan
    // sistem luar. muat() async, jadi pembaruan state terjadi setelah await.
    // eslint-disable-next-line react/set-state-in-effect
    muat();
  }, [muat]);

  useEffect(() => {
    if (mode) {
      dialogRef.current?.showModal();
    }
  }, [mode]);

  useEffect(() => {
    if (hapusTarget) {
      dialogHapusRef.current?.showModal();
    }
  }, [hapusTarget]);

  function bukaForm(jenis, row = null) {
    setFieldErrors({});
    setFormErr("");
    if (jenis === "alat") {
      setForm(
        row
          ? {
              nama: row.nama || "",
              kategori: row.kategori || "",
              deskripsi: row.deskripsi || "",
              tarif_per_hari: String(row.tarif_per_hari ?? ""),
              gambar: row.gambar || "",
              gambar_tambahan: row.gambar_tambahan || [],
              is_paket: Boolean(Number(row.is_paket)),
              is_habis_pakai: Boolean(Number(row.is_habis_pakai)),
            }
          : {
              nama: "",
              kategori: "",
              deskripsi: "",
              tarif_per_hari: "",
              gambar: "",
              gambar_tambahan: [],
              is_paket: false,
              is_habis_pakai: false,
            }
      );
    } else {
      setForm(
        row
          ? {
              nama: row.nama || "",
              alamat: row.alamat || "",
            }
          : { nama: "", alamat: "" }
      );
    }
    setMode({ jenis, id: row?.id ?? null });
  }

  function tutupForm() {
    dialogRef.current?.close();
  }

  async function pilihGambarUtama(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const dataUrl = await fileKeDataUrl(file);
      setForm((f) => ({ ...f, gambar: dataUrl }));
      setFieldErrors((fe) => ({ ...fe, gambar: undefined }));
    } catch (err) {
      setFieldErrors((fe) => ({ ...fe, gambar: err.message }));
    }
  }

  async function tambahGambarTambahan(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const dataUrl = await fileKeDataUrl(file);
      setForm((f) => {
        const sekarang = f.gambar_tambahan ?? [];
        if (sekarang.length >= MAX_GAMBAR_TAMBAHAN) return f;
        return { ...f, gambar_tambahan: [...sekarang, dataUrl] };
      });
      setFieldErrors((fe) => ({ ...fe, gambar_tambahan: undefined }));
    } catch (err) {
      setFieldErrors((fe) => ({ ...fe, gambar_tambahan: err.message }));
    }
  }

  function hapusGambarTambahan(index) {
    setForm((f) => ({
      ...f,
      gambar_tambahan: (f.gambar_tambahan ?? []).filter((_, i) => i !== index),
    }));
  }

  async function simpan(e) {
    e.preventDefault();
    setFieldErrors({});
    setFormErr("");
    const errors = {};

    const nama = String(form.nama ?? "").trim();
    if (!nama) {
      errors.nama =
        mode.jenis === "alat" ? "Nama alat wajib diisi." : "Nama toko wajib diisi.";
    }

    if (mode.jenis === "alat") {
      if (!form.gambar) {
        errors.gambar = "Gambar utama wajib diisi (1 gambar).";
      }
      if (form.tarif_per_hari === "" || form.tarif_per_hari === null) {
        errors.tarif_per_hari = "Tarif sewa wajib diisi.";
      } else {
        const tarif = Number(form.tarif_per_hari);
        if (!Number.isInteger(tarif) || tarif < 0) {
          errors.tarif_per_hari =
            "Tarif sewa harus angka bulat 0 atau lebih.";
        }
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setMenyimpan(true);
    try {
      if (mode.jenis === "alat") {
        const payload = {
          nama,
          kategori: form.kategori.trim(),
          deskripsi: form.deskripsi.trim(),
          gambar: form.gambar,
          gambar_tambahan: form.gambar_tambahan ?? [],
          tarif_per_hari: Number(form.tarif_per_hari),
          is_paket: form.is_paket ? 1 : 0,
          is_habis_pakai: form.is_habis_pakai ? 1 : 0,
        };
        if (mode.id) {
          await kirim(`/items/${mode.id}`, "PATCH", payload);
        } else {
          await kirim("/items", "POST", payload);
        }
        setPesan(
          mode.id
            ? `Data alat ${nama} diperbarui.`
            : `Alat ${nama} ditambahkan.`
        );
      } else {
        const payload = {
          nama,
          alamat: form.alamat.trim(),
        };
        if (mode.id) {
          await kirim(`/locations/${mode.id}`, "PATCH", payload);
        } else {
          await kirim("/locations", "POST", payload);
        }
        setPesan(
          mode.id
            ? `Data toko ${nama} diperbarui.`
            : `Toko ${nama} ditambahkan.`
        );
      }
      tutupForm();
      await muat();
    } catch (err) {
      if (err.field && !err.field.includes(".")) {
        setFieldErrors({ [err.field]: err.message });
      } else {
        setFormErr(err.message || "Gagal menyimpan data. Coba lagi.");
      }
    } finally {
      setMenyimpan(false);
    }
  }

  async function ubahAktif(jenis, row) {
    setAksiErr("");
    setPesan("");
    setProsesId(`${jenis}-${row.id}`);
    try {
      const path = jenis === "alat" ? `/items/${row.id}` : `/locations/${row.id}`;
      const baru = Number(row.is_active) ? 0 : 1;
      await kirim(path, "PATCH", { is_active: baru });
      await muat();
      setPesan(
        `${jenis === "alat" ? "Alat" : "Toko"} ${row.nama} ${
          baru ? "diaktifkan" : "dinonaktifkan"
        }.`
      );
    } catch (err) {
      setAksiErr(err.message || "Gagal mengubah status. Coba lagi.");
    } finally {
      setProsesId(null);
    }
  }

  function bukaHapus(jenis, row) {
    setAksiErr("");
    setPesan("");
    setHapusErr("");
    setHapusTarget({ jenis, id: row.id, nama: row.nama });
  }

  function tutupHapus() {
    dialogHapusRef.current?.close();
  }

  async function konfirmasiHapus(e) {
    e.preventDefault();
    if (!hapusTarget) return;
    const { jenis, id, nama } = hapusTarget;
    setHapusErr("");
    setMenghapus(true);
    setProsesId(`${jenis}-${id}`);
    try {
      const path = jenis === "alat" ? `/items/${id}` : `/locations/${id}`;
      await api(path, { method: "DELETE" });
      tutupHapus();
      await muat();
      setPesan(`${jenis === "alat" ? "Alat" : "Toko"} ${nama} dihapus.`);
    } catch (err) {
      setHapusErr(err.message || "Gagal menghapus data. Coba lagi.");
    } finally {
      setMenghapus(false);
      setProsesId(null);
    }
  }

  function fieldClass(nama) {
    return fieldErrors[nama] ? "input-salah" : undefined;
  }

  return (
    <StaffLayout judul="Data master">
      <div className="hal-head">
        <p className="hal-desc">
          Kelola daftar alat dan toko. Data yang dinonaktifkan tetap tersimpan;
          hapus permanen hanya untuk data yang tidak dipakai lagi.
        </p>
      </div>

      {pesan && (
        <div className="note note-ok" role="status">
          <span className="dot dot-ready" aria-hidden="true" />
          <span>{pesan}</span>
        </div>
      )}

      {aksiErr && (
        <div className="note note-warn" role="alert">
          <span className="dot dot-rusak" aria-hidden="true" />
          <span>{aksiErr}</span>
        </div>
      )}

      <div className="toolbar toolbar-sebar">
        <div className="tab-row" role="tablist" aria-label="Jenis data master">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "alat"}
            className={`chip${tab === "alat" ? " chip-aktif" : ""}`}
            onClick={() => setTab("alat")}
          >
            Alat ({items.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "toko"}
            className={`chip${tab === "toko" ? " chip-aktif" : ""}`}
            onClick={() => setTab("toko")}
          >
            Toko ({lokasi.length})
          </button>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => bukaForm(tab)}
        >
          {tab === "alat" ? "Tambah alat" : "Tambah toko"}
        </button>
      </div>

      {error ? (
        <div className="state-box" role="alert">
          <p>{error}</p>
          <button type="button" className="btn btn-ghost" onClick={muat}>
            Ulangi
          </button>
        </div>
      ) : loading ? (
        <div className="skeleton-table" aria-busy="true" aria-label="Memuat data master">
          {[0, 1, 2, 3].map((i) => (
            <div className="sk-row" key={i}>
              <span className="sk sk-lg" />
              <span className="sk sk-sm" />
              <span className="sk sk-sm" />
            </div>
          ))}
        </div>
      ) : tab === "alat" ? (
        items.length === 0 ? (
          <div className="state-box">
            <p>Belum ada alat. Tambahkan alat pertama lewat tombol Tambah alat.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="tabel">
              <thead>
                <tr>
                  <th scope="col">Nama alat</th>
                  <th scope="col">Kategori</th>
                  <th scope="col">Deskripsi</th>
                  <th scope="col" className="num">Tarif per hari</th>
                  <th scope="col">Status</th>
                  <th scope="col">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {items.map((row) => (
                  <tr key={row.id} className={Number(row.is_active) ? "" : "baris-nonaktif"}>
                    <th scope="row" className="sel-alat">
                      <span className="alat-nama">
                        {row.gambar ? (
                          <img className="alat-mini" src={row.gambar} alt="" />
                        ) : null}
                        <span>{row.nama}</span>
                      </span>
                      <span className="tag-row">
                        {Number(row.is_paket) ? <span className="tag">Paket</span> : null}
                        {Number(row.is_habis_pakai) ? (
                          <span className="tag">Habis pakai</span>
                        ) : null}
                      </span>
                    </th>
                    <td>{row.kategori || "-"}</td>
                    <td className="sel-spek">{row.deskripsi || "[deskripsi dari klien]"}</td>
                    <td className="num">{formatRupiah(row.tarif_per_hari)}</td>
                    <td>
                      <StatusAktif aktif={Number(row.is_active) === 1} />
                    </td>
                    <td>
                      <div className="aksi-sel">
                        <button
                          type="button"
                          className="btn btn-ghost btn-kecil"
                          onClick={() => bukaForm("alat", row)}
                        >
                          Ubah
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-kecil"
                          onClick={() => ubahAktif("alat", row)}
                          disabled={prosesId === `alat-${row.id}`}
                        >
                          {Number(row.is_active) ? "Nonaktifkan" : "Aktifkan"}
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-kecil btn-hapus"
                          onClick={() => bukaHapus("alat", row)}
                          disabled={prosesId === `alat-${row.id}`}
                        >
                          Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : lokasi.length === 0 ? (
        <div className="state-box">
          <p>Belum ada toko. Tambahkan toko pertama lewat tombol Tambah toko.</p>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="tabel">
            <thead>
              <tr>
                <th scope="col">Nama toko</th>
                <th scope="col">Alamat</th>
                <th scope="col">Status</th>
                <th scope="col">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {lokasi.map((row) => (
                <tr key={row.id} className={Number(row.is_active) ? "" : "baris-nonaktif"}>
                  <th scope="row" className="sel-alat">
                    {row.nama}
                  </th>
                  <td>{row.alamat || "[alamat toko belum diisi]"}</td>
                  <td>
                    <StatusAktif aktif={Number(row.is_active) === 1} />
                  </td>
                  <td>
                    <div className="aksi-sel">
                      <button
                        type="button"
                        className="btn btn-ghost btn-kecil"
                        onClick={() => bukaForm("toko", row)}
                      >
                        Ubah
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-kecil"
                        onClick={() => ubahAktif("toko", row)}
                        disabled={prosesId === `toko-${row.id}`}
                      >
                        {Number(row.is_active) ? "Nonaktifkan" : "Aktifkan"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-kecil btn-hapus"
                        onClick={() => bukaHapus("toko", row)}
                        disabled={prosesId === `toko-${row.id}`}
                      >
                        Hapus
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {mode && (
        <dialog
          ref={dialogRef}
          className="dialog"
          aria-labelledby="judul-form"
          onClose={() => {
            setMode(null);
            setFieldErrors({});
            setFormErr("");
          }}
        >
          <form className="dialog-isi" onSubmit={simpan} noValidate>
            <h2 id="judul-form">
              {mode.id ? "Ubah" : "Tambah"} {mode.jenis === "alat" ? "alat" : "toko"}
            </h2>

            <div className="field">
              <label htmlFor="f-nama">
                {mode.jenis === "alat" ? "Nama alat" : "Nama toko"}
              </label>
              <input
                id="f-nama"
                value={form.nama ?? ""}
                onChange={(e) => setForm((f) => ({ ...f, nama: e.target.value }))}
                className={fieldClass("nama")}
                aria-invalid={fieldErrors.nama ? "true" : undefined}
                aria-describedby={fieldErrors.nama ? "err-nama" : undefined}
                autoComplete="off"
              />
              <FormError id="err-nama" pesan={fieldErrors.nama} />
            </div>

            {mode.jenis === "alat" ? (
              <>
                <div className="field-grid">
                  <div className="field">
                    <label htmlFor="f-kategori">Kategori</label>
                    <input
                      id="f-kategori"
                      value={form.kategori ?? ""}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, kategori: e.target.value }))
                      }
                      placeholder="mis. Shelter"
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="f-tarif">Tarif per hari (Rp)</label>
                    <input
                      id="f-tarif"
                      type="number"
                      min="0"
                      step="1"
                      inputMode="numeric"
                      value={form.tarif_per_hari ?? ""}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, tarif_per_hari: e.target.value }))
                      }
                      className={fieldClass("tarif_per_hari")}
                      aria-invalid={fieldErrors.tarif_per_hari ? "true" : undefined}
                      aria-describedby={
                        fieldErrors.tarif_per_hari ? "err-tarif" : undefined
                      }
                    />
                    <FormError id="err-tarif" pesan={fieldErrors.tarif_per_hari} />
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="f-gambar">Gambar utama (wajib 1)</label>
                  {form.gambar ? (
                    <div className="gambar-utama">
                      <img src={form.gambar} alt="Pratinjau gambar utama" />
                      <button
                        type="button"
                        className="btn btn-ghost btn-kecil btn-hapus"
                        onClick={() => setForm((f) => ({ ...f, gambar: "" }))}
                      >
                        Hapus gambar
                      </button>
                    </div>
                  ) : (
                    <p className="field-hint">Belum ada gambar utama.</p>
                  )}
                  <input
                    id="f-gambar"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={pilihGambarUtama}
                  />
                  <FormError id="err-gambar" pesan={fieldErrors.gambar} />
                </div>

                <div className="field">
                  <label htmlFor="f-gambar-tambahan">
                    Gambar tambahan (maks. {MAX_GAMBAR_TAMBAHAN})
                  </label>
                  {(form.gambar_tambahan ?? []).length > 0 ? (
                    <div className="gambar-grid">
                      {(form.gambar_tambahan ?? []).map((g, i) => (
                        <div className="gambar-slot" key={`${i}-${g.slice(-24)}`}>
                          <img src={g} alt={`Gambar tambahan ${i + 1}`} />
                          <button
                            type="button"
                            className="btn btn-ghost btn-kecil btn-hapus"
                            onClick={() => hapusGambarTambahan(i)}
                          >
                            Hapus
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : null}
                  {(form.gambar_tambahan ?? []).length <
                  MAX_GAMBAR_TAMBAHAN ? (
                    <input
                      id="f-gambar-tambahan"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={tambahGambarTambahan}
                    />
                  ) : (
                    <p className="field-hint">
                      Batas {MAX_GAMBAR_TAMBAHAN} gambar tambahan tercapai.
                    </p>
                  )}
                  <FormError
                    id="err-gambar-tambahan"
                    pesan={fieldErrors.gambar_tambahan}
                  />
                </div>

                <div className="field">
                  <label htmlFor="f-deskripsi">Deskripsi</label>
                  <textarea
                    id="f-deskripsi"
                    rows={3}
                    maxLength={500}
                    value={form.deskripsi ?? ""}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, deskripsi: e.target.value }))
                    }
                    placeholder="[deskripsi dari klien]"
                  />
                </div>

                <div className="check-row">
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={Boolean(form.is_paket)}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, is_paket: e.target.checked }))
                      }
                    />
                    <span>Paket (tidak disewakan terpisah)</span>
                  </label>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={Boolean(form.is_habis_pakai)}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          is_habis_pakai: e.target.checked,
                        }))
                      }
                    />
                    <span>Habis pakai (tidak kembali ke gudang)</span>
                  </label>
                </div>
              </>
            ) : (
              <>
                <div className="field">
                  <label htmlFor="f-alamat">Alamat</label>
                  <input
                    id="f-alamat"
                    value={form.alamat ?? ""}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, alamat: e.target.value }))
                    }
                    placeholder="[alamat toko]"
                  />
                </div>
              </>
            )}

            {formErr && (
              <p className="form-error" role="alert">
                {formErr}
              </p>
            )}

            <div className="dialog-aksi">
              <button type="button" className="btn btn-ghost" onClick={tutupForm}>
                Batal
              </button>
              <button type="submit" className="btn btn-primary" disabled={menyimpan}>
                {menyimpan ? "Menyimpan..." : mode.id ? "Simpan perubahan" : "Simpan"}
              </button>
            </div>
          </form>
        </dialog>
      )}

      {hapusTarget && (
        <dialog
          ref={dialogHapusRef}
          className="dialog"
          aria-labelledby="judul-hapus"
          onClose={() => {
            setHapusTarget(null);
            setHapusErr("");
          }}
        >
          <form className="dialog-isi" onSubmit={konfirmasiHapus} noValidate>
            <h2 id="judul-hapus">
              Hapus {hapusTarget.jenis === "alat" ? "alat" : "toko"}?
            </h2>
            <p className="dialog-sub">
              {hapusTarget.nama} akan dihapus permanen dan tidak bisa
              dikembalikan. Data yang masih punya stok atau dipakai pesanan
              akan ditolak.
            </p>

            {hapusErr && (
              <p className="form-error" role="alert">
                {hapusErr}
              </p>
            )}

            <div className="dialog-aksi">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={tutupHapus}
                disabled={menghapus}
              >
                Batal
              </button>
              <button type="submit" className="btn btn-hapus" disabled={menghapus}>
                {menghapus ? "Menghapus..." : "Hapus permanen"}
              </button>
            </div>
          </form>
        </dialog>
      )}
    </StaffLayout>
  );
}
