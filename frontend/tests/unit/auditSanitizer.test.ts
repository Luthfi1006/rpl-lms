/**
 * tests/unit/auditSanitizer.test.ts
 *
 * Unit test masking payload audit (Fase 5) & label aksi/entitas.
 */

import { describe, expect, it } from 'vitest';
import {
  auditActionTone,
  formatAuditActionLabel,
  formatAuditEntityLabel,
  formatAuditJson,
  sanitizeAuditValues,
} from '@/lib/audit';

describe('lib/audit', () => {
  it('memasking key sensitif secara rekursif tanpa mengubah field lain', () => {
    const sanitized = sanitizeAuditValues({
      username: 'dimas.arya',
      password: 'rahasia',
      nested: { refresh_token: 'token-abc', note: 'aman' },
      list: [{ secret: 's3cr3t' }],
    });

    expect(sanitized).toEqual({
      username: 'dimas.arya',
      password: '[disensor]',
      nested: { refresh_token: '[disensor]', note: 'aman' },
      list: [{ secret: '[disensor]' }],
    });
  });

  it('menampilkan null eksplisit dan JSON tersanitasi', () => {
    expect(formatAuditJson(null)).toBe('null');
    const json = formatAuditJson({ password: 'x', student_name: 'Dimas' });
    expect(json).toContain('"[disensor]"');
    expect(json).not.toContain('"x"');
  });

  it('memberi label ramah untuk aksi dan entitas', () => {
    expect(formatAuditActionLabel('ENROLL_STUDENT')).toBe('Enroll Student');
    expect(formatAuditEntityLabel('enrollments')).toBe('Enrollment');
    expect(formatAuditEntityLabel('system_config')).toBe('Konfigurasi Sistem');
    expect(formatAuditEntityLabel('entity_baru')).toBe('entity baru');
  });

  it('memetakan tone aksi untuk badge', () => {
    expect(auditActionTone('ENROLL_STUDENT')).toBe('success');
    expect(auditActionTone('UNENROLL_STUDENT')).toBe('danger');
    expect(auditActionTone('RESET_PASSWORD')).toBe('warning');
    expect(auditActionTone('LOGIN')).toBe('info');
  });
});
