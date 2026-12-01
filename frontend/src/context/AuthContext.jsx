import React, { createContext, useContext, useState, useEffect } from "react";
import { authService } from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null); // { id, name, email, phone, role: 'customer' | 'frontdesk' | 'admin' }
  const [token, setToken] = useState(localStorage.getItem("arenafit_token") || null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // If there is a stored token, check profile from backend
    if (token) {
      authService
        .getCurrentUser()
        .then((response) => {
          // Response can be { success: true, data: { ... } } or direct user object
          const userData = response?.data || response?.user || response;
          if (userData && userData.role) {
            setUser(userData);
          } else {
            setUser(null);
            localStorage.removeItem("arenafit_token");
            setToken(null);
          }
        })
        .catch(() => {
          setUser(null);
          localStorage.removeItem("arenafit_token");
          setToken(null);
        })
        .finally(() => {
          setIsLoading(false);
        });
    } else {
      setIsLoading(false);
    }
  }, [token]);

  const login = async (credentials) => {
    setIsLoading(true);
    try {
      const response = await authService.login(credentials);
      const token = response?.token || response?.data?.token;
      const user = response?.user || response?.data?.user;

      if (token && user) {
        localStorage.setItem("arenafit_token", token);
        setToken(token);
        setUser(user);
        return user;
      }
      throw new Error("Format respons login tidak valid.");
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (userData) => {
    setIsLoading(true);
    try {
      const response = await authService.register(userData);
      const token = response?.token || response?.data?.token;
      const user = response?.user || response?.data?.user;

      if (!token || !user) {
        throw new Error("Format respons registrasi tidak valid.");
      }

      localStorage.setItem("arenafit_token", token);
      setToken(token);
      setUser(user);
      return user;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    localStorage.removeItem("arenafit_token");
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!user,
        isLoading,
        login,
        register,
        logout,
        setUser, // For local test/dev toggle when backend is in progress
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
