import { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { keluar, sesiSaatIni } from "../api/auth";
import DialogKonfirmasiKeluar from "../components/DialogKonfirmasiKeluar";
import { labelPeran } from "../pages/peran";

const MENU = [
  {
    grup: "Data",
    peran: ["admin", "kepala_gudang"],
    items: [
      { label: "Dashboard", to: "/admin/stok" },
      { label: "Barang rusak", to: "/admin/rusak" },
      { label: "Data master", to: "/admin/master" },
    ],
  },
  {
    grup: "Operasional",
    peran: ["admin"],
    items: [
      { label: "Pesanan masuk", to: "/admin/pesanan" },
      { label: "Transaksi keluar", to: "/admin/keluar" },
      { label: "Pengembalian", to: "/admin/kembali" },
    ],
  },
];

// Halaman yang sudah jadi. Sisanya tampil "segera hadir", bukan tautan.
const SIAP = new Set([
  "/admin/stok",
  "/admin/rusak",
  "/admin/master",
  "/admin/pesanan",
  "/admin/keluar",
  "/admin/kembali",
]);

// Dibatasi juga di server (routes.js memakai requireRole); ini hanya UX.
const PERAN_DIIZINKAN = ["admin", "kepala_gudang"];

export default function StaffLayout({ judul, children }) {
  const navigate = useNavigate();
  // undefined = sedang memuat, null = belum login, objek = sesi staf.
  const [sesi, setSesi] = useState(undefined);
  const [error, setError] = useState("");
  const [percobaan, setPercobaan] = useState(0);
  const [keluarProses, setKeluarProses] = useState(false);
  const [dialogKeluar, setDialogKeluar] = useState(false);
  const [galatKeluar, setGalatKeluar] = useState("");

  useEffect(() => {
    let aktif = true;
    sesiSaatIni()
      .then((user) => {
        if (aktif) setSesi(user);
      })
      .catch((err) => {
        if (aktif) setError(err.message || "Gagal memeriksa sesi. Coba lagi.");
      });
    return () => {
      aktif = false;
    };
  }, [percobaan]);

  // 401 dari /api/auth/me sudah diubah menjadi null oleh sesiSaatIni().
  useEffect(() => {
    if (sesi === null) navigate("/login", { replace: true });
  }, [sesi, navigate]);

  function bukaDialogKeluar() {
    setGalatKeluar("");
    setDialogKeluar(true);
  }

  function batalKeluar() {
    if (keluarProses) return;
    setDialogKeluar(false);
    setGalatKeluar("");
  }

  async function onKonfirmasiKeluar() {
    setGalatKeluar("");
    setKeluarProses(true);
    try {
      await keluar();
      navigate("/login", { replace: true });
    } catch {
      setGalatKeluar("Gagal keluar. Coba lagi.");
      setKeluarProses(false);
    }
  }

  if (error) {
    return (
      <main className="staff-main staff-main-polos">
        <div className="state-box" role="alert">
          <p>{error}</p>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              setError("");
              setPercobaan((n) => n + 1);
            }}
          >
            Ulangi
          </button>
        </div>
      </main>
    );
  }

  if (sesi === undefined || sesi === null) {
    return (
      <main className="staff-main staff-main-polos" aria-busy="true">
        <div className="state-box">
          <p>Memuat sesi staf...</p>
        </div>
      </main>
    );
  }

  const ditolak = !PERAN_DIIZINKAN.includes(sesi.role);

  return (
    <div className="staff-shell">
      <aside className="staff-sidebar">
        <div className="staff-brand">
          <span className="brand-mark" aria-hidden="true">
            ▲
          </span>
          <span className="brand-name">ALERT</span>
        </div>

        <nav aria-label="Navigasi staf">
          {MENU.filter((grup) => grup.peran.includes(sesi.role)).map((grup) => (
            <div className="menu-grup" key={grup.grup}>
              <p className="menu-judul">{grup.grup}</p>
              <ul className="menu-list">
                {grup.items.map((item) =>
                  SIAP.has(item.to) ? (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        className={({ isActive }) =>
                          `menu-link${isActive ? " aktif" : ""}`
                        }
                      >
                        {item.label}
                      </NavLink>
                    </li>
                  ) : (
                    <li key={item.to} className="menu-segera">
                      <span>{item.label}</span>
                      <span className="segera">segera hadir</span>
                    </li>
                  )
                )}
              </ul>
            </div>
          ))}

          <div className="menu-grup">
            <p className="menu-judul">Lain</p>
            <ul className="menu-list">
              <li>
                <button
                  type="button"
                  className="menu-link menu-keluar"
                  onClick={bukaDialogKeluar}
                  disabled={keluarProses}
                >
                  {keluarProses ? "Keluar..." : "Keluar"}
                </button>
              </li>
            </ul>
          </div>
        </nav>
      </aside>

      <div className="staff-main">
        <header className="staff-top">
          <h1>{judul}</h1>
          <p className="staff-identitas">
            {labelPeran(sesi.role)} <span aria-hidden="true">·</span>{" "}
            {sesi.fullName}
          </p>
        </header>

        {ditolak ? (
          <div className="state-box" role="alert">
            <p>
              Akses ditolak. Halaman ini hanya untuk admin dan kepala gudang.
            </p>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={bukaDialogKeluar}
              disabled={keluarProses}
            >
              Keluar
            </button>
          </div>
        ) : (
          children
        )}
      </div>

      {dialogKeluar ? (
        <DialogKonfirmasiKeluar
          memproses={keluarProses}
          galat={galatKeluar}
          onBatal={batalKeluar}
          onKonfirmasi={onKonfirmasiKeluar}
        />
      ) : null}
    </div>
  );
}
