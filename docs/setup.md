# Setting up your own copy

You've been handed this repo to run your own private expense tracker. It
lives entirely in *your* Google account — nothing is shared with whoever gave
you the code, there's no server, no sign-up, no subscription.

**Time:** about 40 minutes, once.
**You need:** a Google account, and a bank that emails you when money leaves
your account.
**You do not need:** to know how to code. You'll copy some files and click
some buttons.

This doc is the setup checklist. For what the tool actually does day to day,
read the repo's `README.md` — this file only covers getting it running.

---

## 1. Make the spreadsheet

Go to [sheets.new](https://sheets.new) and name it something like `Money`.
That's the whole step — the tabs build themselves in a later step.

## 2. Open the script editor

In your new sheet: **Extensions → Apps Script**. A code editor opens in a new
tab. Delete whatever is in `Code.gs` — you won't need it.

## 3. Copy the code in

Pick one path.

**No terminal (recommended if you're not sure):**

For each file in this repo's `src/` folder, add a matching file in the Apps
Script editor and paste its contents in:

- **+** next to "Files" → **Script**, for each of: `Config`, `Setup`,
  `BankTemplates`, `Parser`, `Ingest`, `Sheets`, `Trend`, `Insights`, `WebApp`
- **+** → **HTML**, for `index`

Apps Script adds the file extension itself — name the file `Config`, not
`Config.gs`.

**Comfortable with a terminal:**

```bash
npm i -g @google/clasp
clasp login
cp .clasp.json.example .clasp.json
# edit .clasp.json: paste your Script ID from the editor's Project Settings
clasp push
```

Same result in about ten seconds.

## 4. Build the tabs

In the Apps Script editor's function dropdown, pick **`setup`**, then click
**Run**.

Google will ask you to authorise the script the first time — it's your own
script asking for access to your own sheet and mail. Click through
**Review permissions → (your account) → Advanced → Go to (project) → Allow**.

Check your spreadsheet: four tabs should now exist — `Expenses`, `Budget`,
`Categories`, `ParseErrors`. A private access token has also been generated
and stored where only your script can read it (more on that below).

## 5. Deploy it as a web app

**Deploy → New deployment → ⚙️ → Web app**, then set:

| Field | Set it to |
|---|---|
| Execute as | **Me** |
| Who has access | **Anyone** |

Click **Deploy**.

> "Anyone" sounds alarming. It means anyone who has the *exact* link, which
> includes a 32-character random token — without it the app returns
> `Unauthorized`. Google doesn't offer a middle setting for "anyone signed in
> with a link", so the token *is* the lock. Treat the link like a password:
> don't post it anywhere, and if it ever leaks, run `rotateToken` from the
> editor to invalidate it.

Back in the sheet, reload the page. A new **Expense tracker** menu appears.
Choose **Expense tracker → Show my web app link** and save that link — it's
your app. Add it to your phone's home screen.

## 6. Tell Gmail which emails to catch

In Gmail, on a computer:

1. Find one alert email from your bank and note the sender address (e.g.
   `alerts@yourbank.com`).
2. Click the search box's filter icon, put that address in **From**, click
   **Create filter**.
3. Tick **Apply the label** → **New label** → `expenses/auto` → **Create**.
4. Tick **Also apply to matching conversations** if you want history imported,
   then **Create filter**.
5. Create a second label, **`expenses/auto/done`** (Gmail sidebar → **More →
   Create new label**). Processed mail moves here so nothing is read twice.

Only label the *transaction alerts*. If you also catch statements, offers, or
OTPs, the script ignores them, but your `ParseErrors` tab gets noisy.

## 7. Turn on the every-30-minutes run

In your sheet: **Expense tracker → Create 30-minute email trigger**, then
**Expense tracker → Fetch emails now** to test it immediately.

Open your app link — recent spending should be sitting in the queue, waiting
for categories.

## 8. Put the shortcut on your phone

This is what catches cash spend your bank never sees. Follow
[`docs/shortcut.md`](shortcut.md) — five minutes, and it's the difference
between tracking most of your spending and tracking all of it.

---

## Confirm it's working

- [ ] `Expenses`, `Budget`, `Categories`, `ParseErrors` tabs exist
- [ ] The app link opens and shows the tracker (not `Unauthorized`)
- [ ] **Fetch emails now** pulled in at least one real row, or `ParseErrors`
      explains why not
- [ ] The phone shortcut adds a row when you run it
- [ ] `Budget` tab's Income / Fixed expenses / Card bills are filled in for
      this month

## Your bank's alert format isn't recognised

Rows land with an amount but no merchant name, or nothing lands at all and
`ParseErrors` fills up. This is expected for less common banks — read
[`docs/banks.md`](banks.md), it's about ten minutes to add a pattern.

## Something else is wrong

[`docs/troubleshooting.md`](troubleshooting.md) covers the common failure
modes (nothing imports, "Unauthorized", stale deploy, flat trend chart, etc.)
before you go digging further.

## Optional: AI-written insights

Without any setup, insights are written by fixed rules and are perfectly
usable. If you'd rather they read like a person wrote them, add an
[Anthropic API key](https://console.anthropic.com) as `ANTHROPIC_API_KEY` in
**Project Settings → Script properties**. This is opt-in because it sends
email text (amount, merchant, last-4 digits) to Anthropic's API — skip it if
you'd rather no financial data ever left Google. See `CLAUDE.md`'s Gotchas
section for exactly what this does and doesn't send.

## Keep in mind

- Editing code here doesn't update the live app by itself — Apps Script
  serves the last *deployed version*. After changing anything, you need
  **Deploy → Manage deployments → ✏️ → Version: New version → Deploy**.
- Everything you're likely to want to adjust (tab names, currency symbol,
  transfer-detection words, the insights' tone) lives at the top of
  `Config.gs`. Secrets never go there — they live in Script Properties.
