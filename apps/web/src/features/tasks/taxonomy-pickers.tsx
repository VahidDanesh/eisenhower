import { SWATCH_COLORS, type TaskLabel, type TaskStatus } from '@app/shared';
import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

export function ColorSwatches({
  value,
  onChange,
}: {
  value: string;
  onChange: (color: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="Color">
      {SWATCH_COLORS.map((color) => {
        const active = value.toLowerCase() === color.toLowerCase();
        return (
          <button
            key={color}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={color}
            onClick={() => onChange(color)}
            className={cn(
              'focus-visible:ring-ring inline-flex size-5 items-center justify-center rounded-full border transition-transform outline-none focus-visible:ring-2',
              active ? 'scale-110 border-foreground' : 'border-transparent',
            )}
            style={{ backgroundColor: color }}
          >
            {active ? <Check aria-hidden="true" className="size-3 text-white" /> : null}
          </button>
        );
      })}
    </div>
  );
}

export function StatusBadge({ status }: { status: TaskStatus }) {
  return (
    <Badge
      variant="outline"
      className="shrink-0 text-[10px]"
      style={{ borderColor: status.color, color: status.color }}
    >
      {status.name}
    </Badge>
  );
}

export function LabelBadges({ ids, labels }: { ids: string[]; labels: TaskLabel[] }) {
  if (ids.length === 0 || labels.length === 0) return null;
  const byId = new Map(labels.map((item) => [item.id, item]));
  const matched = ids.map((id) => byId.get(id)).filter((item): item is TaskLabel => Boolean(item));
  if (matched.length === 0) return null;
  return (
    <>
      {matched.map((label) => (
        <Badge
          key={label.id}
          className="shrink-0 text-[10px] text-white"
          style={{ backgroundColor: label.color }}
        >
          {label.name}
        </Badge>
      ))}
    </>
  );
}

export function StatusSelect({
  id,
  value,
  statuses,
  onChange,
}: {
  id: string;
  value: string | null;
  statuses: TaskStatus[];
  onChange: (next: string | null) => void;
}) {
  const { t } = useTranslation();
  if (statuses.length === 0) return null;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{t('taxonomy.statusField')}</Label>
      <select
        id={id}
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value || null)}
        className="border-input bg-background h-9 w-full rounded-md border px-2 text-sm"
      >
        <option value="">{t('taxonomy.noStatus')}</option>
        {statuses.map((status) => (
          <option key={status.id} value={status.id}>
            {status.name}
          </option>
        ))}
      </select>
    </div>
  );
}

export function LabelMultiPicker({
  selectedIds,
  labels,
  onChange,
}: {
  selectedIds: string[];
  labels: TaskLabel[];
  onChange: (next: string[]) => void;
}) {
  const { t } = useTranslation();
  if (labels.length === 0) return null;
  function toggle(id: string) {
    onChange(
      selectedIds.includes(id) ? selectedIds.filter((item) => item !== id) : [...selectedIds, id],
    );
  }
  return (
    <div className="space-y-1.5">
      <Label>{t('taxonomy.labelsField')}</Label>
      <div className="flex flex-wrap gap-1.5">
        {labels.map((label) => {
          const active = selectedIds.includes(label.id);
          return (
            <button
              key={label.id}
              type="button"
              aria-pressed={active}
              onClick={() => toggle(label.id)}
              className={cn(
                'focus-visible:ring-ring inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-opacity outline-none focus-visible:ring-2',
                active ? 'text-white' : 'text-muted-foreground hover:text-foreground',
              )}
              style={
                active
                  ? { backgroundColor: label.color, borderColor: label.color }
                  : { borderColor: label.color }
              }
            >
              {active ? <Check aria-hidden="true" className="size-3" /> : null}
              {label.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}
