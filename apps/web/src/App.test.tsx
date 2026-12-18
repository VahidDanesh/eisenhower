import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('App', () => {
  it('renders the scaffold heading and shadcn button', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: /matrix workspace/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /get started/i })).toBeInTheDocument();
  });
});
