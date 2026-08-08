# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A personal Google Apps Script project (not Node/npm) that reads bank alert emails from Gmail, logs expenses to a Google Sheet, and surfaces a categorize queue + budget insights via a bound web app. `src/*.gs` only runs inside Google's Apps Script sandbox bound to a spreadsheet — there is no local runtime for it. `src/appsscript.json` is the Apps Script manifest (OAuth scopes, web app config), not a build config.

## Testing

Only the parser layer is testable outside Google's environment:

```
node test/parser.test.js
```

This works by reading the raw text of `Config.gs`, `BankTemplates.gs`, and `Parser.gs`, concatenating them, and `eval`-ing them with hand-stubbed Apps Script globals (`PropertiesService`, `SpreadsheetApp`, `Session`, `Logger`, `UrlFetchApp`). Sheets/Ingest/WebApp/Insights logic cannot be unit tested this way — it only runs live in Apps Script.

## Deployment

Editing files here does **not** update the live web app. Apps Script serves the last *deployed version*, not the latest saved code. After pushing changes (`clasp push`), a new version must be published via Apps Script's "Manage deployments → New version" (see `docs/troubleshooting.md`). Use the `deploy-checklist` skill for the full sequence.

## Gotchas

- **Apps Script filenames have no extension in the editor** — a file must be named `Config`, not `Config.gs`, when created/renamed through the Apps Script UI (local `.gs` extensions are just for clasp/editor convenience).
- **`ACCESS_TOKEN` is the entire security model** for the web app (Apps Script has no finer-grained access control than "Anyone"/"Anyone with Google account"). It's compared in `WebApp.gs` via `safeEquals_` and lives only in per-user Script Properties, never in code.
- **Secrets live in Apps Script Script Properties, not env vars or `Config.gs`**: `ACCESS_TOKEN`, `IN_HAND_FLOOR`, `BANK_TEMPLATE`, optional `ANTHROPIC_API_KEY`.
- **Bank regex templates in `BankTemplates.gs` are order-sensitive** — first match in the array wins, then a generic amount-only fallback, then optional LLM. See `docs/banks.md` before adding/editing a template (required named group: `(?<amount>...)`). Use the `add-bank-template` skill for this.
- **`ANTHROPIC_API_KEY` is opt-in and privacy-sensitive**: setting it sends raw bank alert email bodies (amount, merchant, last-4 digits) to `https://api.anthropic.com/v1/messages` via `UrlFetchApp` as a tier-3 parser fallback and for AI insights (`Parser.gs:parseWithLlm_`, `Insights.gs:callClaude_`). No SDK is used.
- **Categories are never auto-assigned** from the `Categories` sheet's keywords column — that's a placeholder for possible future use, not active behavior. Don't "fix" this without being asked.
- **`LockService.getScriptLock()`** (30s timeout) in `Ingest.gs` guards against overlapping trigger runs — keep it when touching `processExpenseEmails`.

## Repo etiquette

Not a git repository yet. There are no branch/PR/commit conventions to follow.
