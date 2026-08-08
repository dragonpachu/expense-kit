# Making it read your bank

Every bank words its alert emails differently, and no two of them agree on
where the amount goes, whether the merchant is named, or how the date is
written. This is the one part of the kit that can't be universal.

So it works in three tiers, and you should stop at the first one that works.

---

## Tier 1 — a template that already exists

`src/BankTemplates.gs` ships patterns for:

| id | Bank |
|---|---|
| `hdfc_in` | HDFC Bank (India) |
| `icici_in` | ICICI Bank (India) |
| `sbi_in` | State Bank of India |
| `axis_in` | Axis Bank (India) |
| `kotak_in` | Kotak Mahindra Bank |
| `generic` | Anything — amount only |

Out of the box `BANK_TEMPLATE` is `auto`, which tries all of them and takes the
first match. That's fine at fifty emails a run and means most people never
touch this file.

If you want to pin it to your bank — slightly faster, and no chance of another
bank's pattern grabbing a match first — set `BANK_TEMPLATE` to the id in
**Project Settings → Script properties**.

**Check it worked:** run **Expense tracker → Fetch emails now**, then look at
your `Expenses` tab. Rows with an amount *and* a merchant name in the Note
column mean a template matched properly.

---

## Tier 2 — the generic pattern

If no bank template matches, the generic one looks for a currency amount next
to a word like *debited*, *spent*, *charged* or *withdrawn*. It gets the number
right and leaves the merchant blank.

That's a deliberate trade. A wrong merchant name is worse than a missing one —
you'd never spot it. A blank note shows up in the queue and you type two words.

If most of your rows land like this, spend ten minutes on tier 3.

---

## Tier 3 — write your own pattern

Open one of your bank's alert emails and copy the sentence with the amount in
it. Say it reads:

> Rs.450.00 debited from A/c XX1234 towards CITY TRANSIT on 12-08-26.

Add an entry to `BANK_TEMPLATES` in `src/BankTemplates.gs`:

```js
mybank: {
  label: 'My Bank',
  senders: ['alerts@mybank.com'],
  patterns: [
    { name: 'acct-debit',
      re: /Rs\.(?<amount>[\d.,]+) debited from A\/c XX(?<account>\d+) towards (?<merchant>.+?) on/i,
      payment: 'upi' }
  ]
}
```

Three rules and you're done:

- **`(?<amount>[\d.,]+)`** is required. Everything else is optional.
- **`(?<merchant>.+?)`** is lazy — it stops at the next fixed word, here `on`.
  Without the `?` it swallows the rest of the email.
- Escape the characters regex cares about: `.` becomes `\.`, `/` becomes `\/`.

Then set `BANK_TEMPLATE` to `mybank` and test before trusting it:

1. In `src/Parser.gs`, paste your real alert text into `testParser()`.
2. Run `testParser` from the editor.
3. Open **Execution log**. You want to see your amount and merchant. If you see
   `No pattern matched`, your pattern is too strict — start by matching just the
   amount, confirm that works, then add the merchant part.

Most banks need two or three patterns: one for card spend, one for UPI or
transfers, sometimes one for ATM withdrawals. Add them to the same `patterns`
array; they're tried in order.

---

## Tier 4 — let a model read it

Set `ANTHROPIC_API_KEY` in **Script properties** and anything the patterns miss
gets read by `claude-haiku`, which handles formats nobody wrote a pattern for.

**The trade, stated plainly:** it only runs on emails the patterns already
missed, so the cost is a fraction of a cent a month and the latency doesn't
matter on a background trigger. But it sends that email body — amount, merchant,
last four digits of your account — to a third-party API. It's also
non-deterministic: the same email could parse slightly differently twice.

If you'd rather no financial email ever left Google, leave the key unset. Misses
land in `ParseErrors` with the subject line, and you either add a pattern or
type the row in by hand. Nothing is lost silently either way.

---

## Reading ParseErrors

Every row in that tab is money that isn't in your totals. Three columns: when,
the email subject, and why it failed.

- **"No pattern matched"** on the same subject repeatedly → that's a format
  worth a pattern. Tier 3.
- **One-off odd subjects** → usually a statement or promo that got caught by
  your Gmail filter. Tighten the filter.
- **An actual error message** → open **Executions** in the editor for the stack
  trace.

Clear the tab once you've dealt with a batch. It's a to-do list, not a log.
