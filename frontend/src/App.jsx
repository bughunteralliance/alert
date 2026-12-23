/* Pengatur rute.

   Halaman yang sudah ada: 01 Katalog, 06 Login staf, dan 07-10 modul pesanan.
   Rute tujuan per peran yang belum punya halaman memakai placeholder yang
   tetap memeriksa sesi, sampai halaman aslinya dibuat sesuai urutan modul. */

import { Navigate, Routes, Route } from "react-router-dom";
import Katalog from "./pages/Katalog";
import DetailAlat from "./pages/DetailAlat";
import Login from "./pages/Login";
import Cuci from "./pages/Cuci";
import Packing from "./pages/Packing";
import Dashboard from "./pages/Dashboard";
import Laporan from "./pages/Laporan";
import InboxPesanan from "./pages/InboxPesanan";
import DetailPesanan from "./pages/DetailPesanan";
import SerahTerima from "./pages/SerahTerima";
import Pengembalian from "./pages/Pengembalian";
import StokPerToko from "./pages/StokPerToko";
import DataMaster from "./pages/DataMaster";
import BarangRusak from "./pages/BarangRusak";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Katalog />} />
      {/* Halaman 02. Publik, sama seperti katalog: pelanggan tidak punya akun. */}
      <Route path="/alat/:slug" element={<DetailAlat />} />
      <Route path="/login" element={<Login />} />

      {/* Alamat pintas modul persediaan */}
      <Route path="/persediaan" element={<Navigate to="/admin/stok" replace />} />

      {/* Tujuan setelah login per peran (DESIGN.md bagian 5.3) */}
      <Route path="/admin/pesanan" element={<InboxPesanan />} />
      <Route path="/admin/pesanan/:kode" element={<DetailPesanan />} />
      <Route path="/admin/keluar" element={<SerahTerima />} />
      <Route path="/admin/kembali" element={<Pengembalian />} />
      <Route path="/admin/stok" element={<StokPerToko />} />
      <Route path="/admin/master" element={<DataMaster />} />
      <Route path="/admin/rusak" element={<BarangRusak />} />
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/cuci" element={<Cuci />} />
      <Route path="/packing" element={<Packing />} />
      <Route path="/laporan" element={<Laporan />} />
    </Routes>
  );
}
