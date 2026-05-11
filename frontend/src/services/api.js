import axios from 'axios';

const baseURL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

if (import.meta.env.PROD && !import.meta.env.VITE_API_URL) {
  console.warn('⚠️ VITE_API_URL is not set. Frontend is defaulting to localhost:5000/api which will likely fail in production.');
}

const api = axios.create({
  baseURL,
});

// Interceptor for attaching mock JWT
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;
