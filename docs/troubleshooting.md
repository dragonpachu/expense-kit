# When something's wrong

## Nothing appears after "Fetch emails now"

Work down this list — it's almost always the first one.

1. **Is the label spelled exactly `expenses/auto`?** Gmail labels are
   case-sensitive and the slash makes a nested label, not a slash in a name.
2. **Are there actually emails carrying it?** Click the label in Gmail's
   sidebar. If it's empty, your filter isn't matching — check the sender
   address on a real alert.
3. **Did the run error?** Editor → **Executions**. A red row shows what threw.
4. **Check `ParseErrors`.** Emails arrived but no pattern matched → see
   [`banks.md`](banks.md).

## Everything imported twice

The script remembers message ids so this shouldn't happen. If you re-imported
history deliberately, delete the duplicate rows in the sheet and leave the
memory alone. Only run `clearProcessedIds` if you *want* previously-read mail
read again.

## "Unauthorized" from the app link

The link's token no longer matches. Run **Expense tracker → Show my web app
link** for the current one, and update anywhere you saved it — home screen,
shortcut, widget.

## The app link stopped working after I changed the code

Apps Script serves the deployed *version*, not your latest edit. **Deploy →
Manage deployments → ✏️ → Version: New version → Deploy**. The URL stays the
same.

## Insights say "In hand is not filled in"

The `Budget` tab's top block is blank. Fill in Income, Fixed expenses and Card
bills for the month — Spent and In hand calculate from them.

## The trend chart is flat or empty

It needs dates it can read. Check column A on `Expenses` is real dates
(right-aligned), not text (left-aligned). If they're text, select the column
and **Format → Number → Date**.

## Insights sound robotic

That's the rule-based fallback — you have no `ANTHROPIC_API_KEY` set, or the
API call failed. Both are fine; the numbers are identical either way. Editor →
**Executions** shows API errors if you did set a key.

## My month's total looks too high

In order of likelihood:

1. **A card bill payment got counted.** Paying the card fires a debit alert.
   It should be excluded automatically — check the wording your bank uses
   against `EXCLUDE_NOTE_RX` in `Config.gs`.
2. **A transfer between your own accounts.** Same fix.
3. **A refund you're not seeing.** Refunds arrive as credits and aren't read at
   all, so a month with returns always reads high.

## My month's total looks too low

Check `ParseErrors` — that's the tab that tells you what's missing. And
remember cash only counts if you logged it.

## Trigger stopped running

Google disables triggers after repeated failures, and emails you when it does.
Editor → **Triggers** to see it. Fix the underlying error, delete the trigger,
and re-run **Create 30-minute email trigger**.

## Starting over

Delete the four tabs and run `setup` again. Your Script Properties survive, so
your token and app link keep working.
