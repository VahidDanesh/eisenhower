import { TASK_TITLE_MAX_LENGTH, type Task } from '@app/shared';
import { Pencil } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/input';

interface TaskRowProps {
  task: Task;
  onRename: (taskId: string, title: string) => Promise<void>;
}

export function TaskRow({ task, onRename }: TaskRowProps) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(task.title);
  const [saving, setSaving] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const cancelledRef = useRef(false);

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing]);

  function startEditing() {
    cancelledRef.current = false;
    setDraft(task.title);
    setEditing(true);
  }

  function cancelEditing() {
    cancelledRef.current = true;
    setDraft(task.title);
    setEditing(false);
    queueMicrotask(() => buttonRef.current?.focus());
  }

  async function commitEdit() {
    if (cancelledRef.current || saving) {
      return;
    }

    const trimmed = draft.trim();
    if (!trimmed || trimmed === task.title) {
      setDraft(task.title);
      setEditing(false);
      return;
    }

    setSaving(true);
    try {
      await onRename(task.id, trimmed);
      setEditing(false);
    } catch {
      setDraft(task.title);
      setEditing(false);
    } finally {
      setSaving(false);
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void commitEdit();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') {
      event.preventDefault();
      cancelEditing();
    }
  }

  if (editing) {
    return (
      <li className="px-2 py-1">
        <form onSubmit={handleSubmit}>
          <Input
            ref={inputRef}
            value={draft}
            maxLength={TASK_TITLE_MAX_LENGTH}
            disabled={saving}
            aria-label={t('matrix.editInputLabel')}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={() => void commitEdit()}
            onKeyDown={handleKeyDown}
            className="h-8 text-sm"
          />
        </form>
      </li>
    );
  }

  return (
    <li className="group">
      <button
        ref={buttonRef}
        type="button"
        onClick={startEditing}
        aria-label={t('matrix.editLabel', { title: task.title })}
        className="hover:bg-muted focus-visible:ring-ring flex w-full items-start justify-between gap-2 rounded-md px-2.5 py-2 text-left text-sm transition-colors outline-none focus-visible:ring-2"
      >
        <span className="min-w-0 flex-1 break-words">{task.title}</span>
        <Pencil
          aria-hidden="true"
          className="text-muted-foreground mt-0.5 size-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
        />
      </button>
    </li>
  );
}
