import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const initAuth = async () => {
      const token = localStorage.getItem('token');
      if (token) {
        try {
          const res = await api.get('/auth/me');
          setUser(res.data.user);
        } catch (err) {
          console.error('Auth check failed', err);
          localStorage.removeItem('token');
        }
      }
      setLoading(false);
    };
    initAuth();
  }, []);

  const login = async (email, password) => {
    try {
      const res = await api.post('/auth/login', { email, password });
      localStorage.setItem('token', res.data.token);
      setUser(res.data.user);
      return { success: true };
    } catch (err) {
      console.error(err);
      return {
        success: false,
        error: err.response?.data?.error || "Invalid email or password"
      };
    }
  };

  const register = async (email, password, name) => {
    try {
      const res = await api.post('/auth/register', { email, password, name });

      if (res.data.token) {
        localStorage.setItem('token', res.data.token);
      }

      setUser(res.data.user);

      return {
        success: true
      };

    } catch (err) {

      console.error(err);

      return {
        success: false,
        error:
          err.response?.data?.error ||
          "Registration failed"
      };
    }
  };

  const changePassword = async (newPassword) => {
    try {
      await api.post('/auth/change-password', { newPassword });
      return { success: true };
    } catch (err) {
      console.error(err);
      return { success: false, error: err.response?.data?.error || 'Failed to change password' };
    }
  };

  const resetPassword = async (email) => {
    try {
      await api.post('/auth/reset-password', { email });
      return { success: true };
    } catch (err) {
      console.error(err);
      return { success: false, error: err.response?.data?.error || 'Failed to send reset link' };
    }
  };

  const logout = () => {
    localStorage.removeItem('token');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, register, logout, changePassword, resetPassword, loading }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};
