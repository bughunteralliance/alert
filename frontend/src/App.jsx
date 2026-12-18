import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import StokPerToko from "./pages/StokPerToko";
import DataMaster from "./pages/DataMaster";
import BarangRusak from "./pages/BarangRusak";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/admin/stok" element={<StokPerToko />} />
        <Route path="/admin/master" element={<DataMaster />} />
        <Route path="/admin/rusak" element={<BarangRusak />} />
        <Route path="*" element={<Navigate to="/admin/stok" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
