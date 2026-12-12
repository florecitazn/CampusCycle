import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import DashboardLayout from "../components/DashboardLayout";
import { inventoryItems } from "../data/inventoryItems.js";
import { transactions } from "../data/transactions.js";

export default function IssueReportCreate() {
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState({
    itemId: searchParams.get("itemId") || "",
    transactionId: searchParams.get("transactionId") || "",
    category: "Barang rusak",
    priority: "Sedang",
    description: "",
  });
  const [submitted, setSubmitted] = useState(false);
  const item = inventoryItems.find((inventoryItem) => inventoryItem.id === form.itemId);

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setSubmitted(false);
  }

  function submitReport(event) {
    event.preventDefault();
    setSubmitted(true);
  }

  return (
    <DashboardLayout
      title="Laporkan Masalah Inventaris"
      subtitle="Bantu pemilik dan admin menindaklanjuti kendala barang atau transaksi."
    >
      <Link className="cc-back-link" to="/transactions">← Kembali ke transaksi</Link>
      <form className="cc-panel cc-form-panel" onSubmit={submitReport}>
        <div className="cc-panel-heading">
          <div>
            <h2>Informasi laporan</h2>
            <p>Sertakan kronologi yang jelas agar laporan mudah ditindaklanjuti.</p>
          </div>
          <span className="cc-status status-yellow">Laporan pengguna</span>
        </div>
        <div className="cc-form-grid">
          <label>
            Barang terkait
            <select name="itemId" onChange={updateField} required value={form.itemId}>
              <option value="">Pilih barang</option>
              {inventoryItems.map((inventoryItem) => (
                <option key={inventoryItem.id} value={inventoryItem.id}>
                  {inventoryItem.name} — {inventoryItem.organization}
                </option>
              ))}
            </select>
          </label>
          {item && (
            <div className="cc-availability-box">
              <strong>{item.name}</strong>
              <span>Pemilik: {item.organization} · Kondisi saat ini: {item.condition}</span>
            </div>
          )}
          <label>
            Transaksi terkait (Opsional)
            <select
              name="transactionId"
              onChange={updateField}
              value={form.transactionId}
            >
              <option value="">Tidak terkait transaksi tertentu</option>
              {transactions.map((transaction) => (
                <option key={transaction.id} value={transaction.id}>
                  {transaction.id} — {transaction.itemName}
                </option>
              ))}
            </select>
          </label>
          <label>
            Jenis masalah
            <select name="category" onChange={updateField} value={form.category}>
              <option>Barang rusak</option>
              <option>Jumlah barang tidak sesuai</option>
              <option>Jadwal atau pengembalian</option>
              <option>Pengguna tidak merespons</option>
              <option>Lainnya</option>
            </select>
          </label>
          <label>
            Prioritas
            <select name="priority" onChange={updateField} value={form.priority}>
              <option>Rendah</option>
              <option>Sedang</option>
              <option>Tinggi</option>
            </select>
          </label>
          <label>
            Kronologi dan keterangan
            <textarea
              name="description"
              onChange={updateField}
              placeholder="Jelaskan masalah, waktu kejadian, dan langkah yang sudah dilakukan."
              required
              rows="5"
              value={form.description}
            />
          </label>
          <label>
            Bukti foto (Opsional)
            <input accept="image/*" name="evidence" type="file" />
          </label>
        </div>
        {submitted && (
          <p className="cc-form-success" role="status">
            Laporan demo sudah disiapkan. Belum disimpan atau dikirim ke admin.
          </p>
        )}
        <button className="cc-button" type="submit">Kirim Laporan</button>
      </form>
    </DashboardLayout>
  );
}
