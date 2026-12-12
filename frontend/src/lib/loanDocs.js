export const STATUS_LABEL = {
  pending: "Menunggu",
  approved: "Disetujui",
  borrowed: "Sedang Dipinjam",
  returned: "Selesai",
  rejected: "Ditolak",
};

export const EVENT_LABEL = {
  requested: "Pengajuan dikirim",
  approved: "Pengajuan disetujui",
  rejected: "Pengajuan ditolak",
  picked_up: "Barang diambil peminjam",
  return_requested: "Pengembalian diajukan peminjam",
  returned: "Barang dikembalikan dan dikonfirmasi pemilik",
  payment_recorded: "Pembayaran diterima",
};

export const rupiah = (n) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(n) || 0);

export function formatDate(value) {
  if (!value) return "-";
  return new Date(value).toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

export function formatDateTime(value) {
  if (!value) return "-";
  return new Date(value).toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short" });
}

export function isPaid(row) {
  return row.rentalType === "berbayar" && Number(row.unitPrice) > 0;
}

export function rateText(row) {
  return `${rupiah(row.unitPrice)} / ${row.durVal} ${row.durUnit} / unit`;
}

export function feeSummary(row) {
  if (!isPaid(row)) return "Gratis";
  if (row.status === "returned") return `${rupiah(row.totalFee)} (tarif ${rateText(row)})`;
  return `Tarif ${rateText(row)}. Total dihitung saat barang dikembalikan.`;
}

const esc = (v) =>
  String(v ?? "-").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));

function daysBetween(startIso, endValue) {
  const a = new Date(startIso);
  const b = new Date(endValue);
  return Math.max(1, Math.round((b - a) / 86400000) + 1);
}

export function openDocument(type, row) {
  const config = {
    loan: { title: "Bukti Peminjaman", no: `BP-${row.code}`, issued: row.decidedAt },
    return: { title: "Bukti Pengembalian", no: `BK-${row.code}`, issued: row.actualReturnDate },
  }[type];

  const lines = [
    ["Barang", row.itemName],
    ["Jumlah", `${row.quantity} unit`],
    ["Pemilik barang", row.ownerName],
    ["Peminjam", row.borrowerName],
    ["Kegiatan", row.eventName],
    ["Periode pinjam", `${formatDate(row.startDate)} – ${formatDate(row.endDate)}`],
  ];

  if (type === "loan") {
    lines.push(
      ["Lokasi pengambilan", row.pickupLocation],
      ["Disetujui pada", formatDateTime(row.decidedAt)],
      ["Diambil pada", formatDateTime(row.pickedUpAt)],
      ["Biaya sewa", isPaid(row) ? `Berbayar, tarif ${rateText(row)}` : "Gratis"]
    );
  }

  if (type === "return") {
    const used = row.actualReturnDate ? daysBetween(row.startDate, row.actualReturnDate) : "-";
    const early =
      row.actualReturnDate && row.endDate &&
      new Date(row.actualReturnDate).toLocaleDateString("sv-SE") < row.endDate;
    lines.push(
      ["Dikembalikan pada", formatDateTime(row.actualReturnDate)],
      ["Lama pemakaian", `${used} hari${early ? " (dikembalikan lebih awal dari jadwal)" : ""}`],
      ["Catatan pemilik", row.decisionNote]
    );

    if (isPaid(row)) {
      lines.push(
        ["Tarif", rateText(row)],
        ["Total biaya sewa", rupiah(row.totalFee)],
        [
          "Status pembayaran",
          row.paymentStatus === "paid"
            ? `Lunas (${row.paymentMethod || "-"}, ${formatDateTime(row.paidAt)})`
            : "Belum dibayar",
        ]
      );
      if (row.paymentStatus === "paid" && row.paymentNote) {
        lines.push(["Catatan pembayaran", row.paymentNote]);
      }
    } else {
      lines.push(["Biaya sewa", "Gratis"]);
    }
  }

  const rowsHtml = lines
    .map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`)
    .join("");

  const html = `<!doctype html><html lang="id"><head><meta charset="utf-8">
<title>${esc(config.title)} ${esc(config.no)}</title>
<style>
  body{font-family:Arial,sans-serif;color:#111;max-width:680px;margin:32px auto;padding:0 20px}
  h1{margin:0;font-size:22px} .brand{color:#16a34a;font-weight:700;margin-bottom:4px}
  .meta{color:#555;margin:6px 0 20px;font-size:14px}
  table{width:100%;border-collapse:collapse;font-size:14px}
  th,td{text-align:left;padding:9px 10px;border-bottom:1px solid #ddd;vertical-align:top}
  th{width:38%;color:#444;font-weight:600}
  .foot{margin-top:28px;font-size:12px;color:#777}
  button{margin-top:20px;padding:10px 18px;font-size:14px;cursor:pointer}
  @media print{button{display:none}}
</style></head><body>
<div class="brand">CampusCycle</div>
<h1>${esc(config.title)}</h1>
<div class="meta">No. ${esc(config.no)} &middot; Diterbitkan ${esc(formatDateTime(config.issued))}</div>
<table>${rowsHtml}</table>
<div class="foot">Dokumen ini dibuat otomatis oleh sistem CampusCycle berdasarkan catatan transaksi.</div>
<button onclick="window.print()">Cetak / Simpan sebagai PDF</button>
</body></html>`;

  const w = window.open("", "_blank");
  if (!w) {
    alert("Pop-up diblokir browser. Izinkan pop-up untuk situs ini lalu coba lagi.");
    return;
  }
  w.document.write(html);
  w.document.close();
}
