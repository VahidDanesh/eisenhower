import { describe, expect, it } from 'vitest';
import { buildDelegationLinks, delegateSchema } from './delegate';

describe('delegation helpers', () => {
  it('validates recipient email and message', () => {
    expect(
      delegateSchema.safeParse({ email: 'bob@example.com', message: 'Please handle' }).success,
    ).toBe(true);
    expect(delegateSchema.safeParse({ email: 'bad', message: 'Hi' }).success).toBe(false);
    expect(delegateSchema.safeParse({ email: 'bob@example.com', message: '  ' }).success).toBe(
      false,
    );
  });

  it('builds mailto and Gmail compose URLs with encoded fields', () => {
    const links = buildDelegationLinks('bob@example.com', 'Review deck', 'Can you review?');
    expect(links.mailtoUrl).toContain('mailto:bob%40example.com?');
    expect(links.mailtoUrl).toContain('subject=Review%20deck');
    expect(links.mailtoUrl).toContain('body=Can%20you%20review%3F');
    expect(links.gmailUrl).toContain('https://mail.google.com/mail/?');
    expect(links.gmailUrl).toContain('to=bob%40example.com');
    expect(links.gmailUrl).toContain('su=Review+deck');
  });
});
