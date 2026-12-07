import { normalizeInitialHtml } from '../utils/richText';

type RichTextContentProps = {
  html: string;
  className?: string;
  testId?: string;
};

// Render sanitized WYSIWYG HTML (or legacy plain text) safely without displaying raw <p> tags
export function RichTextContent({ html, className, testId }: RichTextContentProps) {
  const safeHtml = normalizeInitialHtml(html);
  return (
    <div
      data-testid={testId}
      className={`rich-text-content ${className ?? ''}`.trim()}
      dangerouslySetInnerHTML={{ __html: safeHtml }}
    />
  );
}
