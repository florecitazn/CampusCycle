import { useState } from "react";
import DashboardLayout from "../components/DashboardLayout";
import { generateEventNeeds } from "../models/eventNeedsModel.js";

const initialForm = {
  eventName: "Seminar Nasional Teknologi",
  eventType: "Seminar",
  participants: "150",
  description:
    "Seminar nasional di aula kampus dengan pembukaan, pemaparan materi, sesi tanya jawab, dan dokumentasi.",
  location: "Indoor",
  specialNeeds: "",
  startDate: "2026-12-12",
  endDate: "2026-12-12",
};

function availabilityClass(status) {
  if (status === "Tersedia") return "status-green";
  if (status === "Stok tidak mencukupi") return "status-yellow";
  return "status-red";
}

function formatDate(date) {
  if (!date) return "Belum dipilih";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(`${date}T00:00:00`));
}

function EventNeedResult({ need }) {
  return (
    <article className="cc-need-result">
      <div className="cc-need-heading">
        <div>
          <span className="cc-need-category">{need.category}</span>
          <h3>{need.itemName}</h3>
          <p>{need.reason}</p>
        </div>
        <strong>{need.quantity} unit</strong>
      </div>
      {need.matches.length ? (
        <div className="cc-match-list">
          {need.matches.map((item) => (
            <div className="cc-match-card" key={item.id}>
              <span className="cc-match-icon" aria-hidden="true">
                {item.icon}
              </span>
              <div className="cc-match-info">
                <strong>{item.name}</strong>
                <span>Pemilik: {item.organization}</span>
                <span>
                  Kondisi {item.condition} · {item.availableForPeriod} dari{" "}
                  {item.totalQuantity} unit tersedia pada periode ini
                </span>
              </div>
              <span
                className={`cc-status ${availabilityClass(item.availabilityStatus)}`}
              >
                {item.availabilityStatus}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p className="cc-no-match">
          Belum ada barang dengan jenis dan kategori yang cocok di inventaris contoh.
        </p>
      )}
    </article>
  );
}

export default function EventPlanner() {
  const [form, setForm] = useState(initialForm);
  const [result, setResult] = useState(null);
  const [formError, setFormError] = useState("");

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  function handleGenerate(event) {
    event.preventDefault();
    setFormError("");

    if (form.endDate < form.startDate) {
      setFormError("Tanggal selesai harus sama dengan atau setelah tanggal mulai.");
      return;
    }

    setResult(generateEventNeeds(form));
  }

  return (
    <DashboardLayout
      title="AI Event Needs Generator"
      subtitle="Ubah deskripsi acara menjadi kebutuhan perlengkapan, lalu cocokkan dengan inventaris bersama."
    >
      <section className="cc-panel cc-planner-intro">
        <span className="cc-pill">✦ GENERATOR KEBUTUHAN ACARA</span>
        <h2>Dari deskripsi acara ke inventaris yang tersedia</h2>
        <p>
          Jelaskan kegiatan, jumlah peserta, dan periode peminjaman. Model akan
          menyusun kebutuhan perlengkapan lalu mencari barang, organisasi pemilik,
          kondisi, dan ketersediaan yang sesuai.
        </p>
      </section>

      <form className="cc-panel cc-planner-form" onSubmit={handleGenerate}>
        <div className="cc-panel-heading">
          <div>
            <h2>1. Ceritakan rencana acaramu</h2>
            <p>Gunakan bahasa sehari-hari dan tambahkan konteks yang penting.</p>
          </div>
          <span className="cc-status status-blue">Generator kebutuhan</span>
        </div>

        <div className="cc-form-grid">
          <label>
            Nama Acara
            <input
              name="eventName"
              onChange={updateField}
              placeholder="Contoh: Seminar Nasional Teknologi"
              value={form.eventName}
            />
          </label>
          <label>
            Jenis Acara
            <select name="eventType" onChange={updateField} value={form.eventType}>
              <option>Seminar</option>
              <option>Workshop</option>
              <option>Pentas Seni</option>
              <option>Rapat</option>
              <option>Upacara</option>
              <option>Expo / Bazaar</option>
              <option>Lainnya</option>
            </select>
          </label>
          <label>
            Estimasi Peserta
            <input
              min="1"
              name="participants"
              onChange={updateField}
              type="number"
              value={form.participants}
            />
          </label>
          <label>
            Lokasi Acara
            <select name="location" onChange={updateField} value={form.location}>
              <option>Indoor</option>
              <option>Outdoor</option>
            </select>
          </label>
          <label>
            Tanggal Mulai Peminjaman
            <input
              name="startDate"
              onChange={updateField}
              required
              type="date"
              value={form.startDate}
            />
          </label>
          <label>
            Tanggal Selesai Peminjaman
            <input
              name="endDate"
              onChange={updateField}
              required
              type="date"
              value={form.endDate}
            />
          </label>
          <label>
            Deskripsi Kegiatan
            <textarea
              name="description"
              onChange={updateField}
              placeholder="Ceritakan susunan acara, aktivitas, dan perlengkapan yang mungkin diperlukan."
              required
              rows="5"
              value={form.description}
            />
          </label>
          <label>
            Kebutuhan Khusus (Opsional)
            <input
              name="specialNeeds"
              onChange={updateField}
              placeholder="Contoh: ada parade, dokumentasi video, atau panggung"
              value={form.specialNeeds}
            />
          </label>
        </div>
        {formError && <p className="cc-form-error" role="alert">{formError}</p>}
        <button className="cc-button" type="submit">
          ✦ Buat Kebutuhan & Cari Inventaris
        </button>
        <small className="cc-muted">
          Prototipe lokal: model konteks belum terhubung ke LLM atau Supabase.
          Pencocokan memakai data inventaris contoh dan aturan ketersediaan.
        </small>
      </form>

      {result && (
        <section className="cc-panel cc-planner-results">
          <div className="cc-panel-heading">
            <div>
              <h2>2. Kebutuhan acara & hasil pencocokan</h2>
              <p>
                Periode pinjam: {formatDate(result.period.startDate)} –{" "}
                {formatDate(result.period.endDate)}
              </p>
            </div>
            <span className="cc-status status-green">
              {result.needs.length} kebutuhan ditemukan
            </span>
          </div>
          <p className="cc-model-note">
            Hasil prototipe berbasis konteks. Ketersediaan dihitung dari jumlah
            stok, kondisi, dan pemesanan yang bertabrakan dengan periode pilihan.
          </p>
          {result.needs.length ? (
            <div className="cc-need-list">
              {result.needs.map((need) => (
                <EventNeedResult key={need.itemType} need={need} />
              ))}
            </div>
          ) : (
            <div className="cc-empty-needs">
              <strong>Belum ada kebutuhan yang terdeteksi.</strong>
              <p>
                Coba sebutkan aktivitas seperti seminar, dokumentasi, pentas,
                upacara, parade, atau kebutuhan audio.
              </p>
            </div>
          )}
        </section>
      )}
    </DashboardLayout>
  );
}
