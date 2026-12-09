const ALLOWED_TAGS = new Set([
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'h2',
  'h3',
  'ul',
  'ol',
  'li',
  'a',
]);

// Validate that a link href uses only safe http: or https: protocols (spec 23)
export function sanitizeLinkHref(rawHref: string | null | undefined): string | null {
  const trimmed = rawHref?.trim() ?? '';
  if (trimmed.length === 0) {
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

// Escape plain text characters before wrapping legacy non-HTML text into <p> tags
function escapePlainText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Recursively walk a parsed DOM node and keep only allowlisted rich-text tags and attributes (spec 23)
function sanitizeNode(node: Node, targetDoc: Document): Node | null {
  if (node.nodeType === Node.TEXT_NODE) {
    return targetDoc.createTextNode(node.textContent ?? '');
  }

  if (node.nodeType !== Node.ELEMENT_NODE) {
    return null;
  }

  const element = node as Element;
  const tagName = element.tagName.toLowerCase();

  // Drop active or non-content tags completely along with their subtree
  if (tagName === 'script' || tagName === 'style' || tagName === 'iframe' || tagName === 'object') {
    return null;
  }

  if (!ALLOWED_TAGS.has(tagName)) {
    const fragment = targetDoc.createDocumentFragment();
    for (const child of Array.from(element.childNodes)) {
      const sanitizedChild = sanitizeNode(child, targetDoc);
      if (sanitizedChild) {
        fragment.appendChild(sanitizedChild);
      }
    }
    return fragment;
  }

  const cleanElement = targetDoc.createElement(tagName);

  if (tagName === 'a') {
    const safeHref = sanitizeLinkHref(element.getAttribute('href'));
    if (safeHref) {
      cleanElement.setAttribute('href', safeHref);
      cleanElement.setAttribute('target', '_blank');
      cleanElement.setAttribute('rel', 'noopener noreferrer');
    } else {
      // Unwrap links with disallowed protocols such as javascript: while keeping visible link text
      const fragment = targetDoc.createDocumentFragment();
      for (const child of Array.from(element.childNodes)) {
        const sanitizedChild = sanitizeNode(child, targetDoc);
        if (sanitizedChild) {
          fragment.appendChild(sanitizedChild);
        }
      }
      return fragment;
    }
  }

  for (const child of Array.from(element.childNodes)) {
    const sanitizedChild = sanitizeNode(child, targetDoc);
    if (sanitizedChild) {
      cleanElement.appendChild(sanitizedChild);
    }
  }

  return cleanElement;
}

// Sanitize rich-text HTML using a strict DOMParser allowlist for Standard TipTap output (spec 23)
export function sanitizeRichTextHtml(rawHtml: string | null | undefined): string {
  const value = rawHtml?.trim() ?? '';
  if (value.length === 0) {
    return '';
  }

  if (typeof DOMParser === 'undefined') {
    return value.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '');
  }

  const parser = new DOMParser();
  const parsed = parser.parseFromString(value, 'text/html');
  const container = parsed.createElement('div');

  for (const child of Array.from(parsed.body.childNodes)) {
    const cleanChild = sanitizeNode(child, parsed);
    if (cleanChild) {
      container.appendChild(cleanChild);
    }
  }

  const sanitized = container.innerHTML.trim();
  return isRichTextEmpty(sanitized) ? '' : sanitized;
}

// Convert legacy plain-text values or HTML strings into clean initial TipTap HTML (spec 23)
export function normalizeInitialHtml(rawValue: string | null | undefined): string {
  const trimmed = rawValue?.trim() ?? '';
  if (trimmed.length === 0) {
    return '';
  }

  const looksLikeHtml = /<\/?[a-z][\s\S]*>/i.test(trimmed);
  if (looksLikeHtml) {
    return sanitizeRichTextHtml(trimmed);
  }

  // Wrap plain-text paragraphs separated by blank lines into clean <p> tags
  const paragraphs = trimmed.split(/\r?\n\r?\n+/).map((block) => {
    const escapedLines = block.split(/\r?\n/).map(escapePlainText).join('<br>');
    return `<p>${escapedLines}</p>`;
  });
  return paragraphs.join('');
}

// Check whether an HTML string has no visible text (drives ingevuld/leeg badges in spec 23)
export function isRichTextEmpty(html: string | null | undefined): boolean {
  if (!html) {
    return true;
  }
  const stripped = html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .trim();
  return stripped.length === 0;
}

// Convert sanitized rich-text HTML into clean single-spacing plain text for list cards and search matching
export function richTextToPlainText(rawValue: string | null | undefined): string {
  const value = rawValue?.trim() ?? '';
  if (value.length === 0) {
    return '';
  }

  if (typeof DOMParser !== 'undefined' && /<\/?[a-z][\s\S]*>/i.test(value)) {
    const parser = new DOMParser();
    const parsed = parser.parseFromString(sanitizeRichTextHtml(value), 'text/html');
    return (parsed.body.textContent ?? '').replace(/\s+/g, ' ').trim();
  }

  return value
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
