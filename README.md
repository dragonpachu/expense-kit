# Expense kit

A personal expense tracker that lives entirely in your own Google account.

Two ways in — your bank's alert emails get read automatically, and a phone
shortcut logs the cash the bank never sees. One app to sort them, see where the
month is going, and get told whether you'll make it to payday.

Nothing runs on anyone else's server. No account to create. No subscription.

---

## What you get

| Piece | What it does |
|---|---|
| **Email ingest** | Every 30 minutes, reads bank alerts you've labelled in Gmail and files them as rows |
| **Phone shortcut** | One tap to log cash spend that produces no email |
| **Categorise queue** | The rows waiting on you, with one-tap category buttons |
| **Budget summary** | Income, card bills, spent, in hand |
| **Spend pace** | This month's running total against your usual range |
| **Insights** | Four plain-language bullets on whether you'll hit your month-end target |

---

## Before you start

You need about 40 minutes, a Google account, and a bank that emails you when
money leaves your account. That's it. You do **not** need to know how to code —
you'll copy some files and click some buttons.

Optional: an [Anthropic API key](https://console.anthropic.com) makes the
insights read like a person wrote them. Without one you still get insights,
just written by fixed rules instead. Skip it on your first pass.

---

## Setup

### 1. Make the spreadsheet

Go to [sheets.new](https://sheets.new). Name it something like `Money`.

That's the whole step — the tabs build themselves in a moment.

### 2. Open the script editor

In your new sheet: **Extensions → Apps Script**.

A code editor opens in a new tab. Delete whatever is in `Code.gs`.

### 3. Copy the files in

For each file in this repo's `src/` folder, add a file in the editor with the
same name and paste the contents in.

- Use the **+** next to "Files" → **Script** for each `.gs` file
  (`Config`, `Setup`, `BankTemplates`, `Parser`, `Ingest`, `Sheets`, `Trend`,
  `Insights`, `WebApp`)
- Use **+** → **HTML** for `index`
- Apps Script adds the extension itself, so name it `Config`, not `Config.gs`

> Comfortable with a terminal? `npm i -g @google/clasp`, `clasp login`, copy
> `.clasp.json.example` to `.clasp.json`, paste your Script ID from
> **Project Settings**, then `clasp push`. Same result in ten seconds.

### 4. Build the tabs

In the editor's function dropdown pick **`setup`**, then click **Run**.

Google asks you to authorise the script the first time. It's your own script
asking for access to your own sheet and mail — click through
**Review permissions → (your account) → Advanced → Go to (project) → Allow**.

Check your spreadsheet. Four tabs now exist: `Expenses`, `Budget`,
`Categories`, `ParseErrors`. Your private access token has been generated and
stored where only your script can read it.

### 5. Make it a web app

**Deploy → New deployment → ⚙️ → Web app**

| Field | Set it to |
|---|---|
| Execute as | **Me** |
| Who has access | **Anyone** |

Click **Deploy**.

> "Anyone" sounds alarming and deserves a word. It means anyone who has the
> *exact* link, which includes a 32-character random token. Without the token
> the app returns `Unauthorized`. Google offers no middle setting for
> "anyone signed in with a link", so the token is the lock. Treat the link like
> a password: don't post it anywhere, and if it ever leaks run `rotateToken`
> from the editor to invalidate it.

Back in the sheet, reload the page. A new **Expense tracker** menu appears.
Choose **Expense tracker → Show my web app link** and save that link — it's
your app. Add it to your phone's home screen.

### 6. Tell Gmail which emails to catch

In Gmail on a computer:

1. Find one alert email from your bank.
2. Note the sender address (something like `alerts@yourbank.com`).
3. Click the search box's filter icon. Put that address in **From**. Click
   **Create filter**.
4. Tick **Apply the label** → **New label** → type `expenses/auto` → **Create**.
5. Tick **Also apply to matching conversations** if you want your history
   imported. Click **Create filter**.
6. Create a second label called `expenses/auto/done` (Gmail's left sidebar,
   **More → Create new label**). Processed mail moves here so nothing is read
   twice.

> Only label the *transaction alerts*. If you also catch statements, offers and
> OTPs, the script ignores them, but your `ParseErrors` tab gets noisy.

### 7. Turn on the every-30-minutes run

In your sheet: **Expense tracker → Create 30-minute email trigger**.

Then **Expense tracker → Fetch emails now** to test it immediately. Open the
app link — your recent spending should be sitting in the queue waiting for
categories.

### 8. Put the shortcut on your phone

See [`docs/shortcut.md`](docs/shortcut.md). It takes five minutes and is the
difference between tracking most of your spending and tracking all of it.

---

## Using it

**Each day** — open the app, tap a category on anything in the queue. Ten
seconds. Add any cash you spent using the Add box.

**Each month** — fill in Income, Fixed expenses and Card bills at the top of the
`Budget` tab. Everything else calculates itself. Glance at `ParseErrors`: every
row there is spend that never made it into your totals.

---

## What it deliberately doesn't do

- **It doesn't guess categories.** A keyword map that thinks every "SUPERMART
  RETAIL PVT" is groceries will file your phone bill under fruit and you'll
  never notice. You confirm each one; it takes seconds and the data stays
  trustworthy.
- **It doesn't see refunds.** Banks send those as credit alerts and this reads
  debits. A month with returns will read high.
- **It doesn't know a card repayment isn't shopping.** Paying your card bill
  fires a debit alert. Anything matching "card bill" or "self transfer" is left
  out of the pace chart, and the app tells you how much it left out rather than
  quietly adjusting. Tune those words in `Config.gs` if your bank words it
  differently.
- **It doesn't track what you don't tell it.** Cash spend exists only if you log
  it. A low cash number means you forgot, not that you were frugal.

---

## Configuration

Everything adjustable is at the top of `Config.gs`: tab names, column order,
currency symbol, how many months of history form the "usual range", the words
that mark a row as a transfer, and the voice the insights are written in.

Secrets never go in that file. They live in **Project Settings → Script
properties**, which belong to your copy alone:

| Property | Needed? | What it is |
|---|---|---|
| `ACCESS_TOKEN` | auto | Created by `setup()`. The lock on your app link. |
| `IN_HAND_FLOOR` | auto | Your month-end target. Change it from the app. |
| `BANK_TEMPLATE` | auto | `auto`, or a specific bank id. See `docs/banks.md`. |
| `ANTHROPIC_API_KEY` | optional | Add by hand for AI-written insights. |

---

## When your bank isn't supported

Read [`docs/banks.md`](docs/banks.md). Short version: the kit ships templates
for several banks, falls back to a generic amount-only pattern for the rest,
and can optionally have a language model read the awkward ones. Adding your own
bank is about ten lines of pattern.

## When something's wrong

[`docs/troubleshooting.md`](docs/troubleshooting.md).

---

## Repo layout

```
src/
  Config.gs         all settings; the only file most people edit
  Setup.gs          builds the tabs, generates your token, sheet menu
  BankTemplates.gs  per-bank alert formats, as data
  Parser.gs         template match → generic match → optional LLM
  Ingest.gs         the Gmail loop and its 30-minute trigger
  Sheets.gs         reads and writes against the Expenses tab
  Trend.gs          daily spend vs the previous months
  Insights.gs       AI insights, with a rule-based fallback
  WebApp.gs         the single HTTP entry point and its token check
  index.html        the whole interface
test/
  parser.test.js    offline check of every bank pattern (node test/parser.test.js)
docs/
  banks.md          adding or fixing a bank's alert format
  shortcut.md       building the phone shortcut
  troubleshooting.md
```

MIT licensed. It's your money and your copy — change anything.
