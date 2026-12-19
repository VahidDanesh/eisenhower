import { zodResolver } from '@hookform/resolvers/zod';
import type { Task } from '@app/shared';
import { ExternalLink, Mail } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { buildDelegationLinks, delegateSchema, type DelegateValues } from './delegate';

interface DelegateDialogProps {
  task: Task | null;
  onOpenChange: (open: boolean) => void;
  onDelegate: (task: Task, email: string) => void;
}

export function DelegateDialog({ task, onOpenChange, onDelegate }: DelegateDialogProps) {
  const { t } = useTranslation();
  const [links, setLinks] = useState<{ mailtoUrl: string; gmailUrl: string } | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<DelegateValues>({
    resolver: zodResolver(delegateSchema),
    values: {
      email: task?.delegatedTo?.email ?? '',
      message: task ? t('matrix.delegateDefaultBody', { title: task.title }) : '',
    },
  });

  if (!task) {
    return null;
  }

  function onSubmit(values: DelegateValues) {
    if (!task) return;
    onDelegate(task, values.email);
    setLinks(buildDelegationLinks(values.email, task.title, values.message));
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) setLinks(null);
        onOpenChange(open);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('matrix.delegateTitle')}</DialogTitle>
          <DialogDescription className="truncate">{task.title}</DialogDescription>
        </DialogHeader>

        {links ? (
          <div className="space-y-3">
            <p className="text-muted-foreground text-sm">{t('matrix.delegateReady')}</p>
            <div className="flex flex-col gap-2">
              <Button asChild>
                <a href={links.mailtoUrl}>
                  <Mail aria-hidden="true" className="size-4" />
                  {t('matrix.delegateOpenMail')}
                </a>
              </Button>
              <Button asChild variant="outline">
                <a href={links.gmailUrl} target="_blank" rel="noreferrer">
                  <ExternalLink aria-hidden="true" className="size-4" />
                  {t('matrix.delegateOpenGmail')}
                </a>
              </Button>
            </div>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                {t('matrix.close')}
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="delegate-email">{t('matrix.delegateEmailLabel')}</Label>
              <Input
                id="delegate-email"
                type="email"
                placeholder="teammate@example.com"
                aria-invalid={Boolean(errors.email)}
                {...register('email')}
              />
              {errors.email?.message ? (
                <p role="alert" className="text-destructive text-xs">
                  {t(errors.email.message)}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="delegate-message">{t('matrix.delegateMessageLabel')}</Label>
              <Textarea
                id="delegate-message"
                rows={4}
                aria-invalid={Boolean(errors.message)}
                {...register('message')}
              />
              {errors.message?.message ? (
                <p role="alert" className="text-destructive text-xs">
                  {t(errors.message.message)}
                </p>
              ) : null}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                {t('auth.guestSignOutCancel')}
              </Button>
              <Button type="submit">{t('matrix.delegateSubmit')}</Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
