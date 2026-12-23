import type { Task } from '@app/shared';
import { BarChart3, History, Keyboard, Settings, Timer, Volume2, VolumeX } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { fuzzySearchTasks } from '@/features/history/search';
import { useLabels } from '@/features/tasks/use-taxonomy';
import { toggleSoundMuted, useSoundMuted } from '@/lib/sound';

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tasks: Task[];
  onOpenShortcuts: () => void;
}

export function CommandPalette({
  open,
  onOpenChange,
  tasks,
  onOpenShortcuts,
}: CommandPaletteProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const muted = useSoundMuted();
  const [query, setQuery] = useState('');

  const { labelNames } = useLabels();
  const matchingTasks = fuzzySearchTasks(tasks, query, labelNames);
  const q = query.trim().toLowerCase();
  const actions = [
    {
      id: 'help',
      label: t('shortcuts.help'),
      icon: Keyboard,
      onSelect: onOpenShortcuts,
    },
    {
      id: 'history',
      label: t('history.title'),
      icon: History,
      onSelect: () => navigate('/history'),
    },
    {
      id: 'insights',
      label: t('insights.title'),
      icon: BarChart3,
      onSelect: () => navigate('/insights'),
    },
    {
      id: 'sound',
      label: muted ? t('matrix.unmuteSounds') : t('matrix.muteSounds'),
      icon: muted ? Volume2 : VolumeX,
      onSelect: toggleSoundMuted,
    },
    {
      id: 'settings',
      label: t('settings.title'),
      icon: Settings,
      onSelect: () => navigate('/settings'),
    },
  ].filter((action) => !q || action.label.toLowerCase().includes(q));

  function run(fn: () => void) {
    onOpenChange(false);
    fn();
  }

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      shouldFilter={false}
      title={t('shortcuts.paletteTitle')}
      description={t('shortcuts.paletteDescription')}
    >
      <CommandInput
        value={query}
        onValueChange={setQuery}
        placeholder={t('shortcuts.palettePlaceholder')}
      />
      <CommandList>
        <CommandEmpty>{t('shortcuts.paletteEmpty')}</CommandEmpty>
        {actions.length > 0 ? (
          <CommandGroup heading={t('shortcuts.paletteActions')}>
            {actions.map(({ id, label, icon: Icon, onSelect }) => (
              <CommandItem key={id} onSelect={() => run(onSelect)}>
                <Icon aria-hidden="true" className="size-4" />
                {label}
              </CommandItem>
            ))}
          </CommandGroup>
        ) : null}
        {matchingTasks.length > 0 ? (
          <CommandGroup heading={t('shortcuts.paletteTasks')}>
            {matchingTasks.map((task) => (
              <CommandItem
                key={task.id}
                value={task.title}
                onSelect={() => run(() => navigate(`/focus/${task.id}`))}
              >
                <Timer aria-hidden="true" className="size-4" />
                <span className="truncate">{task.title}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        ) : null}
      </CommandList>
    </CommandDialog>
  );
}
