# FollowBack Tracker

Privacy-focused Instagram follower analytics that runs entirely in your browser.

Upload the ZIP file from Instagram's **Download your information** export to see:

- Accounts you follow that don't follow you back
- Mutual followers
- Followers you don't follow back
- Changes between historical snapshots

## Privacy

- **Frontend-only.** There is no backend, no cloud database, and no analytics.
- **No Instagram login.** The app never asks for passwords, access tokens, or cookies, and never scrapes Instagram.
- **Local processing.** Your export is read in the browser. Snapshots are stored only in your browser's IndexedDB.
- **Synthetic data only** is used for development and tests.

## Tech stack

| Area          | Library                                   |
| ------------- | ----------------------------------------- |
| UI            | React 19, TypeScript 7 (strict)           |
| Build / dev   | Vite 8                                    |
| Styling       | Tailwind CSS 4 (`@tailwindcss/vite`)      |
| Icons         | Lucide React                              |
| ZIP parsing   | JSZip                                     |
| Local storage | IndexedDB via `idb`                       |
| Charts        | Recharts                                  |
| CSV export    | PapaParse                                 |
| Testing       | Vitest, React Testing Library, jsdom      |
| Linting       | oxlint                                    |

## Requirements

- Node.js 20.19+ or 22.12+ (developed on Node 24)
- npm 10+

## Getting started

```bash
npm install
npm run dev
```

Then open the URL that Vite prints, usually http://localhost:5173.

## Scripts

| Command              | Description                                    |
| -------------------- | ---------------------------------------------- |
| `npm run dev`        | Start the dev server with hot reload           |
| `npm run build`      | Type-check, then build for production (`dist/`) |
| `npm run preview`    | Serve the production build locally             |
| `npm run typecheck`  | Run the TypeScript project build (no emit)     |
| `npm run lint`       | Lint with oxlint                               |
| `npm test`           | Run the test suite once                        |
| `npm run test:watch` | Run tests in watch mode                        |

## Project structure

```
src/
  components/
    layout/      App shell, sidebar, page header, navigation config
    dashboard/   Dashboard widgets and charts
    accounts/    Account lists and tables
    history/     Snapshot history views
    compare/     Snapshot comparison views
    upload/      ZIP upload dialog and dropzone
    settings/    Settings page sections
    ui/          Reusable primitives (Button, Card, Tabs, Modal, Toast, ...)
  context/       React contexts (snapshots, toasts, upload dialog)
  pages/         Route-level page components
  hooks/         Reusable React hooks (incl. the hash router)
  services/
    instagram/   Instagram export parsing
    storage/     IndexedDB persistence
    export/      CSV export
  types/         Shared TypeScript types
  utils/         Pure helper functions
  data/          Synthetic demo data (no real accounts)
  tests/         Test setup and app-level tests
```

Import from `src` with the `@/` alias, for example `import App from '@/App'`.

## Design tokens

All colors are defined once as Tailwind theme tokens in `src/index.css`
(`canvas`, `sidebar`, `card`, `line`, `fg`, `fg-muted`, `accent`, `success`,
`warning`, `danger`, `chart-1`, `chart-2`). Use the generated utilities
(`bg-card`, `border-line`, `text-fg-muted`, …) instead of raw hex values.

## Routing

The app uses a small hash router (`src/hooks/useHashRoute.ts`), e.g.
`#/accounts?tab=mutual`. It works on any static host with no server rewrites.

## Importing an Instagram export

Request the export from Instagram, then upload the ZIP here:

1. Open the Instagram export page: https://accountscenter.instagram.com/info_and_permissions/dyi/
   (Accounts Center > Your information and permissions > Export your information),
   then click **Create export**.
2. Pick the Instagram profile, then choose **Export to device**.
3. Choose **Some of your information** and select ONLY **Followers and following**.
4. Set the date range to **All time** and the format to **JSON**, then click **Start export**.
5. When Instagram emails you that it is ready, download the ZIP from **Available downloads**
   (within 4 days) and upload it with the **Upload ZIP** button — do not unzip it first.

The settings that matter: only **Followers and following**, date range **All time**,
format **JSON**. HTML exports cannot be read, selecting every category makes a huge,
slow export, and a short date range misses older followers. A followers-only export
usually takes minutes to a few hours.

The importer (`src/services/instagram/`) runs in a Web Worker, entirely in the browser:

| Module               | Responsibility                                                       |
| -------------------- | -------------------------------------------------------------------- |
| `zipReader.ts`       | Reads the file, checks the ZIP signature, lists entries, size limits |
| `instagramParser.ts` | Locates `followers_N.json` / `following.json`, validates structure   |
| `dataNormalizer.ts`  | Username normalization, profile URLs, timestamps, de-duplication     |
| `parserTypes.ts`     | Types, error codes and safety limits                                 |
| `instagramImporter.ts` | Orchestrates the pipeline and progress; never throws               |
| `importClient.ts` / `importWorker.ts` | Runs the import off the main thread, with cancel     |

Files are located by name anywhere in the archive, so different folder layouts
work. Both known record shapes are supported (username in `string_list_data.value`,
or in `title` with `/_u/` profile links in newer exports). HTML exports, missing
files, malformed JSON and unrelated ZIPs produce clear error messages.

## Account analysis

`src/services/analysis/relationshipAnalysis.ts` is a pure, UI-independent engine:

- **Not following back** = following − followers
- **Mutual followers** = following ∩ followers
- **Followers only** = followers − following

Usernames are compared case-insensitively (trimmed, leading `@` removed) using
`Map`/`Set` lookups, so analysis is linear in the list sizes. Duplicates are
merged, and the original spelling is kept in `displayUsername` for display.
`compareSnapshots` uses the same rules to diff two snapshots.

The app starts empty. **Explore demo data** loads synthetic snapshots; the first
real import replaces them.

## Security

- No Instagram login, passwords, tokens or cookies; no scraping or network calls.
- Production builds ship a strict Content Security Policy (see `vite.config.ts`):
  `default-src 'self'`, `connect-src 'self'`, no inline scripts, no plugins. The
  browser blocks any request to another origin. The dev server omits it because
  hot reloading needs inline scripts.
- Imported usernames are validated and rendered as text only; profile links are
  always built as `https://www.instagram.com/<username>/` and open with
  `rel="noopener noreferrer"`.
- Untrusted ZIP input is size-limited (archive, entry count, uncompressed entry size).

## Snapshot comparison

The Compare page diffs an older and a newer snapshot (`compareSnapshots` in
`src/services/analysis/relationshipAnalysis.ts`):

| Result | Definition |
| --- | --- |
| New followers | In newer followers, not in older followers |
| Lost followers | In older followers, not in newer followers |
| New following | In newer following, not in older following |
| Unfollowed | In older following, not in newer following |
| Newly not following back | Mutual in older; in newer you still follow them but they don't follow you |
| No longer not following back | Not following back in older; mutual in newer |

Results are observed differences between two exports. A missing account may have
unfollowed, but may also have been deactivated, deleted, renamed or restricted.

## CSV export

`src/services/export/` exports any account list with PapaParse (loaded on demand):

- Columns: `Username`, `Profile URL`, a list-specific date column (`YYYY-MM-DD`), `List`.
- RFC 4180 quoting, CRLF line endings, UTF-8 with BOM (opens correctly in Excel).
- Values that could run as spreadsheet formulas (`=`, `+`, `-`, `@`) are neutralized.
- Filenames: `followback-<list>-<date>.csv`, or `followback-<list>-<from>-to-<to>.csv`
  for comparisons; `-filtered` when a search or period filter was applied.
- Files are generated and downloaded locally; the temporary object URL is revoked.

## Local storage (snapshot history)

Every successful import is saved as a new snapshot in **IndexedDB, in the current
browser only**. Nothing is uploaded. Clearing browser data, private browsing, or
switching browser/device removes or hides saved snapshots.

`src/services/storage/` is the only code that touches storage:

| Module                  | Responsibility                                                     |
| ----------------------- | ------------------------------------------------------------------ |
| `database.ts`           | Opens the `followback-tracker` database; versioned schema (`DB_VERSION`) with migrations in `upgrade` |
| `snapshotRecord.ts`     | Stored format (`schemaVersion` 1), serialization and validation    |
| `snapshotRepository.ts` | `listSnapshots`, `getSnapshot`, `saveSnapshot`, `deleteSnapshot`, `clearSnapshots` |
| `storageErrors.ts`      | Maps IndexedDB exceptions to friendly error codes                  |

- Snapshots are added with `add()`, so an existing record is never overwritten.
- Cancelled imports are never saved.
- Records store usernames, follow dates, totals and the analysis summary only.
  ZIP file names (which contain the Instagram username) and profile URLs are not stored.
- Damaged records or records from an unknown schema version are skipped and reported.
- If IndexedDB is unavailable, the app keeps working in memory and shows a warning.
- Demo data is never written to storage.
