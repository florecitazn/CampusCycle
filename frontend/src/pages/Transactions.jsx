import DashboardLayout from "../components/DashboardLayout";
import { Link } from "react-router-dom";
import { transactions } from "../data/transactions.js";

function statusClass(status) {
  if (status === "Selesai") return "status-green";
  if (status === "Disetujui") return "status-blue";
  if (status === "Ditolak") return "status-red";
  return "status-yellow";
}

export default function Transactions() {
  return (
    <DashboardLayout
      title="Kelola Peminjaman & Transaksi Inventaris"
      subtitle="Pantau permintaan, persetujuan, dan pengembalian inventaris."
    >
      <div className="cc-stats-grid cc-stats-compact">
        <article className="cc-stat-card"><span>Total Transaksi</span><strong>48</strong></article>
        <article className="cc-stat-card"><span>Menunggu Persetujuan</span><strong>8</strong></article>
        <article className="cc-stat-card"><span>Sedang Dipinjam</span><strong>12</strong></article>
        <article className="cc-stat-card"><span>Selesai</span><strong>28</strong></article>
      </div>
      <div className="cc-toolbar">
        <input placeholder="⌕ Cari ID transaksi atau nama barang..." />
        <select>
          <option>Semua Status</option>
          <option>Menunggu Persetujuan</option>
          <option>Disetujui</option>
          <option>Selesai</option>
        </select>
        <select>
          <option>Semua Peran</option>
          <option>Peminjam</option>
          <option>Pemilik</option>
        </select>
        <Link className="cc-button" to="/transactions/new">＋ Buat Pengajuan</Link>
      </div>
      <section className="cc-panel">
        <div className="cc-tabs">
          <span className="active">Semua Transaksi</span>
          <span>Permintaan Masuk</span>
          <span>Pengajuan Saya</span>
          <span>Riwayat</span>
        </div>
        <div className="cc-table-wrap">
          <table className="cc-table">
            <thead>
              <tr><th>ID Transaksi</th><th>Nama Barang</th><th>Organisasi</th><th>Tanggal Pinjam</th><th>Pengembalian</th><th>Status</th><th>Aksi</th></tr>
            </thead>
            <tbody>
              {transactions.map((transaction) => (
                <tr key={transaction.id}>
                  <td><b>{transaction.id}</b></td>
                  <td>{transaction.itemName}</td>
                  <td>{transaction.ownerOrganization}</td>
                  <td>{transaction.startDate}</td>
                  <td>{transaction.endDate}</td>
                  <td><span className={`cc-status ${statusClass(transaction.status)}`}>{transaction.status}</span></td>
                  <td><Link className="cc-small-button" to={`/transactions/${transaction.id}`}>Detail</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </DashboardLayout>
  );
}
