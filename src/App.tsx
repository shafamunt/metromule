import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { HomePage } from "./pages/Home";
import { TechPage } from "./pages/Tech";
import { PantryPage } from "./pages/Pantry";
import { RidesPage } from "./pages/Rides";
import { HaulPage } from "./pages/Haul";
import { RoadsidePage } from "./pages/Roadside";
import { PayPage } from "./pages/Pay";
import { TrackPage } from "./pages/Track";
import { AdminLoginPage, AdminPage } from "./pages/Admin";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/tech" element={<TechPage />} />
        <Route path="/pantry" element={<PantryPage />} />
        <Route path="/rides" element={<RidesPage />} />
        <Route path="/haul" element={<HaulPage />} />
        <Route path="/roadside" element={<RoadsidePage />} />
        <Route path="/pay/:code" element={<PayPage />} />
        <Route path="/track" element={<TrackPage />} />
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
