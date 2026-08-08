---
name: deploy-checklist
description: Walk through pushing local src/ changes to Google Apps Script and publishing a new deployment version. Use after editing files in src/ when the user wants the live web app to reflect the changes.
---

Apps Script serves the last *deployed version*, not the latest saved/pushed code — editing files here never updates the live app by itself. Walk the user through both steps.

1. **Push the code.**
   - If they use clasp (`.clasp.json` exists, copied from `.clasp.json.example`): run `clasp push` from the repo root.
   - If they don't use clasp: they need to manually copy the changed file(s) from `src/` into the corresponding files in the Apps Script editor (**Extensions → Apps Script**) and save. Remind them Apps Script filenames have no extension (`Config`, not `Config.gs`).

2. **Publish a new version** — pushing/saving alone is not enough:
   - In the Apps Script editor: **Deploy → Manage deployments → ✏️ (edit the existing web app deployment) → Version: New version → Deploy**.
   - The web app URL stays the same; only the served code changes.

3. **Sanity check** — suggest the user reload the sheet and try **Expense tracker → Fetch emails now**, or open the web app link, to confirm the new code is live.

4. If something changed in `Parser.gs`, `BankTemplates.gs`, or `Config.gs`, confirm `node test/parser.test.js` passes locally before pushing (see `CLAUDE.md`).

Don't run `clasp push` or push code without the user's go-ahead if it's ambiguous whether they're ready to deploy — confirm first, since it affects their live web app.
