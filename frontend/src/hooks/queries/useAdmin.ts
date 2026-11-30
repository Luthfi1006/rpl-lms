/**
 * hooks/queries/useAdmin.ts
 *
 * Hooks TanStack React Query untuk Master Data Admin & Konfigurasi Sistem (Fase 4).
 * Semua mutasi secara otomatis menginvalidasi query terkait agar UI selalu sinkron.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  adminUsersApi,
  adminCoursesApi,
  adminClassesApi,
  adminConfigApi,
} from '../../services/endpoints/admin';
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

// ---------------------------------------------------------------------------
// Modul 1: Manajemen Pengguna
// ---------------------------------------------------------------------------

export function useAdminUsers(params: AdminUserListParams = {}) {
  return useQuery<AdminUserListResult, Error>({
    queryKey: ['admin', 'users', params],
    queryFn: () => adminUsersApi.getUsers(params),
    staleTime: 15_000,
  });
}

export function useCreateUser() {
  const queryClient = useQueryClient();
  return useMutation<AdminUserListItem, Error, CreateUserPayload>({
    mutationFn: (payload) => adminUsersApi.createUser(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
  });
}

export function useUpdateUser() {
  const queryClient = useQueryClient();
  return useMutation<AdminUserListItem, Error, { id: string; payload: UpdateUserPayload }>({
    mutationFn: ({ id, payload }) => adminUsersApi.updateUser(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
  });
}

export function useUpdateUserStatus() {
  const queryClient = useQueryClient();
  return useMutation<unknown, Error, { id: string; payload: UpdateUserStatusPayload }>({
    mutationFn: ({ id, payload }) => adminUsersApi.updateStatus(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
  });
}

export function useResetUserPassword() {
  const queryClient = useQueryClient();
  return useMutation<unknown, Error, { id: string; payload: ResetUserPasswordPayload }>({
    mutationFn: ({ id, payload }) => adminUsersApi.resetPassword(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
  });
}

// ---------------------------------------------------------------------------
// Modul 2: Master Mata Kuliah
// ---------------------------------------------------------------------------

export function useAdminCourses(params: AdminCourseListParams = {}) {
  return useQuery<AdminCourseListResult, Error>({
    queryKey: ['admin', 'courses', params],
    queryFn: () => adminCoursesApi.getCourses(params),
    staleTime: 30_000,
  });
}

export function useCreateCourse() {
  const queryClient = useQueryClient();
  return useMutation<AdminCourse, Error, CreateCoursePayload>({
    mutationFn: (payload) => adminCoursesApi.createCourse(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'courses'] });
    },
  });
}

export function useUpdateCourse() {
  const queryClient = useQueryClient();
  return useMutation<AdminCourse, Error, { id: string; payload: UpdateCoursePayload }>({
    mutationFn: ({ id, payload }) => adminCoursesApi.updateCourse(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'courses'] });
    },
  });
}

export function useDeleteCourse() {
  const queryClient = useQueryClient();
  return useMutation<AdminCourse, Error, string>({
    mutationFn: (id) => adminCoursesApi.deleteCourse(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'courses'] });
    },
  });
}

// ---------------------------------------------------------------------------
// Modul 3: Pembukaan Kelas
// ---------------------------------------------------------------------------

export function useAdminClasses(params: AdminClassListParams = {}) {
  return useQuery<AdminClassListResult, Error>({
    queryKey: ['admin', 'classes', params],
    queryFn: () => adminClassesApi.getClasses(params),
    staleTime: 15_000,
  });
}

export function useCreateClass() {
  const queryClient = useQueryClient();
  return useMutation<AdminClassListItem, Error, CreateClassPayload>({
    mutationFn: (payload) => adminClassesApi.createClass(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'classes'] });
    },
  });
}

export function useUpdateClass() {
  const queryClient = useQueryClient();
  return useMutation<AdminClassListItem, Error, { id: string; payload: UpdateClassPayload }>({
    mutationFn: ({ id, payload }) => adminClassesApi.updateClass(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'classes'] });
    },
  });
}

export function useDeleteClass() {
  const queryClient = useQueryClient();
  return useMutation<{ id: string }, Error, string>({
    mutationFn: (id) => adminClassesApi.deleteClass(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'classes'] });
    },
  });
}

// ---------------------------------------------------------------------------
// Modul 4: Konfigurasi Sistem
// ---------------------------------------------------------------------------

export function useAdminConfig() {
  return useQuery<SystemConfig, Error>({
    queryKey: ['admin', 'config'],
    queryFn: () => adminConfigApi.getConfig(),
    staleTime: 60_000,
  });
}

export function useUpdateAdminConfig() {
  const queryClient = useQueryClient();
  return useMutation<SystemConfig, Error, UpdateSystemConfigPayload>({
    mutationFn: (payload) => adminConfigApi.updateConfig(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'config'] });
    },
  });
}
