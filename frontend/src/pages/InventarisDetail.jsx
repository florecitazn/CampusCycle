import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import DashboardLayout from "../components/DashboardLayout.jsx";
import { useSession } from "../context/SessionContext";
import { supabase } from "../lib/supabase";
import {
  EVENT_LABEL, STATUS_LABEL, rupiah, formatDate, formatDateTime,
  isPaid, feeSummary, openDocument,
} from "../lib/loanDocs";
import "../styles/Inventaris.css";
import "../styles/Peminjaman.css";

const categories = [
  "Audio & Sound System",
  "Dokumentasi",
  "Perlengkapan Acara",
  "Publikasi",
  "Seni & Pertunjukan",
  "Lainnya",
];

const emptyForm = {
  name: "",
  category: "Audio & Sound System",
  totalQuantity: "1",
  condition: "good",
  location: "",
  notes: "",
  description: "",
  imageUrl: "",
  rentalType: "gratis",
  rentalPrice: "",
  rentalDurationValue: "1",
  rentalDurationUnit: "hari",
  damageTerms: "",
  lostTerms: "",
};

function formFromRow(row) {
  return {
    name: row.name || "",
    category: row.category || "Lainnya",
    totalQuantity: String(row.total_stock ?? 1),
    condition: row.condition || "good",
    location: row.location || "",
    notes: row.notes || "",
    description: row.description || "",
    imageUrl: row.image_url || "",
    rentalType: row.rental_type || "gratis",
    rentalPrice: row.rental_price ? String(row.rental_price) : "",
    rentalDurationValue: String(row.rental_duration_value || 1),
    rentalDurationUnit: row.rental_duration_unit || "hari",
    damageTerms: row.damage_terms || "",
    lostTerms: row.lost_terms || "",
  };
}

const isActiveStatus = (s) => s === "approved" || s === "borrowed";

// ---------- Dialog detail peminjaman ----------
function LoanDialog({ loan, onClose }) {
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

  const active = isActiveStatus(loan.status);

  return (
    <dialog className="cc-dialog" ref={dialogRef} onClose={onClose} onClick={(e) => e.target === dialogRef.current && dialogRef.current.close()}>
      <div className="cc-panel-heading">
        <div>
          <h2>Peminjaman #{loan.code}</h2>
          <p>{loan.itemName}</p>
        </div>
        <button className="cc-dialog-close" type="button" aria-label="Tutup" onClick={() => dialogRef.current.close()}>
          ×
        </button>
      </div>

      <dl className="cc-detail-list">
        <div><dt>Status</dt><dd>{loan.statusLabel}</dd></div>
        <div><dt>Peminjam</dt><dd>{loan.borrowerName}</dd></div>
        <div><dt>Kontak peminjam</dt><dd>{loan.contactName ? `${loan.contactName} · ${loan.contactPhone}` : "-"}</dd></div>
        <div><dt>Jumlah</dt><dd>{loan.quantity} unit</dd></div>
        <div><dt>Kegiatan</dt><dd>{loan.eventName || "-"}</dd></div>
        <div><dt>Periode pinjam</dt><dd>{formatDate(loan.startDate)} – {formatDate(loan.endDate)}</dd></div>
        <div><dt>Diambil</dt><dd>{formatDateTime(loan.pickedUpAt)}</dd></div>
        <div><dt>Dikembalikan</dt><dd>{formatDateTime(loan.actualReturnDate)}</dd></div>
        <div><dt>Biaya sewa</dt><dd>{feeSummary(loan)}</dd></div>
        {isPaid(loan) && loan.status === "returned" && (
          <div>
            <dt>Pembayaran</dt>
            <dd>
              {loan.paymentStatus === "paid"
                ? `Lunas (${loan.paymentMethod}, ${formatDateTime(loan.paidAt)})`
                : "Belum dibayar"}
            </dd>
          </div>
        )}
        {loan.decisionNote && <div><dt>Catatan pemilik</dt><dd>{loan.decisionNote}</dd></div>}
      </dl>

      <div className="loan-docs">
        <h3>Dokumen</h3>
        {(active || loan.status === "returned") && (
          <button className="cc-outline-button" type="button" onClick={() => openDocument("loan", loan)}>
            Bukti Peminjaman
          </button>
        )}
        {loan.status === "returned" && (
          <button className="cc-outline-button" type="button" onClick={() => openDocument("return", loan)}>
            Bukti Pengembalian
          </button>
        )}
        {!(active || loan.status === "returned") && (
          <small className="cc-muted">Dokumen tersedia setelah pengajuan disetujui.</small>
        )}
      </div>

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

// ---------- Halaman ----------
export default function InventarisDetail() {
  const { inventoryId } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated, isOrganization, loadingSession } = useSession();
  const organizationId = user?.organizationId;
  const isNew = inventoryId === "baru";

  const [form, setForm] = useState(emptyForm);
  const [inventory, setInventory] = useState(null);
  const fileInputRef = useRef(null);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [loading, setLoading] = useState(!isNew);
  const [notFound, setNotFound] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [loans, setLoans] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [selectedLoan, setSelectedLoan] = useState(null);

  async function loadAll() {
    if (isNew || !organizationId) return;
    setLoading(true);

    const { data: inv, error: invErr } = await supabase
      .from("inventories")
      .select("*")
      .eq("id", inventoryId)
      .eq("organization_id", organizationId)
      .maybeSingle();

    if (invErr || !inv) {
      setNotFound(true);
      setLoading(false);
      return;
    }
    setInventory(inv);
    setForm(formFromRow(inv));
    setImagePreview(inv.image_url || "");
    setLoading(false);

    await loadLoans(inv);
  }

  async function loadLoans(inv) {
    setLoadingLogs(true);
    try {
      const { data: items } = await supabase
        .from("borrowing_items")
        .select("*")
        .eq("inventory_id", inv.id);
      const itemRows = items || [];

      let reqs = [];
      if (itemRows.length > 0) {
        const reqIds = [...new Set(itemRows.map((i) => i.borrowing_request_id))];
        const { data: r } = await supabase
          .from("borrowing_requests")
          .select("*")
          .in("id", reqIds);
        reqs = r || [];
      }
      const reqMap = Object.fromEntries(reqs.map((r) => [r.id, r]));

      const orgIds = [...new Set([inv.organization_id, ...reqs.map((r) => r.borrower_organization_id)].filter(Boolean))];
      const { data: orgData } = await supabase.from("organizations").select("id, name").in("id", orgIds);
      const orgMap = Object.fromEntries((orgData || []).map((o) => [o.id, o.name]));

      const built = itemRows
        .map((item) => {
          const req = reqMap[item.borrowing_request_id] || {};
          return {
            id: item.id,
            code: String(item.id).slice(0, 8).toUpperCase(),
            itemName: inv.name,
            ownerName: orgMap[inv.organization_id] || "-",
            borrowerName: orgMap[req.borrower_organization_id] || "Organisasi UNAIR",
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
            createdAt: req.created_at || item.created_at,
            rentalType: item.rental_type,
            unitPrice: item.unit_price,
            durVal: item.rental_duration_value,
            durUnit: item.rental_duration_unit,
            totalFee: item.total_fee,
            paymentStatus: item.payment_status,
            paidAt: item.paid_at,
            paymentMethod: item.payment_method,
            paymentNote: item.payment_note,
            pickedUpAt: item.picked_up_at,
            decidedAt: item.decided_at,
            actualReturnDate: item.actual_return_date,
          };
        })
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      setLoans(built);
    } finally {
      setLoadingLogs(false);
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inventoryId, organizationId]);

  function updateField(event) {
    const { name, value } = event.target;
    setForm((c) => ({ ...c, [name]: value }));
    setError("");
    setSuccess("");
  }

  function handleImageChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("File harus berupa gambar (JPG, PNG, WEBP).");
    if (file.size > 2 * 1024 * 1024) return setError("Ukuran foto maksimal 2 MB.");
    setError("");
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  }

  function removeImage() {
    setImageFile(null);
    setImagePreview("");
    setForm((c) => ({ ...c, imageUrl: "" }));
  }

  async function save(event) {
    event.preventDefault();
    const total = Number(form.totalQuantity);
    const borrowedNow = inventory ? Number(inventory.total_stock) - Number(inventory.available_stock) : 0;

    if (total < 1) return setError("Jumlah total tidak valid.");
    if (total < borrowedNow) {
      return setError(`Total tidak boleh kurang dari ${borrowedNow} unit yang sedang dipinjam.`);
    }
    if (form.rentalType === "berbayar" && Number(form.rentalPrice) < 1) {
      return setError("Masukkan biaya sewa yang valid atau pilih Gratis.");
    }
    if (!organizationId) return setError("Akun ini belum terhubung ke organisasi.");

    setSaving(true);
    setError("");

    let imageUrl = form.imageUrl || null;
    if (imageFile) {
      const ext = imageFile.name.split(".").pop();
      const path = `${organizationId}/${crypto.randomUUID()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from("inventory-images")
        .upload(path, imageFile, { cacheControl: "3600", upsert: false });
      if (upErr) {
        setSaving(false);
        return setError(upErr.message || "Gagal mengunggah foto.");
      }
      imageUrl = supabase.storage.from("inventory-images").getPublicUrl(path).data.publicUrl;
    }

    const payload = {
      name: form.name.trim(),
      category: form.category,
      description: form.description.trim(),
      condition: form.condition,
      total_stock: total,
      location: form.location.trim() || null,
      notes: form.notes.trim() || null,
      image_url: imageUrl,
      rental_type: form.rentalType,
      rental_price: form.rentalType === "gratis" ? 0 : Number(form.rentalPrice),
      rental_duration_value: Number(form.rentalDurationValue) || 1,
      rental_duration_unit: form.rentalDurationUnit,
      damage_terms: form.damageTerms.trim(),
      lost_terms: form.lostTerms.trim(),
    };

    if (isNew) {
      const { data, error: insErr } = await supabase
        .from("inventories")
        .insert({ ...payload, organization_id: organizationId, created_by: user.id, is_active: true })
        .select("id")
        .single();
      setSaving(false);
      if (insErr) return setError(insErr.message || "Gagal menyimpan inventaris.");
      navigate(`/inventaris/${data.id}`, { replace: true });
      return;
    }

    const { error: updErr } = await supabase.from("inventories").update(payload).eq("id", inventoryId);
    setSaving(false);
    if (updErr) return setError(updErr.message || "Gagal menyimpan perubahan.");
    setSuccess("Perubahan disimpan.");
    setImageFile(null);
    loadAll();
  }

  if (loadingSession || loading) {
    return (
      <DashboardLayout title="Inventaris" subtitle="Memuat...">
        <section className="cc-panel"><p>Memuat...</p></section>
      </DashboardLayout>
    );
  }

  if (!isOrganization) {
    return (
      <DashboardLayout title="Inventaris" subtitle="Kelola barang milik organisasi.">
        <section className="cc-panel cc-empty-state">
          <h3>{isAuthenticated ? "Akun ini belum terhubung ke organisasi" : "Masuk sebagai organisasi untuk mengelola inventaris"}</h3>
          {!isAuthenticated && (
            <button className="cc-button" type="button" onClick={() => navigate("/login")}>Masuk</button>
          )}
        </section>
      </DashboardLayout>
    );
  }

  if (notFound) {
    return (
      <DashboardLayout title="Inventaris tidak ditemukan" subtitle="">
        <section className="cc-panel cc-empty-state">
          <p>Inventaris ini tidak ada atau bukan milik organisasimu.</p>
          <Link className="cc-button" to="/inventaris">Kembali ke Inventaris</Link>
        </section>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout
      title={isNew ? "Tambah Inventaris" : inventory?.name || "Inventaris"}
      subtitle={isNew ? "Lengkapi informasi barang agar dapat ditemukan organisasi lain." : "Ubah informasi barang dan pantau riwayat peminjamannya."}
    >
      <nav className="cc-breadcrumb" aria-label="Breadcrumb">
        <Link to="/inventaris">Inventaris</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{isNew ? "Tambah baru" : inventory?.name || "Detail"}</span>
      </nav>

      <form className="cc-inventory-form-page" onSubmit={save}>
        {/* 1. Foto */}
        <section className="cc-panel cc-form-section">
          <div className="cc-panel-heading">
            <div>
              <h2>Foto inventaris</h2>
              <p>Format JPG, PNG, atau WEBP. Ukuran maksimal 2 MB.</p>
            </div>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            hidden
            aria-label="Pilih foto inventaris"
            onChange={handleImageChange}
          />
          {imagePreview ? (
            <div className="cc-photo-single">
              <img src={imagePreview} alt="Foto inventaris" />
              <div className="cc-photo-actions">
                <button className="cc-outline-button" type="button" onClick={() => fileInputRef.current?.click()}>
                  Ganti foto
                </button>
                <button className="cc-small-button" type="button" onClick={removeImage}>
                  Hapus foto
                </button>
              </div>
            </div>
          ) : (
            <button className="cc-dropzone" type="button" onClick={() => fileInputRef.current?.click()}>
              <strong>Pilih foto</strong>
              <small>Klik untuk memilih gambar dari perangkat</small>
            </button>
          )}
        </section>

        {/* 2. Informasi dasar */}
        <section className="cc-panel cc-form-section">
          <div className="cc-panel-heading">
            <div>
              <h2>Informasi dasar</h2>
              {!isNew && inventory ? (
                <p>
                  Stok tersedia saat ini {inventory.available_stock} dari {inventory.total_stock} unit
                  (dihitung otomatis dari peminjaman aktif).
                </p>
              ) : (
                <p>Lengkapi informasi barang agar dapat ditemukan organisasi lain.</p>
              )}
            </div>
          </div>

          <div className="cc-form-grid">
            <label className="cc-full-field">
              <span>Nama inventaris <b className="cc-required" aria-hidden="true">*</b></span>
              <input name="name" value={form.name} onChange={updateField} placeholder="Contoh: Wireless Microphone" required />
            </label>

            <label>
              <span>Kategori <b className="cc-required" aria-hidden="true">*</b></span>
              <select name="category" value={form.category} onChange={updateField} required>
                {categories.map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>

            <label>
              <span>Jumlah total unit <b className="cc-required" aria-hidden="true">*</b></span>
              <input type="number" min="1" name="totalQuantity" value={form.totalQuantity} onChange={updateField} required />
            </label>

            <label>
              <span>Kondisi barang</span>
              <select name="condition" value={form.condition} onChange={updateField}>
                <option value="excellent">Sangat Baik</option>
                <option value="good">Baik</option>
                <option value="fair">Perlu Perbaikan</option>
                <option value="damaged">Rusak</option>
              </select>
            </label>

            <label>
              <span>Lokasi penyimpanan</span>
              <input name="location" value={form.location} onChange={updateField} placeholder="Contoh: Sekretariat HIMA SI" />
            </label>

            <label className="cc-full-field">
              <span>Deskripsi <b className="cc-required" aria-hidden="true">*</b></span>
              <textarea name="description" rows="4" value={form.description} onChange={updateField}
                placeholder="Jelaskan spesifikasi, fungsi, dan kondisi inventaris." required />
            </label>
          </div>
        </section>

        {/* 3. Biaya sewa */}
        <section className="cc-panel cc-form-section">
          <div className="cc-panel-heading">
            <div>
              <h2>Biaya sewa</h2>
              <p>Tentukan apakah barang ini dipinjamkan gratis atau berbayar.</p>
            </div>
          </div>

          <fieldset className="cc-radio-group">
            <legend className="cc-visually-hidden">Jenis biaya</legend>
            <label className="cc-radio-option">
              <input type="radio" name="rentalType" value="gratis"
                checked={form.rentalType === "gratis"} onChange={updateField} />
              <span>Gratis</span>
            </label>
            <label className="cc-radio-option">
              <input type="radio" name="rentalType" value="berbayar"
                checked={form.rentalType === "berbayar"} onChange={updateField} />
              <span>Berbayar</span>
            </label>
          </fieldset>

          {form.rentalType === "berbayar" && (
            <div className="cc-form-grid cc-rental-fields">
              <label className="cc-full-field">
                <span>Biaya sewa (Rupiah) <b className="cc-required" aria-hidden="true">*</b></span>
                <input type="number" name="rentalPrice" min="1" value={form.rentalPrice}
                  onChange={updateField} placeholder="Contoh: 50000" required />
              </label>
              <label>
                <span>Tarif berlaku setiap</span>
                <input type="number" name="rentalDurationValue" min="1" value={form.rentalDurationValue}
                  onChange={updateField} required />
              </label>
              <label>
                <span>Satuan waktu</span>
                <select name="rentalDurationUnit" value={form.rentalDurationUnit} onChange={updateField}>
                  <option value="jam">Jam</option>
                  <option value="hari">Hari</option>
                  <option value="minggu">Minggu</option>
                </select>
              </label>
            </div>
          )}
        </section>

        {/* 4. Ketentuan */}
        <section className="cc-panel cc-form-section">
          <div className="cc-panel-heading">
            <div>
              <h2>Ketentuan peminjaman</h2>
            </div>
          </div>

          <div className="cc-form-grid">
            <label className="cc-full-field">
              <span>Jika barang rusak <b className="cc-required" aria-hidden="true">*</b></span>
              <textarea name="damageTerms" rows="3" value={form.damageTerms} onChange={updateField}
                placeholder="Contoh: Peminjam wajib mengganti biaya perbaikan sesuai kerusakan." required />
            </label>

            <label className="cc-full-field">
              <span>Jika barang hilang <b className="cc-required" aria-hidden="true">*</b></span>
              <textarea name="lostTerms" rows="3" value={form.lostTerms} onChange={updateField}
                placeholder="Contoh: Peminjam wajib mengganti barang dengan spesifikasi setara." required />
            </label>

            <label className="cc-full-field">
              <span>Catatan tambahan</span>
              <textarea name="notes" rows="3" value={form.notes} onChange={updateField}
                placeholder="Informasi pemakaian atau perlengkapan tambahan (opsional)." />
              <small>Opsional</small>
            </label>
          </div>
        </section>

        {error && <p className="cc-form-error" role="alert">{error}</p>}
        {success && <p className="cc-form-success" role="status">{success}</p>}

        <div className="cc-form-actions">
          <Link className="cc-outline-button" to="/inventaris">Batal</Link>
          <button className="cc-button" disabled={saving} type="submit">
            {saving ? "Menyimpan..." : isNew ? "Tambahkan Inventaris" : "Simpan Perubahan"}
          </button>
        </div>
      </form>

      {!isNew && (
        <section className="cc-panel">
          <div className="cc-panel-heading">
            <div>
              <h2>Riwayat peminjaman</h2>
            </div>
          </div>
          <div className="cc-table-wrap">
            <table className="cc-table">
              <thead>
                <tr>
                  <th>ID</th><th>Peminjam</th><th>Periode</th><th>Qty</th><th>Status</th><th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {loadingLogs ? (
                  <tr><td colSpan="6" style={{ textAlign: "center" }}>Memuat riwayat...</td></tr>
                ) : loans.length === 0 ? (
                  <tr><td colSpan="6" style={{ textAlign: "center" }}>Belum ada peminjaman.</td></tr>
                ) : (
                  loans.map((l) => (
                    <tr key={l.id}>
                      <td>#{l.code}</td>
                      <td>{l.borrowerName}</td>
                      <td>{formatDate(l.startDate)} – {formatDate(l.endDate)}</td>
                      <td>{l.quantity}</td>
                      <td>
                        <span className={`loan-status-pill ${l.statusLabel.toLowerCase().replaceAll(" ", "-")}`}>
                          {l.statusLabel}
                        </span>
                      </td>
                      <td>
                        <button className="cc-small-button" type="button" onClick={() => setSelectedLoan(l)}>
                          Detail
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {selectedLoan && (
        <LoanDialog
          key={selectedLoan.id}
          loan={selectedLoan}
          onClose={() => setSelectedLoan(null)}
        />
      )}
    </DashboardLayout>
  );
}