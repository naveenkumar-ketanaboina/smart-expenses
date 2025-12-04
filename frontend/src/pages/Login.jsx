import { useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { useNavigate, Link } from "react-router-dom";

export default function Login() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await signIn(username, password);
      navigate("/groups");
    } catch {
      alert("Login failed. Please check your credentials.");
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="card">
        <h2 className="auth-card-title">Welcome back</h2>
        <p className="auth-subtitle">
          Sign in to view your groups, balances, and shared expenses.
        </p>

        <form onSubmit={handleSubmit} style={{ marginTop: "1rem" }}>
          <div className="form-field">
            <label className="form-label">Username</label>
            <input
              className="input"
              placeholder="e.g. navkumar"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
            />
          </div>

          <div className="form-field">
            <label className="form-label">Password</label>
            <input
              className="input"
              placeholder="••••••••"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          </div>

          <button type="submit" style={{ marginTop: "0.6rem", width: "100%" }}>
            Sign in
          </button>
        </form>

        <p style={{ marginTop: "1.1rem", fontSize: 13 }}>
          Don&apos;t have an account?{" "}
          <Link to="/register">Create one</Link>
        </p>
      </div>
    </div>
  );
}
