import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSession } from "../context/SessionContext";
import logo from "../assets/Logo.png";
import "../styles/landing.css";

const SAMPLE =
  "Seminar nasional untuk 200 peserta, butuh sound system, mikrofon, dan dokumentasi.";

const DEMO_RESULTS = [
  {
    icon: "🎤",
    name: "Wireless Microphone",
    owner: "Himpunan Mahasiswa Fisika",
    qty: 4,
    reason: "Untuk pembicara dan sesi tanya jawab.",
  },
  {
    icon: "🔊",
    name: "Speaker Aktif",
    owner: "Himpunan Mahasiswa Teknik Biomedis",
    qty: 2,
    reason: "Menjangkau 200 peserta dengan suara yang merata.",
  },
  {
    icon: "📷",
    name: "Kamera dan Tripod",
    owner: "Himpunan Mahasiswa Biologi",
    qty: 1,
    reason: "Dokumentasi kegiatan sepanjang acara.",
  },
];

const benefits = [
  {
    icon: "💸",
    title: "Hemat Anggaran Kegiatan",
    description:
      "Tak perlu mengeluarkan jutaan rupiah untuk vendor luar. Manfaatkan inventaris ormawa lintas fakultas yang ada di Universitas Airlangga.",
  },
  {
    icon: "✨",
    title: "AI Event Recommendation",
    description:
      "Cukup ceritakan konsep acaramu, model AI kami merekomendasikan inventaris yang dibutuhkan untuk mempersiapkan acara.",
  },
  {
    icon: "📦",
    title: "Pengelolaan Inventaris Terpadu",
    description:
      "Stok, jadwal peminjaman, riwayat setiap barang, bukti peminjaman dan pengembalian, hingga biaya sewa tercatat rapi dalam satu tempat.",
  },
];

const steps = [
  {
    title: "Tulis deskripsi kegiatan",
    text: "Ceritakan acaramu dengan bahasa sehari-hari, misalnya jenis acara, jumlah peserta, dan kebutuhan utamanya.",
  },
  {
    title: "AI membaca inventaris yang tersedia",
    text: "AI hanya memilih dari barang yang benar-benar terdaftar dan masih ada stoknya. Jumlah yang disarankan tidak melebihi stok.",
  },
  {
    title: "Pilih barang dan ajukan peminjaman",
    text: "Setiap rekomendasi disertai alasan singkat. Dari hasil tersebut, akun organisasi dapat langsung mengajukan peminjaman.",
  },
];

const impacts = [
  ["1.2T+", "Reduksi Sampah Logistik", "Penurunan kemasan sekali pakai dan perakitan panggung komersial sementara."],
  ["86+", "Aset Tersirkulasi Aktif", "Peralatan organisasi yang sebelumnya menganggur kini digunakan bersama."],
  ["3/3", "Kampus Terkoneksi", "Kampus A, B, dan C terhubung dalam satu jaringan."],
];

const campuses = [
  ["Kampus A", "FK, FKG · Jl. Mayjen Prof. Dr. Moestopo"],
  ["Kampus B", "FEB, FH, FISIP, FIB, FPSI · Jl. Dharmawangsa"],
  ["Kampus C (MERR)", "FTMM, FPK, FKH, FST · Gedung Rektorat"],
];

function useReveal() {
  useEffect(() => {
    const els = document.querySelectorAll(".lp-reveal");
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("is-visible");
            io.unobserve(e.target);
          }
        }),
      { threshold: 0.2 }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
}

function PlannerDemo() {
  const [text, setText] = useState("");
  const [phase, setPhase] = useState("idle"); // idle | typing | loading | done
  const timers = useRef([]);

  useEffect(
    () => () =>
      timers.current.forEach((t) => {
        clearTimeout(t);
        clearInterval(t);
      }),
    []
  );

  function startLoading() {
    setPhase("loading");
    timers.current.push(setTimeout(() => setPhase("done"), 1200));
  }

  function run(event) {
    event.preventDefault();
    if (phase === "typing" || phase === "loading") return;

    if (text.trim().length >= 10) {
      startLoading();
      return;
    }

    setPhase("typing");
    setText("");
    let i = 0;
    const iv = setInterval(() => {
      i += 1;
      setText(SAMPLE.slice(0, i));
      if (i >= SAMPLE.length) {
        clearInterval(iv);
        startLoading();
      }
    }, 22);
    timers.current.push(iv);
  }

  const busy = phase === "typing" || phase === "loading";

  return (
    <article className="lp-card lp-planner">
      <h2>AI Event Planner</h2>
      <p>Ceritakan konsep acaramu untuk mendapat rekomendasi inventaris.</p>

      <form onSubmit={run}>
        <label htmlFor="lp-desc">Deskripsi kegiatan</label>
        <textarea
          id="lp-desc"
          rows="3"
          value={text}
          placeholder="Contoh: Seminar nasional untuk 200 peserta, butuh sound system, mikrofon, dan dokumentasi."
          onChange={(e) => {
            setText(e.target.value);
            setPhase("idle");
          }}
        />
        <button className="lp-btn" type="submit" disabled={busy}>
          {phase === "loading" ? "AI sedang menyusun..." : "Buat Rekomendasi"}
        </button>
      </form>

      {phase === "loading" && (
        <div className="lp-skeletons" aria-hidden="true">
          <span /><span /><span />
        </div>
      )}

      {phase === "done" && (
        <ul className="lp-results">
          {DEMO_RESULTS.map((r, i) => (
            <li key={r.name} style={{ "--i": i }}>
              <span className="lp-result-icon">{r.icon}</span>
              <span className="lp-result-body">
                <strong>
                  {r.name} <em>{r.qty} unit</em>
                </strong>
                <small>{r.owner}</small>
                <small>💡 {r.reason}</small>
              </span>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

export default function LandingPage() {
  const navigate = useNavigate();
  const { startGuestSession } = useSession();
  useReveal();

  async function handleStart() {
    await startGuestSession();
    navigate("/dashboard");
  }

  return (
    <div className="lp">
      <header className="lp-nav">
        <Link to="/" className="lp-brand" aria-label="CampusCycle beranda">
          <img src={logo} alt="" aria-hidden="true" />
          <span>
            Campus<b>Cycle</b>
          </span>
        </Link>
        <nav className="lp-nav-actions" aria-label="Akun">
          <Link className="lp-link" to="/login">
            Masuk
          </Link>
          <button className="lp-btn" type="button" onClick={handleStart}>
            Mulai
          </button>
        </nav>
      </header>

      <main>
        {/* Layar 1 */}
        <section className="lp-screen lp-hero">
          <span className="lp-blob lp-blob-1" aria-hidden="true" />
          <span className="lp-blob lp-blob-2" aria-hidden="true" />

          <div className="lp-hero-inner">
            <div className="lp-hero-copy lp-reveal">
              <h1>
                Pinjam & Berbagi Perlengkapan Event Kampus Jadi <em>Lebih Cerdas</em>,
                Cepat, dan Berkelanjutan.
              </h1>
              <button className="lp-btn lp-btn-lg" type="button" onClick={handleStart}>
                Jelajahi Katalog Inventaris <span aria-hidden="true">→</span>
              </button>
            </div>

            <div className="lp-reveal" style={{ "--d": "150ms" }}>
              <PlannerDemo />
            </div>
          </div>

          <span className="lp-scroll" aria-hidden="true">↓</span>
        </section>

        {/* Layar 2 */}
        <section className="lp-screen lp-why" id="tentang">
          <h2 className="lp-reveal">Kenapa Kampus Butuh CampusCycle UNAIR?</h2>
          <p className="lp-intro lp-reveal" style={{ "--d": "80ms" }}>
            Menghapus silo antar fakultas dan mengubah kebiasaan sewa komersial
            berulang menjadi ekosistem aset bersama yang transparan dan akuntabel.
          </p>
          <div className="lp-grid-3">
            {benefits.map((b, i) => (
              <article className="lp-card lp-benefit lp-reveal" key={b.title} style={{ "--d": `${160 + i * 120}ms` }}>
                <span className="lp-icon">{b.icon}</span>
                <h3>{b.title}</h3>
                <p>{b.description}</p>
              </article>
            ))}
          </div>
        </section>

        {/* AI in action */}
        <section className="lp-section lp-flow" id="event-planner">
          <h2 className="lp-reveal">AI Event Planner in Action</h2>
          <p className="lp-intro lp-reveal" style={{ "--d": "80ms" }}>
            Begini cara kerjanya, dari deskripsi acara sampai barang siap dipinjam.
          </p>
          <ol className="lp-steps">
            {steps.map((s, i) => (
              <li className="lp-reveal" key={s.title} style={{ "--d": `${i * 140}ms` }}>
                <span className="lp-step-no">{i + 1}</span>
                <div>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* Dampak */}
        <section className="lp-section lp-impact" id="dampak">
          <span className="lp-tag lp-reveal">Komitmen SDGs 12</span>
          <h2 className="lp-reveal" style={{ "--d": "80ms" }}>
            Dampak Nyata untuk Kampus Hijau UNAIR
          </h2>
          <p className="lp-intro lp-reveal" style={{ "--d": "140ms" }}>
            Setiap peminjaman perlengkapan lewat CampusCycle membantu menekan
            pengadaan berulang dan limbah logistik.
          </p>
          <div className="lp-grid-3">
            {impacts.map(([num, title, text], i) => (
              <article className="lp-card lp-impact-card lp-reveal" key={title} style={{ "--d": `${i * 120}ms` }}>
                <span className="lp-ring">{num}</span>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section className="lp-section">
          <div className="lp-cta lp-reveal">
            <h2>Siap Wujudkan Event Kampus yang Lebih Efisien & Berkelanjutan?</h2>
            <Link to="/login" className="lp-cta-btn">
              Masuk CampusCycle
            </Link>
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-footer-grid">
          <div>
            <Link to="/" className="lp-brand">
              <img src={logo} alt="" aria-hidden="true" />
              <span>
                CampusCycle <b>UNAIR</b>
              </span>
            </Link>
            <p>
              Ekosistem peminjaman dan sirkularitas perlengkapan resmi sivitas
              akademika Universitas Airlangga. Mengoptimalkan kolaborasi BEM, HIMA,
              UKM, dan Fakultas menuju kampus berkelanjutan.
            </p>
          </div>
          <div>
            <h3>Lokasi Kampus UNAIR</h3>
            {campuses.map(([name, loc]) => (
              <p key={name}>
                <strong>{name}</strong>
                <span>{loc}</span>
              </p>
            ))}
          </div>
        </div>
        <div className="lp-footer-bottom">
          © 2026 Universitas Airlangga. Hak Cipta Dilindungi Undang-Undang.
        </div>
      </footer>
    </div>
  );
}