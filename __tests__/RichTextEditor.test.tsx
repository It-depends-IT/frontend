import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { RichTextEditor } from '../src/components/RichTextEditor';

describe('RichTextEditor (spec 23)', () => {
  it('renders all Standard TipTap toolbar buttons with Dutch labels and handles link validation', async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();

    render(
      <RichTextEditor
        label="Achtergrond"
        value="<p>Mevrouw C. is bevallen.</p>"
        testId="test-richtext"
        onChange={handleChange}
      />,
    );

    // Verify all Standard toolbar actions exist (no table or inline image buttons)
    expect(screen.getByRole('button', { name: 'Vet' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cursief' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Kop 2' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Kop 3' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Opsomming' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Genummerde lijst' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Link' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ongedaan maken' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Opnieuw' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /tabel/i })).not.toBeInTheDocument();

    // Open inline Link bar and verify invalid URL shows a literal Dutch alert
    await user.click(screen.getByRole('button', { name: 'Link' }));
    const linkBar = screen.getByTestId('test-richtext-link-bar');
    const urlInput = screen.getByLabelText('URL');
    await user.clear(urlInput);
    await user.type(urlInput, 'javascript:alert(1)');
    await user.click(screen.getByRole('button', { name: 'Toepassen' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Vul een geldige link in die begint met https:// of http://.',
    );

    // Close inline link bar cleanly via Annuleren
    await user.click(screen.getByRole('button', { name: 'Annuleren' }));
    expect(linkBar).not.toBeInTheDocument();
  });

  it('disables toolbar controls and prevents editing in readOnly mode', async () => {
    render(
      <RichTextEditor
        label="Uitleg"
        value="<p>Alleen-lezen tekst</p>"
        readOnly
        testId="readonly-richtext"
        onChange={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: 'Vet' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Link' })).toBeDisabled();

    await waitFor(() => {
      const textbox = screen.getByTestId('readonly-richtext-textbox');
      expect(textbox).toHaveAttribute('contenteditable', 'false');
    });
  });
});
