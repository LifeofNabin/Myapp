// frontend/src/services/api.js
import axios from 'axios';

// Axios instance
const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL, // http://localhost:5001/api
  headers: { 'Content-Type': 'application/json' },
});

// Request interceptor - attach token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor - handle 401 and refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        const refreshToken = localStorage.getItem('refreshToken');
        if (refreshToken) {
          const response = await axios.post(
            `${process.env.REACT_APP_API_URL}/auth/refresh`,
            { refreshToken }
          );
          const { accessToken } = response.data;
          localStorage.setItem('token', accessToken);
          originalRequest.headers.Authorization = `Bearer ${accessToken}`;
          return api(originalRequest);
        }
      } catch (refreshError) {
        localStorage.removeItem('token');
        localStorage.removeItem('refreshToken');
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('refreshToken');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  logout: (refreshToken) => api.post('/auth/logout', { refreshToken }),
  getCurrentUser: () => api.get('/auth/me'),
  changePassword: (data) => api.post('/auth/change-password', data),
};

// Rooms API
export const roomsAPI = {
  getAll: () => api.get('/rooms'),
  getById: (id) => api.get(`/rooms/${id}`),
  create: (data) => api.post('/rooms', data), // ✅ Fixed: was /rooms/create
  update: (id, data) => api.put(`/rooms/${id}`, data), // ✅ Added
  delete: (id) => api.delete(`/rooms/${id}`), // ✅ Added
  joinRoom: (code) => api.post('/rooms/join', { code }),
  uploadPDF: (roomId, formData) =>
    api.post(`/rooms/${roomId}/pdf/upload`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  addStudent: (roomId, email) =>
    api.post(`/rooms/${roomId}/add-student`, { studentEmail: email }),
  removeStudent: (roomId, studentId) =>
    api.post(`/rooms/${roomId}/remove-student`, { studentId }),
  getStudents: (roomId) => api.get(`/rooms/${roomId}/students`),
  getMetrics: (roomId) => api.get(`/rooms/${roomId}/metrics`),
  getStats: () => api.get('/rooms/stats'),
};

// Routines API
export const routinesAPI = {
  getAll: () => api.get('/selfstudy'),
  getById: (id) => api.get(`/selfstudy/${id}`),
  create: (data) => api.post('/selfstudy/create', data),
  update: (id, data) => api.put(`/selfstudy/${id}`, data),
  delete: (id) => api.delete(`/selfstudy/${id}`),
  uploadPDFs: (formData) =>
    api.post('/selfstudy/upload-pdfs', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
};

// Interactions API
export const interactionsAPI = {
  saveSession: (data) => api.post('/interactions/session', data),
  saveBatch: (sessionId, interactions) =>
    api.post(`/interactions/session/${sessionId}/batch`, { interactions }),
  getBySession: (sessionId) => api.get(`/interactions/session/${sessionId}`),
  getAnalytics: (sessionId) =>
    api.get(`/interactions/session/${sessionId}/analytics`),
  getHighlights: (sessionId) =>
    api.get(`/interactions/session/${sessionId}/highlights`),
  shareReport: (data) => api.post('/interactions/share-report', data),
};

// AI API
export const aiAPI = {
  generateInsights: (sessionId) =>
    api.post('/ai/generate-insights', { sessionId }),
  getSummary: (data) => api.post('/ai/summary', data),
};

export default api;