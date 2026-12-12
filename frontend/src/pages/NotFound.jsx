import { Link } from "react-router-dom";
import DashboardLayout from "../components/DashboardLayout";

export default function NotFound() {
  return (
    <DashboardLayout title="Halaman tidak ditemukan">
      <section className="cc-panel cc-empty-state">
        <span className="cc-pill">404 · HALAMAN TIDAK TERSEDIA</span>
        <h2>Sepertinya tautan ini tidak aktif.</h2>
        <p>Periksa kembali alamat halaman atau kembali ke beranda CampusCycle.</p>
        <Link className="cc-button" to="/">Kembali ke beranda</Link>
      </section>
    </DashboardLayout>
  );
}
