# CampusCycle

Platform peminjaman inventaris antar organisasi mahasiswa Universitas Airlangga (UNAIR). Organisasi dapat mendaftarkan barang miliknya, meminjam barang dari organisasi lain, dan memantau seluruh transaksi dalam satu tempat. Fitur AI Event Planner membantu merekomendasikan barang berdasarkan deskripsi kegiatan.

## Fitur

- **Katalog inventaris**: jelajahi barang dari berbagai organisasi, dengan filter kategori, kondisi, dan ketersediaan stok.
- **AI Event Planner**: ceritakan konsep acara, sistem merekomendasikan barang yang cocok beserta jumlah yang disarankan.
- **Pengajuan peminjaman**: ajukan peminjaman lengkap dengan periode, lokasi pengambilan, dan pengurus yang dihubungi.
- **Peminjaman keluar dan masuk**: peminjam memantau pengajuannya, pemilik barang menyetujui, menolak, menandai barang diambil, dan mengonfirmasi pengembalian.
- **Biaya sewa dan pembayaran**: barang gratis atau berbayar (tarif per jam, hari, atau minggu), dengan pencatatan pembayaran.
- **Dokumen dan riwayat**: bukti peminjaman dan pengembalian, serta linimasa setiap transaksi.
- **Manajemen inventaris**: tambah dan ubah barang, foto, stok, kondisi, dan ketentuan jika rusak atau hilang.
- **Profil organisasi dan laporan masalah**.
- **Panel admin**: kelola organisasi, inventaris, dan peminjaman.

## Teknologi

| Bagian | Teknologi |
| --- | --- |
| Frontend | React 19, React Router 7, Vite |
| Database, Auth, Storage | Supabase |
| AI Event Planner | Supabase Edge Function (`event-planner`) |
| Backend (opsional) | Node.js, Express 5 |
| Deploy | Vercel |

## Struktur proyek

```
CampusCycle/
├── frontend/          # Aplikasi React (Vite)
│   └── src/
│       ├── pages/         # Halaman: Dashboard, Inventaris, Peminjaman, Profile, dll.
│       ├── admin/         # Halaman admin
│       ├── components/    # Layout dan komponen bersama
│       ├── context/       # SessionContext (sesi pengguna)
│       ├── lib/           # Klien Supabase dan helper dokumen peminjaman
│       └── styles/        # CSS per halaman
└── backend/           # Server Express (opsional, tes koneksi Supabase)
```

## Menjalankan secara lokal

Prasyarat: Node.js 20 atau lebih baru dan sebuah project Supabase.

```bash
git clone https://github.com/florecitazn/CampusCycle.git
cd CampusCycle/frontend
npm install
```

Buat file `frontend/.env`:

```env
VITE_SUPABASE_URL=https://<project-id>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon-public-key>
```

Jalankan:

```bash
npm run dev
```

Aplikasi berjalan di `http://localhost:5173`.

### Backend (opsional)

Frontend berkomunikasi langsung dengan Supabase, jadi backend tidak wajib dijalankan.

```bash
cd backend
npm install
```

Buat `backend/.env`:

```env
SUPABASE_URL=https://<project-id>.supabase.co
SUPABASE_PUBLISHABLE_KEY=<publishable-key>
PORT=5000
```

```bash
npm run dev
```

## Skrip

Di folder `frontend`:

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Server pengembangan |
| `npm run build` | Build produksi ke folder `dist` |
| `npm run preview` | Pratinjau hasil build |
| `npm run lint` | Pemeriksaan ESLint |

## Deploy ke Vercel

1. Impor repo ini di [vercel.com/new](https://vercel.com/new).
2. Atur **Root Directory** ke `frontend`. Framework terdeteksi otomatis sebagai Vite.
3. Tambahkan Environment Variables: `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY`.
4. Deploy. File `frontend/vercel.json` memastikan semua rute ditangani oleh React Router.
5. Di Supabase, buka **Authentication → URL Configuration**, lalu tambahkan domain Vercel ke *Site URL* dan *Redirect URLs* agar login dan reset password berfungsi.

## Keamanan

- Jangan pernah meng-commit file `.env` atau kunci `service_role` Supabase.
- Hanya kunci `anon` (publik) yang boleh dipakai di frontend. Pastikan Row Level Security aktif pada tabel Supabase.

## Lisensi

Proyek ini dibuat untuk keperluan akademik.
