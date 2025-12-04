import { useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { useNavigate, Link } from "react-router-dom";

export default function Register() {
  const { signUp } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await signUp(username, email, password, displayName || username);
      navigate("/groups");
    } catch {
      alert("Registration failed. Try a different username or email.");
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="card">
        <h2 className="auth-card-title">Create an account</h2>
        <p className="auth-subtitle">
          Set up your profile and start tracking shared expenses in seconds.
        </p>

        <form onSubmit={handleSubmit} style={{ marginTop: "1rem" }}>
          <div className="form-field">
            <label className="form-label">Username</label>
            <input
              className="input"
              placeholder="Choose a unique username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
            />
          </div>

          <div className="form-field">
            <label className="form-label">Display name</label>
            <input
              className="input"
              placeholder="What should your friends see?"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </div>

          <div className="form-field">
            <label className="form-label">Email</label>
            <input
              className="input"
              placeholder="name@domain.com"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />
          </div>

          <div className="form-field">
            <label className="form-label">Password</label>
            <input
              className="input"
              placeholder="Minimum 8 characters"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
            />
          </div>

          <button type="submit" style={{ marginTop: "0.6rem", width: "100%" }}>
            Create account
          </button>
        </form>

        <p style={{ marginTop: "1.1rem", fontSize: 13 }}>
          Already using Smart Expense Splitter?{" "}
          <Link to="/">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
