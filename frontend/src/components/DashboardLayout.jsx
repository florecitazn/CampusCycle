import "../styles/polish.css";
import { Link, NavLink } from "react-router-dom";
import logo from "../assets/Logo.png";
import { useSession } from "../context/SessionContext";

const menu = [
  { to: "/dashboard", label: "Beranda" },
  { to: "/inventaris", label: "Inventaris" },
  { to: "/transactions", label: "Peminjaman" },
];

export default function DashboardLayout({ children, title, subtitle }) {
  const { user, isOrganization } = useSession();
  const initial = (user?.organization || user?.name || "?")
    .charAt(0)
    .toUpperCase();

  return (
    <div className="cc-app-shell">
      <header className="cc-navbar">
        <div className="cc-navbar-inner">
          <Link to="/dashboard" className="cc-navbar-brand">
            <img src={logo} alt="CampusCycle Logo" className="cc-logo" />
            <span>
              Campus<span className="cc-brand-light">Cycle</span>
            </span>
          </Link>

          <nav className="cc-navbar-menu">
            {isOrganization ? (
              <>
                {menu.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end
                    className={({ isActive }) =>
                      isActive ? "cc-nav-link active" : "cc-nav-link"
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}

                <NavLink
                  to="/profile"
                  className={({ isActive }) =>
                    isActive
                      ? "cc-nav-link cc-account-link active"
                      : "cc-nav-link cc-account-link"
                  }
                >
                  <span className="cc-avatar">{initial}</span>
                  Akun
                </NavLink>
              </>
            ) : (
              <Link to="/login" className="cc-login-button">
                Masuk
              </Link>
            )}
          </nav>
        </div>
      </header>

      <main className="cc-main">
        <section className="cc-page-heading">
          <div>
            <h1>{title}</h1>
            {subtitle && <p>{subtitle}</p>}
          </div>
        </section>

        <div className="cc-page-content">{children}</div>
      </main>
    </div>
  );
}