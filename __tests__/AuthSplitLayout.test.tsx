import { render, screen } from '@testing-library/react';

import { AuthSplitLayout } from '../src/components/AuthSplitLayout';

describe('AuthSplitLayout', () => {
  it('renders brand header, hero content, bullets, and card children', () => {
    render(
      <AuthSplitLayout
        heroTitle="Goed om te weten voordat je begint"
        heroSubtitle="Werkwijze en privacy"
        heroBullets={[
          { bold: 'Gebruik je werkmailadres voor je account.' },
          { bold: 'Je antwoorden blijven privé.', rest: 'Alleen start en afronding worden getoond.' },
        ]}
      >
        <p>Formulierinhoud</p>
      </AuthSplitLayout>,
    );

    expect(screen.getByText('Kraamafdeling Oefenen')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Goed om te weten voordat je begint' })).toBeInTheDocument();
    expect(screen.getByText('Werkwijze en privacy')).toBeInTheDocument();
    expect(screen.getByText(/Gebruik je werkmailadres/)).toBeInTheDocument();
    expect(screen.getByText('Formulierinhoud')).toBeInTheDocument();
  });
});
