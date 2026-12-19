import { QueryClientProvider } from '@tanstack/react-query';
import { doc, onSnapshot } from 'firebase/firestore';
import { useEffect, type ReactNode } from 'react';
import { useTheme, type Theme } from '@/components/theme-context';
import { ThemeProvider } from '@/components/theme-provider';
import { Toaster } from '@/components/ui/sonner';
import { useAuth } from '@/features/auth/auth-context';
import { AuthProvider } from '@/features/auth/auth-provider';
import { getFirebaseServices } from '@/lib/firebase';
import { queryClient } from '@/lib/query-client';

function ThemeSync() {
  const { user } = useAuth();
  const { setTheme } = useTheme();

  useEffect(() => {
    if (!user) return;
    const { db } = getFirebaseServices();
    return onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => {
        const theme = snap.data()?.settings?.theme as unknown;
        if (theme === 'light' || theme === 'dark' || theme === 'system') {
          setTheme(theme as Theme);
        }
      },
      () => {},
    );
  }, [user, setTheme]);

  return null;
}

interface ProvidersProps {
  children: ReactNode;
}

export function Providers({ children }: ProvidersProps) {
  return (
    <ThemeProvider defaultTheme="system" storageKey="waymark.theme">
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <ThemeSync />
          {children}
          <Toaster />
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
