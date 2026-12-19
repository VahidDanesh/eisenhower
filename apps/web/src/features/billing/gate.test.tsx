import type { PlanId } from '@app/shared';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import '@/i18n';
import { Gate } from './gate';

let mockPlan: PlanId = 'free';

vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({ user: { uid: 'u1', isAnonymous: false, emailVerified: true } }),
}));

vi.mock('./use-entitlements', async () => {
  const { hasFeature } = await import('@app/shared');
  return {
    useEntitlements: () => ({ plan: mockPlan, isLoading: false }),
    useEntitlement: (feature: Parameters<typeof hasFeature>[1]) => hasFeature(mockPlan, feature),
    canSwitchPlan: (user: { isAnonymous?: boolean; emailVerified?: boolean } | null) =>
      Boolean(user && !user.isAnonymous && user.emailVerified),
    switchUserPlan: vi.fn().mockResolvedValue(undefined),
  };
});

describe('Gate', () => {
  it('shows UpgradeTeaser and dialog when plan lacks feature', () => {
    mockPlan = 'free';
    render(
      <MemoryRouter>
        <Gate feature="darkMode">
          <span>Secret control</span>
        </Gate>
      </MemoryRouter>,
    );
    expect(screen.queryByText('Secret control')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /upgrade/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('renders children when plan includes feature', () => {
    mockPlan = 'general';
    render(
      <MemoryRouter>
        <Gate feature="darkMode">
          <span>Secret control</span>
        </Gate>
      </MemoryRouter>,
    );
    expect(screen.getByText('Secret control')).toBeInTheDocument();
  });
});
