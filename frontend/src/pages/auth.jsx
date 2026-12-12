import { useId, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import logo from "../assets/Logo.png";
import { useSession } from "../context/SessionContext";
import { supabase } from "../lib/supabase";

/* ---------- Gaya halaman auth (self-contained) ---------- */
const authCss = `
.au-page, .au-recovery {
  --au-green: #0b6b47;
  --au-green-dark: #095a3c;
  --au-ink: #10241a;
  --au-text: #25382d;
  --au-muted: #5b6b62;
  --au-line: #cfd9d3;
  font-family: "Plus Jakarta Sans", "DM Sans", system-ui, sans-serif;
  color: var(--au-ink);
}

/* Brand */
.au-brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-size: 18px;
  font-weight: 800;
  letter-spacing: -0.01em;
  color: var(--au-ink);
  text-decoration: none;
}
.au-brand img {
  width: 32px;
  height: 32px;
  object-fit: contain;
}
.au-brand-light { color: #1c8a5c; }

/* Layout dua kolom */
.au-page {
  min-height: 100vh;
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
  background: #fff;
}

.au-aside {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 48px;
  padding: 40px clamp(32px, 5vw, 72px);
  background: #0d4a34;
  color: #fff;
}
.au-aside .au-brand { color: #fff; }
.au-aside .au-brand img {
  width: 36px;
  height: 36px;
  padding: 3px;
  border-radius: 9px;
  background: #fff;
}
.au-aside .au-brand-light { color: #8fd4b0; }

.au-aside h1 {
  max-width: 440px;
  margin: 0;
  font-size: clamp(30px, 3.2vw, 40px);
  font-weight: 700;
  line-height: 1.15;
  letter-spacing: -0.02em;
}
.au-aside-desc {
  max-width: 420px;
  margin: 16px 0 0;
  color: #bcd9c9;
  font-size: 16px;
  line-height: 1.6;
}
.au-points {
  display: grid;
  gap: 12px;
  margin: 32px 0 0;
  padding: 0;
  list-style: none;
}
.au-points li {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  color: #e4f1e9;
  font-size: 15px;
  line-height: 1.45;
}
.au-points svg { flex: 0 0 18px; margin-top: 2px; }
.au-tagline {
  margin: 0;
  color: #f2c14e;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.14em;
}

/* Kolom form */
.au-main {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40px 24px;
}
.au-form {
  width: 100%;
  max-width: 380px;
}
.au-form h2 {
  margin: 0 0 6px;
  font-size: 28px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--au-ink);
}
.au-sub {
  margin: 0 0 28px;
  color: var(--au-muted);
  font-size: 15px;
  line-height: 1.55;
}

.au-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 16px;
}
.au-field > span,
.au-field > label {
  color: var(--au-text);
  font-size: 13px;
  font-weight: 600;
}
.au-input {
  width: 100%;
  height: 44px;
  padding: 0 14px;
  border: 1px solid var(--au-line);
  border-radius: 8px;
  background: #fff;
  color: var(--au-ink);
  font: 400 15px "Plus Jakarta Sans", "DM Sans", system-ui, sans-serif;
  outline: 0;
  transition: border-color 0.15s, box-shadow 0.15s;
}
.au-input::placeholder { color: #93a39a; }
.au-input:hover { border-color: #aebcb4; }
.au-input:focus {
  border-color: var(--au-green);
  box-shadow: 0 0 0 3px rgba(11, 107, 71, 0.15);
}

.au-password { position: relative; }
.au-password .au-input { padding-right: 46px; }
.au-eye {
  position: absolute;
  top: 50%;
  right: 6px;
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  padding: 0;
  transform: translateY(-50%);
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: #5b6b62;
  cursor: pointer;
}
.au-eye:hover { background: #eef4f0; color: var(--au-ink); }
.au-eye:focus-visible { outline: 2px solid var(--au-green); outline-offset: 1px; }

.au-options {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 2px 0 20px;
  font-size: 13px;
}
.au-check {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--au-text);
  cursor: pointer;
}
.au-check input {
  width: 16px;
  height: 16px;
  margin: 0;
  accent-color: var(--au-green);
}
.au-link {
  color: var(--au-green);
  font-weight: 600;
  text-decoration: none;
}
.au-link:hover { text-decoration: underline; }

.au-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 44px;
  padding: 0 16px;
  border-radius: 8px;
  font: 600 15px "Plus Jakarta Sans", "DM Sans", system-ui, sans-serif;
  cursor: pointer;
  transition: background-color 0.15s, border-color 0.15s;
}
.au-btn:focus-visible { outline: 2px solid var(--au-green); outline-offset: 2px; }
.au-btn-primary {
  border: 1px solid var(--au-green);
  background: var(--au-green);
  color: #fff;
}
.au-btn-primary:hover:not(:disabled) { background: var(--au-green-dark); }
.au-btn-primary:disabled { opacity: 0.6; cursor: not-allowed; }
.au-btn-ghost {
  border: 1px solid var(--au-line);
  background: #fff;
  color: var(--au-text);
}
.au-btn-ghost:hover { background: #f4f8f5; border-color: #aebcb4; }

.au-divider {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 18px 0;
  color: #8a9a91;
  font-size: 12px;
}
.au-divider::before,
.au-divider::after {
  content: "";
  height: 1px;
  flex: 1;
  background: #e2e9e4;
}

.au-message {
  margin: 0 0 16px;
  padding: 10px 12px;
  border-radius: 8px;
  font-size: 13px;
  line-height: 1.5;
}
.au-error { background: #fdf0ef; color: #a3362e; }
.au-success { background: #e9f5ee; color: #14573a; }

.au-switch {
  margin: 24px 0 0;
  color: var(--au-muted);
  font-size: 14px;
  text-align: center;
}

/* Pemulihan password */
.au-recovery {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: #f5f8f6;
}
.au-recovery .au-form {
  max-width: 420px;
  padding: 32px;
  border: 1px solid #e0e8e3;
  border-radius: 12px;
  background: #fff;
}
.au-recovery .au-brand { margin-bottom: 24px; }

@media (max-width: 860px) {
  .au-page { grid-template-columns: 1fr; grid-template-rows: auto 1fr; }
  .au-aside {
    gap: 0;
    padding: 18px 24px;
  }
  .au-aside-body,
  .au-tagline { display: none; }
  .au-main { align-items: flex-start; padding: 32px 24px 48px; }
}
`;

/* ---------- Komponen kecil ---------- */
const CheckIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#8fd4b0" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 6 9 17l-5-5" />
  </svg>
);

const EyeIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

const EyeOffIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9.9 5.2A10.4 10.4 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1" />
    <path d="M6.6 6.6C3.6 8.4 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 4.4-1" />
    <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    <path d="m3 3 18 18" />
  </svg>
);

function Brand({ to = "/" }) {
  return (
    <Link to={to} className="au-brand">
      <img src={logo} alt="" aria-hidden="true" />
      <span>
        Campus<span className="au-brand-light">Cycle</span>
      </span>
    </Link>
  );
}

// Input password dengan tombol lihat/sembunyikan
function PasswordField({ label, ...inputProps }) {
  const id = useId();
  const [show, setShow] = useState(false);
  const text = show ? "Sembunyikan password" : "Tampilkan password";

  return (
    <div className="au-field">
      <label htmlFor={id}>{label}</label>
      <div className="au-password">
        <input
          {...inputProps}
          id={id}
          className="au-input"
          type={show ? "text" : "password"}
        />
        <button
          type="button"
          className="au-eye"
          onClick={() => setShow((value) => !value)}
          aria-label={text}
          aria-pressed={show}
          title={text}
        >
          {show ? <EyeOffIcon /> : <EyeIcon />}
        </button>
      </div>
    </div>
  );
}

function TextField({ label, ...inputProps }) {
  return (
    <label className="au-field">
      <span>{label}</span>
      <input {...inputProps} className="au-input" />
    </label>
  );
}

const asidePoints = [
  "Pinjam peralatan dari organisasi lain tanpa ribet",
  "Pantau stok dan status peminjaman di satu tempat",
  "Dapat rekomendasi barang dari AI Event Planner",
];

// Layout untuk Login dan Register
function AuthSplitLayout({ title, description, children }) {
  return (
    <div className="au-page">
      <style>{authCss}</style>
      <aside className="au-aside">
        <Brand />
        <div className="au-aside-body">
          <h1>{title}</h1>
          <p className="au-aside-desc">{description}</p>
          <ul className="au-points">
            {asidePoints.map((point) => (
              <li key={point}>
                <CheckIcon />
                {point}
              </li>
            ))}
          </ul>
        </div>
        <p className="au-tagline">SHARE MORE, WASTE LESS.</p>
      </aside>
      <main className="au-main">{children}</main>
    </div>
  );
}

// Layout untuk Lupa Password dan Reset Password
function AuthRecoveryLayout({ onSubmit, children }) {
  return (
    <main className="au-recovery">
      <style>{authCss}</style>
      <form className="au-form" onSubmit={onSubmit}>
        <Brand />
        {children}
      </form>
    </main>
  );
}

export function Login() {
  const navigate = useNavigate();
  const { loginWithEmailPassword, startGuestSession } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submitLogin(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const session = await loginWithEmailPassword({ email, password });
      navigate(session?.user?.role === "admin" ? "/admin" : "/dashboard", {
        replace: true,
      });
    } catch (err) {
      setError(err?.message || "Email atau password salah.");
    } finally {
      setSubmitting(false);
    }
  }

  function handleContinueAsGuest() {
    startGuestSession();
    navigate("/dashboard");
  }

  return (
    <AuthSplitLayout
      title="Inventaris kampus, untuk semua."
      description="Kolaborasi lebih mudah, kegiatan lebih efisien, dan sumber daya lebih berkelanjutan."
    >
      <form className="au-form" onSubmit={submitLogin}>
        <h2>Selamat datang kembali</h2>
        <p className="au-sub">Masuk untuk melanjutkan ke CampusCycle.</p>

        <TextField
          label="Email"
          autoComplete="email"
          placeholder="nama@organisasi.ac.id"
          required
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <PasswordField
          label="Password"
          autoComplete="current-password"
          placeholder="Masukkan password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <div className="au-options">
          <label className="au-check">
            <input type="checkbox" /> Ingat saya
          </label>
          <Link className="au-link" to="/forgot-password">
            Lupa password?
          </Link>
        </div>

        {error && (
          <p className="au-message au-error" role="alert">
            {error}
          </p>
        )}

        <button className="au-btn au-btn-primary" disabled={submitting} type="submit">
          {submitting ? "Memproses..." : "Masuk"}
        </button>

        <div className="au-divider">
          <span>atau</span>
        </div>

        <button className="au-btn au-btn-ghost" type="button" onClick={handleContinueAsGuest}>
          Jelajahi tanpa login
        </button>

        <p className="au-switch">
          Belum punya akun?{" "}
          <a
            className="au-link"
            href="https://mail.google.com/mail/?view=cm&to=florecitazn@gmail.com&su=Pendaftaran%20Akun%20Organisasi%20CampusCycle"
            target="_blank"
            rel="noreferrer"
          >
            Hubungi admin CampusCycle
          </a>
        </p>
      </form>
    </AuthSplitLayout>
  );
}

export function Register() {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submitRegistration(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const fullName = String(formData.get("name") || "").trim();
    const email = String(formData.get("email") || "").trim();
    const organization = String(formData.get("organization") || "").trim();
    const password = String(formData.get("password") || "");
    const confirmPassword = String(formData.get("confirmPassword") || "");

    if (password !== confirmPassword) {
      setError("Konfirmasi password belum sama.");
      setNotice("");
      return;
    }

    setError("");
    setNotice("");
    setSubmitting(true);

    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            organization_name: organization,
          },
        },
      });

      if (signUpError) throw signUpError;

      // Jika email confirmation dimatikan di Supabase, session langsung aktif
      if (data?.session) {
        navigate("/dashboard", { replace: true });
        return;
      }

      setNotice(
        "Akun berhasil dibuat! Silakan cek email untuk verifikasi (jika aktif) atau langsung masuk ke halaman login."
      );
    } catch (err) {
      setError(err?.message || "Gagal membuat akun baru.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthSplitLayout
      title="Mulai berbagi, mulai berdampak."
      description="Bergabunglah dengan ekosistem organisasi mahasiswa yang saling mendukung."
    >
      <form className="au-form" onSubmit={submitRegistration}>
        <h2>Daftar CampusCycle</h2>
        <p className="au-sub">Lengkapi informasi untuk mulai menggunakan platform.</p>

        <TextField
          label="Nama lengkap"
          autoComplete="name"
          name="name"
          placeholder="Nama lengkap"
          required
        />
        <TextField
          label="Email"
          autoComplete="email"
          name="email"
          placeholder="nama@email.com"
          required
          type="email"
        />
        <TextField
          label="Nama organisasi"
          name="organization"
          placeholder="Nama organisasi mahasiswa"
          required
        />
        <PasswordField
          label="Password"
          autoComplete="new-password"
          minLength="8"
          name="password"
          placeholder="Minimal 8 karakter"
          required
        />
        <PasswordField
          label="Konfirmasi password"
          autoComplete="new-password"
          minLength="8"
          name="confirmPassword"
          placeholder="Ulangi password"
          required
        />

        {error && (
          <p className="au-message au-error" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className="au-message au-success" role="status">
            {notice}
          </p>
        )}

        <button className="au-btn au-btn-primary" disabled={submitting} type="submit">
          {submitting ? "Mendaftarkan..." : "Buat akun"}
        </button>

        <p className="au-switch">
          Sudah punya akun?{" "}
          <Link className="au-link" to="/login">
            Masuk
          </Link>
        </p>
      </form>
    </AuthSplitLayout>
  );
}

export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function submitForgot(event) {
    event.preventDefault();
    setError("");
    setSubmitted(false);
    setSubmitting(true);

    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
        {
          redirectTo: `${window.location.origin}/reset-password`,
        }
      );
      if (resetError) throw resetError;
      setSubmitted(true);
    } catch (err) {
      setError(err?.message || "Gagal mengirim email pemulihan password.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthRecoveryLayout onSubmit={submitForgot}>
      <h2>Lupa password?</h2>
      <p className="au-sub">Masukkan email akun untuk memulai proses pemulihan akses.</p>

      <TextField
        label="Email akun"
        autoComplete="email"
        required
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />

      {error && (
        <p className="au-message au-error" role="alert">
          {error}
        </p>
      )}
      {submitted && (
        <p className="au-message au-success" role="status">
          Link reset password telah dikirim ke {email}. Silakan cek kotak masuk atau spam.
        </p>
      )}

      <button className="au-btn au-btn-primary" disabled={submitting} type="submit">
        {submitting ? "Mengirim..." : "Kirim instruksi"}
      </button>

      <p className="au-switch">
        <Link className="au-link" to="/login">
          ← Kembali ke login
        </Link>
      </p>
    </AuthRecoveryLayout>
  );
}

export function ResetPassword() {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [updated, setUpdated] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function submitReset(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const password = String(formData.get("password") || "");
    const confirmation = String(formData.get("confirmation") || "");

    if (password !== confirmation) {
      setError("Konfirmasi password belum sama.");
      setUpdated(false);
      return;
    }

    setError("");
    setSubmitting(true);

    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password,
      });
      if (updateError) throw updateError;
      setUpdated(true);
      setTimeout(() => navigate("/login"), 1500);
    } catch (err) {
      setError(
        err?.message ||
          "Gagal memperbarui password. Pastikan kamu membuka halaman ini dari link reset email."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthRecoveryLayout onSubmit={submitReset}>
      <h2>Buat password baru</h2>
      <p className="au-sub">
        Gunakan minimal 8 karakter dan jangan gunakan password yang mudah ditebak.
      </p>

      <PasswordField
        label="Password baru"
        autoComplete="new-password"
        minLength="8"
        name="password"
        required
      />
      <PasswordField
        label="Konfirmasi password"
        autoComplete="new-password"
        minLength="8"
        name="confirmation"
        required
      />

      {error && (
        <p className="au-message au-error" role="alert">
          {error}
        </p>
      )}
      {updated && (
        <p className="au-message au-success" role="status">
          Password berhasil diperbarui! Mengarahkan ke halaman login...
        </p>
      )}

      <button className="au-btn au-btn-primary" disabled={submitting} type="submit">
        {submitting ? "Menyimpan..." : "Simpan password baru"}
      </button>

      <p className="au-switch">
        <Link className="au-link" to="/login">
          Kembali ke login
        </Link>
      </p>
    </AuthRecoveryLayout>
  );
}