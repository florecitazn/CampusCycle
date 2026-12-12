import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import DashboardLayout from "../components/DashboardLayout.jsx";
import { useSession } from "../context/SessionContext";
import { supabase } from "../lib/supabase";
import "../styles/inventaris.css";

const layoutCss = `
/* Penataan jarak & perataan halaman Inventaris */
.cc-inv-stats { margin-bottom: 24px; gap: 16px; }

.cc-inv-panel { padding: 24px; }

.cc-inv-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 20px;
}
.cc-inv-heading h2 { margin: 0 0 4px; }
.cc-inv-heading p { margin: 0; }

.cc-inv-toolbar {
  display: grid;
  grid-template-columns: minmax(200px, 1fr) 200px 180px;
  gap: 12px;
  margin-bottom: 20px;
}
.cc-inv-toolbar input,
.cc-inv-toolbar select { width: 100%; min-width: 0; }
@media (max-width: 720px) {
  .cc-inv-toolbar { grid-template-columns: 1fr; }
}

.cc-inv-error { margin: 0 0 16px; }

.cc-inv-table-wrap { overflow-x: auto; }
.cc-inv-table { width: 100%; border-collapse: collapse; }
.cc-inv-table th,
.cc-inv-table td {
  padding: 14px 16px;
  text-align: left;
  vertical-align: middle;
}

.cc-inv-item { display: flex; align-items: center; gap: 12px; }
.cc-inv-thumb {
  width: 44px;
  height: 44px;
  border-radius: 8px;
  object-fit: cover;
  flex-shrink: 0;
}
.cc-inv-thumb-empty {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.05);
}
`;

const categories = [
  "Audio & Sound System",
  "Dokumentasi",
  "Perlengkapan Acara",
  "Publikasi",
  "Seni & Pertunjukan",
  "Lainnya",
];

const conditionLabels = {
  excellent: "Sangat Baik",
  good: "Baik",
  fair: "Perlu Perbaikan",
  damaged: "Rusak",
};

const rupiah = (n) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(n) || 0);

export default function Inventaris() {
  const navigate = useNavigate();
  const { user, isAuthenticated, isOrganization, loadingSession } = useSession();
  const organizationId = user?.organizationId;

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [revenue, setRevenue] = useState(0);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("Semua Kategori");
  const [statusFilter, setStatusFilter] = useState("Semua Status");

  async function fetchItems() {
    if (!organizationId) {
      setItems([]);
      setRevenue(0);
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError("");
    const { data, error: fetchError } = await supabase
      .from("inventories")
      .select("*")
      .eq("organization_id", organizationId)
      .eq("is_active", true)
      .order("name", { ascending: true });

    if (fetchError) {
      setLoadError(fetchError.message || "Gagal memuat inventaris.");
    } else {
      setItems(data || []);
    }

    const { data: allInv } = await supabase
      .from("inventories")
      .select("id")
      .eq("organization_id", organizationId);
    const invIds = (allInv || []).map((i) => i.id);
    if (invIds.length > 0) {
      const { data: done } = await supabase
        .from("borrowing_items")
        .select("total_fee")
        .in("inventory_id", invIds)
        .eq("status", "returned");
      setRevenue((done || []).reduce((s, r) => s + Number(r.total_fee || 0), 0));
    } else {
      setRevenue(0);
    }
    setLoading(false);
  }

  useEffect(() => {
    fetchItems();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [organizationId]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchesSearch = item.name.toLowerCase().includes(search.toLowerCase());
      const matchesCategory =
        categoryFilter === "Semua Kategori" || item.category === categoryFilter;
      const status = Number(item.available_stock) > 0 ? "Tersedia" : "Tidak Tersedia";
      const matchesStatus = statusFilter === "Semua Status" || status === statusFilter;
      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [items, search, categoryFilter, statusFilter]);

  const totalItems = items.reduce((t, i) => t + Number(i.total_stock), 0);
  const availableItems = items.reduce((t, i) => t + Number(i.available_stock), 0);
  const borrowedItems = totalItems - availableItems;

  if (loadingSession) {
    return (
      <DashboardLayout title="Inventaris Organisasi" subtitle="Memuat akun...">
        <section className="cc-panel"><p>Memuat...</p></section>
      </DashboardLayout>
    );
  }

  if (!isOrganization) {
    return (
      <DashboardLayout
        title="Inventaris Organisasi"
        subtitle="Kelola barang milik organisasi dan pantau ketersediaannya."
      >
        <section className="cc-panel cc-empty-state">
          <h3>
            {isAuthenticated
              ? "Akun ini belum terhubung ke organisasi"
              : "Masuk sebagai organisasi untuk mengelola inventaris"}
          </h3>
          <p>
            Halaman ini menampilkan inventaris milik organisasimu. Kamu tetap bisa
            menjelajahi barang dari semua organisasi di Beranda.
          </p>
          {!isAuthenticated && (
            <button className="cc-button" type="button" onClick={() => navigate("/login")}>
              Masuk
            </button>
          )}
        </section>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="Inventaris">
      <style>{layoutCss}</style>
      <div className="cc-stats-grid cc-stats-compact cc-inv-stats">
        <article className="cc-stat-card">
          <span>Total Inventaris</span>
          <strong>{totalItems} <small>unit</small></strong>
        </article>
        <article className="cc-stat-card">
          <span>Tersedia</span>
          <strong>{availableItems}</strong>
        </article>
        <article className="cc-stat-card">
          <span>Sedang Dipinjam</span>
          <strong>{borrowedItems}</strong>
        </article>
        <article className="cc-stat-card">
          <span>Pendapatan Sewa</span>
          <strong>{rupiah(revenue)}</strong>
        </article>
      </div>

      <section className="cc-panel cc-inv-panel">
        <div className="cc-panel-heading cc-inv-heading">
          <div>
            <h2>Daftar Inventaris</h2>
            <p>Kelola barang yang dimiliki {user.organization}.</p>
          </div>
          <button className="cc-button" type="button" onClick={() => navigate("/inventaris/baru")}>
            + Tambah Inventaris
          </button>
        </div>

        <div className="cc-toolbar cc-inv-toolbar">
          <input
            type="search"
            placeholder="Cari nama barang..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
            <option>Semua Kategori</option>
            {categories.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option>Semua Status</option>
            <option>Tersedia</option>
            <option>Tidak Tersedia</option>
          </select>
        </div>

        {loadError && <p className="cc-form-error cc-inv-error" role="alert">{loadError}</p>}

        <div className="cc-table-wrap cc-inv-table-wrap">
          <table className="cc-table cc-inv-table">
            <thead>
              <tr>
                <th>Barang</th>
                <th>Kategori</th>
                <th>Total</th>
                <th>Tersedia</th>
                <th>Kondisi</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="7" style={{ textAlign: "center" }}>Memuat inventaris...</td></tr>
              ) : filteredItems.length > 0 ? (
                filteredItems.map((item) => {
                  const available = Number(item.available_stock) > 0;
                  return (
                    <tr key={item.id}>
                      <td>
                        <div className="cc-inv-item">
                          {item.image_url ? (
                            <img
                              src={item.image_url}
                              alt={item.name}
                              className="cc-inv-thumb"
                            />
                          ) : (
                            <span className="cc-inv-thumb cc-inv-thumb-empty">📦</span>
                          )}
                          <b>{item.name}</b>
                        </div>
                      </td>
                      <td>{item.category}</td>
                      <td>{item.total_stock}</td>
                      <td>{item.available_stock}</td>
                      <td>{conditionLabels[item.condition] || item.condition}</td>
                      <td>
                        <span className={`cc-status ${available ? "status-green" : "status-yellow"}`}>
                          {available ? "Tersedia" : "Tidak Tersedia"}
                        </span>
                      </td>
                      <td>
                        <button
                          className="cc-small-button"
                          type="button"
                          onClick={() => navigate(`/inventaris/${item.id}`)}
                        >
                          Detail
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="7" style={{ textAlign: "center" }}>
                    Belum ada inventaris. Klik "+ Tambah Inventaris" untuk memulai.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </DashboardLayout>
  );
}