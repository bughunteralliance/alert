import { NavLink } from "react-router-dom";

const MENU = [
  {
    grup: "Operasional",
    items: [
      { label: "Pesanan masuk", to: "/admin/pesanan" },
      { label: "Transaksi keluar", to: "/admin/keluar" },
      { label: "Pengembalian", to: "/admin/kembali" },
    ],
  },
  {
    grup: "Data",
    items: [
      { label: "Stok per toko", to: "/admin/stok" },
      { label: "Barang rusak", to: "/admin/rusak" },
      { label: "Data master", to: "/admin/master" },
    ],
  },
];

// Halaman modul lain belum dibangun; tampil sebagai teks "segera hadir", bukan tautan.
const SIAP = new Set(["/admin/stok", "/admin/rusak", "/admin/master"]);

export default function StaffLayout({ judul, children }) {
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
          {MENU.map((grup) => (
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
              <li className="menu-segera">
                <span>Keluar</span>
                <span className="segera">segera hadir</span>
              </li>
            </ul>
          </div>
        </nav>
      </aside>

      <div className="staff-main">
        <header className="staff-top">
          <h1>{judul}</h1>
          <p className="staff-identitas">
            Staf <span aria-hidden="true">·</span> [nama staf]
          </p>
        </header>
        {children}
      </div>
    </div>
  );
}
