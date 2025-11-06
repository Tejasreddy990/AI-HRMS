import axios from 'axios';
import { API_URL } from '../utils/constants';

// Create axios instance
const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true, // This is important for CORS
});

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to handle common errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Only logout if it's an authentication endpoint or token is truly invalid
      const url = error.config?.url || '';
      const isAuthEndpoint = url.includes('/auth/') || url.includes('/login') || url.includes('/me');
      
      // Check if the error message indicates token expiration
      const isTokenExpired = error.response?.data?.message?.toLowerCase().includes('token') ||
                            error.response?.data?.message?.toLowerCase().includes('unauthorized') ||
                            error.response?.data?.message?.toLowerCase().includes('expired');
      
      if (isAuthEndpoint || isTokenExpired) {
        console.warn('🔐 Authentication failed, logging out...');
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/login';
      } else {
        console.warn('⚠️ 401 error but not logging out:', url);
      }
    }
    return Promise.reject(error);
  }
);

export default api;