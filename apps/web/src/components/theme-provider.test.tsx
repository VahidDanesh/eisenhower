import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from './theme-provider';

describe('ThemeProvider', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove('dark');
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockImplementation((query: string) => ({
        matches: query.includes('dark'),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('forces light mode when dark mode is not allowed, ignoring stored dark and OS dark', () => {
    window.localStorage.setItem('eisenhower.theme', 'dark');
    render(
      <ThemeProvider defaultTheme="system" storageKey="eisenhower.theme" allowed={false}>
        <span>content</span>
      </ThemeProvider>,
    );
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(window.localStorage.getItem('eisenhower.themeAllowed')).toBe('0');
  });

  it('applies dark mode when allowed', () => {
    window.localStorage.setItem('eisenhower.theme', 'dark');
    render(
      <ThemeProvider defaultTheme="system" storageKey="eisenhower.theme" allowed={true}>
        <span>content</span>
      </ThemeProvider>,
    );
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(window.localStorage.getItem('eisenhower.themeAllowed')).toBe('1');
  });
});
