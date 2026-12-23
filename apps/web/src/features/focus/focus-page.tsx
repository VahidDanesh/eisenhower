import { FOCUS_PRESET_MINUTES, formatCountdown, type Task } from '@app/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getDoc } from 'firebase/firestore';
import { ArrowLeft, Check, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { useStopwatch, useTimer } from 'react-timer-hook';
import { toast } from 'sonner';
import useSound from 'use-sound';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Slider } from '@/components/ui/slider';
import { useAuth } from '@/features/auth/auth-context';
import { parseTaskDoc, taskDocRef, tasksQueryKey } from '@/features/tasks/tasks-query';
import { useTaskMutations } from '@/features/tasks/use-task-mutations';
import { getFirebaseServices, readFirebaseConfig } from '@/lib/firebase';
import { toggleSoundMuted, useSoundMuted } from '@/lib/sound';
import { recordFocusSession } from './record-focus';
import { useWakeLock } from './use-wake-lock';

type FocusMode = 'countdown' | 'countup';

function expiryAfter(seconds: number): Date {
  const time = new Date();
  time.setSeconds(time.getSeconds() + seconds);
  return time;
}

export function FocusPage() {
  const { t } = useTranslation();
  const { taskId = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const backTo = (location.state as { from?: string } | null)?.from ?? '/now';
  const backLabelKey = backTo === '/' ? 'focus.backToMatrix' : 'focus.backToNow';
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { completeTask } = useTaskMutations();
  const muted = useSoundMuted();

  const [mode, setMode] = useState<FocusMode>('countdown');
  const [minutes, setMinutes] = useState(25);
  const [hasStarted, setHasStarted] = useState(false);
  const [expired, setExpired] = useState(false);
  const startedAtRef = useRef<Date | null>(null);
  const recordedRef = useRef(false);

  const cachedTitle = user?.uid
    ? (queryClient.getQueryData<Task[]>(tasksQueryKey(user.uid))?.find((item) => item.id === taskId)
        ?.title ?? '')
    : '';
  const titleQuery = useQuery<string>({
    queryKey: ['taskTitle', user?.uid ?? '', taskId],
    enabled: Boolean(user?.uid && taskId && !cachedTitle && readFirebaseConfig().apiKey),
    staleTime: Infinity,
    queryFn: async () => {
      const snap = await getDoc(taskDocRef(getFirebaseServices().db, user!.uid, taskId));
      return snap.exists() ? (parseTaskDoc(snap.id, snap.data())?.title ?? '') : '';
    },
  });
  const taskTitle = cachedTitle || (titleQuery.data ?? '');
  const plannedSec = minutes * 60;

  const [playAlarm] = useSound('/sounds/alarm.wav', { soundEnabled: !muted, volume: 0.35 });
  const countdown = useTimer({
    expiryTimestamp: expiryAfter(plannedSec),
    autoStart: false,
    onExpire: () => {
      setExpired(true);
      saveSession(true, plannedSec);
      playAlarm();
      toast.success(t('focus.timerFinishedToast'));
    },
  });
  const stopwatch = useStopwatch({ autoStart: false });

  const isRunning = mode === 'countdown' ? countdown.isRunning : stopwatch.isRunning;
  const displaySeconds =
    mode === 'countdown'
      ? hasStarted
        ? countdown.totalSeconds
        : plannedSec
      : stopwatch.totalSeconds;

  useWakeLock(isRunning);

  function resetClock(nextMinutes = minutes, nextMode = mode) {
    saveSession(false);
    setHasStarted(false);
    setExpired(false);
    startedAtRef.current = null;
    recordedRef.current = false;
    countdown.restart(expiryAfter(nextMinutes * 60), false);
    if (nextMode === 'countup' || mode === 'countup') stopwatch.reset(undefined, false);
  }

  function switchMode(nextMode: FocusMode) {
    if (nextMode === mode) return;
    setMode(nextMode);
    resetClock(minutes, nextMode);
  }

  function handlePrimaryToggle() {
    if (isRunning) {
      if (mode === 'countup') stopwatch.pause();
      else countdown.pause();
      return;
    }
    if (!hasStarted || expired) {
      startedAtRef.current = new Date();
      setHasStarted(true);
      setExpired(false);
      recordedRef.current = false;
      if (mode === 'countup') stopwatch.start();
      else countdown.restart(expiryAfter(plannedSec), true);
      return;
    }
    if (mode === 'countup') stopwatch.start();
    else countdown.resume();
  }

  function currentSeconds() {
    return mode === 'countup'
      ? stopwatch.totalSeconds
      : Math.max(0, plannedSec - countdown.totalSeconds);
  }

  function saveSession(finished: boolean, actual = currentSeconds()) {
    if (!user?.uid || !taskId || recordedRef.current || !startedAtRef.current) return;
    if (!finished && actual === 0) return;
    recordedRef.current = true;
    recordFocusSession(
      {
        uid: user.uid,
        taskId,
        startedAt: startedAtRef.current,
        plannedSec: mode === 'countup' ? Math.max(1, actual) : plannedSec,
        actualSec: actual,
        finished,
      },
      () => toast.error(t('focus.saveError')),
    );
  }

  // Leaving through the header or the browser's back button also saves the time.
  const saveOnLeave = useEffectEvent(() => saveSession(false));
  useEffect(() => () => saveOnLeave(), []);

  function handleDone() {
    countdown.pause();
    stopwatch.pause();
    startedAtRef.current ??= new Date();
    saveSession(true);
    if (taskId) completeTask.mutate({ taskId, completed: true });
    toast.success(t('focus.completedToast'));
    navigate(backTo, { replace: true });
  }

  return (
    <section className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-6 py-4">
      <div className="flex w-full items-center justify-between gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link to={backTo}>
            <ArrowLeft aria-hidden="true" className="size-4" />
            {t(backLabelKey)}
          </Link>
        </Button>

        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          onClick={toggleSoundMuted}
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
        <CardContent className="flex flex-col items-center gap-7 py-8">
          <div className="space-y-1 text-center">
            <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
              {t('focus.title')}
            </p>
            <h1 className="text-xl font-semibold tracking-tight break-words">
              {taskTitle || t('focus.untitledTask')}
            </h1>
          </div>

          <div
            role="group"
            aria-label={t('focus.modeLabel')}
            className="bg-muted inline-flex rounded-lg p-1"
          >
            {(['countdown', 'countup'] as const).map((item) => (
              <Button
                key={item}
                type="button"
                size="sm"
                variant={mode === item ? 'default' : 'ghost'}
                onClick={() => switchMode(item)}
              >
                {t(item === 'countdown' ? 'focus.modeCountdown' : 'focus.modeCountUp')}
              </Button>
            ))}
          </div>

          {mode === 'countdown' ? (
            <div
              className="flex size-56 items-center justify-center rounded-full p-2.5 sm:size-64"
              style={{
                background: `conic-gradient(var(--primary) ${(plannedSec > 0 ? Math.max(0, Math.min(1, displaySeconds / plannedSec)) : 0) * 100}%, var(--muted) 0)`,
              }}
            >
              <div
                role="timer"
                aria-live="off"
                aria-label={formatCountdown(displaySeconds)}
                className="bg-card text-primary flex size-full items-center justify-center rounded-full font-mono text-5xl font-semibold tracking-tight tabular-nums sm:text-6xl"
              >
                {formatCountdown(displaySeconds)}
              </div>
            </div>
          ) : (
            <div
              role="timer"
              aria-live="off"
              aria-label={formatCountdown(displaySeconds)}
              className="text-primary font-mono text-6xl font-semibold tracking-tight tabular-nums sm:text-7xl"
            >
              {formatCountdown(displaySeconds)}
            </div>
          )}

          {mode === 'countdown' ? (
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
                    onClick={() => {
                      setMinutes(preset);
                      resetClock(preset);
                    }}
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
                      setMinutes(val);
                      resetClock(val);
                    }
                  }}
                />
              </div>
            </div>
          ) : null}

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
            <Button type="button" size="lg" variant="outline" onClick={() => resetClock()}>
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
