# Plan: Kleurmodus (Lichte modus, Donkere modus en Hoog contrast)

## Doel

De sectie `Kleurmodus` in de `Instellingen`-dropdown van `AppHeader` werkend maken voor de hele applicatie, met drie keuzes: `Lichte modus`, `Donkere modus` en `Hoog contrast`. De keuze wordt opgeslagen in `localStorage` en direct toegepast op `document.documentElement` via `data-color-mode` en `style.colorScheme`.

## Aanpak

### 1. Opslaglaag (`src/utils/preferencesStorage.ts`)

- Type `ColorMode` toevoegen met de waarden `'light'`, `'dark'` en `'high-contrast'`.
- `UiPreferences` uitbreiden met `colorMode: ColorMode`.
- `DEFAULT_UI_PREFERENCES` uitbreiden met `colorMode: 'light'`.
- Type guard `isColorMode` toevoegen.
- Een interne helper `sanitizeUiPreferences` hergebruiken in zowel `readUiPreferences` als `saveUiPreferences`, zodat een geldige `letterMode` behouden blijft als `colorMode` ongeldig of afwezig is en omgekeerd.
- Ongeldige, ontbrekende of kapotte waarden in `localStorage` vallen rustig terug op `'light'` zonder foutmeldingen.

### 2. Gedeelde state (`src/context/PreferencesContext.tsx`)

- `PreferencesContextValue` uitbreiden met `colorMode` en `setColorMode`.
- Veilige fallback uitbreiden met `colorMode: 'light'` en een lege `setColorMode`, zodat losse renders zonder `PreferencesProvider` blijven werken.
- In de bestaande `useEffect` naast `document.documentElement.dataset.letterMode` ook `document.documentElement.dataset.colorMode` en `document.documentElement.style.colorScheme` (`'light'` voor `light`, `'dark'` voor `dark` en `high-contrast`) bijwerken.
- `setColorMode` volgt hetzelfde patroon met `preferencesRef` als `setLetterMode`, zodat snelle wissels van lettermodus en kleurmodus elkaars waarde niet overschrijven.
- Bij alleen mounten wordt niets extra naar `localStorage` geschreven.

### 3. Dropdown in header (`src/components/AppHeader.tsx`)

- `COLOR_MODE_OPTIONS` toevoegen voor `Lichte modus` (`settings-color-light`), `Donkere modus` (`settings-color-dark`) en `Hoog contrast` (`settings-color-high-contrast`).
- Een kleine component `ColorModeIcon` toevoegen voor de iconen van zon, maan en hoog contrast.
- De statische `Kleurmodus`-rij vervangen door drie klikbare `<button type="button" role="menuitemradio">` knoppen in dezelfde stijl als `Lettermodus`, minimaal 44px hoog (`settings-dropdown-option`), met icoon, label en het vinkje (`.settings-dropdown-check`) alleen bij de actieve optie.
- Klikken past `colorMode` direct aan en laat de dropdown open staan.
- `Lettermodus` en `Taal` blijven ongewijzigd.

### 4. Thema-stijlen (`src/styles/global.css`)

- Een kleine layout-klasse `.settings-dropdown-option-main` toevoegen zodat icoon en label netjes links staan naast het vinkje rechts, ook bij smallere schermen en in de extra goed leesbare lettermodus.
- Complete overrides voor `:root[data-color-mode='dark']` toevoegen:
  - Rustige donkere achtergronden (`#141210` pagina, `#1f1b18` kaarten/modals/dropdowns, `#2b241e` hero en zachte banners).
  - Goed leesbare lichte tekst (`#f7f3ef` primair, `#d4c9bf` secundair, `#b8aba0` placeholder).
  - Warme oranje accentkleur (`#f08c4b`) met donkere knoptekst (`#141210`) zodat knoppen en links ruim voldoen aan WCAG AA.
  - Duidelijke randen (`#4a3f37` standaard, `#8f7f72` invoer/knoppen), foutkleur (`#ff8a80` op `#3a1b19`) en focusring (`#7cc4fa`).
  - Alle hardcoded lichte/witte kleuren voor badges, alerts, opties, feedbackkaarten, CMS-statussen, React Flow-canvas, rich-text toolbar, beoordelingspills en instellingen aanpassen.
  - `.umcg-logo-frame` krijgt een licht kader (`#ffffff` met `box-shadow: 0 0 0 4px #ffffff`) zonder layout-verschuiving zodat het oranje UMCG-logo helder leesbaar blijft.
  - `.settings-qr-box` behoudt een witte achtergrond zodat QR-codes scanbaar blijven.
  - De moeder- en babylijntekeningen (`.auth-mother-img`, `.auth-baby-img`, `.menu-mother-img`, `.menu-baby-img`, `.case-meta-img`) en donkere CMS-iconen (`.cms-editor-btn-icon`, `.cms-editor-step-icon-img`) krijgen filters zodat de lijnen goed zichtbaar zijn op donkere ondergrond.
- Complete overrides voor `:root[data-color-mode='high-contrast']` toevoegen:
  - Zwart-wit basis (`#000000` achtergrond, `#ffffff` tekst) met geel accent (`#ffd400` met `#000000` tekst) voor primaire knoppen, actieve keuzes en focusranden (`3px solid #ffd400`).
  - Duidelijke `2px` witte randen om kaarten, invoervelden, modals, dropdowns, scheidingslijnen en knoppen.
  - Alle hardcoded statuskleuren voor badges, alerts, feedback, keuzes, CMS-editor en instellingen voorzien van hoog contrast met gekleurde en dikke randen, nooit alleen kleur.
  - `.umcg-logo-frame` en `.settings-qr-box` krijgen een scherp wit kader; de moeder- en babylijntekeningen en donkere iconen worden wit op zwart (en zwart op geel bij geselecteerde stappen).
- Alle nieuwe regels zetten geen extra animaties, geluid of horizontale overflow neer.

### 5. Tests

- `__tests__/preferencesStorage.test.ts`: `isColorMode`, standaardwaarde `colorMode: 'light'`, opslaan en lezen van alle drie de modi, behoud van geldige `letterMode` bij ongeldige `colorMode` en omgekeerd, opschonen bij `saveUiPreferences` en foutafhandeling bij geblokkeerde `localStorage`.
- `__tests__/PreferencesContext.test.tsx`: veilige fallback zonder provider, laden uit `localStorage` zonder onnodig herschrijven, synchroniseren van `dataset.colorMode` en `style.colorScheme`, wisselen tussen alle drie de modi met behoud van `letterMode`.
- `__tests__/AppHeader.test.tsx`: fallback zonder provider, drie `menuitemradio`-knoppen met testids `settings-color-light`, `settings-color-dark` en `settings-color-high-contrast`, wisselen met open dropdown, vinkje en `aria-checked`, synchronisatie van `dataset.colorMode` en `style.colorScheme`, opslag en herstel na opnieuw renderen, en behoud van `letterMode`.

### 6. Controle

- Controleren dat er geen nieuwe comments (`//` of `/* */`) in gewijzigde of nieuwe codebestanden staan.
- In `C:\UMCG\frontend` draaien: `pnpm.cmd run lint`, `pnpm.cmd run typecheck`, `pnpm.cmd test` en `pnpm.cmd run build`.
- Alles moet zonder fouten en zonder waarschuwingen slagen.
- Niet committen en niet pushen.

## Buiten scope

- `Lettermodus` (Spec 30).
- `Taal` (Spec 32).
- Ziekenhuis-specifieke merkkleuren uit `/api/cms/company-brandings`.
