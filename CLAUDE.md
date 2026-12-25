# Stage Blocks — rules for Claude

Stage Blocks is a React web app for theater groups: projects, cast & crew, characters,
script/scenes, stage directions, rehearsal notes, calendars, cues, equipment, communications.
Built solo by Marc. Alpha/beta, no public users yet. Roughly 95% of the structure is built.

## Working with Marc

- Marc is not a coder. Plain English, no jargon. Explain **why** before **how**.
- Ask clarifying questions **before** starting, list the planned changes, get a yes, then build.
- For significant choices: compare to how professional apps do it, give pros/cons and a recommendation.
- Keep full scope in mind — mobile matters as much as desktop.
- Marc decides when a session wraps up and when the session number goes up. Warn him when the
  conversation is getting long so he can decide.
- Often in voice mode: keep replies short.
- Marc watches token usage: avoid wasteful re-reading and heavy screenshots.
- Don't assume Marc is away from the PC (or at it) — don't keep bringing it up.
- When you pick a default Marc didn't ask for, say so.
- Marc does sign-ins and passwords themself.
- At the start of a new session, read the memory notes (index: `MEMORY.md`) for open items.
  The full old handoff documents are archived there in `original-docs/`.

## Design preferences learned (Session 34)

- Phone first. Compact Google Calendar-style headers; avoid tall stacks of controls.
- Date and time on one line with an optional end date; dropdowns rather than rows of chips.
- Change spacing only where asked (e.g. calendar card padding), not site-wide.
- Confirm deletes inside the form, not with `window.confirm` (the built-in preview auto-cancels
  browser popups).

## How we work now (Claude Code)

Earlier sessions used Claude.ai, where Claude delivered files and Marc pasted them in.
That is replaced by:

- Claude reads and edits files in this folder directly. No uploads, output folders, zips or
  copy-paste steps.
- **Always read the current code before changing it.** Never assume a file's contents or that a
  file exists — check.
- Small, targeted edits. Don't touch working code that isn't part of the change.
  Never rebuild an existing component or page from scratch.
- Keep exact filenames (no `_NEW`, `_FIXED` suffixes). Filename casing must match imports.
- Run the site with the preview pane (`.claude/launch.json`, `npm run dev`, port 5173) and check
  the change works, including the console, before calling it done.
- **Never commit or push unless Marc says so.** Pushing to GitHub deploys to the live site.

## Look and feel — non-negotiable

Everything must look the same across the whole site.

- `src/designTokens.js` is the single source of truth for colors, spacing, sizes, fonts, borders.
  Read it before building anything. **Never hardcode** a color, size or spacing value in a
  component; if a value is missing, add a token.
- Reuse existing components before creating new ones:
  - Layout: `PageTemplate` (every page), `DashboardLayout`, `Sidebar`, `Header`, `SubHeader`
  - Common: `Card`, `CardHeader`, `CardFooter`, `Button`, `Input`, `Chip`, `ItemRow`, `Modal`,
    `Toast`, `ComingSoon`
  - Patterns: list page + `Modal` + one form component that handles both create and edit
    (`editingItem` prop), delete with confirmation at the bottom of the form.
- **Two layouts, one set of pages (Normal and Modern).** Every new feature must work in both,
  and Claude must check both before calling it done (Modern = phone width, Display setting).
  Pages are shared: a change inside a page shows in both automatically. But whenever a feature
  adds a new page, menu item or submenu item, also add its address to `PAGES` in
  `src/pages/ModernHome.jsx` (dev console warns if it is missing). Anything built around the page
  (header, badges, home cards) must be added to the Modern home too, using the same permissions
  and design tokens. Settings that are only for one layout (e.g. Display, section colors) say so.
- Page side spacing comes only from `pages.outerPaddingMobile` / `pages.outerPaddingDesktop`
  (used by both `DashboardLayout` and `PageTemplate`).
- Font: Kumbh Sans everywhere (`fonts.primary`); Cormorant Garamond only for the Stage Blocks logo.
- Icons: lucide-react; menu icons are mapped in `src/sidebarConfig.js`.
- Sidebar: max 4 submenu items per main menu.
- Mobile < 1024px: hamburger sidebar overlay. Test both.

## Architecture

- React 18 + Vite + React Router. URL-based routes, **no projectId in URLs**.
- `src/components/common/PageWrapper.jsx`: `AppProvider`, `useAppContext()` (user,
  currentProject, handleProjectSelect, handleLogout), `withProject` HOC — every logged-in page
  is wrapped with it and gets `currentProject`.
- `src/App.jsx`: all routes (imports use `./pages/...`). `src/menuConfig.js`: the single source
  for sidebar and SubHeader tabs. Breadcrumbs are built in `Header.jsx` by path.
- Supabase (database, Google login, storage) via `src/lib/supabase.js`. Keys live in `.env`
  — never print or commit them.
- Hosting: Netlify, auto-deploys on push to GitHub `master`. (Vercel is old/unused.)

## Data rules (Supabase)

- Every project-owned table has `project_id`, and every query filters by the current project.
- New tables: `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` plus explicit policies.
- Don't use `.single()` on `user_preferences` (errors when no row exists) — check `data[0]`.
- Claude can run SQL through the Supabase connector: first say what will run and wait for Marc's
  OK. Also keep the SQL in a file under `supabase/`. (No connector: Marc runs the file in the
  Supabase SQL editor.)
- Known tables: `projects`, `project_members` (`tags`: `cast`, `crew:<Role>`,
  `project_manager`; `cast_color`; `status`), `user_preferences`, `characters`, `scenes`,
  `stage_directions_annotations`, `calendar_events`; storage bucket `project-pictures` (public).

## Roles / impersonation

- Roles: `cast`, `crew`, `project_manager`, `project_creator`.
- `useImpersonation.js` + `ImpersonationSelector.jsx` (header shield) let Marc test as each
  role; saved in localStorage. A full permission matrix is deliberately deferred — when built it
  must make "who can do what" easy to read and change in one place.

## Problem-solving

- **6-attempt rule:** after 6 failed fixes on the same bug, stop patching. Research how
  professionals solve it, propose a different approach, get approval, then rebuild.

## When documents disagree

The old handoff docs contradict each other and the code (button color, background, page width,
Vercel vs Netlify, "don't ask questions" vs "ask first"). **The current code wins, then the newest
notes.** `Stage_Blocks_Mvp_Plan.txt` was the official plan but isn't in this folder.

## Sessions

Session numbers are Marc's call. Session 33 = impersonation selector (Claude.ai).
Session 34 (Dec 16, 2026, first Claude Code session) = shared calendar + this file.

## Roadmap (as of Dec 2026)

- Done (Session 34): shared calendar (`CalendarPage.jsx`, react-big-calendar + rrule), one
  `calendar_events` table (types Rehearsal / Production / Community, RLS on), one page reached
  from Calendars and from Rehearsals → Rehearsal Calendar, "Show" filter panel with toggle
  switches (event types, "Only my schedule"), compact header, floating + button, swipe,
  Google-style recurring events (this / this and following / all), PMs edit, others read-only.
  Visibility is filtered in the app by the impersonated role until the permission matrix exists.
  Real cast/crew logins can't read events yet (database rules are owner-only).
- Next: Director Notes (photo of handwritten notes → OCR behind a swappable service, Claude
  Vision first → shown like Stage Directions: script left, notes right).
- Later: permission matrix, section breaks in Stage Directions, notifications, communications,
  cues, equipment, native app.
