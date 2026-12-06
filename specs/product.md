# Kraamafdeling Oefenen

Kraamafdeling Oefenen is a practice app for new nurses on the maternity ward (UMCG). Nurses work through realistic cases step by step: read the situation, make choices, see the optimal and less optimal route, and reflect on their approach. Managers and admins get a separate panel to build the cases and see who has started or finished them. For nurses who want to practise the moments they have not yet experienced on the ward.

## Core action

Pick a case and practise it step by step

## Features

1. [Login and registration](./features/auth.md) Log in or create a personal account, and reset a forgotten password
2. [Main menu and case overview](./features/case-overview.md) Choose what to do after login, then browse, filter and search the cases (Inwerken / Verdieping) and resume a started case
3. [Case practice](./features/case-practice.md) Walk through a case: background, questions, decisions with follow-up routes, feedback and reflection
4. [Reading settings](./features/reading-settings.md) Larger text and high contrast, plus a help screen that explains how a case works
5. [Admin: home page](./features/admin-dashboard.md) Home page, see the count per cases which are published, concepts, and archived, and a section showing which case, theory, or final tests have been recently modified.
5. [Admin: case management](./features/admin-cases.md) Dashboard, case list with status, and an editor to build and publish cases
6. [Admin: accounts and progress](./features/admin-accounts.md) See all accounts and per nurse which cases are not started, started or finished

### Feature notes

**1. Login and registration**
- Login with email and password, link "Wachtwoord vergeten?" (recovery link requested by email) and link to register
- Registration: name, email, password, confirm password. Hint to use the work email address
- The design shows one login screen. Nurses go to the main menu after logging in and admins to the admin dashboard (assumed: role decides which one)

**2. Main menu and case overview**
- Main menu after login: "Welkom terug <name>!" with three choices: Oefenen met een casus (primary), Theorie bekijken and Eindtoets. The header has Help, Instellingen and Uitloggen
- "Oefenen met een casus" opens the case overview ("Kraamzorg"). The other two choices are part of the menu, but no screens for them are designed yet
- Cards with category (Inwerken = part of the onboarding programme, Verdieping = extra, own choice), title, estimated time and status (Nog niet gestart, Gestart, Afgerond)
- Filters Alle / Inwerken / Verdieping with counts, search by case name, pagination (6 per page)
- "Verder met: …" banner with a Hervatten button for the case that was started last
- Button per card: Start casus, Hervatten or Opnieuw oefenen

**3. Case practice**
- Steps: introduction, background of the patient ("Maak kennis met mevrouw C."), questions with answer options, decision moments with branching, feedback (optimal / less optimal action), follow-up choice, completion
- "Controleer antwoord" gives the explanation; "Bekijk vervolg" opens the next scenario; "Andere keuze" restarts the choice
- "Casus teruglezen" opens the full case text; underlined terms (for example G3P2, NVU, episiotomie) open a short explanation
- "Onderbreken" asks for confirmation: continue, or save and return to the overview. The case can be resumed later
- Completion screen: "Afgerond is niet hetzelfde als bekwaam" plus reflection questions, and buttons Opnieuw oefenen / Naar overzicht
- Answers stay private. A supervisor only sees whether a case is started or finished

**4. Reading settings**
- Text size: Standaard / Grotere tekst. High contrast: Uit / Aan (the logo switches to a contrast version)
- Help screen "Zo werkt deze keuzeroute": choices and follow-up, reading the case again, adjusting the screen, interrupting and resuming, menu and progress

**5. Admin: case management**
- Dashboard "Welkom …": counts of cases that are Gepubliceerd, Concept and Gearchiveerd, and a "Recent gewijzigd" list (cases and theory)
- Module Kraamzorg: tabs Casussen / Theorie / Eindtoets, status filter, search, "Casus toevoegen"
- Per case: Bewerk inhoud, Bewerk gegevens, Bekijk inhoud, Archiveren
- Editor: the case is a flow of steps that can be connected: Introductie, Begrippenlijst, Situatie, Vraag, Beslismoment (branching), Meerkeuzevraag, Casus afgerond, Casus beëindigd. Each step is edited with a rich text editor (bold, lists, links, images, tables) laid out like the learner screen, and steps are paged through at the bottom

**6. Admin: accounts and progress**
- Accounts list with Actief / Inactief filter, search, name, email, department and status
- Profile per nurse (department, email, status) with all cases and filter Alle / Nog niet gestart / Gestart / Afgerond
- Each case shows its category badge (Inwerken or Verdieping)

## Data

- **API**: not specified in the design, to be decided (login with email and password and a role for nurse / admin is needed)
- **Endpoints**: to be decided. The screens need at least: sign in and register, password recovery, list cases (with filter, search and page), get one case with its steps, save and load progress, admin create / update / publish / archive case, list accounts and their progress
- **Stored**:
  Table user: id, name, email, department, role (nurse or admin), status (actief / inactief).
  Table case: id, title, type (casus, theorie, eindtoets), category (inwerken or verdieping), estimated_minutes, status (concept, gepubliceerd, gearchiveerd), updated_at.
  Table case_step: id, case_id, type (introductie, begrippenlijst, situatie, vraag, beslismoment, meerkeuzevraag, afgerond, beeindigd), content, options, next_step_ids (the branches).
  Table glossary_term: id, case_id, term, explanation.
  Table progress: user_id, case_id, status (niet gestart, gestart, afgerond), current_step_id, chosen_route, updated_at. Only the status is visible to a supervisor.


## Out of scope

Showing a nurse's answers to a supervisor (only started / finished is visible)
