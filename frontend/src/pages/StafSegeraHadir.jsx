/* Halaman placeholder untuk rute tujuan setelah login per peran
   (/admin/pesanan, /admin/stok, /cuci, /packing, /laporan).

   Rute aslinya belum dibuat sesuai urutan modul. Halaman ini tetap
   memeriksa sesi di server: tanpa sesi diarahkan ke /login, dan bila ada
   sesi menampilkan nama, peran, serta tombol Keluar supaya alur login
   bisa diuji dari ujung ke ujung. */

import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { keluar, sesiSaatIni } from "../api/auth";
import { labelPeran } from "./peran";
import "./Login.css";

export default function StafSegeraHadir() {
  const location = useLocation();
  const navigate = useNavigate();
  const [status, setStatus] = useState("memuat"); // memuat | siap | galat
  const [user, setUser] = useState(null);
  const [memproses, setMemproses] = useState(false);
  const [galat, setGalat] = useState("");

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
        setStatus("siap");
      } catch {
        if (!batal) setStatus("galat");
      }
    })();

    return () => {
      batal = true;
    };
  }, [navigate]);

  async function onKeluar() {
    setGalat("");
    setMemproses(true);

    try {
      await keluar();
      navigate("/login", { replace: true });
    } catch (err) {
      setGalat(err.message || "Gagal keluar. Coba lagi.");
      setMemproses(false);
    }
  }

  return (
    <main className="login-halaman">
      <div className="login-kotak">
        <div className="login-merek">
          <b>ALERT</b>
          <span>Sistem sewa alat outdoor</span>
        </div>

        {status === "memuat" ? (
          <p className="login-status" aria-busy="true">
            Memeriksa sesi...
          </p>
        ) : null}

        {status === "galat" ? (
          <p className="login-galat" role="alert">
            Gagal memeriksa sesi. Muat ulang halaman.
          </p>
        ) : null}

        {status === "siap" && user ? (
          <>
            <h1>Halaman segera hadir</h1>
            <p className="login-info">
              Kamu masuk sebagai <strong>{user.fullName}</strong> (
              {labelPeran(user.role)}).
            </p>
            <p className="login-info">
              Halaman <code>{location.pathname}</code> belum dibuat.
            </p>

            {galat ? (
              <p className="login-galat" role="alert">
                {galat}
              </p>
            ) : null}

            <button
              type="button"
              className="login-tombol"
              onClick={onKeluar}
              disabled={memproses}
            >
              {memproses ? "Keluar..." : "Keluar"}
            </button>

            <Link to="/" className="login-kembali">
              Ke katalog
            </Link>
          </>
        ) : null}
      </div>
    </main>
  );
}
