import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import DashboardLayout from "../components/DashboardLayout";
import { useSession } from "../context/SessionContext";
import { waLink } from "../lib/phone";
import { supabase } from "../lib/supabase";
import { openDocument } from "../lib/loanDocs";
import "../styles/dashboard.css";
import "../styles/Peminjaman.css";

const STATUS_LABEL = {
  pending: "Menunggu",
  approved: "Disetujui",
  borrowed: "Sedang Dipinjam",
  returned: "Selesai",
  rejected: "Ditolak",
};

const EVENT_LABEL = {
  requested: "Pengajuan dikirim",
  approved: "Pengajuan disetujui",
  rejected: "Pengajuan ditolak",
  picked_up: "Barang diambil peminjam",
  return_requested: "Pengembalian diajukan peminjam",
  returned: "Barang dikembalikan dan dikonfirmasi pemilik",
  payment_recorded: "Pembayaran diterima",
};

const statusOptions = ["Semua", "Menunggu", "Disetujui", "Sedang Dipinjam", "Selesai", "Ditolak"];
const paymentMethods = ["Tunai", "Transfer Bank", "QRIS", "Lainnya"];

const rupiah = (n) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(n) || 0);

function resolveImageUrl(value, bucket = "inventory-images") {
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  return supabase.storage.from(bucket).getPublicUrl(value).data.publicUrl;
}

function formatDate(value) {
  if (!value) return "-";
  return new Date(value).toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

function formatDateTime(value) {
  if (!value) return "-";
  return new Date(value).toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short" });
}

function formatPeriod(start, end) {
  return `${formatDate(start)} – ${formatDate(end)}`;
}

function isPaid(row) {
  return row.rentalType === "berbayar" && Number(row.unitPrice) > 0;
}

function rateText(row) {
  return `${rupiah(row.unitPrice)} / ${row.durVal} ${row.durUnit} / unit`;
}

function feeSummary(row) {
  if (!isPaid(row)) return "Gratis";
  if (row.status === "returned") return `${rupiah(row.totalFee)} (tarif ${rateText(row)})`;
  return `Tarif ${rateText(row)}. Total dihitung saat barang dikembalikan.`;
}

function feeCell(row) {
  if (!isPaid(row)) return "Gratis";
  return row.status === "returned" ? rupiah(row.totalFee) : "Berbayar";
}

// ---------- Dialog detail ----------
function DetailDialog({ row, direction, busy, actionError, justSubmitted, onClose, onRun }) {
  const dialogRef = useRef(null);
  const [note, setNote] = useState("");
  const [method, setMethod] = useState(paymentMethods[0]);
  const [events, setEvents] = useState([]);
  const [ownerContacts, setOwnerContacts] = useState([]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog.open) dialog.showModal();
  }, []);

  useEffect(() => {
    let on = true;
    supabase
      .from("borrowing_events")
      .select("*")
      .eq("borrowing_item_id", row.id)
      .order("created_at", { ascending: true })
      .then(({ data }) => {
        if (on) setEvents(data || []);
      });
    return () => {
      on = false;
    };
  }, [row.id, row.updatedAt]);

  const isIncoming = direction === "in";

  useEffect(() => {
    let on = true;
    if (isIncoming || !row.ownerOrgId) return;
    supabase
      .from("organization_contacts")
      .select("id, full_name, phone")
      .eq("organization_id", row.ownerOrgId)
      .order("created_at", { ascending: true })
      .then(({ data }) => {
        if (on) setOwnerContacts(data || []);
      });
    return () => {
      on = false;
    };
  }, [isIncoming, row.ownerOrgId]);

  const today = new Date().toLocaleDateString("sv-SE");
  const isEarly = row.endDate && today < row.endDate;
  const active = row.status === "approved" || row.status === "borrowed";

  async function run(fn, params) {
    const ok = await onRun(fn, params);
    if (ok) setNote("");
  }

  return (
    <dialog
      className="cc-dialog"
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="loan-detail-title"
      onClick={(e) => e.target === dialogRef.current && dialogRef.current.close()}
    >
      <div className="cc-panel-heading">
        <div>
          <h2 id="loan-detail-title">{row.itemName}</h2>
          <p>#{row.code}</p>
        </div>
        <button className="cc-dialog-close" type="button" aria-label="Tutup" onClick={() => dialogRef.current.close()}>
          ×
        </button>
      </div>

      {justSubmitted && (
        <p className="cc-form-success" role="status">
          Pengajuan berhasil dikirim. Menunggu persetujuan dari {row.ownerName}.
        </p>
      )}

      {row.imageUrl && (
        <img className="loan-dialog-image" src={row.imageUrl} alt={row.itemName} />
      )}

      <dl className="cc-detail-list">
        <div><dt>Status</dt><dd>{row.statusLabel}</dd></div>
        <div><dt>Pemilik barang</dt><dd>{row.ownerName}</dd></div>
        <div><dt>Peminjam</dt><dd>{row.borrowerName}</dd></div>
        <div>
          <dt>{isIncoming ? "Hubungi peminjam" : "Kontakmu yang tercantum"}</dt>
          <dd>
            {row.contactPhone ? (
              <>
                {row.contactName} ·{" "}
                <a href={waLink(row.contactPhone)} target="_blank" rel="noreferrer">
                  {row.contactPhone}
                </a>
              </>
            ) : (
              "-"
            )}
          </dd>
        </div>
        {!isIncoming && (
          <div>
            <dt>Kontak pemilik</dt>
            <dd>
              {ownerContacts.length === 0
                ? "-"
                : ownerContacts.map((c) => (
                    <div key={c.id}>
                      {c.full_name} ·{" "}
                      <a href={waLink(c.phone)} target="_blank" rel="noreferrer">{c.phone}</a>
                    </div>
                  ))}
            </dd>
          </div>
        )}
        <div><dt>Jumlah</dt><dd>{row.quantity} unit</dd></div>
        <div><dt>Kegiatan</dt><dd>{row.eventName || "-"}</dd></div>
        <div><dt>Periode pinjam</dt><dd>{formatPeriod(row.startDate, row.endDate)}</dd></div>
        <div><dt>Lokasi pengambilan</dt><dd>{row.pickupLocation || "-"}</dd></div>
        <div><dt>Tujuan / catatan</dt><dd>{row.notes || "-"}</dd></div>
        <div><dt>Biaya sewa</dt><dd>{feeSummary(row)}</dd></div>
        {isPaid(row) && row.status === "returned" && (
          <div>
            <dt>Pembayaran</dt>
            <dd>
              {row.paymentStatus === "paid"
                ? `Lunas (${row.paymentMethod}, ${formatDateTime(row.paidAt)})`
                : "Belum dibayar"}
            </dd>
          </div>
        )}
        {row.decisionNote && <div><dt>Catatan pemilik</dt><dd>{row.decisionNote}</dd></div>}
      </dl>

      {actionError && <p className="cc-form-error" role="alert">{actionError}</p>}

      {/* Info untuk peminjam: pengembalian dikonfirmasi pemilik */}
      {!isIncoming && active && (
        <p className="cc-muted">
          Pengembalian dikonfirmasi oleh {row.ownerName}. Serahkan barang kepada pemilik
          {isEarly
            ? `. Jadwal pengembalian ${formatDate(row.endDate)}; jika dikembalikan lebih awal, biaya dihitung dari lama pemakaian sebenarnya.`
            : "."}
        </p>
      )}

      {/* Aksi pemilik */}
      {isIncoming && row.status === "pending" && (
        <label className="cc-full-field" style={{ display: "block", marginTop: "1rem" }}>
          Catatan untuk peminjam (opsional)
          <textarea rows="2" value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
      )}

      {isIncoming && (
        <div className="cc-detail-actions" style={{ marginTop: "1rem" }}>
          {row.status === "pending" && (
            <>
              <button className="cc-button" disabled={busy} type="button"
                onClick={() => run("decide_borrowing_item", { p_item_id: row.id, p_action: "approve", p_note: note.trim() || null })}>
                Setujui
              </button>
              <button className="cc-outline-button" disabled={busy} type="button"
                onClick={() => run("decide_borrowing_item", { p_item_id: row.id, p_action: "reject", p_note: note.trim() || null })}>
                Tolak
              </button>
            </>
          )}
          {row.status === "approved" && (
            <button className="cc-outline-button" disabled={busy} type="button"
              onClick={() => run("decide_borrowing_item", { p_item_id: row.id, p_action: "borrow", p_note: null })}>
              Tandai Sudah Diambil
            </button>
          )}
          {active && (
            <button
              className="cc-button"
              disabled={busy}
              type="button"
              onClick={() => run("decide_borrowing_item", { p_item_id: row.id, p_action: "return", p_note: null })}
            >
              Konfirmasi Barang Dikembalikan
            </button>
          )}
        </div>
      )}

      {isIncoming && row.status === "returned" && row.paymentStatus === "unpaid" && (
        <div className="loan-action-box">
          <strong>Tagihan: {rupiah(row.totalFee)}</strong>
          <label>
            Metode pembayaran
            <select value={method} onChange={(e) => setMethod(e.target.value)}>
              {paymentMethods.map((m) => <option key={m}>{m}</option>)}
            </select>
          </label>
          <label>
            Catatan (opsional)
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Contoh: Transfer a.n. Budi" />
          </label>
          <button
            className="cc-button"
            disabled={busy}
            type="button"
            onClick={() => run("record_borrowing_payment", { p_item_id: row.id, p_method: method, p_note: note.trim() || null })}
          >
            Catat Pembayaran Diterima
          </button>
        </div>
      )}

      {!isIncoming && row.status === "returned" && row.paymentStatus === "unpaid" && (
        <p className="cc-form-error" role="status">
          Tagihan {rupiah(row.totalFee)} menunggu pembayaran ke {row.ownerName}.
        </p>
      )}

      {/* Dokumen */}
      <div className="loan-docs">
        <h3>Dokumen</h3>
        {(active || row.status === "returned") && (
          <button className="cc-outline-button" type="button" onClick={() => openDocument("loan", row)}>
            Bukti Peminjaman
          </button>
        )}
        {row.status === "returned" && (
          <button className="cc-outline-button" type="button" onClick={() => openDocument("return", row)}>
            Bukti Pengembalian
          </button>
        )}
        {!(active || row.status === "returned") && (
          <small className="cc-muted">Dokumen tersedia setelah pengajuan disetujui.</small>
        )}
      </div>

      {/* Log */}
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
export default function Peminjaman() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated, isOrganization, loadingSession } = useSession();
  const orgId = user?.organizationId;

  const [outRows, setOutRows] = useState([]);
  const [inRows, setInRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [direction, setDirection] = useState("out");
  const [status, setStatus] = useState("Semua");
  const [search, setSearch] = useState("");
  const [showFilter, setShowFilter] = useState(false);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(4);

  const [selectedId, setSelectedId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [justSubmitted, setJustSubmitted] = useState(false);
  const handledOpenRef = useRef(false);

  async function loadData(silent = false) {
    if (!orgId) return;
    if (!silent) setLoading(true);
    setLoadError("");

    try {
      const { data: reqOut, error: e1 } = await supabase
        .from("borrowing_requests")
        .select("*")
        .eq("borrower_organization_id", orgId);
      if (e1) throw e1;

      const { data: ownInv, error: e2 } = await supabase
        .from("inventories")
        .select("id")
        .eq("organization_id", orgId);
      if (e2) throw e2;
      const ownInvIds = (ownInv || []).map((i) => i.id);

      let itemsIn = [];
      if (ownInvIds.length > 0) {
        const { data, error } = await supabase
          .from("borrowing_items")
          .select("*")
          .in("inventory_id", ownInvIds);
        if (error) throw error;
        itemsIn = data || [];
      }

      let itemsOut = [];
      const outReqIds = (reqOut || []).map((r) => r.id);
      if (outReqIds.length > 0) {
        const { data, error } = await supabase
          .from("borrowing_items")
          .select("*")
          .in("borrowing_request_id", outReqIds);
        if (error) throw error;
        itemsOut = data || [];
      }

      const inReqIds = [...new Set(itemsIn.map((i) => i.borrowing_request_id))];
      let reqIn = [];
      if (inReqIds.length > 0) {
        const { data, error } = await supabase
          .from("borrowing_requests")
          .select("*")
          .in("id", inReqIds);
        if (error) throw error;
        reqIn = data || [];
      }
      const reqMap = Object.fromEntries([...(reqOut || []), ...reqIn].map((r) => [r.id, r]));

      const invIds = [...new Set([...itemsIn, ...itemsOut].map((i) => i.inventory_id))];
      let invMap = {};
      const imageMap = {};
      if (invIds.length > 0) {
        const { data, error } = await supabase
          .from("inventories")
          .select("id, name, organization_id, image_url")
          .in("id", invIds);
        if (error) throw error;
        invMap = Object.fromEntries((data || []).map((i) => [i.id, i]));

        const { data: imgRows } = await supabase
          .from("inventory_images")
          .select("inventory_id, image_url, is_primary, created_at")
          .in("inventory_id", invIds)
          .order("is_primary", { ascending: false })
          .order("created_at", { ascending: true });
        (imgRows || []).forEach((img) => {
          if (!imageMap[img.inventory_id]) imageMap[img.inventory_id] = resolveImageUrl(img.image_url);
        });
      }

      const orgIds = new Set([orgId]);
      Object.values(invMap).forEach((i) => orgIds.add(i.organization_id));
      Object.values(reqMap).forEach((r) => orgIds.add(r.borrower_organization_id));
      const { data: orgData, error: eo } = await supabase
        .from("organizations")
        .select("id, name")
        .in("id", [...orgIds].filter(Boolean));
      if (eo) throw eo;
      const orgMap = Object.fromEntries((orgData || []).map((o) => [o.id, o.name]));

      function toRow(item) {
        const req = reqMap[item.borrowing_request_id] || {};
        const inv = invMap[item.inventory_id] || {};
        return {
          id: item.id,
          requestId: item.borrowing_request_id,
          code: String(item.id).slice(0, 8).toUpperCase(),
          itemName: inv.name || "Barang",
          imageUrl: imageMap[inv.id] || resolveImageUrl(inv.image_url),
          ownerOrgId: inv.organization_id,
          ownerName: orgMap[inv.organization_id] || "Organisasi UNAIR",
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
          notes: req.notes,
          createdAt: req.created_at || item.created_at,
          updatedAt: item.updated_at,
          ownerSeenAt: item.owner_seen_at,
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
      }

      const byNewest = (a, b) => new Date(b.createdAt) - new Date(a.createdAt);
      setOutRows(itemsOut.map(toRow).sort(byNewest));
      setInRows(itemsIn.map(toRow).sort(byNewest));
    } catch (err) {
      setLoadError(err?.message || "Gagal memuat data peminjaman.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId]);

  // Setelah mengajukan peminjaman: buka pop-up detail pengajuan yang baru dibuat.
  // Halaman pengaju cukup navigate("/peminjaman", { state: { openRequestId } })
  // (atau { openItemId }) setelah insert berhasil.
  useEffect(() => {
    const target = location.state;
    if (loading || handledOpenRef.current || !target) return;
    if (!target.openRequestId && !target.openItemId) return;

    const row = outRows.find((r) =>
      target.openItemId ? r.id === target.openItemId : r.requestId === target.openRequestId
    );
    if (!row) return;

    handledOpenRef.current = true;
    setDirection("out");
    setStatus("Semua");
    setActionError("");
    setJustSubmitted(true);
    setSelectedId(row.id);
    navigate(location.pathname, { replace: true, state: null });
  }, [loading, outRows, location, navigate]);

  const currentRows = direction === "out" ? outRows : inRows;
  const selected = selectedId ? currentRows.find((r) => r.id === selectedId) : null;
  const hasUnseenIn = inRows.some((r) => !r.ownerSeenAt);

  const filtered = useMemo(() => {
    const query = search.toLowerCase();
    return currentRows.filter((row) => {
      const partner = direction === "out" ? row.ownerName : row.borrowerName;
      const matchesStatus = status === "Semua" || row.statusLabel === status;
      const matchesSearch = `${row.code} ${row.itemName} ${partner}`.toLowerCase().includes(query);
      return matchesStatus && matchesSearch;
    });
  }, [currentRows, status, search, direction]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / perPage));
  const visibleRows = filtered.slice((page - 1) * perPage, page * perPage);

  function changeDirection(value) {
    setDirection(value);
    setStatus("Semua");
    setPage(1);
    setSelectedId(null);
  }

  function openDetail(row) {
    setActionError("");
    setJustSubmitted(false);
    setSelectedId(row.id);

    if (direction === "in" && !row.ownerSeenAt) {
      supabase.rpc("mark_incoming_seen", { p_item_id: row.id }).then(({ error }) => {
        if (error) return;
        const now = new Date().toISOString();
        setInRows((rows) => rows.map((r) => (r.id === row.id ? { ...r, ownerSeenAt: now } : r)));
      });
    }
  }

  async function runRpc(fn, params) {
    setBusy(true);
    setActionError("");
    const { error } = await supabase.rpc(fn, params);
    if (error) {
      setBusy(false);
      setActionError(error.message || "Gagal memproses permintaan.");
      return false;
    }
    await loadData(true);
    setBusy(false);
    return true;
  }

  if (loadingSession) {
    return (
      <DashboardLayout title="Peminjaman" subtitle="Memuat akun...">
        <section className="cc-panel"><p>Memuat...</p></section>
      </DashboardLayout>
    );
  }

  if (!isOrganization) {
    return (
      <DashboardLayout title="Peminjaman">
        <section className="cc-panel cc-empty-state">
          <h3>
            {isAuthenticated
              ? "Akun ini belum terhubung ke organisasi"
              : "Masuk sebagai organisasi untuk melihat peminjaman"}
          </h3>
          <p>Hanya akun organisasi yang dapat meminjam, meminjamkan, dan memantau transaksi.</p>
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
    <DashboardLayout
      title={`Peminjaman`}
    >
      <div className="loan-page">
        <div className="loan-direction-tabs">
          <button
            className={direction === "out" ? "loan-direction active" : "loan-direction"}
            onClick={() => changeDirection("out")}
          >
            Peminjaman Keluar
          </button>
          <button
            className={direction === "in" ? "loan-direction active" : "loan-direction"}
            onClick={() => changeDirection("in")}
          >
            Peminjaman Masuk
            {hasUnseenIn && <span className="loan-dot" role="status" aria-label="Ada peminjaman masuk yang belum dilihat" />}
          </button>
        </div>

        <section className="loan-table-card">
          <div className="loan-toolbar">
            <div className="loan-search-wrap">
              <span>⌕</span>
              <input
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                placeholder="Cari ID, barang, atau organisasi..."
              />
            </div>
            <div className="loan-filter-wrap">
              <button className="loan-filter-button" onClick={() => setShowFilter(!showFilter)}>
                ☷ <span>Filter</span>
              </button>
              {showFilter && (
                <div className="loan-filter-popover">
                  <label htmlFor="loan-status-filter">Status transaksi</label>
                  <select
                    id="loan-status-filter"
                    value={status}
                    onChange={(e) => { setStatus(e.target.value); setPage(1); }}
                  >
                    {statusOptions.map((item) => <option key={item}>{item}</option>)}
                  </select>
                  <button onClick={() => { setStatus("Semua"); setSearch(""); setPage(1); }}>
                    Reset filter
                  </button>
                </div>
              )}
            </div>
          </div>

          {loadError && <p className="cc-form-error" role="alert">{loadError}</p>}

          <div className="loan-table-scroll">
            <table className="loan-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Peralatan</th>
                  <th>{direction === "out" ? "Pemilik" : "Peminjam"}</th>
                  <th>Periode</th>
                  <th>Qty</th>
                  <th>Biaya</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan="8" className="loan-empty">Memuat data peminjaman...</td></tr>
                ) : (
                  visibleRows.map((row) => (
                    <tr key={row.id}>
                      <td className="loan-id">
                        {direction === "in" && !row.ownerSeenAt && (
                          <span className="loan-dot loan-dot-inline" title="Belum dilihat" />
                        )}
                        #{row.code}
                      </td>
                      <td>
                        <div className="loan-item">
                          <span className="loan-item-thumb">
                            {row.imageUrl ? (
                              <img src={row.imageUrl} alt={row.itemName} loading="lazy" />
                            ) : (
                              "📦"
                            )}
                          </span>
                          <strong>{row.itemName}</strong>
                        </div>
                      </td>
                      <td>
                        <strong>{direction === "out" ? row.ownerName : row.borrowerName}</strong>
                        <small>{direction === "out" ? "Pemilik inventaris" : "Organisasi peminjam"}</small>
                      </td>
                      <td>{formatPeriod(row.startDate, row.endDate)}</td>
                      <td>{row.quantity} unit</td>
                      <td>
                        {feeCell(row)}
                        {row.status === "returned" && row.paymentStatus === "unpaid" && (
                          <small>Belum dibayar</small>
                        )}
                      </td>
                      <td>
                        <span className={`loan-status-pill ${row.statusLabel.toLowerCase().replaceAll(" ", "-")}`}>
                          {row.statusLabel}
                        </span>
                      </td>
                      <td>
                        <button className="loan-detail-link" type="button" onClick={() => openDetail(row)}>
                          {direction === "in" && row.status === "pending" ? "Tinjau" : "Lihat detail"} <span>→</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
                {!loading && visibleRows.length === 0 && (
                  <tr>
                    <td colSpan="8" className="loan-empty">
                      {currentRows.length === 0
                        ? direction === "out"
                          ? "Belum ada pengajuan. Pinjam barang dari halaman Beranda."
                          : "Belum ada permintaan masuk untuk barang organisasimu."
                        : "Tidak ada transaksi yang sesuai dengan pencarian."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="loan-pagination">
            <div className="loan-pagination-info">
              Menampilkan{" "}
              <strong>
                {filtered.length ? (page - 1) * perPage + 1 : 0}-{Math.min(page * perPage, filtered.length)}
              </strong>{" "}
              dari <strong>{filtered.length}</strong> transaksi{" "}
              <label htmlFor="loan-per-page">Baris per halaman:</label>
              <select
                id="loan-per-page"
                value={perPage}
                onChange={(e) => { setPerPage(Number(e.target.value)); setPage(1); }}
              >
                <option value="4">4</option>
                <option value="8">8</option>
                <option value="10">10</option>
              </select>
            </div>
            <div className="loan-page-buttons">
              <button disabled={page === 1} onClick={() => setPage(page - 1)}>‹</button>
              {Array.from({ length: pageCount }, (_, i) => i + 1).map((number) => (
                <button key={number} className={page === number ? "active" : ""} onClick={() => setPage(number)}>
                  {number}
                </button>
              ))}
              <button disabled={page === pageCount} onClick={() => setPage(page + 1)}>›</button>
            </div>
          </div>
        </section>
      </div>

      {selected && (
        <DetailDialog
          key={selected.id}
          row={selected}
          direction={direction}
          busy={busy}
          actionError={actionError}
          justSubmitted={justSubmitted}
          onRun={runRpc}
          onClose={() => { setSelectedId(null); setJustSubmitted(false); }}
        />
      )}
    </DashboardLayout>
  );
}