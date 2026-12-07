import Link from '@tiptap/extension-link';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { FormEvent, KeyboardEvent, useEffect, useId, useRef, useState } from 'react';

import { sanitizeLinkHref, sanitizeRichTextHtml } from '../utils/richText';

type RichTextEditorProps = {
  label: string;
  hint?: string;
  value: string;
  readOnly?: boolean;
  testId?: string;
  onChange: (nextHtml: string) => void;
};

// Reusable TipTap Standard WYSIWYG editor (Bold, Italic, H2/H3, Lists, Link, Undo/Redo) (spec 23)
export function RichTextEditor({
  label,
  hint,
  value,
  readOnly = false,
  testId,
  onChange,
}: RichTextEditorProps) {
  const labelId = useId();
  const linkInputId = useId();
  const linkButtonRef = useRef<HTMLButtonElement | null>(null);
  const linkInputRef = useRef<HTMLInputElement | null>(null);

  const [showLinkBar, setShowLinkBar] = useState(false);
  const [linkUrl, setLinkUrl] = useState('https://');
  const [linkError, setLinkError] = useState<string | null>(null);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: false,
        code: false,
        codeBlock: false,
        blockquote: false,
        horizontalRule: false,
      }),
      Link.configure({
        openOnClick: false,
        autolink: true,
        HTMLAttributes: {
          rel: 'noopener noreferrer',
          target: '_blank',
        },
      }),
    ],
    content: value,
    editable: !readOnly,
    editorProps: {
      attributes: {
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-labelledby': labelId,
        ...(testId ? { 'data-testid': `${testId}-textbox` } : {}),
      },
    },
    onUpdate: ({ editor: activeEditor }) => {
      onChange(sanitizeRichTextHtml(activeEditor.getHTML()));
    },
  });

  // Sync readOnly state onto TipTap without recreating the editor instance
  useEffect(() => {
    if (!editor) {
      return;
    }
    editor.setEditable(!readOnly);
    if (readOnly) {
      setShowLinkBar(false);
    }
  }, [editor, readOnly]);

  // Sync external value changes (e.g., draft recovery or switching tabs/choices) cleanly
  useEffect(() => {
    if (!editor) {
      return;
    }
    const currentSanitized = sanitizeRichTextHtml(editor.getHTML());
    const incomingSanitized = sanitizeRichTextHtml(value);
    if (currentSanitized !== incomingSanitized) {
      editor.commands.setContent(incomingSanitized, { emitUpdate: false });
    }
  }, [editor, value]);

  // Open the accessible inline link bar prefilled with the current selection's href
  function handleOpenLinkBar() {
    if (!editor || readOnly) {
      return;
    }
    const existingHref = (editor.getAttributes('link').href as string | undefined) ?? '';
    setLinkUrl(existingHref || 'https://');
    setLinkError(null);
    setShowLinkBar(true);
    setTimeout(() => linkInputRef.current?.focus(), 0);
  }

  // Close the inline link bar and restore focus safely to the Link toolbar button
  function handleCloseLinkBar() {
    setShowLinkBar(false);
    setLinkError(null);
    linkButtonRef.current?.focus();
  }

  // Validate and apply an http(s) link onto the active TipTap selection (spec 23)
  function handleApplyLink(event: FormEvent) {
    event.preventDefault();
    if (!editor || readOnly) {
      return;
    }
    const safeHref = sanitizeLinkHref(linkUrl);
    if (!safeHref) {
      setLinkError('Vul een geldige link in die begint met https:// of http://.');
      return;
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: safeHref }).run();
    setShowLinkBar(false);
    setLinkError(null);
  }

  // Remove the active link mark and return focus cleanly
  function handleRemoveLink() {
    if (!editor || readOnly) {
      return;
    }
    editor.chain().focus().extendMarkRange('link').unsetLink().run();
    setShowLinkBar(false);
    setLinkError(null);
  }

  // Allow Escape inside the inline link bar to close without closing parent modals
  function handleLinkKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      handleCloseLinkBar();
    }
  }

  const isDisabled = readOnly || !editor;

  return (
    <div className="cms-step-field" data-testid={testId}>
      <span id={labelId} className="cms-step-label">
        {label}
      </span>
      {hint ? <p className="cms-step-hint">{hint}</p> : null}

      <div
        className={`cms-richtext-shell ${readOnly ? 'cms-richtext-shell--readonly' : ''}`.trim()}
      >
        <div
          className="cms-richtext-toolbar"
          role="toolbar"
          aria-label={`Opmaakwerkbalk voor ${label}`}
        >
          <button
            type="button"
            disabled={isDisabled}
            aria-label="Vet"
            aria-pressed={editor?.isActive('bold') ?? false}
            title="Vet"
            className={`cms-richtext-btn ${editor?.isActive('bold') ? 'cms-richtext-btn--active' : ''}`.trim()}
            onClick={() => editor?.chain().focus().toggleBold().run()}
          >
            <strong>B</strong>
          </button>
          <button
            type="button"
            disabled={isDisabled}
            aria-label="Cursief"
            aria-pressed={editor?.isActive('italic') ?? false}
            title="Cursief"
            className={`cms-richtext-btn ${editor?.isActive('italic') ? 'cms-richtext-btn--active' : ''}`.trim()}
            onClick={() => editor?.chain().focus().toggleItalic().run()}
          >
            <em>I</em>
          </button>

          <span className="cms-richtext-sep" aria-hidden="true" />

          <button
            type="button"
            disabled={isDisabled}
            aria-label="Kop 2"
            aria-pressed={editor?.isActive('heading', { level: 2 }) ?? false}
            title="Kop 2"
            className={`cms-richtext-btn ${editor?.isActive('heading', { level: 2 }) ? 'cms-richtext-btn--active' : ''}`.trim()}
            onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
          >
            H2
          </button>
          <button
            type="button"
            disabled={isDisabled}
            aria-label="Kop 3"
            aria-pressed={editor?.isActive('heading', { level: 3 }) ?? false}
            title="Kop 3"
            className={`cms-richtext-btn ${editor?.isActive('heading', { level: 3 }) ? 'cms-richtext-btn--active' : ''}`.trim()}
            onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
          >
            H3
          </button>

          <span className="cms-richtext-sep" aria-hidden="true" />

          <button
            type="button"
            disabled={isDisabled}
            aria-label="Opsomming"
            aria-pressed={editor?.isActive('bulletList') ?? false}
            title="Opsomming"
            className={`cms-richtext-btn ${editor?.isActive('bulletList') ? 'cms-richtext-btn--active' : ''}`.trim()}
            onClick={() => editor?.chain().focus().toggleBulletList().run()}
          >
            &bull; Lijst
          </button>
          <button
            type="button"
            disabled={isDisabled}
            aria-label="Genummerde lijst"
            aria-pressed={editor?.isActive('orderedList') ?? false}
            title="Genummerde lijst"
            className={`cms-richtext-btn ${editor?.isActive('orderedList') ? 'cms-richtext-btn--active' : ''}`.trim()}
            onClick={() => editor?.chain().focus().toggleOrderedList().run()}
          >
            1. Lijst
          </button>
          <button
            ref={linkButtonRef}
            type="button"
            disabled={isDisabled}
            aria-label="Link"
            aria-pressed={editor?.isActive('link') ?? false}
            aria-expanded={showLinkBar}
            title="Link"
            className={`cms-richtext-btn ${editor?.isActive('link') || showLinkBar ? 'cms-richtext-btn--active' : ''}`.trim()}
            onClick={showLinkBar ? handleCloseLinkBar : handleOpenLinkBar}
          >
            Link
          </button>

          <span className="cms-richtext-sep" aria-hidden="true" />

          <button
            type="button"
            disabled={isDisabled || !editor.can().undo()}
            aria-label="Ongedaan maken"
            title="Ongedaan maken"
            className="cms-richtext-btn"
            onClick={() => editor?.chain().focus().undo().run()}
          >
            &#8630;
          </button>
          <button
            type="button"
            disabled={isDisabled || !editor.can().redo()}
            aria-label="Opnieuw"
            title="Opnieuw"
            className="cms-richtext-btn"
            onClick={() => editor?.chain().focus().redo().run()}
          >
            &#8631;
          </button>
        </div>

        {showLinkBar && !readOnly ? (
          <form
            className="cms-richtext-link-bar"
            data-testid={testId ? `${testId}-link-bar` : 'richtext-link-bar'}
            onSubmit={handleApplyLink}
            noValidate
          >
            <label htmlFor={linkInputId} className="cms-step-label">
              URL
            </label>
            <input
              ref={linkInputRef}
              id={linkInputId}
              type="url"
              value={linkUrl}
              onChange={(event) => {
                setLinkUrl(event.target.value);
                if (linkError) {
                  setLinkError(null);
                }
              }}
              onKeyDown={handleLinkKeyDown}
              placeholder="https://umcg.nl"
              className="cms-step-input cms-richtext-link-input"
            />
            <button type="submit" className="cms-editor-btn cms-editor-btn--sm cms-editor-btn--primary">
              Toepassen
            </button>
            {editor?.isActive('link') ? (
              <button
                type="button"
                className="cms-editor-btn cms-editor-btn--sm cms-editor-btn--danger"
                onClick={handleRemoveLink}
              >
                Link verwijderen
              </button>
            ) : null}
            <button
              type="button"
              className="cms-editor-btn cms-editor-btn--sm cms-editor-btn--outline"
              onClick={handleCloseLinkBar}
            >
              Annuleren
            </button>
            {linkError ? (
              <div role="alert" className="alert-error" style={{ width: '100%' }}>
                {linkError}
              </div>
            ) : null}
          </form>
        ) : null}

        <EditorContent editor={editor} className="cms-richtext-editor" />
      </div>
    </div>
  );
}
