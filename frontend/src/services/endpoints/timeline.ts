/**
 * services/endpoints/timeline.ts
 *
 * Pemanggil endpoint Central Timeline MVP 4 (Bab 4 IMPLEMENTATION_PLAN_MVP4_FRONTEND):
 * `GET /timeline?from&to&class_id&types&limit` — envelope memuat daftar item
 * pada `data` dan jendela waktu (`from`, `to`, `server_time`) pada `meta`.
 *
 * `from`/`to` wajib ISO 8601 ber-offset (timeline.dto.js Zod
 * `datetime({ offset: true })`) — pemanggil memakai `toIsoOffset()`
 * dari `lib/format.ts`. Error dinormalisasi interceptor `services/http.ts`.
 */
import { http } from '../http';
import type { AxiosResponse } from 'axios';
import type { ApiEnvelope } from '../../types/api';
import type {
  TimelineItem,
  TimelineQueryParams,
  TimelineResult,
  TimelineWindow,
} from '../../types/timeline';

/** Jendela fallback bila `meta` tidak tersedia (waktu server dari header Date). */
function fallbackWindow(headers: AxiosResponse['headers']): TimelineWindow {
  const raw = headers?.date as string | string[] | undefined;
  const value = Array.isArray(raw) ? raw[0] : raw;
  const parsed = value ? new Date(value) : null;
  return {
    from: '',
    to: '',
    server_time: parsed && !Number.isNaN(parsed.getTime()) ? parsed.toISOString() : '',
  };
}

/** Bersihkan parameter kosong agar URL tidak membawa filter mati. */
function buildParams(params: TimelineQueryParams): Record<string, string> {
  const entries: Record<string, string> = {};
  if (params.from) entries.from = params.from;
  if (params.to) entries.to = params.to;
  if (params.class_id) entries.class_id = params.class_id;
  if (params.types && params.types.length > 0) entries.types = params.types.join(',');
  if (params.limit != null) entries.limit = String(params.limit);
  return entries;
}

/**
 * Timeline kronologis gabungan (semua peran; admin 403 fail-closed di backend).
 * Item terurut `starts_at` menaik dengan status dari server (BR-013).
 */
export async function getTimeline(params: TimelineQueryParams = {}): Promise<TimelineResult> {
  const res = await http.get<ApiEnvelope<TimelineItem[]>>('/timeline', {
    params: buildParams(params),
  });

  // Backend menaruh jendela waktu pada `meta` (bukan pagination standar).
  const window = (res.data.meta as unknown as TimelineWindow | undefined) ?? fallbackWindow(res.headers);

  return {
    items: res.data.data ?? [],
    window,
  };
}
