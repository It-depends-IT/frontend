# Plan: Lettermodus (Standaard en Extra goed leesbaar)

## Doel

De opties `Standaard` en `Extra goed leesbaar` onder `Lettermodus` in de `Instellingen`-dropdown van `AppHeader` werkend maken voor de hele applicatie. De keuze wordt lokaal opgeslagen in `localStorage` en meteen zichtbaar gemaakt via `data-letter-mode` op `document.documentElement`.

## Aanpak

### 1. Opslaglaag (`src/utils/preferencesStorage.ts`)

- Type `LetterMode` met waarden `'standard'` en `'readable'`.
- Type `UiPreferences` met nu alleen `{ letterMode: LetterMode }`, zodat Spec 31 (`colorMode`) en Spec 32 (`language`) hier direct extra velden aan kunnen toevoegen.
- Constanten `UI_PREFERENCES_STORAGE_KEY = 'umcg_ui_preferences'` en `DEFAULT_UI_PREFERENCES = { letterMode: 'standard' }`.
- Type guard `isLetterMode` en functies `readUiPreferences()` en `saveUiPreferences(prefs)` met `try/catch` rond `localStorage`, zodat kapotte JSON, onbekende waarden of geblokkeerde opslag rustig terugvallen op `'standard'`.
- `readUiPreferences()` geeft altijd een nieuw object terug zodat gedeelde standaardwaarden niet per ongeluk veranderen.

### 2. Gedeelde state (`src/context/PreferencesContext.tsx`)

- `PreferencesProvider` leest bij de start de opgeslagen voorkeuren met `readUiPreferences()`.
- Een `useEffect` houdt `document.documentElement.dataset.letterMode` gelijk aan de gekozen `letterMode`, ook direct bij het openen van de app.
- Een `preferencesRef` houdt de laatste voorkeuren bij, zodat `setLetterMode` (en later `setColorMode` en `setLanguage`) zonder bijeffecten binnen een React state updater direct kan opslaan met `saveUiPreferences`.
- Bij alleen mounten wordt niet onnodig naar `localStorage` geschreven.
- `usePreferences()` geeft een veilige standaardwaarde terug (`letterMode: 'standard'` en een lege setter) als `AppHeader` los in een test zonder `PreferencesProvider` wordt gerenderd.
- `eslint.config.js` krijgt `'usePreferences'` naast `'useAuth'` in `allowExportNames`, zodat de lint-controle zonder waarschuwingen slaagt.

### 3. Provider koppelen (`src/App.tsx`)

- `PreferencesProvider` omhult `AuthProvider` en `AppRoutes` in `src/App.tsx`. Daardoor werkt `data-letter-mode` op alle routes, inclusief inlogschermen, laadscherm, verpleegkundige schermen en CMS.

### 4. Dropdown in header (`src/components/AppHeader.tsx`)

- `AppHeader` leest `letterMode` en `setLetterMode` uit `usePreferences()`.
- De twee statische `<div>`-elementen onder `Lettermodus` worden vervangen door twee `<button type="button">` elementen met `role="menuitemradio"`, `aria-checked`, en de testids `settings-letter-standard` en `settings-letter-readable`.
- De actieve optie krijgt `settings-dropdown-option--selected` en het vinkje.
- Klikken werkt de modus direct bij en laat de dropdown open staan, zodat de gebruiker het vinkje rustig ziet verplaatsen.
- De secties `Kleurmodus` en `Taal` blijven onaangeroerd (Spec 31 en Spec 32).

### 5. Leesbare typografie (`src/styles/global.css`)

- Voor interactieve opties (`button.settings-dropdown-option`) worden cursor, hover-kleur en duidelijke `:focus-visible`-rand toegevoegd, zonder de statische divs van `Taal` te veranderen.
- Onder `:root[data-letter-mode='readable']` worden tekstgroottes opgeschaald met ongeveer 15 tot 20 procent, krijgt leestekst `line-height: 1.65`, en komen subtiele `letter-spacing: 0.03em` en `word-spacing: 0.08em` met een helder sans-serif lettertype.
- Knoppen, invoervelden, headers, badges en kaarten krijgen waar nodig `height: auto`, flexibele `min-height`, `max-width: 100%`, `flex-wrap: wrap` en `overflow-wrap: break-word` zodat tekst niet wordt afgeknipt en er geen horizontale scroll ontstaat op desktop, mobiel of bij 640px en 320px zoom.
- De wissel gebeurt direct zonder animatie of sprong in de layout.

### 6. Tests

- `__tests__/preferencesStorage.test.ts`: standaardwaarde bij lege opslag, opslaan en lezen, terugvallen bij kapotte JSON, niet-objecten, arrays, onbekende waarden en gooiende `localStorage`.
- `__tests__/PreferencesContext.test.tsx`: beginwaarde uit `localStorage`, sync naar `document.documentElement.dataset.letterMode`, wisselen en opslaan zonder overschrijven bij mount, veilige fallback zonder provider.
- `__tests__/AppHeader.test.tsx`: losse render zonder provider blijft werken, wisselen tussen `Standaard` en `Extra goed leesbaar` met `PreferencesProvider`, `aria-checked`, vinkje op alleen de actieve optie, dropdown blijft open, `dataset.letterMode` en `localStorage` worden bijgewerkt en hersteld na opnieuw renderen.

### 7. Controle

- In `C:\UMCG\frontend` draaien: `pnpm.cmd run lint`, `pnpm.cmd run typecheck`, `pnpm.cmd test` en `pnpm.cmd run build`.
- Alles moet zonder fouten en zonder waarschuwingen slagen.
- Geen commits en geen pushes.

## Buiten scope

- `Kleurmodus` (Spec 31).
- `Taal` (Spec 32).
- Opslaan van voorkeuren op de backend.
