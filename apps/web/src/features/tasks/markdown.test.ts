import { describe, expect, it } from 'vitest';
import { renderSafeMarkdown } from './markdown';

describe('renderSafeMarkdown', () => {
  it('renders basic markdown formatting', () => {
    const html = renderSafeMarkdown('**Bold** and `code`');
    expect(html).toContain('<strong>Bold</strong>');
    expect(html).toContain('<code>code</code>');
  });

  it('strips scripts and dangerous inline handlers', () => {
    const html = renderSafeMarkdown(
      '<script>alert(1)</script>\n\n<img src="x" onerror="alert(2)">\n\n[click](javascript:alert(3))',
    );
    expect(html).not.toContain('<script');
    expect(html).not.toContain('onerror');
    expect(html).not.toContain('href=');
    expect(html).not.toContain('javascript:');
  });
});
