import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import DashboardLayout from "../components/DashboardLayout";
import { transactions } from "../data/transactions.js";

function statusClass(status) {
  if (status === "Disetujui") return "status-blue";
  if (status === "Selesai") return "status-green";
  if (status === "Ditolak") return "status-red";
  return "status-yellow";
}

export default function TransactionDetail() {
  const { transactionId } = useParams();
  const transaction = transactions.find((row) => row.id === transactionId);
  const [status, setStatus] = useState(transaction?.status || "");
  const [notice, setNotice] = useState("");

  if (!transaction) {
    return (
      <DashboardLayout title="Transaksi tidak ditemukan">
        <section className="cc-panel cc-empty-state">
          <p>Transaksi yang kamu cari tidak tersedia.</p>
          <Link className="cc-button" to="/transactions">Kembali ke transaksi</Link>
        </section>
      </DashboardLayout>
    );
  }

  function updateStatus(nextStatus) {
    setStatus(nextStatus);
    setNotice(`Status demo berubah menjadi “${nextStatus}”. Perubahan belum disimpan.`);
  }

  return (
    <DashboardLayout
      title={`Detail Transaksi ${transaction.id}`}
      subtitle="Tinjau barang, jadwal, dan status pengajuan peminjaman."
    >
      <Link className="cc-back-link" to="/transactions">← Kembali ke transaksi</Link>
      <section className="cc-panel cc-transaction-summary">
        <div className="cc-panel-heading">
          <div>
            <h2>{transaction.eventName}</h2>
            <p>{transaction.id}</p>
          </div>
          <span className={`cc-status ${statusClass(status)}`}>{status}</span>
        </div>
        <dl className="cc-detail-list">
          <div><dt>Barang</dt><dd>{transaction.itemName}</dd></div>
          <div><dt>Jumlah</dt><dd>{transaction.quantity} unit</dd></div>
          <div><dt>Peminjam</dt><dd>{transaction.borrowerOrganization}</dd></div>
          <div><dt>Pemilik barang</dt><dd>{transaction.ownerOrganization}</dd></div>
          <div><dt>Periode pinjam</dt><dd>{transaction.startDate} – {transaction.endDate}</dd></div>
          <div><dt>Catatan</dt><dd>{transaction.note || "Tidak ada catatan."}</dd></div>
        </dl>
        <div className="cc-detail-actions">
          {status === "Menunggu Persetujuan" && (
            <>
              <button className="cc-button" onClick={() => updateStatus("Disetujui")} type="button">
                Setujui Pengajuan
              </button>
              <button className="cc-outline-button" onClick={() => updateStatus("Ditolak")} type="button">
                Tolak Pengajuan
              </button>
            </>
          )}
          {status === "Disetujui" && (
            <button className="cc-button" onClick={() => updateStatus("Selesai")} type="button">
              Konfirmasi Pengembalian
            </button>
          )}
          {status === "Selesai" && (
            <Link
              className="cc-outline-button"
              to={`/reports/new?itemId=${encodeURIComponent(transaction.inventoryId)}&transactionId=${encodeURIComponent(transaction.id)}`}
            >
              Laporkan Masalah Barang
            </Link>
          )}
        </div>
        {notice && <p className="cc-form-success" role="status">{notice}</p>}
        <small className="cc-muted">
          Aksi persetujuan dan pengembalian hanya simulasi sampai backend tersedia.
        </small>
      </section>
    </DashboardLayout>
  );
}
