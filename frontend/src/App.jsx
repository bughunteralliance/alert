/* Pengatur rute.

   Halaman yang sudah ada baru 01 Katalog. Rute lain menyusul satu per satu
   sesuai urutan modul. Rute yang belum dibuat sengaja tidak didaftarkan,
   supaya tidak ada alamat yang menampilkan halaman kosong. */

import { Routes, Route } from "react-router-dom";
import Katalog from "./pages/Katalog";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Katalog />} />
    </Routes>
  );
}