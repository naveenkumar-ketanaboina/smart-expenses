import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import NotificationBell from "../components/NotificationBell";



export default function Navbar() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    signOut();
    navigate("/");
  };

  return (
    <header className="navbar">
      <div className="navbar-left">
        <Link to="/groups" className="navbar-brand">
          <div className="navbar-logo">SE</div>
          <div>
            <div className="navbar-title">Smart Expense Splitter</div>
            <div className="navbar-subtitle">Track, split, and settle with ease</div>
          </div>
        </Link>
      </div>

      <div className="navbar-right">
        {user ? (
          <>
            <span className="pill">
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 999,
                  background: "#22c55e",
                }}
              />
              {user.email}
            </span>
            <div style={{ marginLeft: "auto", display: "flex", gap: 12, alignItems: "center" }}>
              {/* ... existing user info / logout ... */}
              <NotificationBell />
            </div>

            <Link className="navbar-link" to="/groups">
              Groups
            </Link>
            <button className="navbar-button secondary" onClick={handleLogout}>
              Logout
            </button>
          </>
        ) : (
          <>
            <Link className="navbar-link" to="/">
              Login
            </Link>
            <Link className="navbar-link" to="/register">
              Register
            </Link>
          </>
        )}
      </div>
    </header>
  );
}
