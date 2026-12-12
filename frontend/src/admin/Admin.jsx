import "../styles/polish.css";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, useNavigate, useParams } from "react-router-dom";
import logo from "../assets/Logo.png";
import { useSession } from "../context/SessionContext";
import { supabase } from "../lib/supabase";
import {
  EVENT_LABEL, STATUS_LABEL, rupiah, formatDate, formatDateTime,
  isPaid, feeSummary,
} from "../lib/loanDocs";

/* ===== Konstanta & helper ===== */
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

const statusLabels = { active: "Aktif", inactive: "Nonaktif" };

const formatLongDate = (v) =>
  v
    ? new Date(v).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })
    : "-";

const gridStyle = { gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" };

// Ambil banyak id sekaligus tanpa membuat URL terlalu panjang
async function fetchIn(table, select, column, ids) {
  const unique = [...new Set(ids.filter(Boolean))];
  const out = [];
  for (let i = 0; i < unique.length; i += 50) {
    const { data, error } = await supabase
      .from(table)
      .select(select)
      .in(column, unique.slice(i, i + 50));
    if (error) throw error;
    out.push(...(data || []));
  }
  return out;
}

// Log peminjaman terbaru dari seluruh aktivitas
async function fetchLog(limit) {
  const { data: events, error } = await supabase
    .from("borrowing_events")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;

  const items = await fetchIn("borrowing_items", "id, inventory_id, borrowing_request_id, quantity", "id", events.map((e) => e.borrowing_item_id));
  const invs = await fetchIn("inventories", "id, name, organization_id", "id", items.map((i) => i.inventory_id));
  const reqs = await fetchIn("borrowing_requests", "id, borrower_organization_id, event_name", "id", items.map((i) => i.borrowing_request_id));
  const orgs = await fetchIn("organizations", "id, name", "id", [
    ...invs.map((i) => i.organization_id),
    ...reqs.map((r) => r.borrower_organization_id),
  ]);

  const itemMap = Object.fromEntries(items.map((i) => [i.id, i]));
  const invMap = Object.fromEntries(invs.map((i) => [i.id, i]));
  const reqMap = Object.fromEntries(reqs.map((r) => [r.id, r]));
  const orgMap = Object.fromEntries(orgs.map((o) => [o.id, o.name]));

  return events.map((e) => {
    const item = itemMap[e.borrowing_item_id] || {};
    const inv = invMap[item.inventory_id] || {};
    const req = reqMap[item.borrowing_request_id] || {};
    return {
      id: e.id,
      time: e.created_at,
      type: e.event_type,
      label: EVENT_LABEL[e.event_type] || e.event_type,
      itemName: inv.name || "-",
      quantity: item.quantity,
      ownerName: orgMap[inv.organization_id] || "-",
      borrowerName: orgMap[req.borrower_organization_id] || "-",
      eventName: req.event_name || "-",
      actor: e.actor_org_name || "-",
      note: e.note,
      amount: e.amount,
    };
  });
}

function StateMessage({ loading, error }) {
  if (loading) return <p className="cc-muted">Memuat data...</p>;
  if (error) return <p className="cc-form-error" role="alert">{error}</p>;
  return null;
}

/* ===== AdminLayout ===== */
const links = [
  ["/admin", "Dashboard"],
  ["/admin/organizations", "Organisasi"],
  ["/admin/inventory", "Inventaris"],
  ["/admin/peminjaman", "Peminjaman"],
];

function AdminLayout({ children, title, subtitle }) {
  const { user, loadingSession } = useSession();
  const isAdmin = user?.role === "admin";
  const initial = (user?.name || "A").charAt(0).toUpperCase();

  if (loadingSession) {
    return <main style={{ padding: 40 }}>Memuat...</main>;
  }

  if (!isAdmin) {
    return (
      <main style={{ padding: 40, maxWidth: 480, margin: "0 auto" }}>
        <h1>Akses khusus administrator</h1>
        <p>Masuk dengan akun admin untuk membuka halaman ini.</p>
        <Link to="/login">Masuk</Link>
      </main>
    );
  }

  return (
    <div className="ca-shell" style={{ display: "block", minHeight: "100vh" }}>
      <header className="cc-navbar">
        <div className="cc-navbar-inner">
          <Link to="/admin" className="cc-navbar-brand">
            <img src={logo} alt="CampusCycle Logo" className="cc-logo" />
            <span>
              Campus<span className="cc-brand-light">Cycle</span>
            </span>
          </Link>

          <nav className="cc-navbar-menu" aria-label="Navigasi admin">
            {links.map(([to, label]) => (
              <NavLink
                end={to === "/admin"}
                key={to}
                to={to}
                className={({ isActive }) =>
                  isActive ? "cc-nav-link active" : "cc-nav-link"
                }
              >
                {label}
              </NavLink>
            ))}
            <NavLink
              to="/admin/account"
              className={({ isActive }) =>
                isActive
                  ? "cc-nav-link cc-account-link active"
                  : "cc-nav-link cc-account-link"
              }
            >
              <span className="cc-avatar">{initial}</span>
              Akun
            </NavLink>
          </nav>
        </div>
      </header>

      <main className="ca-main" style={{ width: "100%", minWidth: 0 }}>
        <section className="ca-heading">
          <div>
            <h1>{title}</h1>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <span>
            ◷ &nbsp;
            {new Date().toLocaleDateString("id-ID", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </span>
        </section>
        <div className="ca-content">{children}</div>
      </main>
    </div>
  );
}

/* ===== Dashboard ===== */
const DAYS = 30;

export function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [chart, setChart] = useState([]);
  const [log, setLog] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let on = true;
    async function load() {
      try {
        const since = new Date();
        since.setDate(since.getDate() - (DAYS - 1));
        since.setHours(0, 0, 0, 0);

        const [orgs, invs, active, evs, recent] = await Promise.all([
          supabase.from("organizations").select("id", { count: "exact", head: true }),
          supabase.from("inventories").select("total_stock"),
          supabase.from("borrowing_items").select("id", { count: "exact", head: true }).in("status", ["approved", "borrowed"]),
          supabase.from("borrowing_events").select("created_at").gte("created_at", since.toISOString()).limit(5000),
          fetchLog(5),
        ]);
        for (const r of [orgs, invs, active, evs]) if (r.error) throw r.error;

        const counts = {};
        (evs.data || []).forEach((e) => {
          const key = new Date(e.created_at).toLocaleDateString("sv-SE");
          counts[key] = (counts[key] || 0) + 1;
        });
        const days = Array.from({ length: DAYS }, (_, i) => {
          const d = new Date(since);
          d.setDate(since.getDate() + i);
          const key = d.toLocaleDateString("sv-SE");
          return { key, day: d.getDate(), month: d.toLocaleDateString("id-ID", { month: "short" }), count: counts[key] || 0 };
        });

        if (!on) return;
        setStats({
          orgs: orgs.count || 0,
          units: (invs.data || []).reduce((s, r) => s + Number(r.total_stock || 0), 0),
          kinds: (invs.data || []).length,
          active: active.count || 0,
        });
        setChart(days);
        setLog(recent);
      } catch (e) {
        if (on) setError(e.message || "Gagal memuat data dashboard.");
      } finally {
        if (on) setLoading(false);
      }
    }
    load();
    return () => { on = false; };
  }, []);

  const max = Math.max(1, ...chart.map((d) => d.count));

  return (
    <AdminLayout title="Dashboard Admin" subtitle="Pantau aktivitas dan kelola ekosistem CampusCycle secara menyeluruh.">
      <StateMessage loading={loading} error={error} />

      {stats && (
        <div className="ca-stats" style={gridStyle}>
          <article className="ca-stat">
            <span>Total Organisasi</span>
            <strong>{stats.orgs}</strong>
          </article>
          <article className="ca-stat">
            <span>Total Inventaris</span>
            <strong>{stats.units}</strong>
            <small>{stats.kinds} jenis barang</small>
          </article>
          <article className="ca-stat">
            <span>Transaksi Aktif</span>
            <strong>{stats.active}</strong>
            <small>Sedang berlangsung</small>
          </article>
        </div>
      )}

      <section className="ca-card">
        <h2>Aktivitas Platform</h2>
        <p>Jumlah aktivitas peminjaman per hari selama {DAYS} hari terakhir</p>
        <div className="ca-chart">
          {chart.map((d, i) => (
            <div key={d.key} title={`${d.day} ${d.month}: ${d.count} aktivitas`}>
              <i style={{ height: `${d.count ? Math.max(4, (d.count / max) * 100) : 0}%` }} />
              <small>{i % 5 === 0 || i === chart.length - 1 ? d.day : ""}</small>
            </div>
          ))}
        </div>
      </section>

      <section className="ca-card">
        <div className="ca-card-head">
          <h2>Aktivitas Terbaru</h2>
          <Link to="/admin/peminjaman">Lihat semua →</Link>
        </div>
        {!loading && log.length === 0 && <p className="cc-muted">Belum ada aktivitas.</p>}
        {log.map((l) => (
          <p className="ca-log" key={l.id}>
            ● &nbsp; {l.label} — {l.itemName} ({l.borrowerName} → {l.ownerName}) <small>{formatDateTime(l.time)}</small>
          </p>
        ))}
      </section>
    </AdminLayout>
  );
}

/* ===== Organisasi ===== */
export function AdminOrganizations() {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let on = true;
    async function load() {
      const [orgs, invs] = await Promise.all([
        supabase.from("organizations").select("*").order("name"),
        supabase.from("inventories").select("organization_id, total_stock"),
      ]);
      if (!on) return;
      if (orgs.error || invs.error) {
        setError((orgs.error || invs.error).message);
      } else {
        const count = {};
        invs.data.forEach((i) => { count[i.organization_id] = (count[i.organization_id] || 0) + 1; });
        setRows(orgs.data.map((o) => ({ ...o, inventoryCount: count[o.id] || 0 })));
      }
      setLoading(false);
    }
    load();
    return () => { on = false; };
  }, []);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return rows.filter((o) => `${o.name} ${o.faculty || ""} ${o.contact_email || ""}`.toLowerCase().includes(q));
  }, [rows, search]);

  return (
    <AdminLayout title="Manajemen Organisasi">
      <section className="ca-card">
        <div className="ca-toolbar">
          <input placeholder="Cari organisasi..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <StateMessage loading={loading} error={error} />
        <div className="ca-table-wrap">
          <table>
            <thead>
              <tr>
                {["Nama Organisasi", "Fakultas / Unit", "Email", "Status", "Inventaris", "Aksi"].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((o) => (
                <tr key={o.id}>
                  <td>{o.name}</td>
                  <td>{o.faculty || "-"}</td>
                  <td>{o.contact_email || "-"}</td>
                  <td>{statusLabels[o.status] || o.status}</td>
                  <td>{o.inventoryCount}</td>
                  <td>
                    <Link className="ca-row-action" to={`/admin/organizations/${o.id}`}>Detail</Link>
                  </td>
                </tr>
              ))}
              {!loading && filtered.length === 0 && (
                <tr><td colSpan="6" style={{ textAlign: "center" }}>Tidak ada organisasi.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </AdminLayout>
  );
}

export function AdminOrganizationDetail() {
  const { organizationId } = useParams();
  const [org, setOrg] = useState(null);
  const [contacts, setContacts] = useState([]);
  const [invCount, setInvCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let on = true;
    async function load() {
      const [o, c, i] = await Promise.all([
        supabase.from("organizations").select("*").eq("id", organizationId).maybeSingle(),
        supabase.from("organization_contacts").select("id, full_name, phone").eq("organization_id", organizationId),
        supabase.from("inventories").select("id", { count: "exact", head: true }).eq("organization_id", organizationId),
      ]);
      if (!on) return;
      if (o.error) setError(o.error.message);
      setOrg(o.data || null);
      setContacts(c.data || []);
      setInvCount(i.count || 0);
      setLoading(false);
    }
    load();
    return () => { on = false; };
  }, [organizationId]);

  return (
    <AdminLayout title="Detail Organisasi">
      <Link className="ca-back-link" to="/admin/organizations">← Kembali ke daftar organisasi</Link>
      <StateMessage loading={loading} error={error} />
      {!loading && !org && !error && (
        <section className="ca-card"><p>Data organisasi tidak tersedia.</p></section>
      )}
      {org && (
        <section className="ca-card ca-admin-detail">
          <div className="ca-admin-detail-heading">
            <div>
              <span className={`ca-status ${org.status === "active" ? "green" : "red"}`}>
                {statusLabels[org.status] || org.status}
              </span>
              <h2>{org.name}</h2>
            </div>
            <Link className="ca-create-button" to={`/admin/organizations/${org.id}/edit`}>Edit Organisasi</Link>
          </div>
          <dl className="cc-detail-list">
            <div><dt>Fakultas / unit</dt><dd>{org.faculty || "-"}</dd></div>
            <div><dt>Email organisasi</dt><dd>{org.contact_email || "-"}</dd></div>
            <div><dt>Telepon organisasi</dt><dd>{org.contact_phone || "-"}</dd></div>
            <div><dt>Alamat sekretariat</dt><dd>{org.address || "-"}</dd></div>
            <div><dt>Deskripsi</dt><dd>{org.description || "-"}</dd></div>
            <div><dt>Inventaris terdaftar</dt><dd>{invCount} jenis barang</dd></div>
            <div>
              <dt>Pengurus</dt>
              <dd>
                {contacts.length === 0
                  ? "-"
                  : contacts.map((c) => <div key={c.id}>{c.full_name} · {c.phone}</div>)}
              </dd>
            </div>
            <div><dt>Terdaftar sejak</dt><dd>{formatLongDate(org.created_at)}</dd></div>
          </dl>
        </section>
      )}
    </AdminLayout>
  );
}

export function AdminOrganizationEdit() {
  const { organizationId } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let on = true;
    supabase.from("organizations").select("*").eq("id", organizationId).maybeSingle().then(({ data, error: e }) => {
      if (!on) return;
      if (e) setError(e.message);
      if (data) {
        setForm({
          name: data.name || "",
          faculty: data.faculty || "",
          contact_email: data.contact_email || "",
          contact_phone: data.contact_phone || "",
          address: data.address || "",
          description: data.description || "",
          status: data.status || "active",
        });
      }
      setLoading(false);
    });
    return () => { on = false; };
  }, [organizationId]);

  function update(e) {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    setError("");
  }

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    const { error: err } = await supabase
      .from("organizations")
      .update({
        name: form.name.trim(),
        faculty: form.faculty.trim() || null,
        contact_email: form.contact_email.trim() || null,
        contact_phone: form.contact_phone.trim() || null,
        address: form.address.trim() || null,
        description: form.description.trim() || null,
        status: form.status,
        updated_at: new Date().toISOString(),
      })
      .eq("id", organizationId);
    setSaving(false);
    if (err) return setError(err.message);
    navigate(`/admin/organizations/${organizationId}`);
  }

  return (
    <AdminLayout title="Edit Organisasi">
      <Link className="ca-back-link" to={`/admin/organizations/${organizationId}`}>← Kembali ke detail</Link>
      <StateMessage loading={loading} error={!form ? error : ""} />
      {form && (
        <form className="ca-card ca-admin-form" onSubmit={submit}>
          <label className="ca-form-field">Nama organisasi<input name="name" value={form.name} onChange={update} required /></label>
          <label className="ca-form-field">Fakultas / unit<input name="faculty" value={form.faculty} onChange={update} /></label>
          <label className="ca-form-field">Email organisasi<input name="contact_email" type="email" value={form.contact_email} onChange={update} /></label>
          <label className="ca-form-field">Telepon organisasi<input name="contact_phone" value={form.contact_phone} onChange={update} /></label>
          <label className="ca-form-field">Alamat sekretariat<input name="address" value={form.address} onChange={update} /></label>
          <label className="ca-form-field">Deskripsi<textarea name="description" rows="3" value={form.description} onChange={update} /></label>
          <label className="ca-form-field">
            Status
            <select name="status" value={form.status} onChange={update}>
              <option value="active">Aktif</option>
              <option value="inactive">Nonaktif</option>
            </select>
          </label>
          {error && <p className="cc-form-error" role="alert">{error}</p>}
          <button className="ca-action-primary" disabled={saving} type="submit">
            {saving ? "Menyimpan..." : "Simpan Perubahan"}
          </button>
        </form>
      )}
    </AdminLayout>
  );
}

/* ===== Inventaris ===== */
export function AdminInventory() {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("Semua Kategori");
  const [condition, setCondition] = useState("Semua Kondisi");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let on = true;
    async function load() {
      const { data, error: e } = await supabase.from("inventories").select("*").order("name");
      if (!on) return;
      if (e) {
        setError(e.message);
        setLoading(false);
        return;
      }
      const orgs = await fetchIn("organizations", "id, name", "id", data.map((i) => i.organization_id));
      const orgMap = Object.fromEntries(orgs.map((o) => [o.id, o.name]));
      setRows(data.map((i) => ({ ...i, ownerName: orgMap[i.organization_id] || "-" })));
      setLoading(false);
    }
    load();
    return () => { on = false; };
  }, []);

  const totalUnits = rows.reduce((s, r) => s + Number(r.total_stock || 0), 0);
  const perCategory = categories.map((c) => {
    const list = rows.filter((r) => r.category === c);
    return { name: c, units: list.reduce((s, r) => s + Number(r.total_stock || 0), 0), kinds: list.length };
  });

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return rows.filter(
      (r) =>
        `${r.name} ${r.ownerName}`.toLowerCase().includes(q) &&
        (category === "Semua Kategori" || r.category === category) &&
        (condition === "Semua Kondisi" || conditionLabels[r.condition] === condition)
    );
  }, [rows, search, category, condition]);

  return (
    <AdminLayout title="Manajemen Inventaris" subtitle="Pantau data inventaris yang dibagikan oleh seluruh organisasi.">
      <div className="ca-stats" style={gridStyle}>
        <article className="ca-stat">
          <span>Total Inventaris</span>
          <strong>{totalUnits}</strong>
          <small>{rows.length} jenis barang</small>
        </article>
        {perCategory.map((c) => (
          <article className="ca-stat" key={c.name}>
            <span>{c.name}</span>
            <strong>{c.units}</strong>
            <small>{c.kinds} jenis barang</small>
          </article>
        ))}
      </div>

      <section className="ca-card">
        <div className="ca-toolbar">
          <input placeholder="Cari nama barang atau pemilik..." value={search} onChange={(e) => setSearch(e.target.value)} />
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option>Semua Kategori</option>
            {categories.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select value={condition} onChange={(e) => setCondition(e.target.value)}>
            <option>Semua Kondisi</option>
            {Object.values(conditionLabels).map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
        <StateMessage loading={loading} error={error} />
        <div className="ca-table-wrap">
          <table>
            <thead>
              <tr>
                {["Nama Barang", "Kategori", "Pemilik", "Jumlah", "Kondisi", "Aksi"].map((h) => <th key={h}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id}>
                  <td>{r.name}</td>
                  <td>{r.category || "-"}</td>
                  <td>{r.ownerName}</td>
                  <td>{r.available_stock}/{r.total_stock}</td>
                  <td>{conditionLabels[r.condition] || r.condition}</td>
                  <td><Link className="ca-row-action" to={`/admin/inventory/${r.id}`}>Detail</Link></td>
                </tr>
              ))}
              {!loading && filtered.length === 0 && (
                <tr><td colSpan="6" style={{ textAlign: "center" }}>Tidak ada inventaris.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </AdminLayout>
  );
}

export function AdminInventoryDetail() {
  const { inventoryId } = useParams();
  const [item, setItem] = useState(null);
  const [ownerName, setOwnerName] = useState("-");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let on = true;
    async function load() {
      const { data, error: e } = await supabase.from("inventories").select("*").eq("id", inventoryId).maybeSingle();
      if (!on) return;
      if (e) setError(e.message);
      setItem(data || null);
      if (data) {
        const { data: o } = await supabase.from("organizations").select("name").eq("id", data.organization_id).maybeSingle();
        if (on) setOwnerName(o?.name || "-");
      }
      if (on) setLoading(false);
    }
    load();
    return () => { on = false; };
  }, [inventoryId]);

  return (
    <AdminLayout title="Detail Inventaris">
      <Link className="ca-back-link" to="/admin/inventory">← Kembali ke inventaris</Link>
      <StateMessage loading={loading} error={error} />
      {!loading && !item && !error && <section className="ca-card"><p>Data inventaris tidak tersedia.</p></section>}
      {item && (
        <section className="ca-card ca-admin-detail">
          <div className="ca-admin-detail-heading">
            <div>
              <span className={`ca-status ${item.is_active ? "green" : "red"}`}>{item.is_active ? "Aktif" : "Nonaktif"}</span>
              <h2>{item.name}</h2>
            </div>
            <Link className="ca-create-button" to={`/admin/inventory/${item.id}/edit`}>Edit Inventaris</Link>
          </div>
          {item.image_url && (
            <img src={item.image_url} alt={item.name} style={{ maxWidth: 260, maxHeight: 260, borderRadius: 8, objectFit: "cover", marginBottom: 12 }} />
          )}
          <dl className="cc-detail-list">
            <div><dt>Kategori</dt><dd>{item.category || "-"}</dd></div>
            <div><dt>Pemilik</dt><dd>{ownerName}</dd></div>
            <div><dt>Stok total</dt><dd>{item.total_stock} unit</dd></div>
            <div><dt>Stok tersedia</dt><dd>{item.available_stock} unit</dd></div>
            <div><dt>Kondisi</dt><dd>{conditionLabels[item.condition] || item.condition}</dd></div>
            <div><dt>Lokasi penyimpanan</dt><dd>{item.location || "-"}</dd></div>
            <div><dt>Deskripsi</dt><dd>{item.description || "-"}</dd></div>
            <div>
              <dt>Biaya sewa</dt>
              <dd>
                {item.rental_type === "berbayar" && Number(item.rental_price) > 0
                  ? `${rupiah(item.rental_price)} / ${item.rental_duration_value} ${item.rental_duration_unit} / unit`
                  : "Gratis"}
              </dd>
            </div>
            <div><dt>Ketentuan jika rusak</dt><dd>{item.damage_terms || "-"}</dd></div>
            <div><dt>Ketentuan jika hilang</dt><dd>{item.lost_terms || "-"}</dd></div>
            <div><dt>Catatan</dt><dd>{item.notes || "-"}</dd></div>
          </dl>
        </section>
      )}
    </AdminLayout>
  );
}

export function AdminInventoryEdit() {
  const { inventoryId } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState(null);
  const [borrowed, setBorrowed] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let on = true;
    supabase.from("inventories").select("*").eq("id", inventoryId).maybeSingle().then(({ data, error: e }) => {
      if (!on) return;
      if (e) setError(e.message);
      if (data) {
        setBorrowed(Number(data.total_stock) - Number(data.available_stock));
        setForm({
          name: data.name || "",
          category: data.category || "Lainnya",
          total_stock: String(data.total_stock ?? 1),
          condition: data.condition || "good",
          location: data.location || "",
          description: data.description || "",
          is_active: data.is_active ? "true" : "false",
        });
      }
      setLoading(false);
    });
    return () => { on = false; };
  }, [inventoryId]);

  function update(e) {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    setError("");
  }

  async function submit(e) {
    e.preventDefault();
    const total = Number(form.total_stock);
    if (total < 1) return setError("Stok total tidak valid.");
    if (total < borrowed) return setError(`Stok total tidak boleh kurang dari ${borrowed} unit yang sedang dipinjam.`);

    setSaving(true);
    const { error: err } = await supabase
      .from("inventories")
      .update({
        name: form.name.trim(),
        category: form.category,
        total_stock: total,
        condition: form.condition,
        location: form.location.trim() || null,
        description: form.description.trim(),
        is_active: form.is_active === "true",
      })
      .eq("id", inventoryId);
    setSaving(false);
    if (err) return setError(err.message);
    navigate(`/admin/inventory/${inventoryId}`);
  }

  return (
    <AdminLayout title="Edit Inventaris">
      <Link className="ca-back-link" to={`/admin/inventory/${inventoryId}`}>← Kembali ke detail</Link>
      <StateMessage loading={loading} error={!form ? error : ""} />
      {form && (
        <form className="ca-card ca-admin-form" onSubmit={submit}>
          <label className="ca-form-field">Nama barang<input name="name" value={form.name} onChange={update} required /></label>
          <label className="ca-form-field">
            Kategori
            <select name="category" value={form.category} onChange={update}>
              {categories.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label className="ca-form-field">
            Stok total
            <input name="total_stock" type="number" min="1" value={form.total_stock} onChange={update} required />
            <small>Stok tersedia dihitung otomatis dari peminjaman aktif.</small>
          </label>
          <label className="ca-form-field">
            Kondisi
            <select name="condition" value={form.condition} onChange={update}>
              {Object.entries(conditionLabels).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
          <label className="ca-form-field">Lokasi penyimpanan<input name="location" value={form.location} onChange={update} /></label>
          <label className="ca-form-field">Deskripsi<textarea name="description" rows="3" value={form.description} onChange={update} /></label>
          <label className="ca-form-field">
            Status
            <select name="is_active" value={form.is_active} onChange={update}>
              <option value="true">Aktif (tampil di katalog)</option>
              <option value="false">Nonaktif (disembunyikan)</option>
            </select>
          </label>
          {error && <p className="cc-form-error" role="alert">{error}</p>}
          <button className="ca-action-primary" disabled={saving} type="submit">
            {saving ? "Menyimpan..." : "Simpan Perubahan"}
          </button>
        </form>
      )}
    </AdminLayout>
  );
}

/* ===== Peminjaman ===== */
function AdminLoanDialog({ loan, onClose }) {
  const dialogRef = useRef(null);
  const [events, setEvents] = useState([]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog.open) dialog.showModal();
  }, []);

  useEffect(() => {
    let on = true;
    supabase
      .from("borrowing_events")
      .select("*")
      .eq("borrowing_item_id", loan.id)
      .order("created_at", { ascending: true })
      .then(({ data }) => on && setEvents(data || []));
    return () => { on = false; };
  }, [loan.id]);

  return (
    <dialog className="cc-dialog" ref={dialogRef} onClose={onClose}>
      <div className="cc-panel-heading">
        <div>
          <h2>{loan.itemName}</h2>
          <p>#{loan.code}</p>
        </div>
        <button className="cc-outline-button" type="button" onClick={() => dialogRef.current.close()}>
          Tutup
        </button>
      </div>

      <dl className="cc-detail-list">
        <div><dt>Status</dt><dd>{loan.statusLabel}</dd></div>
        <div><dt>Pemilik barang</dt><dd>{loan.ownerName}</dd></div>
        <div><dt>Peminjam</dt><dd>{loan.borrowerName}</dd></div>
        <div>
          <dt>Kontak peminjam</dt>
          <dd>{loan.contactName ? `${loan.contactName} · ${loan.contactPhone}` : "-"}</dd>
        </div>
        <div><dt>Jumlah</dt><dd>{loan.quantity} unit</dd></div>
        <div><dt>Kegiatan</dt><dd>{loan.eventName || "-"}</dd></div>
        <div><dt>Periode pinjam</dt><dd>{formatDate(loan.startDate)} – {formatDate(loan.endDate)}</dd></div>
        <div><dt>Lokasi pengambilan</dt><dd>{loan.pickupLocation || "-"}</dd></div>
        <div><dt>Tujuan / catatan</dt><dd>{loan.notes || "-"}</dd></div>
        <div><dt>Diambil</dt><dd>{formatDateTime(loan.pickedUpAt)}</dd></div>
        <div><dt>Dikembalikan</dt><dd>{formatDateTime(loan.actualReturnDate)}</dd></div>
        <div><dt>Biaya sewa</dt><dd>{feeSummary(loan)}</dd></div>
        {isPaid(loan) && loan.status === "returned" && (
          <div>
            <dt>Pembayaran</dt>
            <dd>
              {loan.paymentStatus === "paid"
                ? `Lunas (${loan.paymentMethod || "-"}, ${formatDateTime(loan.paidAt)})`
                : "Belum dibayar"}
            </dd>
          </div>
        )}
        {loan.decisionNote && <div><dt>Catatan pemilik</dt><dd>{loan.decisionNote}</dd></div>}
      </dl>

      <div className="loan-timeline">
        <h3>Riwayat</h3>
        {events.length === 0 ? (
          <small className="cc-muted">Belum ada catatan.</small>
        ) : (
          <ol>
            {events.map((ev) => (
              <li key={ev.id}>
                <strong>{EVENT_LABEL[ev.event_type] || ev.event_type}</strong>
                {ev.amount != null && Number(ev.amount) > 0 && <span> · {rupiah(ev.amount)}</span>}
                <small>
                  {formatDateTime(ev.created_at)}
                  {ev.actor_org_name ? ` · ${ev.actor_org_name}` : ""}
                </small>
                {ev.note && <small>Catatan: {ev.note}</small>}
              </li>
            ))}
          </ol>
        )}
      </div>
    </dialog>
  );
}

export function AdminPeminjaman() {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("Semua Status");
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let on = true;
    async function load() {
      try {
        const { data: items, error: e } = await supabase
          .from("borrowing_items")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(500);
        if (e) throw e;

        const reqs = await fetchIn("borrowing_requests", "*", "id", items.map((i) => i.borrowing_request_id));
        const invs = await fetchIn("inventories", "id, name, organization_id", "id", items.map((i) => i.inventory_id));
        const orgs = await fetchIn("organizations", "id, name", "id", [
          ...invs.map((i) => i.organization_id),
          ...reqs.map((r) => r.borrower_organization_id),
        ]);

        const reqMap = Object.fromEntries(reqs.map((r) => [r.id, r]));
        const invMap = Object.fromEntries(invs.map((i) => [i.id, i]));
        const orgMap = Object.fromEntries(orgs.map((o) => [o.id, o.name]));

        const built = items.map((item) => {
          const req = reqMap[item.borrowing_request_id] || {};
          const inv = invMap[item.inventory_id] || {};
          return {
            id: item.id,
            code: String(item.id).slice(0, 8).toUpperCase(),
            itemName: inv.name || "-",
            ownerName: orgMap[inv.organization_id] || "-",
            borrowerName: orgMap[req.borrower_organization_id] || "-",
            contactName: req.contact_name,
            contactPhone: req.contact_phone,
            quantity: item.quantity,
            status: item.status,
            statusLabel: STATUS_LABEL[item.status] || item.status,
            decisionNote: item.decision_note,
            eventName: req.event_name,
            startDate: req.start_date,
            endDate: req.end_date,
            pickupLocation: req.pickup_location,
            notes: req.notes,
            createdAt: req.created_at || item.created_at,
            rentalType: item.rental_type,
            unitPrice: item.unit_price,
            durVal: item.rental_duration_value,
            durUnit: item.rental_duration_unit,
            totalFee: item.total_fee,
            paymentStatus: item.payment_status,
            paidAt: item.paid_at,
            paymentMethod: item.payment_method,
            pickedUpAt: item.picked_up_at,
            actualReturnDate: item.actual_return_date,
          };
        });
        if (on) setRows(built);
      } catch (e) {
        if (on) setError(e.message || "Gagal memuat data peminjaman.");
      } finally {
        if (on) setLoading(false);
      }
    }
    load();
    return () => { on = false; };
  }, []);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return rows.filter(
      (r) =>
        (status === "Semua Status" || r.statusLabel === status) &&
        `${r.code} ${r.itemName} ${r.ownerName} ${r.borrowerName} ${r.eventName || ""}`
          .toLowerCase()
          .includes(q)
    );
  }, [rows, search, status]);

  return (
    <AdminLayout title="Peminjaman" subtitle="Seluruh peminjaman di CampusCycle (500 terbaru).">
      <section className="ca-card">
        <div className="ca-toolbar">
          <input
            placeholder="Cari kode, barang, atau organisasi..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option>Semua Status</option>
            {Object.values(STATUS_LABEL).map((l) => <option key={l}>{l}</option>)}
          </select>
        </div>
        <StateMessage loading={loading} error={error} />
        <div className="ca-table-wrap">
          <table>
            <thead>
              <tr>
                {["Kode", "Barang", "Pemilik", "Peminjam", "Periode", "Status", "Aksi"].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id}>
                  <td><b>#{r.code}</b></td>
                  <td>{r.itemName} ({r.quantity})</td>
                  <td>{r.ownerName}</td>
                  <td>{r.borrowerName}</td>
                  <td>{formatDate(r.startDate)} – {formatDate(r.endDate)}</td>
                  <td>
                    <span className={`loan-status-pill ${r.statusLabel.toLowerCase().replaceAll(" ", "-")}`}>
                      {r.statusLabel}
                    </span>
                  </td>
                  <td>
                    <button className="ca-row-action" type="button" onClick={() => setSelected(r)}>
                      Detail
                    </button>
                  </td>
                </tr>
              ))}
              {!loading && filtered.length === 0 && (
                <tr><td colSpan="7" style={{ textAlign: "center" }}>Belum ada peminjaman.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {selected && (
        <AdminLoanDialog key={selected.id} loan={selected} onClose={() => setSelected(null)} />
      )}
    </AdminLayout>
  );
}

/* ===== Akun ===== */
export function AdminAccount() {
  const navigate = useNavigate();
  const { user, clearSession } = useSession();
  const [loggingOut, setLoggingOut] = useState(false);

  async function logout() {
    setLoggingOut(true);
    await clearSession();
    navigate("/login");
  }

  return (
    <AdminLayout title="Akun Administrator" subtitle="Informasi akun administrator CampusCycle.">
      <section className="ca-card ca-admin-form">
        <div className="ca-card-head">
          <div>
            <h2>Profil administrator</h2>
          </div>
        </div>
        <label className="ca-form-field">Nama<input value={user?.name || ""} readOnly disabled /></label>
        <label className="ca-form-field">Email<input value={user?.email || ""} readOnly disabled /></label>
        <label className="ca-form-field">Peran<input value="Administrator" readOnly disabled /></label>
      </section>

      <section className="ca-card">
        <div className="ca-card-head">
          <div>
            <h2>Keluar dari akun</h2>
            <p>Akhiri sesi dan kembali ke halaman login.</p>
          </div>
          <button className="ca-action-primary" type="button" onClick={logout} disabled={loggingOut}>
            {loggingOut ? "Keluar..." : "Logout"}
          </button>
        </div>
      </section>
    </AdminLayout>
  );
}
