/* Kerangka halaman publik.

   Header menempel di atas saat digulir, sesuai DESIGN.md bagian 5.1: menu
   tetap terjangkau di daftar alat yang panjang.

   Menu yang halamannya belum ada ditandai "segera hadir" dan bukan tautan,
   supaya tidak ada tautan menuju halaman kosong. */

import { NavLink } from "react-router-dom";

export default function PublicLayout({ children }) {
  return (
    <>
      <header className="situs">
        <div className="wadah header-isi">
          <NavLink className="merek" to="/">
            <b>ALERT</b>
            <small>Sistem sewa alat outdoor</small>
          </NavLink>

          <nav className="menu" aria-label="Menu utama">
            <NavLink to="/" end className="menu-tautan">
              Katalog
            </NavLink>

            {/* Halaman 05 Cek Status belum dibuat. Ditandai, bukan tautan mati. */}
            <span className="menu-segera" aria-disabled="true">
              Cek pesanan
              <small>segera hadir</small>
            </span>

            {/* Halaman 06 Login Staf belum dibuat. */}
            <span className="menu-segera" aria-disabled="true">
              Login staf
              <small>segera hadir</small>
            </span>
          </nav>
        </div>
      </header>

      {children}

      <footer className="kaki">
        <div className="wadah kaki-isi">
          <div>
            <b>ALERT</b>
            <span>Sistem sewa alat outdoor</span>
          </div>
          <p>
            Prototipe Tugas 5 Rancangan Sistem · Kelompok ALERT · S1 Sistem
            Informasi FTI Unmer Malang
          </p>
        </div>
      </footer>
    </>
  );
}