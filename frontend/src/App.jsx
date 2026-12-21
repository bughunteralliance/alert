/* Pengatur rute.

   Halaman yang sudah ada: 01 Katalog dan 06 Login staf. Rute tujuan per
   peran setelah login (/admin/pesanan, /admin/stok, /cuci, /packing,
   /laporan) sementara memakai halaman placeholder yang tetap memeriksa
   sesi, sampai halaman aslinya dibuat sesuai urutan modul. */

import { Navigate, Routes, Route } from "react-router-dom";
import Katalog from "./pages/Katalog";
import Login from "./pages/Login";
import StafSegeraHadir from "./pages/StafSegeraHadir";
import StokPerToko from "./pages/StokPerToko";
import DataMaster from "./pages/DataMaster";
import BarangRusak from "./pages/BarangRusak";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Katalog />} />
      <Route path="/login" element={<Login />} />

      {/* Alamat pintas modul persediaan */}
      <Route path="/persediaan" element={<Navigate to="/admin/stok" replace />} />

      {/* Tujuan setelah login per peran (DESIGN.md bagian 5.3) */}
      <Route path="/admin/pesanan" element={<StafSegeraHadir />} />
      <Route path="/admin/stok" element={<StokPerToko />} />
      <Route path="/admin/master" element={<DataMaster />} />
      <Route path="/admin/rusak" element={<BarangRusak />} />
      <Route path="/cuci" element={<StafSegeraHadir />} />
      <Route path="/packing" element={<StafSegeraHadir />} />
      <Route path="/laporan" element={<StafSegeraHadir />} />
    </Routes>
  );
}
