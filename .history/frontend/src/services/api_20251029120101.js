// ============================================================================
// FILE: frontend/src/services/api.js - UPDATED WITH SUBJECT PDF UPLOAD
// ============================================================================

import axios from 'axios';

const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use(
  (config) => {
    console.log('📤 API Request:', {
      method: config.method?.toUpperCase(),
      url: config.url,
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
    });

    const originalRequest = error.config;
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        const refreshToken = localStorage.getItem('refreshToken');
        if (refreshToken) {
          const response = await axios.post(`${process.env.REACT_APP_API_URL}/auth/refresh`, { refreshToken });
          const { accessToken } = response.data;
          localStorage.setItem('token', accessToken);
          originalRequest.headers.Authorization = `Bearer ${accessToken}`;
          return api(originalRequest);
        }
      } catch (refreshError) {
        localStorage.removeItem('token');
        localStorage.removeItem('refreshToken');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  logout: (refreshToken) => api.post('/auth/logout', { refreshToken }),
  getCurrentUser: () => api.get('/auth/me'),
  changePassword: (data) => api.post('/auth/change-password', data),
};

export const roomsAPI = {
  getAll: () => api.get('/rooms'),
  getById: (id) => api.get(`/rooms/${id}`),
  create: (data) => api.post('/rooms', data),
  update: (id, data) => api.put(`/rooms/${id}`, data),
  delete: (id) => api.delete(`/rooms/${id}`),
  joinRoom: (code) => api.post('/rooms/join', { code }),
  uploadPDF: (roomId, formData) => api.post(`/rooms/${roomId}/pdf/upload`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  addStudent: (roomId, email) => api.post(`/rooms/${roomId}/add-student`, { studentEmail: email }),
  removeStudent: (roomId, studentId) => api.post(`/rooms/${roomId}/remove-student`, { studentId }),
  getStudents: (roomId) => api.get(`/rooms/${roomId}/students`),
  getMetrics: (roomId) => api.get(`/rooms/${roomId}/metrics`),
  getStats: () => api.get('/rooms/stats'),
};

export const routinesAPI = {
  getAll: () => api.get('/routines'),
  getById: (id) => api.get(`/routines/${id}`),
  create: (data) => api.post('/routines', data),
  update: (id, data) => api.put(`/routines/${id}`, data),
  delete: (id) => api.delete(`/routines/${id}`),
  uploadPDFs: (formData) => api.post('/routines/upload-pdfs', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  // ✅ NEW: Upload PDF for specific subject in routine
  uploadSubjectPDF: (routineId, formData) => api.post(`/routines/${routineId}/upload-subject-pdf`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  }),
};

export const sessionsAPI = {
  createSession: (data) => api.post('/sessions', data),
  startSession: (data) => api.post('/sessions', data),
  endSession: (sessionId) => api.patch(`/sessions/${sessionId}/end`),
  getById: (sessionId) => api.get(`/sessions/${sessionId}`),
  getRecent: () => api.get('/sessions/recent'),
  getActiveSession: () => api.get('/sessions/active/current'),
};

export const interactionsAPI = {
  // ✅ Save single interaction - returns the created interaction with ID
  saveInteraction: async (sessionId, type, data) => {
    const response = await api.post(`/interactions/${sessionId}`, { type, data });
    return response.data; // Returns { success: true, _id: "...", interaction: {...} }
  },
  
  saveBatch: (sessionId, interactions) => api.post(`/interactions/${sessionId}/batch`, { interactions }),
  
  // ✅ FIXED: Backend now returns array directly, not nested
  getInteractionsBySession: async (sessionId) => {
    const response = await api.get(`/interactions/${sessionId}`);
    return response.data; // Returns array directly: [{ type: 'highlight', data: {...} }, ...]
  },
  
  // Alias for compatibility
  getBySession: (sessionId) => api.get(`/interactions/${sessionId}`),
  
  getOverallAnalytics: () => api.get('/interactions/analytics/overall'),
  getAnalytics: (sessionId) => api.get(`/interactions/${sessionId}/analytics`),
  getHighlights: (sessionId) => api.get(`/interactions/${sessionId}/highlights`),
  shareReport: (data) => api.post('/interactions/share-report', data),
  
  // ✅ NEW: Delete interaction (for removing highlights)
  deleteInteraction: (interactionId) => api.delete(`/interactions/${interactionId}`),
};

export const aiAPI = {
  generateInsights: (sessionId) => api.post('/ai/generate-insights', { sessionId }),
  getSummary: (data) => api.post('/ai/summary', data),
};
export const analyticsAPI = {
  // Get overall analytics for dashboard
  getOverallAnalytics: () => api.get('/analytics/analytics'),
  
  // Get trends over time
  getTrends: (period = '30', granularity = 'daily') => 
    api.get(`/analytics/trends?period=${period}&granularity=${granularity}`),
  
  // Get study patterns
  getStudyPatterns: (period = '30') => 
    api.get(`/analytics/study-patterns?period=${period}`),
  
  // Get engagement analysis
  getEngagementAnalysis: (period = '30') => 
    api.get(`/analytics/engagement-analysis?period=${period}`),
  
  // Get health report
  getHealthReport: (period = '30') => 
    api.get(`/analytics/health-report?period=${period}`),
  
  // Get productivity score
  getProductivityScore: (period = '7') => 
    api.get(`/analytics/productivity-score?period=${period}`),
  
  // Get comparison data
  getComparison: (period = '7') => 
    api.get(`/analytics/comparison?period=${period}`)
};

export default api;