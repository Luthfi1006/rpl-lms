import { describe, expect, it } from 'vitest';
import { meetingKind } from '@/features/kelas/components/MeetingTypeBadge';

describe('meetingKind — jenis pertemuan P1–P16', () => {
  it('P1–P7 Pra-UTS, P8 UTS, P9–P15 Pasca-UTS, P16 UAS', () => {
    expect(meetingKind({ meeting_number: 1, is_exam: false, exam_type: 'NONE' })).toBe('PRA_UTS');
    expect(meetingKind({ meeting_number: 7, is_exam: false, exam_type: 'NONE' })).toBe('PRA_UTS');
    expect(meetingKind({ meeting_number: 8, is_exam: true, exam_type: 'UTS' })).toBe('UTS');
    expect(meetingKind({ meeting_number: 9, is_exam: false, exam_type: 'NONE' })).toBe('PASCA_UTS');
    expect(meetingKind({ meeting_number: 15, is_exam: false, exam_type: 'NONE' })).toBe('PASCA_UTS');
    expect(meetingKind({ meeting_number: 16, is_exam: true, exam_type: 'UAS' })).toBe('UAS');
  });
});
