/* Halaman 06 Login staf.

   Kerangka mandiri (tanpa header publik), dua input, dan satu pesan galat
   umum dari server. Tidak ada penguncian akun: salah password cukup
   menampilkan "Username atau password salah" (DESIGN.md bagian 7).

   Saat sesi masih aktif, halaman menampilkan status login dan tombol
   Keluar, bukan form kosong. */

import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { keluar, masuk, sesiSaatIni } from "../api/auth";
import DialogKonfirmasiKeluar from "../components/DialogKonfirmasiKeluar";
import { labelPeran } from "./peran";
import "./Login.css";

export default function Login() {
  const navigate = useNavigate();
  const [memeriksa, setMemeriksa] = useState(true);
  const [user, setUser] = useState(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [memproses, setMemproses] = useState(false);
  const [dialogKeluar, setDialogKeluar] = useState(false);
  const [galat, setGalat] = useState("");

  useEffect(() => {
    let batal = false;

    (async () => {
      try {
        const aktif = await sesiSaatIni();
        if (!batal) setUser(aktif);
      } catch {
        if (!batal) setUser(null);
      } finally {
        if (!batal) setMemeriksa(false);
      }
    })();

    return () => {
      batal = true;
    };
  }, []);

  async function kirimForm(e) {
    e.preventDefault();
    setGalat("");
    setMemproses(true);

    try {
      const hasil = await masuk({ username, password });
      navigate(hasil?.redirect || "/", { replace: true });
    } catch (err) {
      // Nilai input sengaja tidak dihapus supaya bisa diperbaiki.
      setGalat(err.message || "Gagal login. Coba lagi.");
      setMemproses(false);
    }
  }

  function bukaDialogKeluar() {
    setGalat("");
    setDialogKeluar(true);
  }

  function batalKeluar() {
    if (memproses) return;
    setDialogKeluar(false);
    setGalat("");
  }

  async function onKeluar() {
    setGalat("");
    setMemproses(true);

    try {
      await keluar();
      setUser(null);
      setPassword("");
      setMemproses(false);
      setDialogKeluar(false);
    } catch {
      setGalat("Gagal keluar. Coba lagi.");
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

        {memeriksa ? (
          <p className="login-status" aria-busy="true">
            Memeriksa sesi...
          </p>
        ) : user ? (
          <>
            <h1>Sudah login</h1>
            <p className="login-info">
              Kamu masuk sebagai <strong>{user.fullName}</strong> (
              {labelPeran(user.role)}).
            </p>

            <button
              type="button"
              className="login-tombol"
              onClick={bukaDialogKeluar}
              disabled={memproses}
            >
              {memproses ? "Keluar..." : "Keluar"}
            </button>

            <Link to="/" className="login-kembali">
              Ke katalog
            </Link>
          </>
        ) : (
          <>
            <h1>Login staf</h1>

            <form className="login-form" onSubmit={kirimForm} noValidate>
              <div className="login-bidang">
                <label htmlFor="login-username">Username</label>
                <input
                  id="login-username"
                  name="username"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </div>

              <div className="login-bidang">
                <label htmlFor="login-password">Password</label>
                <input
                  id="login-password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              {galat ? (
                <p className="login-galat" role="alert">
                  {galat}
                </p>
              ) : null}

              <button type="submit" className="login-tombol" disabled={memproses}>
                {memproses ? "Memeriksa..." : "Masuk"}
              </button>
            </form>

            <Link to="/" className="login-kembali">
              Kembali ke katalog
            </Link>
          </>
        )}
      </div>

      {dialogKeluar ? (
        <DialogKonfirmasiKeluar
          memproses={memproses}
          galat={galat}
          onBatal={batalKeluar}
          onKonfirmasi={onKeluar}
        />
      ) : null}
    </main>
  );
}
