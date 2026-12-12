import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { SessionProvider } from "./context/SessionContext";

import LandingPage from "./pages/LandingPage";
import { Login, Register, ForgotPassword, ResetPassword } from "./pages/auth";

import Dashboard from "./pages/Dashboard";
import Peminjaman from "./pages/Peminjaman";
import IssueReportCreate from "./pages/IssueReportCreate";
import Inventaris from "./pages/Inventaris";
import InventarisDetail from "./pages/InventarisDetail";
import Profile from "./pages/Profile";
import EventPlanner from "./pages/EventPlanner";
import NotFound from "./pages/NotFound";

import {
  AdminDashboard,
  AdminOrganizations,
  AdminOrganizationDetail,
  AdminOrganizationEdit,
  AdminInventory,
  AdminInventoryDetail,
  AdminInventoryEdit,
  AdminPeminjaman,
  AdminAccount,
} from "./admin/Admin";

import "./styles/pages.css";
import "./styles/admin.css";

function App() {
  return (
    <SessionProvider>
      <BrowserRouter>
        <Routes>
          {/* HALAMAN PUBLIK */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />

          {/* HALAMAN PENGGUNA */}
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/beranda" element={<Dashboard />} />

          <Route path="/inventaris" element={<Inventaris />} />
          <Route path="/inventaris/:inventoryId" element={<InventarisDetail />} />
          <Route path="/event-planner" element={<EventPlanner />} />

          {/* PEMINJAMAN (data asli dari Supabase) */}
          <Route path="/transactions" element={<Peminjaman />} />
          <Route path="/peminjaman" element={<Peminjaman />} />
          <Route
            path="/transactions/:transactionId"
            element={<Navigate to="/transactions" replace />}
          />

          <Route path="/reports/new" element={<IssueReportCreate />} />

          {/* AKUN */}
          <Route path="/profile" element={<Profile />} />

          {/* HALAMAN ADMIN */}
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/admin/organizations" element={<AdminOrganizations />} />
          <Route path="/admin/organizations/:organizationId/edit" element={<AdminOrganizationEdit />} />
          <Route path="/admin/organizations/:organizationId" element={<AdminOrganizationDetail />} />
          <Route path="/admin/inventory" element={<AdminInventory />} />
          <Route path="/admin/inventory/:inventoryId/edit" element={<AdminInventoryEdit />} />
          <Route path="/admin/inventory/:inventoryId" element={<AdminInventoryDetail />} />
          <Route path="/admin/peminjaman" element={<AdminPeminjaman />} />
          <Route path="/admin/account" element={<AdminAccount />} />

          {/* HALAMAN TIDAK DITEMUKAN */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </SessionProvider>
  );
}

export default App;
