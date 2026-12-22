/* Pengatur rute.

   Halaman yang sudah ada: 01 Katalog dan 06 Login staf. Rute tujuan per
   peran setelah login (/admin/pesanan, /admin/stok, /cuci, /packing,
   /laporan) sementara memakai halaman placeholder yang tetap memeriksa
   sesi, sampai halaman aslinya dibuat sesuai urutan modul. */

import { Routes, Route } from "react-router-dom";
import Katalog from "./pages/Katalog";
import Login from "./pages/Login";
import Cuci from "./pages/Cuci";
import Packing from "./pages/Packing";
import Laporan from "./pages/Laporan";
import StafSegeraHadir from "./pages/StafSegeraHadir";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Katalog />} />
      <Route path="/login" element={<Login />} />

      {/* Tujuan setelah login per peran (DESIGN.md bagian 5.3) */}
      <Route path="/admin/pesanan" element={<StafSegeraHadir />} />
      <Route path="/admin/stok" element={<StafSegeraHadir />} />
      <Route path="/cuci" element={<Cuci />} />
      <Route path="/packing" element={<Packing />} />
      <Route path="/laporan" element={<Laporan />} />
    </Routes>
  );
}