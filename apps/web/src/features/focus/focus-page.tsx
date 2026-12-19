import { FOCUS_PRESET_MINUTES, formatCountdown, type Task } from '@app/shared';
import { useQueryClient } from '@tanstack/react-query';
import { getDoc } from 'firebase/firestore';
import { ArrowLeft, Check, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router';
import { useTimer } from 'react-timer-hook';
import { toast } from 'sonner';
import useSound from 'use-sound';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Slider } from '@/components/ui/slider';
import { useAuth } from '@/features/auth/auth-context';
import { readSoundMuted, writeSoundMuted } from '@/features/matrix/celebration';
import { parseTaskDoc, taskDocRef, tasksQueryKey } from '@/features/tasks/tasks-query';
import { useTaskMutations } from '@/features/tasks/use-task-mutations';
import { getFirebaseServices, readFirebaseConfig } from '@/lib/firebase';
import { recordFocusSession } from './record-focus';
import { useWakeLock } from './use-wake-lock';

function expiryAfter(seconds: number): Date {
  const time = new Date();
  time.setSeconds(time.getSeconds() + seconds);
  return time;
}

export function FocusPage() {
  const { t } = useTranslation();
  const { taskId = '' } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { completeTask } = useTaskMutations();

  const [fetchedTitle, setFetchedTitle] = useState<{ taskId: string; title: string } | null>(null);
  const [minutes, setMinutes] = useState<number>(25);
  const [muted, setMuted] = useState<boolean>(() => readSoundMuted());
  const [hasStarted, setHasStarted] = useState(false);
  const [expired, setExpired] = useState(false);
  const startedAtRef = useRef<Date | null>(null);
  const recordedRef = useRef(false);

  const cachedTitle = user?.uid
    ? (queryClient.getQueryData<Task[]>(tasksQueryKey(user.uid))?.find((item) => item.id === taskId)
        ?.title ?? '')
    : '';
  const taskTitle = cachedTitle || (fetchedTitle?.taskId === taskId ? fetchedTitle.title : '');

  const [playAlarm] = useSound('/sounds/alarm.wav', {
    soundEnabled: !muted,
    volume: 0.65,
  });

  const plannedSec = minutes * 60;

  const { totalSeconds, isRunning, start, pause, resume, restart } = useTimer({
    expiryTimestamp: expiryAfter(plannedSec),
    autoStart: false,
    onExpire: () => {
      setExpired(true);
      if (!muted) {
        playAlarm();
      }
      toast.success(t('focus.timerFinishedToast'));
    },
  });

  useWakeLock(isRunning);

  useEffect(() => {
    if (!user?.uid || !taskId || cachedTitle || !readFirebaseConfig().apiKey) {
      return;
    }

    let active = true;
    const { db } = getFirebaseServices();
    void getDoc(taskDocRef(db, user.uid, taskId))
      .then((snap) => {
        if (!active || !snap.exists()) return;
        const parsed = parseTaskDoc(snap.id, snap.data());
        if (parsed) setFetchedTitle({ taskId, title: parsed.title });
      })
      .catch(() => {
        // Fallback heading shown when task lookup fails or is offline.
      });

    return () => {
      active = false;
    };
  }, [user?.uid, taskId, cachedTitle]);

  function selectDuration(nextMinutes: number) {
    setMinutes(nextMinutes);
    setHasStarted(false);
    setExpired(false);
    startedAtRef.current = null;
    recordedRef.current = false;
    restart(expiryAfter(nextMinutes * 60), false);
  }

  function handlePrimaryToggle() {
    if (!hasStarted) {
      startedAtRef.current = new Date();
      setHasStarted(true);
      setExpired(false);
      recordedRef.current = false;
      restart(expiryAfter(plannedSec), true);
      start();
      return;
    }

    if (isRunning) {
      pause();
    } else if (expired) {
      startedAtRef.current = new Date();
      setExpired(false);
      recordedRef.current = false;
      restart(expiryAfter(plannedSec), true);
    } else {
      resume();
    }
  }

  function handleReset() {
    setHasStarted(false);
    setExpired(false);
    startedAtRef.current = null;
    recordedRef.current = false;
    restart(expiryAfter(plannedSec), false);
  }

  function saveSession(finished: boolean) {
    if (!user?.uid || !taskId || recordedRef.current || !startedAtRef.current) {
      return;
    }
    const elapsed = expired ? plannedSec : Math.max(0, plannedSec - totalSeconds);
    if (!finished && elapsed === 0) {
      return;
    }
    recordedRef.current = true;
    recordFocusSession(
      {
        uid: user.uid,
        taskId,
        startedAt: startedAtRef.current,
        plannedSec,
        actualSec: elapsed,
        finished,
      },
      () => toast.error(t('focus.saveError')),
    );
  }

  function handleDone() {
    pause();
    if (!startedAtRef.current) {
      startedAtRef.current = new Date();
    }
    saveSession(true);
    if (taskId) {
      completeTask.mutate({ taskId, completed: true });
    }
    toast.success(t('focus.completedToast'));
    navigate('/', { replace: true });
  }

  function toggleMute() {
    setMuted((prev) => {
      const next = !prev;
      writeSoundMuted(next);
      return next;
    });
  }

  return (
    <section className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-6 py-4">
      <div className="flex w-full items-center justify-between gap-2">
        <Button asChild variant="ghost" size="sm" onClick={() => saveSession(false)}>
          <Link to="/">
            <ArrowLeft aria-hidden="true" className="size-4" />
            {t('focus.backToMatrix')}
          </Link>
        </Button>

        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          onClick={toggleMute}
          aria-label={muted ? t('matrix.unmuteSounds') : t('matrix.muteSounds')}
          aria-pressed={muted}
        >
          {muted ? (
            <VolumeX aria-hidden="true" className="size-4" />
          ) : (
            <Volume2 aria-hidden="true" className="size-4" />
          )}
        </Button>
      </div>

      <Card className="w-full">
        <CardContent className="flex flex-col items-center gap-8 py-8">
          <div className="space-y-1 text-center">
            <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
              {t('focus.title')}
            </p>
            <h1 className="text-xl font-semibold tracking-tight break-words">
              {taskTitle || t('focus.untitledTask')}
            </h1>
          </div>

          <div
            role="timer"
            aria-live="off"
            aria-label={formatCountdown(hasStarted ? totalSeconds : plannedSec)}
            className="text-primary font-mono text-6xl font-semibold tracking-tight tabular-nums sm:text-7xl"
          >
            {formatCountdown(hasStarted ? totalSeconds : plannedSec)}
          </div>

          <div className="w-full max-w-sm space-y-4">
            <div
              role="group"
              aria-label={t('focus.presetsLabel')}
              className="flex flex-wrap justify-center gap-2"
            >
              {FOCUS_PRESET_MINUTES.map((preset) => (
                <Button
                  key={preset}
                  type="button"
                  size="sm"
                  variant={minutes === preset ? 'default' : 'outline'}
                  disabled={isRunning}
                  onClick={() => selectDuration(preset)}
                >
                  {t('focus.presetMinutes', { minutes: preset })}
                </Button>
              ))}
            </div>

            <div className="space-y-2">
              <p className="text-muted-foreground text-center text-xs">
                {t('focus.durationLabel', { minutes })}
              </p>
              <Slider
                value={[minutes]}
                min={1}
                max={90}
                step={1}
                disabled={isRunning}
                aria-label={t('focus.sliderLabel')}
                onValueChange={([val]) => {
                  if (typeof val === 'number') {
                    selectDuration(val);
                  }
                }}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button type="button" size="lg" onClick={handlePrimaryToggle}>
              {isRunning ? (
                <>
                  <Pause aria-hidden="true" className="size-4" />
                  {t('focus.pause')}
                </>
              ) : (
                <>
                  <Play aria-hidden="true" className="size-4" />
                  {!hasStarted || expired ? t('focus.start') : t('focus.resume')}
                </>
              )}
            </Button>

            <Button type="button" size="lg" variant="outline" onClick={handleReset}>
              <RotateCcw aria-hidden="true" className="size-4" />
              {t('focus.reset')}
            </Button>

            <Button type="button" size="lg" variant="secondary" onClick={handleDone}>
              <Check aria-hidden="true" className="size-4" />
              {t('focus.done')}
            </Button>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}

export default FocusPage;
