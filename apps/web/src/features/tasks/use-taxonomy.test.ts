import type { TaskLabel } from '@app/shared';
import { renderHook } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { useLabels } from './use-taxonomy';

const { setDoc } = vi.hoisted(() => ({ setDoc: vi.fn(() => Promise.resolve()) }));
let labels: TaskLabel[] = [];
let canUseLabels = true;

vi.mock('firebase/firestore', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  collection: vi.fn(),
  doc: (_collection: unknown, id = 'random') => ({ id }),
  setDoc,
}));
vi.mock('@/lib/firebase', () => ({ getFirebaseServices: () => ({ db: {} }) }));
vi.mock('@/lib/firestore-query', () => ({ useFirestoreCollection: () => ({ items: labels }) }));
vi.mock('@/features/auth/auth-context', () => ({ useAuth: () => ({ user: { uid: 'u1' } }) }));
vi.mock('@/features/billing/use-entitlements', () => ({ useEntitlement: () => canUseLabels }));

const currentLabels = () => renderHook(useLabels).result.current;

beforeEach(() => {
  labels = [];
  canUseLabels = true;
  setDoc.mockClear();
});

it('reuses an existing label in any letter case', () => {
  labels = [{ id: 'abc', name: 'WORK', color: '#2b70b8' }];
  expect(currentLabels().labelIdsForTags(['work'])).toEqual(['abc']);
  expect(currentLabels().addLabel(' Work ', '#2b70b8')).toBe('abc');
  expect(setDoc).not.toHaveBeenCalled();
});

it('creates a missing label under one id, however it is typed', () => {
  expect(currentLabels().labelIdsForTags(['work'])).toEqual(['work']);
  expect(currentLabels().addLabel('Work', '#2b70b8')).toBe('work');
  expect(setDoc).toHaveBeenCalledWith({ id: 'work' }, expect.objectContaining({ name: 'Work' }));
});

it('does not overwrite a label that was renamed', () => {
  labels = [{ id: 'work', name: 'Job', color: '#2b70b8' }];
  expect(currentLabels().labelIdsForTags(['work'])).toEqual(['random']);
});

it('creates nothing when the plan has no labels', () => {
  canUseLabels = false;
  expect(currentLabels().labelIdsForTags(['work'])).toEqual(['work']);
  expect(setDoc).not.toHaveBeenCalled();
});
