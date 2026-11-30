/**
 * services/endpoints/enrollments.ts
 *
 * Pemanggil endpoint Direct Enrollment (Fase 5, OpenAPI v1.4.1, BR-002).
 * Semua endpoint hanya untuk Admin; RBAC backend tetap sumber kebenaran.
 */

import { http } from '../http';
import type { ApiEnvelope, PaginationMeta } from '../../types/api';
import type {
  AvailableStudentListResult,
  CreateEnrollmentPayload,
  EnrollmentClassInfo,
  EnrollmentItem,
  EnrollmentListParams,
  EnrollmentListResult,
} from '../../types/enrollment';

type EnrollmentMeta = PaginationMeta & { class?: EnrollmentClassInfo };

function cleanParams(params: Record<string, unknown>): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, val] of Object.entries(params)) {
    if (val !== undefined && val !== null && val !== '') {
      result[key] = String(val);
    }
  }
  return result;
}

const defaultMeta: PaginationMeta = { page: 1, limit: 20, total: 0, totalPages: 0 };

export const enrollmentsApi = {
  async getClassEnrollments(
    classId: string,
    params: EnrollmentListParams = {}
  ): Promise<EnrollmentListResult> {
    const query = cleanParams(params as Record<string, unknown>);
    const res = await http.get<ApiEnvelope<EnrollmentItem[]>>(
      `/admin/classes/${classId}/enrollments`,
      { params: query }
    );
    const meta = (res.data.meta ?? defaultMeta) as EnrollmentMeta;
    return {
      items: res.data.data ?? [],
      class: meta.class,
      meta: {
        page: meta.page ?? 1,
        limit: meta.limit ?? 20,
        total: meta.total ?? 0,
        totalPages: meta.totalPages ?? meta.total_pages ?? 0,
      },
    };
  },

  async getAvailableStudents(
    classId: string,
    params: EnrollmentListParams = {}
  ): Promise<AvailableStudentListResult> {
    const query = cleanParams(params as Record<string, unknown>);
    const res = await http.get<ApiEnvelope<AvailableStudentListResult['items']>>(
      `/admin/classes/${classId}/available-students`,
      { params: query }
    );
    const meta = (res.data.meta ?? defaultMeta) as EnrollmentMeta;
    return {
      items: res.data.data ?? [],
      class: meta.class,
      meta: {
        page: meta.page ?? 1,
        limit: meta.limit ?? 20,
        total: meta.total ?? 0,
        totalPages: meta.totalPages ?? meta.total_pages ?? 0,
      },
    };
  },

  /** Backend selalu mengembalikan array (individual maupun batch). */
  async enrollStudents(payload: CreateEnrollmentPayload): Promise<EnrollmentItem[]> {
    const res = await http.post<ApiEnvelope<EnrollmentItem[]>>('/admin/enrollments', payload);
    return res.data.data ?? [];
  },

  async unenrollStudent(enrollmentId: string): Promise<{
    id: string;
    student_id: string;
    class_id: string;
  }> {
    const res = await http.delete<
      ApiEnvelope<{ id: string; student_id: string; class_id: string }>
    >(`/admin/enrollments/${enrollmentId}`);
    return res.data.data;
  },
};
