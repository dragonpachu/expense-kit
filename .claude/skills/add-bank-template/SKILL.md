---
name: add-bank-template
description: Add or fix a bank's alert-email regex pattern in src/BankTemplates.gs. Use when the user wants to support a new bank, or when ParseErrors keeps showing "No pattern matched" for the same sender.
---

Follow the tiered approach documented in `docs/banks.md`. Read that file first if you haven't already — it's short and has the authoritative rules.

1. **Ask for a real sample.** Get the actual (or a redacted) sentence from the bank's alert email that contains the amount — e.g. `Rs.450.00 debited from A/c XX1234 towards CITY TRANSIT on 12-08-26.` Don't invent a format from guesswork.

2. **Check tier 1** — is there already a template for this bank in `BANK_TEMPLATES` in `src/BankTemplates.gs`? If so, the fix is usually adding a new pattern to its `patterns` array (banks often need separate patterns for card spend, UPI/transfers, and ATM withdrawals), not a new top-level entry.

3. **Write the pattern:**
   - `(?<amount>[\d.,]+)` is required in every pattern.
   - Use lazy quantifiers for `(?<merchant>.+?)` so it stops at the next fixed word instead of swallowing the rest of the email.
   - Escape regex metacharacters in literal text: `.` → `\.`, `/` → `\/`.
   - New patterns go in the same `patterns` array as existing ones for that bank; add a new top-level key only for a bank that isn't in the file yet, with `label`, `senders`, and `patterns`.

4. **Test before trusting it** — this cannot be verified by guessing:
   - Paste the real alert text into `testParser()` in `src/Parser.gs`.
   - This only runs inside the Apps Script editor (there's no local way to invoke it), so ask the user to run `testParser` from the editor and check the **Execution log**.
   - If it logs `No pattern matched`, the pattern is too strict — suggest matching just the amount first, confirm that works, then add the merchant group back.

5. **After the pattern is confirmed working**, remind the user to run `node test/parser.test.js` (or let the auto-test hook do it if editing triggered it) to make sure the change didn't break existing bank patterns, and to set `BANK_TEMPLATE` to the bank's id in Script Properties if they want to skip the `auto` try-everything path.
