import { Text } from 'react-native';
import { render, screen } from '@testing-library/react-native';

import { AuthSplitLayout } from '../src/components/AuthSplitLayout';

describe('AuthSplitLayout', () => {
  it('renders brand header, hero content, bullets, and card children', async () => {
    await render(
      <AuthSplitLayout
        heroTitle="Goed om te weten voordat je begint"
        heroSubtitle="Werkwijze en privacy"
        heroBullets={[
          { bold: 'Gebruik je werkmailadres voor je account.' },
          { bold: 'Je antwoorden blijven privé.', rest: 'Alleen start en afronding worden getoond.' },
        ]}
      >
        <Text>Formulierinhoud</Text>
      </AuthSplitLayout>,
    );

    expect(screen.getByText('Kraamafdeling Oefenen')).toBeOnTheScreen();
    expect(screen.getByRole('heading', { name: 'Goed om te weten voordat je begint' })).toBeOnTheScreen();
    expect(screen.getByText('Werkwijze en privacy')).toBeOnTheScreen();
    expect(screen.getByText(/Gebruik je werkmailadres/)).toBeOnTheScreen();
    expect(screen.getByText('Formulierinhoud')).toBeOnTheScreen();
  });
});
