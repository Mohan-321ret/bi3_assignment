import axios from 'axios';

const API_BASE = 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_BASE,
  timeout: 120000, // 2 min for AI processing
});

// Request interceptor
api.interceptors.request.use((config) => {
  return config;
});

// Response interceptor
api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const message = error.response?.data?.error || error.message || 'Network error';
    return Promise.reject(new Error(message));
  }
);

export const uploadAPI = {
  uploadCSV: (file, onProgress) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post('/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (e) => {
        if (onProgress && e.total) {
          onProgress(Math.round((e.loaded / e.total) * 100));
        }
      },
    });
  },
  getBatches: () => api.get('/upload/batches'),
  getBatch: (id) => api.get(`/upload/batch/${id}`),
};

export const analyticsAPI = {
  getAnalytics: (params = {}) => api.get('/analytics', { params }),
  getFeedback: (params = {}) => api.get('/analytics/feedback', { params }),
  getInsights: () => api.get('/analytics/insights'),
  getRootCauses: () => api.get('/analytics/root-causes'),
  getDuplicates: () => api.get('/analytics/duplicates'),
  getAlerts: () => api.get('/analytics/alerts'),
  markAlertRead: (id) => api.put(`/analytics/alerts/${id}/read`),
  getAILog: (params = {}) => api.get('/analytics/ai-log', { params }),
  getExamples: () => api.get('/analytics/examples'),
  downloadExcel: () => {
    window.open(`${API_BASE}/analytics/report/excel`, '_blank');
  },
};

export const healthAPI = {
  check: () => api.get('/health'),
};

export default api;
