import DOMPurify from 'dompurify';
import { marked } from 'marked';

/** Converts markdown to sanitized HTML suitable for dangerouslySetInnerHTML. */
export function renderSafeMarkdown(markdown: string): string {
  const html = marked.parse(markdown, { async: false, breaks: true, gfm: true });
  return DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
  });
}
