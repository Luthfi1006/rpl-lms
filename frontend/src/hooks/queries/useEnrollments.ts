/**
 * hooks/queries/useEnrollments.ts
 *
 * Hooks TanStack Query Direct Enrollment (Fase 5, BR-002).
 * Mutasi batch enroll/unenroll menginvalidasi kedua panel sekaligus agar
 * daftar terdaftar & tersedia selalu sinkron setelah aksi admin.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { enrollmentsApi } from '../../services/endpoints/enrollments';
import type {
  AvailableStudentListResult,
  CreateEnrollmentPayload,
  EnrollmentItem,
  EnrollmentListParams,
  EnrollmentListResult,
} from '../../types/enrollment';

export function enrollmentKeys(classId: string) {
  return {
    all: ['enrollments', classId] as const,
    enrolled: (params: EnrollmentListParams) =>
      ['enrollments', classId, 'enrolled', params] as const,
    available: (params: EnrollmentListParams) =>
      ['enrollments', classId, 'available', params] as const,
  };
}

export function useClassEnrollments(classId: string | undefined, params: EnrollmentListParams = {}) {
  return useQuery<EnrollmentListResult, Error>({
    queryKey: enrollmentKeys(classId ?? '__none__').enrolled(params),
    queryFn: () => enrollmentsApi.getClassEnrollments(classId as string, params),
    enabled: Boolean(classId),
    staleTime: 15_000,
  });
}

export function useAvailableStudents(classId: string | undefined, params: EnrollmentListParams = {}) {
  return useQuery<AvailableStudentListResult, Error>({
    queryKey: enrollmentKeys(classId ?? '__none__').available(params),
    queryFn: () => enrollmentsApi.getAvailableStudents(classId as string, params),
    enabled: Boolean(classId),
    staleTime: 15_000,
  });
}

export function useEnrollStudents() {
  const queryClient = useQueryClient();
  return useMutation<EnrollmentItem[], Error, CreateEnrollmentPayload>({
    mutationFn: (payload) => enrollmentsApi.enrollStudents(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['enrollments'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'classes'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useUnenrollStudent() {
  const queryClient = useQueryClient();
  return useMutation<
    { id: string; student_id: string; class_id: string },
    Error,
    string
  >({
    mutationFn: (enrollmentId) => enrollmentsApi.unenrollStudent(enrollmentId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['enrollments'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'classes'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}
