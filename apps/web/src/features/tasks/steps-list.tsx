import { TASK_STEPS_MAX, TASK_STEP_TEXT_MAX_LENGTH, type TaskStep } from '@app/shared';
import { X } from 'lucide-react';
import { useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

interface StepsListProps {
  steps: TaskStep[];
  editable?: boolean;
  onChange: (next: TaskStep[]) => void;
}

export function StepsList({ steps, editable = false, onChange }: StepsListProps) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState('');

  function addStep() {
    const text = draft.trim();
    if (!text || steps.length >= TASK_STEPS_MAX) return;
    onChange([...steps, { id: crypto.randomUUID(), text, done: false }]);
    setDraft('');
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      event.preventDefault();
      addStep();
    }
  }

  return (
    <div className="space-y-2">
      {steps.length > 0 ? (
        <ul className="space-y-1.5">
          {steps.map((step) => (
            <li key={step.id} className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={step.done}
                onCheckedChange={(checked) =>
                  onChange(
                    steps.map((item) =>
                      item.id === step.id ? { ...item, done: Boolean(checked) } : item,
                    ),
                  )
                }
                aria-label={step.text}
              />
              <span
                className={cn(
                  'min-w-0 flex-1 break-words',
                  step.done && 'text-muted-foreground line-through',
                )}
              >
                {step.text}
              </span>
              {editable ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label={t('steps.removeLabel', { text: step.text })}
                  onClick={() => onChange(steps.filter((item) => item.id !== step.id))}
                >
                  <X aria-hidden="true" className="size-3.5" />
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {editable && steps.length < TASK_STEPS_MAX ? (
        <Input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={t('steps.addPlaceholder')}
          aria-label={t('steps.addPlaceholder')}
          maxLength={TASK_STEP_TEXT_MAX_LENGTH}
          className="h-8 text-xs"
        />
      ) : null}
    </div>
  );
}
