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
    console.log('📤 API Request:', {
      method: config.method?.toUpperCase(),
      url: config.url,
      fullURL: config.baseURL + config.url,
    });
    
    const token = localStorage.getItem('token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
  },
  (error) => {
    console.error('📤 Request Error:', error);
    return Promise.reject(error);
  }
);

// Response interceptor - handle 401 and refresh
api.interceptors.response.use(
  (response) => {
    console.log('📥 API Response:', {
      method: response.config.method?.toUpperCase(),
      url: response.config.url,
      status: response.status,
    });
    return response;
  },
  async (error) => {
    console.log('📥 API Error Response:', {
      url: error.config?.url,
      status: error.response?.status,
      retry: error.config?._retry,
    });
    
    const originalRequest = error.config;
    
    // Prevent infinite loops
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      console.log('🔄 Attempting token refresh...');
      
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
          console.log('✅ Token refreshed, retrying request');
          return api(originalRequest);
        }
      } catch (refreshError) {
        console.error('❌ Token refresh failed:', refreshError);
        localStorage.removeItem('token');
        localStorage.removeItem('refreshToken');
        // Redirect to login
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }
    
    // Redirect on 401 after retry
    if (error.response?.status === 401 && originalRequest._retry) {
      console.log('🚪 Unauthorized after retry - redirecting to login');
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
  login: (data) => {
    console.log('🔐 authAPI.login called');
    return api.post('/auth/login', data);
  },
  logout: (refreshToken) => api.post('/auth/logout', { refreshToken }),
  getCurrentUser: () => api.get('/auth/me'),
  changePassword: (data) => api.post('/auth/change-password', data),
};

// Rooms API
export const roomsAPI = {
  getAll: () => api.get('/rooms'),
  getById: (id) => api.get(`/rooms/${id}`),
  create: (data) => api.post('/rooms', data),
  update: (id, data) => api.put(`/rooms/${id}`, data),
  delete: (id) => api.delete(`/rooms/${id}`),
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

// Sessions API
export const sessionsAPI = {
  createSession: (data) => api.post('/sessions', data),
  getActiveSession: () => api.get('/sessions/active'),
  endSession: (sessionId) => api.post(`/sessions/${sessionId}/end`),
};

// Interactions API
export const interactionsAPI = {
  saveSession: (data) => api.post('/interactions/session', data),
  saveBatch: (sessionId, interactions) =>
    api.post(`/interactions/session/${sessionId}/batch`, { interactions }),
  getBySession: (sessionId) => api.get(`/interactions/session/${sessionId}`),
  getOverallAnalytics: async () => {
    try {
      // Fetch active session
      const sessionResponse = await api.get('/sessions/active');
      const sessionId = sessionResponse.data.sessionId;
      if (!sessionId) {
        throw new Error('No active session found');
      }
      return api.get(`/interactions/${sessionId}/analytics`);
    } catch (error) {
      console.error('Error fetching overall analytics:', error);
      // Return default analytics if no session
      return {
        data: {
          analytics: {
            session: {},
            summary: {},
            pageTime: {},
            highlights: { total: 0, words: [], byPage: {} },
            webcam: { blinkRates: [], postureData: [], presenceData: [], distractions: [] },
            scrolls: 0,
            zooms: 0,
          },
        },
      };
    }
  },
  getAnalytics: (sessionId) => api.get(`/interactions/session/${sessionId}/analytics`),
  getHighlights: (sessionId) => api.get(`/interactions/session/${sessionId}/highlights`),
  shareReport: (data) => api.post('/interactions/share-report', data),
};

// AI API
export const aiAPI = {
  generateInsights: (sessionId) => api.post('/ai/generate-insights', { sessionId }),
  getSummary: (data) => api.post('/ai/summary', data),
};

export default api;