import axios from 'axios';

export const apiClient = axios.create({
  baseURL: '/api',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    return Promise.reject(error);
  }
);

/**
 * Admin API (existing pattern)
 */
export const adminApi = {
  // Courses
  async getCourses(params = {}) {
    const response = await apiClient.get('/admin/courses', { params });
    return response.data;
  },

  async createCourse(data: any) {
    const response = await apiClient.post('/admin/courses', data);
    return response.data;
  },

  async updateCourse(id: any, data: any) {
    const response = await apiClient.put(`/admin/courses/${id}`, data);
    return response.data;
  },

  async deactivateCourse(id: any) {
    const response = await apiClient.delete(`/admin/courses/${id}`);
    return response.data;
  },

  // Classes
  async getClasses(params = {}) {
    const response = await apiClient.get('/admin/classes', { params });
    return response.data;
  },

  async createClass(data: any) {
    const response = await apiClient.post('/admin/classes', data);
    return response.data;
  },

  async updateClass(id: any, data: any) {
    const response = await apiClient.put(`/admin/classes/${id}`, data);
    return response.data;
  },

  async deleteClass(id: any) {
    const response = await apiClient.delete(`/admin/classes/${id}`);
    return response.data;
  },

  // Users
  async getUsers(params = {}) {
    const response = await apiClient.get('/admin/users', { params });
    return response.data;
  },
};
