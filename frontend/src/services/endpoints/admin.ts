/**
 * services/endpoints/admin.ts
 *
 * Pemanggil endpoint Master Data & Konfigurasi Sistem (Fase 4, OpenAPI v1.4.1).
 * Menggunakan instance Axios terpusat `http` (/api).
 */

import { http } from '../http';
import type { ApiEnvelope } from '../../types/api';
import type {
  AdminUserListParams,
  AdminUserListResult,
  AdminUserListItem,
  CreateUserPayload,
  UpdateUserPayload,
  UpdateUserStatusPayload,
  ResetUserPasswordPayload,
  AdminCourseListParams,
  AdminCourseListResult,
  AdminCourse,
  CreateCoursePayload,
  UpdateCoursePayload,
  AdminClassListParams,
  AdminClassListResult,
  AdminClassListItem,
  CreateClassPayload,
  UpdateClassPayload,
  SystemConfig,
  UpdateSystemConfigPayload,
} from '../../types/admin';

function cleanParams(params: Record<string, unknown>): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, val] of Object.entries(params)) {
    if (val !== undefined && val !== null && val !== '') {
      result[key] = String(val);
    }
  }
  return result;
}

export const adminUsersApi = {
  async getUsers(params: AdminUserListParams = {}): Promise<AdminUserListResult> {
    const query = cleanParams(params as Record<string, unknown>);
    const res = await http.get<ApiEnvelope<AdminUserListItem[]>>('/admin/users', { params: query });
    return {
      items: res.data.data ?? [],
      meta: res.data.meta ?? { page: 1, limit: 20, total: 0, totalPages: 0 },
    };
  },

  async getUserById(id: string): Promise<AdminUserListItem> {
    const res = await http.get<ApiEnvelope<AdminUserListItem>>(`/admin/users/${id}`);
    return res.data.data;
  },

  async createUser(payload: CreateUserPayload): Promise<AdminUserListItem> {
    const res = await http.post<ApiEnvelope<AdminUserListItem>>('/admin/users', payload);
    return res.data.data;
  },

  async updateUser(id: string, payload: UpdateUserPayload): Promise<AdminUserListItem> {
    const res = await http.put<ApiEnvelope<AdminUserListItem>>(`/admin/users/${id}`, payload);
    return res.data.data;
  },

  async updateStatus(id: string, payload: UpdateUserStatusPayload): Promise<unknown> {
    const res = await http.patch<ApiEnvelope<unknown>>(`/admin/users/${id}/status`, payload);
    return res.data.data;
  },

  async resetPassword(id: string, payload: ResetUserPasswordPayload): Promise<unknown> {
    // Kontrak `resetPasswordSchema` backend hanya menerima `newPassword`
    // (camelCase). Jangan kirim alias snake_case — field di luar skema dibuang
    // sehingga hanya menambah payload mati.
    const res = await http.put<ApiEnvelope<unknown>>(`/admin/users/${id}/reset-password`, {
      newPassword: payload.newPassword,
    });
    return res.data.data;
  },
};

export const adminCoursesApi = {
  async getCourses(params: AdminCourseListParams = {}): Promise<AdminCourseListResult> {
    const query = cleanParams(params as Record<string, unknown>);
    const res = await http.get<ApiEnvelope<AdminCourse[]>>('/admin/courses', { params: query });
    return {
      items: res.data.data ?? [],
      meta: res.data.meta ?? { page: 1, limit: 20, total: 0, totalPages: 0 },
    };
  },

  async getCourseById(id: string): Promise<AdminCourse> {
    const res = await http.get<ApiEnvelope<AdminCourse>>(`/admin/courses/${id}`);
    return res.data.data;
  },

  async createCourse(payload: CreateCoursePayload): Promise<AdminCourse> {
    const res = await http.post<ApiEnvelope<AdminCourse>>('/admin/courses', payload);
    return res.data.data;
  },

  async updateCourse(id: string, payload: UpdateCoursePayload): Promise<AdminCourse> {
    const res = await http.put<ApiEnvelope<AdminCourse>>(`/admin/courses/${id}`, payload);
    return res.data.data;
  },

  async deleteCourse(id: string): Promise<AdminCourse> {
    const res = await http.delete<ApiEnvelope<AdminCourse>>(`/admin/courses/${id}`);
    return res.data.data;
  },
};

export const adminClassesApi = {
  async getClasses(params: AdminClassListParams = {}): Promise<AdminClassListResult> {
    const query = cleanParams(params as Record<string, unknown>);
    const res = await http.get<ApiEnvelope<AdminClassListItem[]>>('/admin/classes', { params: query });
    return {
      items: res.data.data ?? [],
      meta: res.data.meta ?? { page: 1, limit: 20, total: 0, totalPages: 0 },
    };
  },

  async getClassById(id: string): Promise<AdminClassListItem> {
    const res = await http.get<ApiEnvelope<AdminClassListItem>>(`/admin/classes/${id}`);
    return res.data.data;
  },

  async createClass(payload: CreateClassPayload): Promise<AdminClassListItem> {
    const res = await http.post<ApiEnvelope<AdminClassListItem>>('/admin/classes', payload);
    return res.data.data;
  },

  async updateClass(id: string, payload: UpdateClassPayload): Promise<AdminClassListItem> {
    const res = await http.put<ApiEnvelope<AdminClassListItem>>(`/admin/classes/${id}`, payload);
    return res.data.data;
  },

  async deleteClass(id: string): Promise<{ id: string }> {
    const res = await http.delete<ApiEnvelope<{ id: string }>>(`/admin/classes/${id}`);
    return res.data.data;
  },
};

export const adminConfigApi = {
  async getConfig(): Promise<SystemConfig> {
    const res = await http.get<ApiEnvelope<SystemConfig>>('/admin/config');
    return res.data.data;
  },

  async updateConfig(payload: UpdateSystemConfigPayload): Promise<SystemConfig> {
    const res = await http.put<ApiEnvelope<SystemConfig>>('/admin/config', payload);
    return res.data.data;
  },
};
