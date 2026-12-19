import type { PlanId } from '@app/shared';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import '@/i18n';
import { Gate } from './gate';

let mockPlan: PlanId = 'free';

vi.mock('./use-entitlements', async () => {
  const { hasFeature } = await import('@app/shared');
  return {
    useEntitlements: () => ({ plan: mockPlan, isLoading: false }),
    useEntitlement: (feature: Parameters<typeof hasFeature>[1]) => hasFeature(mockPlan, feature),
  };
});

describe('Gate', () => {
  it('shows UpgradeTeaser and dialog when plan lacks feature', () => {
    mockPlan = 'free';
    render(
      <Gate feature="darkMode">
        <span>Secret control</span>
      </Gate>,
    );
    expect(screen.queryByText('Secret control')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /upgrade/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('renders children when plan includes feature', () => {
    mockPlan = 'general';
    render(
      <Gate feature="darkMode">
        <span>Secret control</span>
      </Gate>,
    );
    expect(screen.getByText('Secret control')).toBeInTheDocument();
  });
});
