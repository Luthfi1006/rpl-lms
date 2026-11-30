/**
 * features/timeline/components/TimelineFilterBar.tsx
 *
 * Filter bar Central Timeline (Bab 3.2): preset rentang (Hari Ini / 7 Hari /
 * 30 Hari / Semua), jenis item multi-select (ASSIGNMENT/QUIZ/MEETING/EXAM),
 * dan dropdown kelas dari `GET /classes`. Semua kontrol berlabel & dapat
 * dioperasikan keyboard.
 */
import { Badge, Select } from '../../../components/ui';
import {
  TIMELINE_PRESET_OPTIONS,
  TIMELINE_TYPE_OPTIONS,
  type TimelinePreset,
} from '../timelineMeta';
import type { TimelineType } from '../../../types/timeline';

export interface TimelineFilterBarProps {
  preset: TimelinePreset;
  onPresetChange: (preset: TimelinePreset) => void;
  selectedTypes: TimelineType[];
  onToggleType: (type: TimelineType) => void;
  classes: Array<{ id: string; label: string }>;
  classId: string;
  onClassChange: (classId: string) => void;
  resultCount: number;
  isLoading: boolean;
}

export default function TimelineFilterBar({
  preset,
  onPresetChange,
  selectedTypes,
  onToggleType,
  classes,
  classId,
  onClassChange,
  resultCount,
  isLoading,
}: TimelineFilterBarProps) {
  return (
    <div className="bg-surface-container-low rounded-2xl border border-outline-variant/30 p-space-md shadow-sm flex flex-col gap-space-md">
      <div className="flex flex-wrap items-center gap-3">
        <div role="group" aria-label="Rentang waktu" className="flex flex-wrap items-center gap-1.5">
          {TIMELINE_PRESET_OPTIONS.map((option) => {
            const active = preset === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={() => onPresetChange(option.value)}
                className={`inline-flex items-center h-8 px-3 rounded-full font-label-sm text-label-sm font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  active
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'border border-outline text-on-surface-variant hover:bg-primary/8'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        <div className="ml-auto flex items-center gap-2">
          <label
            htmlFor="timeline-class-filter"
            className="font-label-sm text-label-sm text-on-surface-variant whitespace-nowrap"
          >
            Kelas
          </label>
          <Select
            id="timeline-class-filter"
            value={classId}
            onChange={(event) => onClassChange(event.target.value)}
            options={[
              { value: '', label: 'Semua Kelas' },
              ...classes.map((item) => ({ value: item.id, label: item.label })),
            ]}
            className="min-w-52"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="font-label-sm text-label-sm text-on-surface-variant">Jenis:</span>
        {TIMELINE_TYPE_OPTIONS.map((option) => {
          const active = selectedTypes.includes(option.value);
          return (
            <button
              key={option.value}
              type="button"
              role="checkbox"
              aria-checked={active}
              onClick={() => onToggleType(option.value)}
              className={`inline-flex items-center gap-1 h-8 px-3 rounded-full font-label-sm text-label-sm font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                active
                  ? 'bg-secondary-container text-on-secondary-container'
                  : 'border border-outline text-on-surface-variant hover:bg-primary/8'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                {option.icon}
              </span>
              {option.label}
              {active && (
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  check
                </span>
              )}
            </button>
          );
        })}
        {selectedTypes.length > 0 && (
          <Badge variant="neutral">{selectedTypes.length} jenis dipilih</Badge>
        )}

        <span className="ml-auto font-caption text-caption text-on-surface-variant">
          {isLoading ? 'Memuat…' : `Menampilkan ${resultCount} agenda`}
        </span>
      </div>
    </div>
  );
}
