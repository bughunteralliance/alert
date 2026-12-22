/* Dialog 13b: pisahkan unit rusak dari satu baris antrean packing.

   Memakai <dialog> native supaya Escape, fokus, dan latar redup ditangani
   browser (DESIGN.md 6). Validasi berjalan di layar: tombol catat baru
   lengkap saat jumlah unit lebih dari 0 dan setiap unit punya uraian serta
   tingkat kerusakan.

   Tombol catat sengaja nonaktif: menulis ke damaged_items butuh service
   milik modul persediaan, dan schema belum punya kolom tingkat kerusakan.
   Tombol mati tanpa tujuan dilarang DESIGN.md 12, jadi diberi label
   "segera hadir". */

import { useEffect, useRef, useState } from "react";
import "./DialogPisahRusak.css";

const TINGKAT = [
  { nilai: "ringan", label: "Ringan" },
  { nilai: "berat", label: "Berat" },
];

const unitKosong = () => ({ uraian: "", tingkat: "" });

export default function DialogPisahRusak({ baris, onTutup }) {
  const ref = useRef(null);
  const [jumlah, setJumlah] = useState(1);
  const [unit, setUnit] = useState([unitKosong()]);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const maks = baris.qty;
  const sisa = maks - jumlah;
  const lengkap =
    jumlah > 0 &&
    unit.every((u) => u.uraian.trim() !== "" && u.tingkat !== "");

  // Jumlah dan daftar kartu harus selalu sama panjang. Kartu yang masih
  // tersisa mempertahankan isian supaya menaikkan lalu menurunkan jumlah
  // tidak menghapus uraian yang sudah diketik.
  function ubahJumlah(nilai) {
    const baru = Math.max(0, Math.min(maks, nilai));
    setJumlah(baru);
    setUnit((lama) => {
      const salinan = lama.slice(0, baru);
      while (salinan.length < baru) salinan.push(unitKosong());
      return salinan;
    });
  }

  function ubahUnit(index, bagian) {
    setUnit((lama) =>
      lama.map((u, i) => (i === index ? { ...u, ...bagian } : u))
    );
  }

  function tutup() {
    ref.current?.close();
  }

  return (
    <dialog
      ref={ref}
      className="dpr"
      aria-labelledby="dpr-judul"
      onClose={onTutup}
    >
      <header className="dpr-kepala">
        <h2 id="dpr-judul">Pisahkan unit rusak</h2>
        <p className="dpr-meta" data-angka>
          {baris.kode} · {baris.nama} ×{baris.qty}
        </p>
      </header>

      <div className="dpr-isi">
        <div className="dpr-jumlah">
          <span className="dpr-jumlah-label">Jumlah unit rusak</span>
          <div className="dpr-stepper">
            <button
              type="button"
              className="dpr-step"
              onClick={() => ubahJumlah(jumlah - 1)}
              disabled={jumlah <= 0}
              aria-label="Kurangi satu unit"
            >
              -
            </button>
            <b className="dpr-angka" data-angka aria-live="polite">
              {jumlah}
            </b>
            <button
              type="button"
              className="dpr-step"
              onClick={() => ubahJumlah(jumlah + 1)}
              disabled={jumlah >= maks}
              aria-label="Tambah satu unit"
            >
              +
            </button>
          </div>
          <span className="dpr-sisa" data-angka>
            dari {maks} unit di baris ini
          </span>
        </div>

        <ul className="dpr-daftar">
          {unit.map((u, i) => {
            const idUraian = `dpr-uraian-${i}`;
            return (
              <li key={i} className="dpr-kartu">
                <p className="dpr-unit-label" data-angka>
                  Unit {i + 1}
                </p>

                <label htmlFor={idUraian} className="sr-only">
                  Uraian kerusakan unit {i + 1}
                </label>
                <input
                  id={idUraian}
                  type="text"
                  className="dpr-input"
                  placeholder={
                    i === 0
                      ? "Mis. flysheet sobek di jahitan"
                      : "Mis. satu pasak hilang"
                  }
                  value={u.uraian}
                  onChange={(e) => ubahUnit(i, { uraian: e.target.value })}
                />

                <div
                  className="dpr-tingkat"
                  role="group"
                  aria-label={`Tingkat kerusakan unit ${i + 1}`}
                >
                  {TINGKAT.map((t) => (
                    <button
                      key={t.nilai}
                      type="button"
                      className="dpr-tingkat-tombol"
                      aria-pressed={u.tingkat === t.nilai}
                      onClick={() => ubahUnit(i, { tingkat: t.nilai })}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>

        <button
          type="button"
          className="dpr-tambah"
          onClick={() => ubahJumlah(jumlah + 1)}
          disabled={sisa <= 0}
        >
          + Tambah unit (sisa {sisa})
        </button>

        <div className="dpr-banner">
          <p>
            Tiap unit dicatat sebagai baris terpisah di halaman 16, karena dua
            unit bisa rusak dengan sebab berbeda.{" "}
            {sisa > 0
              ? `Sisa ${sisa} unit tetap di antrean dan boleh lanjut jadi ready.`
              : "Semua unit di baris ini dicatat rusak."}
          </p>
        </div>
      </div>

      <footer className="dpr-kaki">
        <p className="dpr-bantuan">
          {lengkap
            ? "Semua unit sudah lengkap. Pencatatan ke database belum tersedia."
            : "Uraian dan tingkat kerusakan wajib diisi untuk setiap unit."}
        </p>
        <div className="dpr-aksi">
          <button type="button" className="dpr-batal" onClick={tutup}>
            Batal
          </button>
          <button type="button" className="dpr-catat" disabled>
            Catat {jumlah} unit rusak (segera hadir)
          </button>
        </div>
      </footer>
    </dialog>
  );
}
