import { SWATCH_COLORS, type StatusKind } from '@app/shared';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Gate } from '@/features/billing/gate';
import { ColorSwatches } from '@/features/tasks/taxonomy-pickers';
import { useLabels, useStatuses } from '@/features/tasks/use-taxonomy';

export function TaxonomySection() {
  const { t } = useTranslation();
  const { labels, addLabel, updateLabel, deleteLabel } = useLabels();
  const { statuses, seedDefaultStatuses, addStatus, updateStatus, moveStatus, deleteStatus } =
    useStatuses();

  const [labelName, setLabelName] = useState('');
  const [labelColor, setLabelColor] = useState<string>(SWATCH_COLORS[1]);
  const [statusName, setStatusName] = useState('');
  const [statusColor, setStatusColor] = useState<string>(SWATCH_COLORS[3]);
  const [statusKind, setStatusKind] = useState<StatusKind>('todo');
  const [editingColorId, setEditingColorId] = useState<string | null>(null);

  function handleAddLabel(event: FormEvent) {
    event.preventDefault();
    if (!labelName.trim()) return;
    addLabel(labelName, labelColor);
    setLabelName('');
  }

  function handleAddStatus(event: FormEvent) {
    event.preventDefault();
    if (!statusName.trim()) return;
    addStatus(statusName, statusColor, statusKind);
    setStatusName('');
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t('taxonomy.heading')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <Gate feature="statusesAndLabels">
          <div className="space-y-3">
            <h3 className="text-sm font-medium">{t('taxonomy.labelsHeading')}</h3>
            <form onSubmit={handleAddLabel} className="space-y-2">
              <div className="flex gap-2">
                <Input
                  value={labelName}
                  onChange={(event) => setLabelName(event.target.value)}
                  placeholder={t('taxonomy.labelPlaceholder')}
                  maxLength={40}
                  className="h-8 text-xs"
                />
                <Button type="submit" size="sm" disabled={!labelName.trim()}>
                  <Plus aria-hidden="true" className="size-3.5" />
                  {t('taxonomy.add')}
                </Button>
              </div>
              <ColorSwatches value={labelColor} onChange={setLabelColor} />
            </form>
            {labels.length > 0 ? (
              <ul className="divide-border divide-y rounded-md border">
                {labels.map((label) => (
                  <li key={label.id} className="space-y-2 px-2.5 py-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label={`Recolor ${label.name}`}
                        onClick={() =>
                          setEditingColorId((prev) => (prev === label.id ? null : label.id))
                        }
                        className="focus-visible:ring-ring size-4 shrink-0 rounded-full border border-black/15 outline-none focus-visible:ring-2"
                        style={{ backgroundColor: label.color }}
                      />
                      <Input
                        defaultValue={label.name}
                        onBlur={(event) => {
                          const val = event.target.value.trim();
                          if (val && val !== label.name) updateLabel(label.id, { name: val });
                        }}
                        maxLength={40}
                        className="h-7 flex-1 text-xs"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        aria-label={t('taxonomy.deleteItem', { name: label.name })}
                        onClick={() => deleteLabel(label.id)}
                      >
                        <Trash2 aria-hidden="true" className="size-3" />
                      </Button>
                    </div>
                    {editingColorId === label.id ? (
                      <ColorSwatches
                        value={label.color}
                        onChange={(color) => {
                          updateLabel(label.id, { color });
                          setEditingColorId(null);
                        }}
                      />
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          <div className="border-border space-y-3 border-t pt-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium">{t('taxonomy.statusesHeading')}</h3>
              {statuses.length === 0 ? (
                <Button type="button" size="xs" variant="outline" onClick={seedDefaultStatuses}>
                  {t('taxonomy.seedDefaults')}
                </Button>
              ) : null}
            </div>
            <form onSubmit={handleAddStatus} className="space-y-2">
              <div className="flex gap-2">
                <Input
                  value={statusName}
                  onChange={(event) => setStatusName(event.target.value)}
                  placeholder={t('taxonomy.statusPlaceholder')}
                  maxLength={40}
                  className="h-8 flex-1 text-xs"
                />
                <select
                  value={statusKind}
                  onChange={(event) => setStatusKind(event.target.value as StatusKind)}
                  aria-label={t('taxonomy.kindLabel')}
                  className="border-input bg-background h-8 rounded-md border px-2 text-xs"
                >
                  <option value="todo">{t('taxonomy.kindTodo')}</option>
                  <option value="doing">{t('taxonomy.kindDoing')}</option>
                  <option value="done">{t('taxonomy.kindDone')}</option>
                </select>
                <Button type="submit" size="sm" disabled={!statusName.trim()}>
                  <Plus aria-hidden="true" className="size-3.5" />
                  {t('taxonomy.add')}
                </Button>
              </div>
              <ColorSwatches value={statusColor} onChange={setStatusColor} />
            </form>
            {statuses.length > 0 ? (
              <ul className="divide-border divide-y rounded-md border">
                {statuses.map((status, idx) => (
                  <li key={status.id} className="space-y-2 px-2.5 py-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label={`Recolor ${status.name}`}
                        onClick={() =>
                          setEditingColorId((prev) => (prev === status.id ? null : status.id))
                        }
                        className="focus-visible:ring-ring size-4 shrink-0 rounded-full border border-black/15 outline-none focus-visible:ring-2"
                        style={{ backgroundColor: status.color }}
                      />
                      <Input
                        defaultValue={status.name}
                        onBlur={(event) => {
                          const val = event.target.value.trim();
                          if (val && val !== status.name) updateStatus(status.id, { name: val });
                        }}
                        maxLength={40}
                        className="h-7 flex-1 text-xs"
                      />
                      <span className="text-muted-foreground text-[10px] uppercase">
                        {status.kind}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        disabled={idx === 0}
                        aria-label={t('goals.moveUp')}
                        onClick={() => moveStatus(status.id, -1)}
                      >
                        <ArrowUp aria-hidden="true" className="size-3" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        disabled={idx === statuses.length - 1}
                        aria-label={t('goals.moveDown')}
                        onClick={() => moveStatus(status.id, 1)}
                      >
                        <ArrowDown aria-hidden="true" className="size-3" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        aria-label={t('taxonomy.deleteItem', { name: status.name })}
                        onClick={() => deleteStatus(status.id)}
                      >
                        <Trash2 aria-hidden="true" className="size-3" />
                      </Button>
                    </div>
                    {editingColorId === status.id ? (
                      <ColorSwatches
                        value={status.color}
                        onChange={(color) => {
                          updateStatus(status.id, { color });
                          setEditingColorId(null);
                        }}
                      />
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </Gate>
      </CardContent>
    </Card>
  );
}
