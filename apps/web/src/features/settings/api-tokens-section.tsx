import { Copy, KeyRound, Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/features/auth/auth-context';
import { Gate } from '@/features/billing/gate';
import { useFirestoreCollection } from '@/lib/firestore-query';
import { collection, orderBy, query } from 'firebase/firestore';

interface TokenItem {
  id: string;
  name: string;
  prefix: string;
}

const apiUrl = () => (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';

export function ApiTokensSection() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [name, setName] = useState('');
  const [createdToken, setCreatedToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const { items: tokens } = useFirestoreCollection<TokenItem>(
    ['apiTokens', user?.uid ?? '__signed_out__'],
    (db, uid) => query(collection(db, 'users', uid, 'apiTokenList'), orderBy('createdAt', 'desc')),
    (id, d) => ({ id, name: String(d.name ?? ''), prefix: String(d.prefix ?? '') }),
  );

  const base = apiUrl();

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!user || !name.trim() || !base || busy) return;
    setBusy(true);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch(`${base}/v1/tokens`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim() }),
      });
      if (!res.ok) throw new Error('Request failed');
      const data = (await res.json()) as { token: string };
      setCreatedToken(data.token);
      setName('');
      toast.success(t('apiTokens.createdToast'));
    } catch {
      toast.error(t('apiTokens.error'));
    } finally {
      setBusy(false);
    }
  }

  async function handleRevoke(tokenId: string) {
    if (!user || !base || busy) return;
    setBusy(true);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch(`${base}/v1/tokens/${tokenId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!res.ok) throw new Error('Request failed');
      toast.success(t('apiTokens.revokedToast'));
    } catch {
      toast.error(t('apiTokens.error'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <KeyRound aria-hidden="true" className="size-4" />
          {t('apiTokens.heading')}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <Gate feature="apiAndMcp">
          {!base ? (
            <p className="text-muted-foreground text-xs">{t('apiTokens.unconfigured')}</p>
          ) : (
            <>
              <form onSubmit={(e) => void handleCreate(e)} className="flex gap-2">
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t('apiTokens.namePlaceholder')}
                  maxLength={60}
                  className="h-8 text-xs"
                />
                <Button type="submit" size="sm" disabled={!name.trim() || busy}>
                  <Plus aria-hidden="true" className="size-3.5" />
                  {t('apiTokens.create')}
                </Button>
              </form>
              {createdToken ? (
                <div className="bg-muted space-y-1.5 rounded-md border p-2.5 text-xs">
                  <p className="font-medium">{t('apiTokens.copyOnce')}</p>
                  <div className="flex items-center gap-2">
                    <code className="min-w-0 flex-1 truncate">{createdToken}</code>
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="outline"
                      aria-label={t('apiTokens.copy')}
                      onClick={() => void navigator.clipboard?.writeText(createdToken)}
                    >
                      <Copy aria-hidden="true" className="size-3" />
                    </Button>
                  </div>
                </div>
              ) : null}
              {tokens.length > 0 ? (
                <ul className="divide-border divide-y rounded-md border">
                  {tokens.map((tok) => (
                    <li
                      key={tok.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 text-xs"
                    >
                      <span className="truncate font-medium">{tok.name}</span>
                      <code className="text-muted-foreground ml-auto">{tok.prefix}…</code>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        aria-label={t('apiTokens.revoke', { name: tok.name })}
                        onClick={() => void handleRevoke(tok.id)}
                      >
                        <Trash2 aria-hidden="true" className="size-3" />
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </>
          )}
        </Gate>
      </CardContent>
    </Card>
  );
}
