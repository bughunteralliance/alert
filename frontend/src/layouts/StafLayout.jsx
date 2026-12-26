/* Kerangka halaman staf: sidebar kiri dan area utama kanan.

   Dipakai halaman 12 (antrean cuci), 13 (antrean packing), dan 14 (laporan).
   Tanggung jawabnya:
   memeriksa sesi di server, menolak peran yang tidak berhak dengan pesan
   (bukan hanya menyembunyikan menu), dan menyediakan header, menu, serta
   tombol Keluar.

   Menu hanya berisi halaman yang benar-benar ada. Halaman yang belum dibuat
   ditandai "segera hadir" sebagai teks, bukan tautan mati (DESIGN.md 5.4). */

import { useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { keluar, sesiSaatIni } from "../api/auth";
import DialogKonfirmasiKeluar from "../components/DialogKonfirmasiKeluar";
import { labelPeran } from "../pages/peran";
import "./StafLayout.css";

export default function StafLayout({
  judul,
  peranDiizinkan,
  lencanaCuci,
  lencanaPacking,
  children,
}) {
  const navigate = useNavigate();
  const [status, setStatus] = useState("memuat"); // memuat | siap | terlarang | galat
  const [user, setUser] = useState(null);
  const [memproses, setMemproses] = useState(false);
  const [dialogKeluar, setDialogKeluar] = useState(false);
  const [galat, setGalat] = useState("");

  // Array peran dibuat ulang tiap render oleh pemanggil, jadi dependensi
  // memakai bentuk teksnya supaya pemeriksaan sesi tidak diulang terus.
  const kunciPeran = peranDiizinkan.join(",");

  useEffect(() => {
    let batal = false;

    (async () => {
      try {
        const aktif = await sesiSaatIni();
        if (batal) return;

        if (!aktif) {
          navigate("/login", { replace: true });
          return;
        }

        setUser(aktif);
        setStatus(kunciPeran.split(",").includes(aktif.role) ? "siap" : "terlarang");
      } catch {
        if (!batal) setStatus("galat");
      }
    })();

    return () => {
      batal = true;
    };
  }, [navigate, kunciPeran]);

  function bukaDialogKeluar() {
    setGalat("");
    setDialogKeluar(true);
  }

  function batalKeluar() {
    if (memproses) return;
    setDialogKeluar(false);
    setGalat("");
  }

  async function onKonfirmasiKeluar() {
    setGalat("");
    setMemproses(true);

    try {
      await keluar();
      navigate("/login", { replace: true });
    } catch {
      setGalat("Gagal keluar. Coba lagi.");
      setMemproses(false);
    }
  }

  const peran = user?.role;

  return (
    <div className="staf-halaman">
      <aside className="staf-sisi">
        <div className="staf-merek">
          <span className="staf-logo" aria-hidden="true">
            AL
          </span>
          <b>ALERT</b>
        </div>

        <nav className="staf-menu" aria-label="Menu staf">
          <div className="staf-grup">
            <p className="staf-grup-judul">Tugas saya</p>
            <ul>
              {peran === "staff" || peran === "admin" ? (
                <li>
                  <NavLink to="/dashboard" className="staf-menu-item">
                    <span>Dashboard</span>
                  </NavLink>
                </li>
              ) : null}

              {peran === "staff" || peran === "admin" ? (
                <li>
                  <NavLink to="/cuci" className="staf-menu-item">
                    <span>Antrean cuci</span>
                    {lencanaCuci !== null && lencanaCuci !== undefined ? (
                      <span className="staf-lencana" data-angka>
                        {lencanaCuci}
                      </span>
                    ) : null}
                  </NavLink>
                </li>
              ) : null}

              {peran === "staff" || peran === "admin" ? (
                <li>
                  <NavLink to="/packing" className="staf-menu-item">
                    <span>Antrean packing</span>
                    {lencanaPacking !== null && lencanaPacking !== undefined ? (
                      <span className="staf-lencana" data-angka>
                        {lencanaPacking}
                      </span>
                    ) : null}
                  </NavLink>
                </li>
              ) : null}

              {peran === "pemilik" || peran === "admin" ? (
                <li>
                  <NavLink to="/laporan" className="staf-menu-item">
                    <span>Laporan</span>
                  </NavLink>
                </li>
              ) : null}

              {peran && !["staff", "pemilik", "admin"].includes(peran) ? (
                <li>
                  <span className="staf-menu-item staf-segera" aria-disabled="true">
                    <span>Antrean</span>
                    <small>segera hadir</small>
                  </span>
                </li>
              ) : null}
            </ul>
          </div>

          <div className="staf-grup">
            <p className="staf-grup-judul">Lain</p>
            <ul>
              <li>
                {/* Halaman 16 milik modul persediaan, belum ada rutenya. */}
                <span className="staf-menu-item staf-segera" aria-disabled="true">
                  <span>Barang rusak</span>
                  <small>segera hadir</small>
                </span>
              </li>
            </ul>
          </div>
        </nav>

        <div className="staf-kaki">
          <button
            type="button"
            className="staf-keluar"
            onClick={bukaDialogKeluar}
            disabled={memproses || !user}
          >
            {memproses ? "Keluar..." : "Keluar"}
          </button>
        </div>
      </aside>

      <div className="staf-utama">
        <header className="staf-atas">
          <h1 className="staf-judul">{judul}</h1>

          {user ? (
            <div className="staf-akun">
              <span className="staf-pill">{labelPeran(user.role)}</span>
              <span className="staf-nama">{user.fullName}</span>
            </div>
          ) : null}
        </header>

        <div className="staf-konten">
          {status === "memuat" ? (
            <p className="staf-info" aria-busy="true">
              Memeriksa sesi...
            </p>
          ) : null}

          {status === "galat" ? (
            <p className="staf-galat" role="alert">
              Gagal memeriksa sesi. Muat ulang halaman.
            </p>
          ) : null}

          {status === "terlarang" ? (
            <div className="staf-terlarang">
              <p className="staf-galat" role="alert">
                Halaman ini hanya untuk{" "}
                {peranDiizinkan.map((p) => labelPeran(p)).join(" atau ")}. Kamu
                masuk sebagai {labelPeran(user?.role)}.
              </p>
              <Link to="/" className="staf-tautan">
                Kembali ke katalog
              </Link>
            </div>
          ) : null}

          {status === "siap" ? children : null}
        </div>
      </div>

      {dialogKeluar ? (
        <DialogKonfirmasiKeluar
          memproses={memproses}
          galat={galat}
          onBatal={batalKeluar}
          onKonfirmasi={onKonfirmasiKeluar}
        />
      ) : null}
    </div>
  );
}
