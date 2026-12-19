import type { Task } from '@app/shared';
import { Keyboard, Settings, Timer, Volume2, VolumeX } from 'lucide-react';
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

  function run(fn: () => void) {
    onOpenChange(false);
    fn();
  }

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('shortcuts.paletteTitle')}
      description={t('shortcuts.paletteDescription')}
    >
      <CommandInput placeholder={t('shortcuts.palettePlaceholder')} />
      <CommandList>
        <CommandEmpty>{t('shortcuts.paletteEmpty')}</CommandEmpty>
        <CommandGroup heading={t('shortcuts.paletteActions')}>
          <CommandItem onSelect={() => run(onOpenShortcuts)}>
            <Keyboard aria-hidden="true" className="size-4" />
            {t('shortcuts.help')}
          </CommandItem>
          <CommandItem onSelect={() => run(toggleSoundMuted)}>
            {muted ? (
              <Volume2 aria-hidden="true" className="size-4" />
            ) : (
              <VolumeX aria-hidden="true" className="size-4" />
            )}
            {muted ? t('matrix.unmuteSounds') : t('matrix.muteSounds')}
          </CommandItem>
          <CommandItem onSelect={() => run(() => navigate('/settings'))}>
            <Settings aria-hidden="true" className="size-4" />
            {t('settings.title')}
          </CommandItem>
        </CommandGroup>
        {tasks.length > 0 ? (
          <CommandGroup heading={t('shortcuts.paletteTasks')}>
            {tasks.map((task) => (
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
