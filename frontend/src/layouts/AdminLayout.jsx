import { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { keluar, sesiSaatIni } from "../api/auth";
import DialogKonfirmasiKeluar from "../components/DialogKonfirmasiKeluar";
import { labelPeran } from "../pages/peran";
import "./AdminLayout.css";

// Menu mengikuti wireframe staf (DESIGN.md 5.2). Halaman yang belum ada di
// branch ini tampil sebagai teks "segera hadir", bukan tautan mati.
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

const SIAP = new Set([
  "/admin/pesanan",
  "/admin/keluar",
  "/admin/kembali",
  "/admin/stok",
  "/admin/rusak",
  "/admin/master",
]);

export default function AdminLayout({ judul, peranDiizinkan = ["admin"], children }) {
  const navigate = useNavigate();
  // undefined = memuat, null = belum login, objek = sesi staf.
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
      <main className="adm-main adm-main-polos">
        <div className="adm-state" role="alert">
          <p>{error}</p>
          <button
            type="button"
            className="adm-btn adm-btn-ghost"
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
      <main className="adm-main adm-main-polos" aria-busy="true">
        <div className="adm-state">
          <p>Memuat sesi staf...</p>
        </div>
      </main>
    );
  }

  const ditolak = !peranDiizinkan.includes(sesi.role);

  return (
    <div className="adm-shell">
      <aside className="adm-sidebar">
        <div className="adm-brand">
          <span className="adm-brand-mark" aria-hidden="true">
            AL
          </span>
          <span className="adm-brand-name">ALERT</span>
        </div>

        <nav aria-label="Navigasi staf">
          {MENU.filter((grup) => grup.peran.includes(sesi.role)).map((grup) => (
            <div className="adm-menu-grup" key={grup.grup}>
              <p className="adm-menu-judul">{grup.grup}</p>
              <ul className="adm-menu-list">
                {grup.items.map((item) =>
                  SIAP.has(item.to) ? (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        className={({ isActive }) =>
                          `adm-menu-link${isActive ? " aktif" : ""}`
                        }
                      >
                        {item.label}
                      </NavLink>
                    </li>
                  ) : (
                    <li key={item.to} className="adm-menu-segera">
                      <span>{item.label}</span>
                      <span className="adm-segera">segera hadir</span>
                    </li>
                  )
                )}
              </ul>
            </div>
          ))}

          <div className="adm-menu-grup">
            <p className="adm-menu-judul">Lain</p>
            <ul className="adm-menu-list">
              <li>
                <button
                  type="button"
                  className="adm-menu-link adm-menu-keluar"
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

      <div className="adm-main">
        <header className="adm-top">
          <h1>{judul}</h1>
          <p className="adm-identitas">
            {labelPeran(sesi.role)} <span aria-hidden="true">·</span>{" "}
            {sesi.fullName}
          </p>
        </header>

        {ditolak ? (
          <div className="adm-state" role="alert">
            <p>Akses ditolak. Halaman ini hanya untuk admin.</p>
            <button
              type="button"
              className="adm-btn adm-btn-ghost"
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
