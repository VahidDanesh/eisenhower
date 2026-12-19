import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { User } from 'firebase/auth';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import '@/i18n';
import { AccountMenu } from './account-menu';
import { AuthContext, type AuthContextValue } from './auth-context';
import { getAuthErrorKey, isCredentialAlreadyInUse } from './auth-error';
import { resetPasswordSchema, signInSchema, signUpSchema } from './auth-schemas';
import { SignInPage } from './sign-in-page';
import { SignUpPage } from './sign-up-page';

function makeAuth(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    user: null,
    loading: false,
    signInWithEmail: vi.fn(),
    signUpWithEmail: vi.fn(),
    signInWithGoogle: vi.fn(),
    upgradeGuestWithGoogle: vi.fn(),
    continueAsGuest: vi.fn(),
    sendVerificationEmail: vi.fn(),
    refreshUser: vi.fn(),
    resetPassword: vi.fn(),
    signOut: vi.fn(),
    ...overrides,
  };
}

describe('auth schemas', () => {
  it('validates sign-in input', () => {
    expect(signInSchema.safeParse({ email: 'a@b.co', password: 'secret' }).success).toBe(true);
    expect(signInSchema.safeParse({ email: 'bad', password: '' }).success).toBe(false);
  });

  it('validates sign-up password length and confirmation match', () => {
    expect(
      signUpSchema.safeParse({
        email: 'a@b.co',
        password: 'password1',
        confirmPassword: 'password1',
      }).success,
    ).toBe(true);

    const mismatch = signUpSchema.safeParse({
      email: 'a@b.co',
      password: 'password1',
      confirmPassword: 'password2',
    });
    expect(mismatch.success).toBe(false);
  });

  it('validates reset password email', () => {
    expect(resetPasswordSchema.safeParse({ email: 'user@example.com' }).success).toBe(true);
    expect(resetPasswordSchema.safeParse({ email: 'nope' }).success).toBe(false);
  });
});

describe('getAuthErrorKey', () => {
  it('maps known Firebase Auth error codes to i18n keys', () => {
    expect(getAuthErrorKey({ code: 'auth/invalid-credential' })).toBe(
      'auth.errors.invalidCredential',
    );
    expect(getAuthErrorKey({ code: 'auth/email-already-in-use' })).toBe('auth.errors.emailInUse');
    expect(getAuthErrorKey({ code: 'auth/popup-blocked' })).toBe('auth.errors.popupBlocked');
    expect(getAuthErrorKey({ code: 'auth/unknown-code' })).toBe('auth.errors.generic');
    expect(getAuthErrorKey(new Error('auth/not-configured'))).toBe('auth.errors.notConfigured');
    expect(isCredentialAlreadyInUse({ code: 'auth/credential-already-in-use' })).toBe(true);
    expect(isCredentialAlreadyInUse({ code: 'auth/popup-blocked' })).toBe(false);
  });
});

describe('auth pages', () => {
  it('shows validation errors on empty sign-in submit', async () => {
    render(
      <MemoryRouter>
        <AuthContext.Provider value={makeAuth()}>
          <SignInPage />
        </AuthContext.Provider>
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: /^sign in$/i }));
    expect(await screen.findByText(/enter a valid email address/i)).toBeInTheDocument();
    expect(screen.getByText(/enter your password/i)).toBeInTheDocument();
  });

  it('shows a guest warning on sign-in with link to upgrade', () => {
    const guest = { uid: 'g-1', email: null, emailVerified: false, isAnonymous: true } as User;
    render(
      <MemoryRouter>
        <AuthContext.Provider value={makeAuth({ user: guest })}>
          <SignInPage />
        </AuthContext.Provider>
      </MemoryRouter>,
    );

    expect(screen.getByText(/will not carry over your guest tasks/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /upgrade your guest account/i })).toHaveAttribute(
      'href',
      '/sign-up',
    );
  });

  it('upgrades a guest account with Google instead of signing in fresh', async () => {
    const upgradeGuestWithGoogle = vi.fn().mockResolvedValue({ uid: 'g-1', isAnonymous: false });
    const guest = { uid: 'g-1', email: null, emailVerified: false, isAnonymous: true } as User;

    render(
      <MemoryRouter>
        <AuthContext.Provider value={makeAuth({ user: guest, upgradeGuestWithGoogle })}>
          <SignUpPage />
        </AuthContext.Provider>
      </MemoryRouter>,
    );

    expect(screen.getByText(/save your guest workspace/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /upgrade with google/i }));
    await waitFor(() => {
      expect(upgradeGuestWithGoogle).toHaveBeenCalledTimes(1);
    });
  });

  it('warns and offers explicit sign-in when Google upgrade hits credential-already-in-use', async () => {
    const upgradeGuestWithGoogle = vi
      .fn()
      .mockRejectedValue({ code: 'auth/credential-already-in-use' });
    const signInWithGoogle = vi.fn().mockResolvedValue({ uid: 'u-2', isAnonymous: false });
    const guest = { uid: 'g-1', email: null, emailVerified: false, isAnonymous: true } as User;

    render(
      <MemoryRouter>
        <AuthContext.Provider
          value={makeAuth({ user: guest, upgradeGuestWithGoogle, signInWithGoogle })}
        >
          <SignUpPage />
        </AuthContext.Provider>
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: /upgrade with google/i }));
    expect(await screen.findByText(/this google account already exists/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /sign in to that account/i }));
    await waitFor(() => {
      expect(signInWithGoogle).toHaveBeenCalledTimes(1);
    });
  });
});

describe('AccountMenu guest sign-out warning', () => {
  it('opens an AlertDialog warning for guests and only signs out after confirmation', async () => {
    const signOut = vi.fn().mockResolvedValue(undefined);
    const guest = { uid: 'g-1', email: null, emailVerified: false, isAnonymous: true } as User;

    render(
      <MemoryRouter>
        <AuthContext.Provider value={makeAuth({ user: guest, signOut })}>
          <AccountMenu />
        </AuthContext.Provider>
      </MemoryRouter>,
    );

    const trigger = screen.getByRole('button', { name: /account menu/i });
    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false });
    fireEvent.click(await screen.findByRole('menuitem', { name: /sign out/i }));

    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
    expect(screen.getByText(/permanently deleted unless you upgrade/i)).toBeInTheDocument();
    expect(signOut).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /sign out anyway/i }));
    await waitFor(() => {
      expect(signOut).toHaveBeenCalledTimes(1);
    });
  });

  it('signs out directly without an AlertDialog for full accounts', async () => {
    const signOut = vi.fn().mockResolvedValue(undefined);
    const fullUser = {
      uid: 'u-1',
      email: 'alice@example.com',
      emailVerified: true,
      isAnonymous: false,
    } as User;

    render(
      <MemoryRouter>
        <AuthContext.Provider value={makeAuth({ user: fullUser, signOut })}>
          <AccountMenu />
        </AuthContext.Provider>
      </MemoryRouter>,
    );

    const trigger = screen.getByRole('button', { name: /account menu/i });
    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false });
    fireEvent.click(await screen.findByRole('menuitem', { name: /sign out/i }));

    await waitFor(() => {
      expect(signOut).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });
});
