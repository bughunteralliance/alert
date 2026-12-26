/* Dialog konfirmasi sebelum keluar dari akun staf.

   Memakai <dialog> native supaya fokus terkunci, Escape, dan pengembalian
   fokus ke tombol pemicu ditangani browser (DESIGN.md 6 dan 11). Fokus awal
   sengaja di Batal supaya Enter yang tidak sengaja tidak langsung logout. */

import { useEffect, useId, useRef } from "react";
import "./DialogKonfirmasiKeluar.css";

export default function DialogKonfirmasiKeluar({
  memproses = false,
  galat = "",
  onBatal,
  onKonfirmasi,
}) {
  const ref = useRef(null);
  const idJudul = useId();
  const idKeterangan = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  function tanganiEscape(e) {
    // Permintaan logout tidak boleh diputus di tengah jalan.
    if (memproses) e.preventDefault();
  }

  function batal() {
    if (!memproses) ref.current?.close();
  }

  return (
    <dialog
      ref={ref}
      className="dkk"
      aria-labelledby={idJudul}
      aria-describedby={idKeterangan}
      onCancel={tanganiEscape}
      onClose={onBatal}
    >
      <div className="dkk-isi">
        <h2 id={idJudul}>Keluar dari akun?</h2>
        <p id={idKeterangan} className="dkk-keterangan">
          Kamu akan keluar dari akun ini. Kamu perlu masuk lagi untuk membuka
          halaman staf.
        </p>

        {galat ? (
          <p className="dkk-galat" role="alert">
            {galat}
          </p>
        ) : null}

        <div className="dkk-aksi">
          <button
            type="button"
            className="dkk-batal"
            onClick={batal}
            disabled={memproses}
            autoFocus
          >
            Batal
          </button>
          <button
            type="button"
            className="dkk-konfirmasi"
            onClick={onKonfirmasi}
            disabled={memproses}
            aria-busy={memproses ? "true" : undefined}
          >
            {memproses ? "Keluar..." : "Keluar"}
          </button>
        </div>
      </div>
    </dialog>
  );
}
