Source: [plan.md](./plan.md)
Spec: [spec.md](./spec.md)

Only change files listed in `plan.md` under **Target structure**.
Ask before adding a dependency.

Issue: https://github.com/It-depends-IT/frontend/issues/12
Comment: 7100872146

## Dashboard data

- [x] Werk `DashboardResponse`, `DashboardCounts`, `DashboardRecentItem` en `getDashboard` bij in `src/services/dashboardService.ts`.
- [x] Laat `getDashboard` parallel `GET /api/cms/cases` en `GET /api/cms/theories` uitvoeren via `apiRequest` met de Bearer-token.
- [x] Filter `TEST`-items weg uit de casus-tellingen, map optionele publicatiestatus naar `published`/`draft`/`archived` (met fallback naar `published` zolang de CMS API geen statusveld levert), en combineer casussen en theorie tot `recentItems` met `changedAt: string | null`.

## Dashboard screen

- [x] Werk `src/screens/DashboardScreen.tsx` bij met de administratie-header (UMCG-logo, "Dashboard" / "Administratie", "Modules", "Accounts", "Leesinstellingen", "Uitloggen").
- [x] Toon tijdens het laden van de CMS-requests één loading state in de hoofdinhoud; verberg totdat laden klaar is alle cards en recente items.
- [x] Toon bij een fout een error state met exact de knop "Retry"; laat deze exact dezelfde CMS-requests opnieuw uitvoeren.
- [x] Toon exact "Welkom <name>" met de huidige voornaam en achternaam; als naamgegevens ontbreken, toon exact "Welkom".
- [x] Toon drie statuscards in deze volgorde: "Casussen Gepubliceerd", "Casussen Concept", "Casussen Gearchiveerd" met de bijbehorende iconen, onderstreept getal (ook 0), en volle-breedte knop "Ga naar modules".
- [x] Laat "Ga naar modules" navigeren naar `/modules?status=gepubliceerd`, `/modules?status=concept` of `/modules?status=gearchiveerd`.
- [x] Sorteer recente items op `changedAt` (nieuwste eerst, zonder datum achteraan), toon maximaal vijf en toon exact "Er zijn nog geen wijzigingen." als er geen items zijn.
- [x] Toon per rij titel met inline label "Casus" of "Theorie", daaronder de datum "Vandaag", "Gisteren", `dd-mm-yyyy` of "Datum onbekend", een scheidingslijn en de effen knop "Bekijk Casus" of "Bekijk Theorie".
- [x] Laat "Bekijk Casus" naar `/modules/casus/<id>` en "Bekijk Theorie" naar `/modules/theorie/<id>` navigeren.

## Routing and styling

- [x] Registreer `/cms` (en `/cms/dashboard` → `/cms`) in `src/App.tsx` voor `DashboardScreen`.
- [x] Werk de dashboardstijlen in `src/styles/global.css` bij volgens het ontwerp (header, statuskaarten met iconen en onderstreepte tellers, recente lijst met scheidingslijnen en effen primaire knoppen).
- [x] Zorg dat de layout stabiel en responsief blijft zonder horizontale overflow op smalle schermen.

## Tests

- [x] Voeg unit-tests toe in `__tests__/dashboardService.test.ts` voor het ophalen en mappen van `/api/cms/cases` en `/api/cms/theories`.
- [x] Werk `__tests__/DashboardScreen.test.tsx` bij voor header, loading, fout/Retry, counts, lege lijst, sortering, datumnamen (inclusief "Datum onbekend") en navigatieroutes.
- [x] Werk `e2e/admin-dashboard.spec.ts` bij zodat deze `/api/cms/cases` en `/api/cms/theories` mockt en de nieuwe UI controleert.

## Verify

- [x] Alleen bestanden uit `plan.md` onder **Target structure** zijn gewijzigd.
- [x] `npm run lint` is geslaagd.
- [x] `npm run typecheck` is geslaagd.
- [x] `npm test` is geslaagd.
- [x] Nieuwe labels zijn kort, letterlijk en Nederlands.
- [x] Geen nieuwe animatie, geluid, popup of automatische navigatie is toegevoegd.
- [x] Alle nieuwe klikdoelen zijn minstens 40 px hoog.
- [x] Loading en Retry veranderen de pagina-positie niet ten opzichte van bestaande cards en recente items.
- [x] De layout wordt op een smal scherm niet breder dan het beeld.
