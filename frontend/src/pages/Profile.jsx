import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import DashboardLayout from "../components/DashboardLayout";
import { useSession } from "../context/SessionContext";
import { supabase } from "../lib/supabase";
import { normalizePhone, isValidPhone } from "../lib/phone";
import "../styles/Profile.css";

const MAX_CONTACTS = 2;

const emptyOrg = {
  description: "",
  contact_email: "",
  contact_phone: "",
  faculty: "",
  address: "",
};

export default function Profile() {
  const navigate = useNavigate();
  const { user, isAuthenticated, isOrganization, loadingSession } = useSession();
  const orgId = user?.organizationId;

  const [org, setOrg] = useState(emptyOrg);
  const [savedOrg, setSavedOrg] = useState(emptyOrg);
  const [loadingOrg, setLoadingOrg] = useState(true);
  const [savingOrg, setSavingOrg] = useState(false);
  const [orgError, setOrgError] = useState("");
  const [orgNotice, setOrgNotice] = useState("");

  const [contacts, setContacts] = useState([]);
  const [loadingContacts, setLoadingContacts] = useState(true);
  const [newContact, setNewContact] = useState({ name: "", phone: "" });
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState({ name: "", phone: "" });
  const [copiedId, setCopiedId] = useState(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  async function loadOrg() {
    if (!orgId) {
      setLoadingOrg(false);
      return;
    }
    const { data, error: e } = await supabase
      .from("organizations")
      .select("description, contact_email, contact_phone, faculty, address")
      .eq("id", orgId)
      .maybeSingle();

    if (e) {
      setOrgError(e.message);
    } else if (data) {
      const next = {
        description: data.description || "",
        contact_email: data.contact_email || "",
        contact_phone: data.contact_phone || "",
        faculty: data.faculty || "",
        address: data.address || "",
      };
      setOrg(next);
      setSavedOrg(next);
    }
    setLoadingOrg(false);
  }

  async function loadContacts() {
    if (!orgId) {
      setLoadingContacts(false);
      return;
    }
    const { data, error: loadError } = await supabase
      .from("organization_contacts")
      .select("id, full_name, phone")
      .eq("organization_id", orgId)
      .order("created_at", { ascending: true });

    if (loadError) {
      setError(loadError.message);
    } else {
      const list = data || [];
      setContacts(list);
      if (list.length === 0) setShowAddForm(true);
    }
    setLoadingContacts(false);
  }

  useEffect(() => {
    loadOrg();
    loadContacts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId]);

  const hasUnsavedChanges = useMemo(
    () =>
      org.description !== savedOrg.description ||
      org.contact_email !== savedOrg.contact_email ||
      org.contact_phone !== savedOrg.contact_phone ||
      org.faculty !== savedOrg.faculty ||
      org.address !== savedOrg.address,
    [org, savedOrg]
  );

  function updateOrg(event) {
    const { name, value } = event.target;
    setOrg((current) => ({ ...current, [name]: value }));
    setOrgError("");
    setOrgNotice("");
  }

  function resetOrgChanges() {
    setOrg(savedOrg);
    setOrgError("");
    setOrgNotice("");
  }

  async function saveOrg(event) {
    event.preventDefault();
    setOrgError("");
    setOrgNotice("");

    const phone = org.contact_phone.trim() ? normalizePhone(org.contact_phone) : "";
    if (phone && !isValidPhone(phone)) {
      setOrgError("Nomor telepon tidak valid (contoh: 081234567890).");
      return;
    }

    setSavingOrg(true);
    const { error: e } = await supabase.rpc("update_my_organization", {
      p_description: org.description,
      p_contact_email: org.contact_email,
      p_contact_phone: phone,
      p_faculty: org.faculty,
      p_address: org.address,
    });
    setSavingOrg(false);

    if (e) {
      setOrgError(e.message || "Gagal menyimpan profil organisasi.");
      return;
    }
    setOrgNotice("Perubahan profil organisasi berhasil disimpan.");
    loadOrg();
  }

  function validate(c) {
    const phone = normalizePhone(c.phone);
    if (!c.name.trim()) return { message: "Nama pengurus wajib diisi." };
    if (!isValidPhone(phone)) {
      return { message: "Nomor WhatsApp tidak valid (contoh: 081234567890)." };
    }
    return { name: c.name.trim(), phone };
  }

  async function addContact(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    const v = validate(newContact);
    if (v.message) return setError(v.message);

    setBusy(true);
    const { error: insertError } = await supabase
      .from("organization_contacts")
      .insert({ organization_id: orgId, full_name: v.name, phone: v.phone });
    setBusy(false);

    if (insertError) return setError(insertError.message);
    setNewContact({ name: "", phone: "" });
    setShowAddForm(false);
    setNotice("Pengurus ditambahkan.");
    loadContacts();
  }

  function startEdit(c) {
    setEditingId(c.id);
    setDraft({ name: c.full_name, phone: c.phone });
    setError("");
    setNotice("");
  }

  async function saveEdit(id) {
    setError("");
    setNotice("");
    const v = validate(draft);
    if (v.message) return setError(v.message);

    setBusy(true);
    const { error: updateError } = await supabase
      .from("organization_contacts")
      .update({ full_name: v.name, phone: v.phone })
      .eq("id", id);
    setBusy(false);

    if (updateError) return setError(updateError.message);
    setEditingId(null);
    setNotice("Data pengurus diperbarui.");
    loadContacts();
  }

  async function removeContact(c) {
    if (!window.confirm(`Hapus ${c.full_name} dari daftar pengurus?`)) return;
    setError("");
    setNotice("");
    setBusy(true);
    const { error: deleteError } = await supabase
      .from("organization_contacts")
      .delete()
      .eq("id", c.id);
    setBusy(false);

    if (deleteError) return setError(deleteError.message);
    setNotice("Pengurus dihapus.");
    loadContacts();
  }

  async function copyPhone(c) {
    try {
      await navigator.clipboard.writeText(c.phone);
      setCopiedId(c.id);
      setTimeout(() => setCopiedId((prev) => (prev === c.id ? null : prev)), 1800);
    } catch {
      // Abaikan jika browser memblokir clipboard
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    await supabase.auth.signOut();
    setLoggingOut(false);
    navigate("/login");
  }

  const full = contacts.length >= MAX_CONTACTS;

  if (loadingSession) {
    return (
      <DashboardLayout title="Profil & Organisasi" subtitle="Memuat akun...">
        <section className="cc-panel">
          <p className="cc-muted">Memuat...</p>
        </section>
      </DashboardLayout>
    );
  }

  if (!isOrganization) {
    return (
      <DashboardLayout
        title="Profil & Organisasi"
      >
        <section className="cc-panel cc-empty-state">
          <h3>
            {isAuthenticated
              ? "Akun ini belum terhubung ke organisasi"
              : "Masuk sebagai organisasi untuk melihat profil"}
          </h3>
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
      title="Profil & Organisasi"
    >
      <div className="cc-prof-page">
        {/* Grid Utama: Kiri Form Organisasi, Kanan Pengurus & Sesi */}
        <div className="cc-prof-grid">
          <form className="cc-prof-card cc-prof-form-card" onSubmit={saveOrg}>
            <div className="cc-prof-card-head">
              <div>
                <h3>Identitas Organisasi</h3>
              </div>
            </div>

            {loadingOrg ? (
              <p className="cc-muted">Memuat profil organisasi...</p>
            ) : (
              <>
                <div className="cc-prof-section">
                  <span className="cc-prof-section-title">Informasi Dasar</span>
                  <div className="cc-prof-fields">
                    <label className="cc-prof-field">
                      <span>Nama organisasi</span>
                      <input value={user.organization} readOnly disabled />
                    </label>

                    <label className="cc-prof-field">
                      <span>Fakultas</span>
                      <input
                        name="faculty"
                        value={org.faculty}
                        onChange={updateOrg}
                        placeholder="Contoh: Fakultas Sains dan Teknologi"
                      />
                    </label>

                    <label className="cc-prof-field is-full">
                      <span>Deskripsi organisasi</span>
                      <textarea
                        name="description"
                        rows="3"
                        value={org.description}
                        onChange={updateOrg}
                        placeholder="Jelaskan profil singkat organisasi dan catatan umum peminjaman barang..."
                      />
                    </label>
                  </div>
                </div>

                <div className="cc-prof-section">
                  <span className="cc-prof-section-title">Kontak & Lokasi Sekretariat</span>
                  <div className="cc-prof-fields">
                    <label className="cc-prof-field">
                      <span>Email resmi</span>
                      <input
                        name="contact_email"
                        type="email"
                        value={org.contact_email}
                        onChange={updateOrg}
                        placeholder="organisasi@kampus.ac.id"
                      />
                    </label>

                    <label className="cc-prof-field">
                      <span>Telepon organisasi</span>
                      <input
                        name="contact_phone"
                        type="tel"
                        value={org.contact_phone}
                        onChange={updateOrg}
                        placeholder="081234567890"
                      />
                    </label>

                    <label className="cc-prof-field is-full">
                      <span>Alamat sekretariat</span>
                      <input
                        name="address"
                        value={org.address}
                        onChange={updateOrg}
                        placeholder="Gedung, lantai, atau ruang sekretariat organisasi"
                      />
                    </label>
                  </div>
                </div>

                <div className="cc-prof-form-footer">
                  <div className="cc-prof-feedback">
                    {orgError && (
                      <p className="cc-form-error" role="alert">
                        {orgError}
                      </p>
                    )}
                    {orgNotice && (
                      <p className="cc-form-success" role="status">
                        {orgNotice}
                      </p>
                    )}
                    {!orgError && !orgNotice && (
                      <span className="cc-prof-hint">
                        {hasUnsavedChanges
                          ? "Ada perubahan yang belum disimpan."
                          : "Semua perubahan sudah tersimpan."}
                      </span>
                    )}
                  </div>

                  <div className="cc-prof-footer-buttons">
                    {hasUnsavedChanges && (
                      <button
                        type="button"
                        className="cc-prof-ghost-btn"
                        onClick={resetOrgChanges}
                        disabled={savingOrg}
                      >
                        Reset
                      </button>
                    )}
                    <button
                      className="cc-button"
                      disabled={savingOrg || !hasUnsavedChanges}
                      type="submit"
                    >
                      {savingOrg ? "Menyimpan..." : "Simpan Perubahan"}
                    </button>
                  </div>
                </div>
              </>
            )}
          </form>

          <aside className="cc-prof-aside">
            {/* Kartu Pengurus / Narahubung WA */}
            <section className="cc-prof-card">
              <div className="cc-prof-card-head">
                <div>
                  <h3>Narahubung Organisasi</h3>
                  <p>Kontak pengurus yang dihubungi peminjam saat transaksi.</p>
                </div>
                <span className="cc-status status-green">
                  {contacts.length}/{MAX_CONTACTS} slot
                </span>
              </div>

              {/* Indikator 2 slot visual */}
              <div className="cc-prof-slots" aria-hidden="true">
                {Array.from({ length: MAX_CONTACTS }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`cc-prof-slot-bar ${
                      idx < contacts.length ? "is-filled" : ""
                    }`}
                  />
                ))}
              </div>

              <div className="cc-prof-contact-list">
                {loadingContacts ? (
                  <p className="cc-muted">Memuat daftar pengurus...</p>
                ) : contacts.length === 0 ? (
                  <div className="cc-prof-empty-box">
                    <strong>Belum ada narahubung</strong>
                    <p>
                      Tambahkan minimal 1 pengurus agar peminjam bisa menghubungi via
                      WhatsApp.
                    </p>
                  </div>
                ) : (
                  contacts.map((c) =>
                    editingId === c.id ? (
                      <article key={c.id} className="cc-prof-contact-item is-editing">
                        <div className="cc-prof-edit-stack">
                          <input
                            value={draft.name}
                            onChange={(e) =>
                              setDraft({ ...draft, name: e.target.value })
                            }
                            placeholder="Nama pengurus"
                          />
                          <input
                            value={draft.phone}
                            onChange={(e) =>
                              setDraft({ ...draft, phone: e.target.value })
                            }
                            placeholder="Nomor WhatsApp"
                            type="tel"
                          />
                        </div>
                        <div className="cc-prof-contact-actions">
                          <button
                            className="cc-small-button"
                            type="button"
                            disabled={busy}
                            onClick={() => saveEdit(c.id)}
                          >
                            Simpan
                          </button>
                          <button
                            className="cc-prof-ghost-btn is-sm"
                            type="button"
                            onClick={() => setEditingId(null)}
                          >
                            Batal
                          </button>
                        </div>
                      </article>
                    ) : (
                      <article key={c.id} className="cc-prof-contact-item">
                        <div className="cc-prof-contact-top">
                          <span className="cc-avatar">
                            {c.full_name.slice(0, 1).toUpperCase()}
                          </span>
                          <div className="cc-prof-contact-info">
                            <strong>{c.full_name}</strong>
                            <span>{c.phone}</span>
                          </div>
                        </div>

                        <div className="cc-prof-contact-bar">
                          <div className="cc-prof-quick-links">
                            <button
                              type="button"
                              className="cc-prof-chip-btn"
                              onClick={() => copyPhone(c)}
                            >
                              {copiedId === c.id ? "Tersalin" : "Salin nomor"}
                            </button>
                          </div>

                          <div className="cc-prof-contact-actions">
                            <button
                              className="cc-prof-link-btn"
                              type="button"
                              onClick={() => startEdit(c)}
                            >
                              Edit
                            </button>
                            <button
                              className="cc-prof-link-btn is-danger"
                              style={{ color: "#dc2626" }}
                              type="button"
                              disabled={busy}
                              onClick={() => removeContact(c)}
                            >
                              Hapus
                            </button>
                          </div>
                        </div>
                      </article>
                    )
                  )
                )}
              </div>

              {!full && (
                <div className="cc-prof-add-area">
                  {!showAddForm ? (
                    <button
                      type="button"
                      className="cc-prof-add-trigger"
                      onClick={() => {
                        setShowAddForm(true);
                        setError("");
                        setNotice("");
                      }}
                    >
                      + Tambah Pengurus ({MAX_CONTACTS - contacts.length} slot tersisa)
                    </button>
                  ) : (
                    <form className="cc-prof-add-form" onSubmit={addContact}>
                      <div className="cc-prof-add-head">
                        <span>Pengurus baru</span>
                        {contacts.length > 0 && (
                          <button
                            type="button"
                            className="cc-prof-link-btn"
                            onClick={() => setShowAddForm(false)}
                          >
                            Tutup
                          </button>
                        )}
                      </div>
                      <label className="cc-prof-field">
                        <span>Nama pengurus</span>
                        <input
                          required
                          value={newContact.name}
                          onChange={(e) =>
                            setNewContact({ ...newContact, name: e.target.value })
                          }
                          placeholder="Contoh: Alya Putri"
                        />
                      </label>
                      <label className="cc-prof-field">
                        <span>Nomor WhatsApp</span>
                        <input
                          required
                          type="tel"
                          value={newContact.phone}
                          onChange={(e) =>
                            setNewContact({ ...newContact, phone: e.target.value })
                          }
                          placeholder="Contoh: 081234567890"
                        />
                      </label>
                      <button
                        className="cc-button cc-button-full"
                        disabled={busy}
                        type="submit"
                      >
                        {busy ? "Menambahkan..." : "Simpan Pengurus"}
                      </button>
                    </form>
                  )}
                </div>
              )}

              {error && (
                <p className="cc-form-error" role="alert">
                  {error}
                </p>
              )}
              {notice && (
                <p className="cc-form-success" role="status">
                  {notice}
                </p>
              )}
            </section>

            {/* Kartu Sesi Akun (Tenang & Terpisah) */}
            <section className="cc-prof-card cc-prof-session-card">
              <div>
                <h3>Sesi Akun</h3>
                <p>Akhiri sesi perangkat ini dan kembali ke halaman masuk.</p>
              </div>
              <button
                className="cc-prof-logout-btn"
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
              >
                {loggingOut ? "Keluar..." : "Keluar Akun"}
              </button>
            </section>
          </aside>
        </div>
      </div>
    </DashboardLayout>
  );
}