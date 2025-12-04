import { createContext, useContext, useEffect, useState } from "react";
import {
  loginUser,
  registerUser,
  logoutUser,
  fetchMe,
} from "../api/auth";

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadUser = async () => {
    try {
      const profile = await fetchMe();
      setUser({
        id: profile.user.id,
        username: profile.user.username,
        email: profile.user.email,
        display_name: profile.display_name,
      });
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem("access");
    if (token) {
      loadUser();
    } else {
      setLoading(false);
    }
  }, []);

  const signIn = async (username, password) => {
    await loginUser(username, password);
    await loadUser();
  };

  const signUp = async (username, email, password, displayName) => {
    await registerUser(username, email, password, displayName);
    await loadUser();
  };

  const signOut = () => {
    logoutUser();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
