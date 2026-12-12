import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import DashboardLayout from "../components/DashboardLayout";
import { useSession } from "../context/SessionContext";
import { waLink } from "../lib/phone";
import { supabase } from "../lib/supabase";
import "../styles/Dashboard.css";

const categories = [
  "Semua Kategori",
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

const conditions = ["Semua Kondisi", "Sangat Baik", "Baik", "Perlu Perbaikan", "Rusak"];

const emptyLoanForm = {
  quantity: "1",
  eventName: "",
  eventDate: "",
  startDate: "",
  endDate: "",
  pickupLocation: "",
  contactId: "",
  purpose: "",
};

function resolveImageUrl(value, bucket = "inventory-images") {
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  return supabase.storage.from(bucket).getPublicUrl(value).data.publicUrl;
}

function ItemCard({ item, onOpen }) {
  const available = Number(item.available_stock) > 0;

  return (
    <article className="cc-inventory-card cc-card">
      <div
        style={{
          width: "100%",
          aspectRatio: "4 / 3",
          background: "#f1f5f9",
          display: "grid",
          placeItems: "center",
          overflow: "hidden",
          borderRadius: "8px 8px 0 0",
        }}
      >
        {item.imageUrl ? (
          <img
            src={item.imageUrl}
            alt={item.name}
            loading="lazy"
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        ) : (
          <span style={{ fontSize: 40 }}>📦</span>
        )}
      </div>
      <div className="cc-item-body">
        <div className="cc-card-top">
          <small>{item.category || "Lainnya"}</small>
          <span className={`cc-status ${available ? "status-green" : "status-yellow"}`}>
            {available ? "Tersedia" : "Tidak Tersedia"}
          </span>
        </div>
        <h3>{item.name}</h3>
        <p>{item.organizationName}</p>
        {item.reason && (
          <p className="cc-muted">
            💡 {item.reason}
            {item.suggestedQty ? ` (disarankan ${item.suggestedQty} unit)` : ""}
          </p>
        )}
        <div className="cc-item-meta">
          <span>{item.available_stock}/{item.total_stock} unit</span>
          <span>Kondisi: {conditionLabels[item.condition] || item.condition}</span>
        </div>
        <button className="cc-outline-button cc-button-full" type="button" onClick={() => onOpen(item)}>
          Lihat Detail
        </button>
      </div>
    </article>
  );
}

function ItemDialog({ item, onClose, canBorrow, isAuthenticated, user, onRequireLogin, onLoanCreated }) {
  const dialogRef = useRef(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyLoanForm);
  const [activeImage, setActiveImage] = useState(item.imageUrl || "");
  const [ownerContacts, setOwnerContacts] = useState([]);
  const [myContacts, setMyContacts] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });

  const isOwnItem = canBorrow && user?.organizationId === item.organization_id;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog.open) dialog.showModal();
  }, []);

  useEffect(() => {
    let on = true;
    async function loadContacts() {
      if (!isAuthenticated) return;
      const { data: owner } = await supabase
        .from("organization_contacts")
        .select("id, full_name, phone")
        .eq("organization_id", item.organization_id)
        .order("created_at", { ascending: true });
      if (on) setOwnerContacts(owner || []);

      if (canBorrow && user?.organizationId) {
        const { data: mine } = await supabase
          .from("organization_contacts")
          .select("id, full_name, phone")
          .eq("organization_id", user.organizationId)
          .order("created_at", { ascending: true });
        if (on) setMyContacts(mine || []);
      }
    }
    loadContacts();
    return () => {
      on = false;
    };
  }, [item.organization_id, isAuthenticated, canBorrow, user?.organizationId]);

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setMessage({ type: "", text: "" });
  }

  async function submitLoan(event) {
    event.preventDefault();

    if (!canBorrow || !user?.id || !user?.organizationId) {
      setMessage({
        type: "error",
        text: "Hanya akun organisasi yang dapat mengajukan peminjaman.",
      });
      return;
    }

    const qty = Number(form.quantity);
    if (qty < 1 || qty > Number(item.available_stock)) {
      setMessage({ type: "error", text: "Jumlah yang diminta melebihi stok tersedia." });
      return;
    }

    if (form.endDate < form.startDate) {
      setMessage({ type: "error", text: "Tanggal pengembalian tidak boleh sebelum tanggal pinjam." });
      return;
    }

    if (!form.contactId) {
      setMessage({ type: "error", text: "Pilih pengurus yang bisa dihubungi pemilik barang." });
      return;
    }

    setSubmitting(true);
    try {
      const eventDateValue = form.eventDate || form.startDate;

      const { data: requestRow, error: reqError } = await supabase
        .from("borrowing_requests")
        .insert({
          requested_by: user.id,
          borrower_organization_id: user.organizationId,
          contact_id: form.contactId,
          event_name: form.eventName.trim(),
          event_description: form.purpose.trim(),
          event_date: eventDateValue,
          start_date: form.startDate,
          end_date: form.endDate,
          pickup_location: form.pickupLocation.trim() || item.location || null,
          notes: form.purpose.trim(),
          status: "pending",
        })
        .select("id")
        .single();

      if (reqError) throw reqError;

      const { error: itemError } = await supabase
        .from("borrowing_items")
        .insert({
          borrowing_request_id: requestRow.id,
          inventory_id: item.id,
          quantity: qty,
          status: "pending",
        });

      if (itemError) throw itemError;

      // Berhasil: tidak ada pesan, dialog langsung ditutup dan pengguna
      // diarahkan ke detail pengajuan di halaman Peminjaman.
      if (onLoanCreated) onLoanCreated(requestRow.id);
    } catch (err) {
      setMessage({
        type: "error",
        text: err?.message || "Gagal menyimpan pengajuan peminjaman.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <dialog className="cc-dialog" ref={dialogRef} onClose={onClose} aria-labelledby="item-title">
      <div className="cc-panel-heading">
        <div>
          <h2 id="item-title">{item.name}</h2>
          <p>Milik {item.organizationName}</p>
        </div>
        <button className="cc-dialog-close" type="button" aria-label="Tutup" onClick={() => dialogRef.current.close()}>
          ×
        </button>
      </div>

      {activeImage && (
        <div style={{ marginBottom: 12 }}>
          <img
            src={activeImage}
            alt={item.name}
            style={{ width: "100%", maxHeight: 280, objectFit: "cover", borderRadius: 8 }}
          />
          {item.images.length > 1 && (
            <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
              {item.images.map((src) => (
                <img
                  key={src}
                  src={src}
                  alt=""
                  onClick={() => setActiveImage(src)}
                  style={{
                    width: 56,
                    height: 56,
                    objectFit: "cover",
                    borderRadius: 6,
                    cursor: "pointer",
                    border: src === activeImage ? "2px solid #16a34a" : "2px solid transparent",
                  }}
                />
              ))}
            </div>
          )}
        </div>
      )}

      <dl className="cc-detail-list">
        <div><dt>Kategori</dt><dd>{item.category || "Lainnya"}</dd></div>
        <div><dt>Kondisi</dt><dd>{conditionLabels[item.condition] || item.condition}</dd></div>
        <div><dt>Stok tersedia</dt><dd>{item.available_stock} dari {item.total_stock} unit</dd></div>
        <div><dt>Lokasi</dt><dd>{item.location || item.organizationName}</dd></div>
        <div>
          <dt>Biaya sewa</dt>
          <dd>
            {item.rental_type === "berbayar" && Number(item.rental_price) > 0
              ? `Rp ${Number(item.rental_price).toLocaleString("id-ID")} / ${item.rental_duration_value} ${item.rental_duration_unit} / unit`
              : "Gratis"}
          </dd>
        </div>
        {isAuthenticated && (
          <div>
            <dt>Kontak pemilik</dt>
            <dd>
              {ownerContacts.length === 0
                ? "Belum ada kontak"
                : ownerContacts.map((c) => (
                    <div key={c.id}>
                      {c.full_name} ·{" "}
                      <a href={waLink(c.phone)} target="_blank" rel="noreferrer">{c.phone}</a>
                    </div>
                  ))}
            </dd>
          </div>
        )}
      </dl>

      {!showForm ? (
        canBorrow ? (
          isOwnItem ? (
            <p className="cc-muted cc-dialog-action">
              Ini barang milik organisasimu. Kelola di halaman Inventaris.
            </p>
          ) : (
            <button
              className="cc-button cc-dialog-action"
              type="button"
              disabled={Number(item.available_stock) < 1}
              onClick={() => {
                setForm({ ...emptyLoanForm, contactId: myContacts[0]?.id || "" });
                setShowForm(true);
              }}
            >
              Ajukan Peminjaman
            </button>
          )
        ) : (
          <div className="cc-dialog-action">
            <p className="cc-form-error" role="status">
              {isAuthenticated
                ? "Akun ini belum terhubung ke organisasi, jadi hanya bisa melihat detail barang."
                : "Kamu bisa melihat detail barang. Masuk sebagai organisasi untuk mengajukan peminjaman."}
            </p>
            {!isAuthenticated && (
              <button className="cc-button cc-button-full" type="button" onClick={onRequireLogin}>
                Masuk untuk Meminjam
              </button>
            )}
          </div>
        )
      ) : (
        <form className="cc-loan-form" onSubmit={submitLoan}>
          <h3>Formulir Peminjaman ({user?.organization})</h3>
          <div className="cc-form-grid">
            <label>
              Jumlah unit
              <input
                name="quantity"
                type="number"
                min="1"
                max={item.available_stock}
                required
                value={form.quantity}
                onChange={updateField}
              />
            </label>
            <label>
              Nama kegiatan
              <input
                name="eventName"
                required
                placeholder="Contoh: Seminar Nasional"
                value={form.eventName}
                onChange={updateField}
              />
            </label>
            <label>
              Tanggal mulai pinjam
              <input
                name="startDate"
                type="date"
                required
                value={form.startDate}
                onChange={updateField}
              />
            </label>
            <label>
              Tanggal pengembalian
              <input
                name="endDate"
                type="date"
                required
                min={form.startDate}
                value={form.endDate}
                onChange={updateField}
              />
            </label>
            <label>
              Tanggal acara (opsional)
              <input
                name="eventDate"
                type="date"
                value={form.eventDate}
                onChange={updateField}
              />
            </label>
            <label>
              Lokasi pengambilan
              <input
                name="pickupLocation"
                placeholder={item.location || "Lokasi kampus / sekretariat"}
                value={form.pickupLocation}
                onChange={updateField}
              />
            </label>
            <label className="cc-full-field">
              Pengurus yang dihubungi
              {myContacts.length === 0 ? (
                <small className="cc-form-error">
                  Organisasimu belum punya pengurus. Tambahkan dulu di halaman Profil.
                </small>
              ) : (
                <select name="contactId" required value={form.contactId} onChange={updateField}>
                  <option value="">Pilih pengurus</option>
                  {myContacts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.full_name} ({c.phone})
                    </option>
                  ))}
                </select>
              )}
            </label>
            <label className="cc-full-field">
              Tujuan dan catatan penggunaan
              <textarea
                name="purpose"
                rows="3"
                required
                placeholder="Jelaskan kebutuhan dan lokasi kegiatan."
                value={form.purpose}
                onChange={updateField}
              />
            </label>
          </div>

          {message.type === "error" && message.text && (
            <p className="cc-form-error" role="alert">
              {message.text}
            </p>
          )}

          <button
            className="cc-button cc-dialog-action"
            disabled={submitting || myContacts.length === 0}
            type="submit"
          >
            {submitting ? "Mengirim..." : "Kirim Pengajuan"}
          </button>
        </form>
      )}
    </dialog>
  );
}

export default function Beranda() {
  const navigate = useNavigate();
  const { user, isAuthenticated, isOrganization, canBorrow } = useSession();

  const [items, setItems] = useState([]);
  const [loadingItems, setLoadingItems] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("Semua Kategori");
  const [condition, setCondition] = useState("Semua Kondisi");
  const [availability, setAvailability] = useState("Semua Barang");
  const [selectedItem, setSelectedItem] = useState(null);
  const [eventDescription, setEventDescription] = useState("");
  const [recommendations, setRecommendations] = useState([]);
  const [plannerMessage, setPlannerMessage] = useState("");
  const [plannerLoading, setPlannerLoading] = useState(false);
  const [plannerMissing, setPlannerMissing] = useState([]);

  async function fetchInventories() {
    setLoadingItems(true);
    setLoadError("");

    try {
      const { data: invRows, error: invError } = await supabase
        .from("inventories")
        .select("id, organization_id, name, description, category, condition, total_stock, available_stock, location, is_active, rental_type, rental_price, rental_duration_value, rental_duration_unit, image_url")
        .eq("is_active", true)
        .order("name", { ascending: true });

      if (invError) throw invError;

      const orgIds = [...new Set((invRows || []).map((r) => r.organization_id).filter(Boolean))];
      let orgMap = {};

      if (orgIds.length > 0) {
        const { data: orgRows } = await supabase
          .from("organizations")
          .select("id, name")
          .in("id", orgIds);

        if (orgRows) {
          orgMap = Object.fromEntries(orgRows.map((o) => [o.id, o.name]));
        }
      }

      const invIds = (invRows || []).map((r) => r.id);
      const imageMap = {};
      if (invIds.length > 0) {
        const { data: imgRows } = await supabase
          .from("inventory_images")
          .select("inventory_id, image_url, is_primary, created_at")
          .in("inventory_id", invIds)
          .order("is_primary", { ascending: false })
          .order("created_at", { ascending: true });

        (imgRows || []).forEach((img) => {
          if (!imageMap[img.inventory_id]) imageMap[img.inventory_id] = [];
          imageMap[img.inventory_id].push(img.image_url);
        });
      }

      const normalized = (invRows || []).map((row) => {
        const gallery = imageMap[row.id] || [];
        const fallback = resolveImageUrl(row.image_url);
        const images = gallery.length ? gallery : fallback ? [fallback] : [];
        return {
          ...row,
          organizationName: orgMap[row.organization_id] || "Organisasi UNAIR",
          images,
          imageUrl: images[0] || "",
        };
      });

      setItems(normalized);
    } catch (err) {
      setLoadError(err?.message || "Gagal memuat data inventaris.");
    } finally {
      setLoadingItems(false);
    }
  }

  useEffect(() => {
    fetchInventories();
  }, []);

  const filteredItems = useMemo(() => {
    const keyword = search.toLowerCase();

    return items.filter(
      (item) =>
        (item.name.toLowerCase().includes(keyword) ||
          item.organizationName.toLowerCase().includes(keyword)) &&
        (category === "Semua Kategori" || item.category === category) &&
        (condition === "Semua Kondisi" || conditionLabels[item.condition] === condition) &&
        (availability === "Semua Barang" || Number(item.available_stock) > 0)
    );
  }, [items, search, category, condition, availability]);

  function resetPlanner() {
    setEventDescription("");
    setRecommendations([]);
    setPlannerMessage("");
    setPlannerMissing([]);
  }

  async function generateRecommendations(event) {
    event.preventDefault();

    if (eventDescription.trim().length < 10) {
      setRecommendations([]);
      setPlannerMissing([]);
      setPlannerMessage("Ceritakan kegiatanmu lebih lengkap (minimal beberapa kalimat).");
      return;
    }

    setPlannerLoading(true);
    setPlannerMessage("");
    setPlannerMissing([]);

    const { data, error } = await supabase.functions.invoke("event-planner", {
      body: { description: eventDescription.trim() },
    });
    setPlannerLoading(false);

    if (error || data?.error) {
      setRecommendations([]);
      setPlannerMessage(data?.error || "Gagal mendapatkan rekomendasi. Coba lagi sebentar.");
      return;
    }

    const byId = Object.fromEntries(items.map((i) => [i.id, i]));
    const results = (data.rekomendasi || [])
      .map((r) =>
        byId[r.inventory_id]
          ? { ...byId[r.inventory_id], reason: r.alasan, suggestedQty: r.jumlah }
          : null
      )
      .filter(Boolean);

    setRecommendations(results);
    setPlannerMissing(data.kebutuhan_tidak_tersedia || []);
    setPlannerMessage(
      results.length > 0
        ? data.ringkasan || `Ditemukan ${results.length} rekomendasi inventaris.`
        : "Belum ada barang yang cocok dengan kegiatanmu."
    );
  }

  return (
    <DashboardLayout
      title={isOrganization ? `Halo, ${user?.organization}!` : "Halo! Temukan inventaris dan rencanakan kebutuhan acara organisasimu!"}
    >
      <section className="cc-panel">
        <div className="cc-panel-heading">
          <div>
            <h2>AI Event Planner</h2>
            <p>Ceritakan konsep acaramu untuk mendapat rekomendasi inventaris.</p>
          </div>
        </div>

        <form className="cc-planner" onSubmit={generateRecommendations}>
          <label htmlFor="eventDescription">Deskripsi kegiatan</label>
          <textarea
            id="eventDescription"
            rows="3"
            placeholder="Contoh: Seminar nasional untuk 200 peserta, butuh sound system, mikrofon, dan dokumentasi."
            value={eventDescription}
            onChange={(e) => setEventDescription(e.target.value)}
          />
          <div style={{ display: "flex", gap: 8 }}>
            <button className="cc-button" type="submit" disabled={plannerLoading}>
              {plannerLoading ? "AI sedang menyusun rekomendasi..." : "Buat Rekomendasi"}
            </button>
            <button
              className="cc-outline-button"
              type="button"
              onClick={resetPlanner}
              disabled={
                plannerLoading ||
                (!eventDescription && recommendations.length === 0 && !plannerMessage)
              }
            >
              Reset
            </button>
          </div>
        </form>

        {plannerMessage && <p className="cc-muted" role="status">{plannerMessage}</p>}
        {plannerMissing.length > 0 && (
          <p className="cc-muted">
            Belum tersedia di CampusCycle: {plannerMissing.join(", ")}.
          </p>
        )}

        {recommendations.length > 0 && (
          <div className="cc-inventory-grid cc-planner-grid">
            {recommendations.map((item) => (
              <ItemCard key={item.id} item={item} onOpen={setSelectedItem} />
            ))}
          </div>
        )}
      </section>

      <section className="cc-catalog">
        <div className="cc-panel-heading">
          <div>
            <h2>Jelajahi Inventaris</h2>
            <p>Perlengkapan acara dari berbagai organisasi mahasiswa UNAIR.</p>
          </div>
        </div>

        <div className="cc-toolbar">
          <input
            type="search"
            aria-label="Cari barang atau organisasi"
            placeholder="Cari nama barang atau organisasi..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select aria-label="Kategori" value={category} onChange={(e) => setCategory(e.target.value)}>
            {categories.map((option) => <option key={option}>{option}</option>)}
          </select>
          <select aria-label="Kondisi" value={condition} onChange={(e) => setCondition(e.target.value)}>
            {conditions.map((option) => <option key={option}>{option}</option>)}
          </select>
        </div>

        <div className="cc-filter-row">
          {["Semua Barang", "Tersedia"].map((filter) => (
            <button
              key={filter}
              type="button"
              className={`cc-filter ${availability === filter ? "active" : ""}`}
              onClick={() => setAvailability(filter)}
            >
              {filter}
            </button>
          ))}
          <small>Menampilkan {filteredItems.length} dari {items.length} barang</small>
        </div>

        {loadingItems ? (
          <div className="cc-panel">
            <p>Memuat daftar inventaris...</p>
          </div>
        ) : loadError ? (
          <div className="cc-panel">
            <p className="cc-form-error" role="alert">{loadError}</p>
          </div>
        ) : filteredItems.length > 0 ? (
          <div className="cc-inventory-grid">
            {filteredItems.map((item) => (
              <ItemCard key={item.id} item={item} onOpen={setSelectedItem} />
            ))}
          </div>
        ) : (
          <div className="cc-panel cc-empty-state">
            <h3>Barang tidak ditemukan</h3>
            <p>Coba gunakan kata kunci atau filter yang berbeda.</p>
          </div>
        )}
      </section>

      {selectedItem && (
        <ItemDialog
          key={selectedItem.id}
          item={selectedItem}
          canBorrow={canBorrow}
          isAuthenticated={isAuthenticated}
          user={user}
          onRequireLogin={() => navigate("/login")}
          onLoanCreated={(requestId) => {
            fetchInventories();
            setSelectedItem(null);
            navigate("/peminjaman", { state: { openRequestId: requestId } });
          }}
          onClose={() => setSelectedItem(null)}
        />
      )}
    </DashboardLayout>
  );
}