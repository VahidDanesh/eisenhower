import { SWATCH_COLORS, type StatusKind } from '@app/shared';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Gate } from '@/features/billing/gate';
import { ColorSwatches } from '@/features/tasks/taxonomy-pickers';
import { useLabels, useStatuses } from '@/features/tasks/use-taxonomy';

function TaxonomyRow({
  id,
  name,
  color,
  editingId,
  setEditingId,
  onRename,
  onRecolor,
  onDelete,
  extra,
}: {
  id: string;
  name: string;
  color: string;
  editingId: string | null;
  setEditingId: (id: string | null) => void;
  onRename: (name: string) => void;
  onRecolor: (color: string) => void;
  onDelete: () => void;
  extra?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <li className="space-y-2 px-2.5 py-2">
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label={`Recolor ${name}`}
          onClick={() => setEditingId(editingId === id ? null : id)}
          className="focus-visible:ring-ring size-4 shrink-0 rounded-full border border-black/15 outline-none focus-visible:ring-2"
          style={{ backgroundColor: color }}
        />
        <Input
          defaultValue={name}
          maxLength={40}
          className="h-7 flex-1 text-xs"
          onBlur={(e) => {
            const v = e.target.value.trim();
            if (v && v !== name) onRename(v);
          }}
        />
        {extra}
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={t('taxonomy.deleteItem', { name })}
          onClick={onDelete}
        >
          <Trash2 aria-hidden="true" className="size-3" />
        </Button>
      </div>
      {editingId === id ? (
        <ColorSwatches
          value={color}
          onChange={(c) => {
            onRecolor(c);
            setEditingId(null);
          }}
        />
      ) : null}
    </li>
  );
}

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

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t('taxonomy.heading')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <Gate feature="statusesAndLabels">
          <div className="space-y-3">
            <h3 className="text-sm font-medium">{t('taxonomy.labelsHeading')}</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (labelName.trim()) {
                  addLabel(labelName, labelColor);
                  setLabelName('');
                }
              }}
              className="space-y-2"
            >
              <div className="flex gap-2">
                <Input
                  value={labelName}
                  onChange={(e) => setLabelName(e.target.value)}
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
                {labels.map((l) => (
                  <TaxonomyRow
                    key={l.id}
                    id={l.id}
                    name={l.name}
                    color={l.color}
                    editingId={editingColorId}
                    setEditingId={setEditingColorId}
                    onRename={(n) => updateLabel(l.id, { name: n })}
                    onRecolor={(c) => updateLabel(l.id, { color: c })}
                    onDelete={() => deleteLabel(l.id)}
                  />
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
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (statusName.trim()) {
                  addStatus(statusName, statusColor, statusKind);
                  setStatusName('');
                }
              }}
              className="space-y-2"
            >
              <div className="flex gap-2">
                <Input
                  value={statusName}
                  onChange={(e) => setStatusName(e.target.value)}
                  placeholder={t('taxonomy.statusPlaceholder')}
                  maxLength={40}
                  className="h-8 flex-1 text-xs"
                />
                <select
                  value={statusKind}
                  onChange={(e) => setStatusKind(e.target.value as StatusKind)}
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
                {statuses.map((s, idx) => (
                  <TaxonomyRow
                    key={s.id}
                    id={s.id}
                    name={s.name}
                    color={s.color}
                    editingId={editingColorId}
                    setEditingId={setEditingColorId}
                    onRename={(n) => updateStatus(s.id, { name: n })}
                    onRecolor={(c) => updateStatus(s.id, { color: c })}
                    onDelete={() => deleteStatus(s.id)}
                    extra={
                      <>
                        <span className="text-muted-foreground text-[10px] uppercase">
                          {s.kind}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          disabled={idx === 0}
                          aria-label={t('goals.moveUp')}
                          onClick={() => moveStatus(s.id, -1)}
                        >
                          <ArrowUp aria-hidden="true" className="size-3" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          disabled={idx === statuses.length - 1}
                          aria-label={t('goals.moveDown')}
                          onClick={() => moveStatus(s.id, 1)}
                        >
                          <ArrowDown aria-hidden="true" className="size-3" />
                        </Button>
                      </>
                    }
                  />
                ))}
              </ul>
            ) : null}
          </div>
        </Gate>
      </CardContent>
    </Card>
  );
}
