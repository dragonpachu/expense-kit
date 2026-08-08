# The phone shortcut

Your bank tells you about card and UPI spend. It has no idea about the ₹40 tea
you paid for in coins. That gap is the single biggest source of "where did my
money go" — and it's a five-minute fix.

There's no iCloud link to install here, on purpose: a shared shortcut would
carry whoever built it's app link inside it, which is the same as handing out
their password. Building it yourself takes five minutes and the link stays
yours.

---

## Get your link

In your spreadsheet: **Expense tracker → Show my web app link**.

It looks like:

```
https://script.google.com/macros/s/AKfy…/exec?token=3f9c…
```

Copy it. Treat it like a password.

---

## Build it (iPhone, Shortcuts app)

1. Open **Shortcuts** → **+** → name it **Spend**.
2. Add **Ask for Input**
   - Input type: **Number**
   - Prompt: `How much?`
3. Add another **Ask for Input**
   - Input type: **Text**
   - Prompt: `What for?`
4. Add **Text**, and paste your link, then append the parameters:

```
https://script.google.com/macros/s/AKfy…/exec?token=3f9c…&action=add&payment=cash&amount=[AMOUNT]&note=[NOTE]
```

   Replace `[AMOUNT]` and `[NOTE]` by tapping the variable bar above the
   keyboard and picking **Provided Input** from steps 2 and 3 respectively.

5. Add **URL Encode**, set it to encode the **Text** from step 4.
6. Add **Get Contents of URL**. Method **GET**.
7. Add **Show Result** so you see the confirmation.

Tap ▶ to test. You should see `Added ₹40` and the row should appear in the app.

### Make it one tap

- **Home screen:** shortcut's ⋯ → Share → **Add to Home Screen**
- **Back tap:** Settings → Accessibility → Touch → Back Tap → Double Tap → Spend
- **"Hey Siri, spend"** works with no setup — the shortcut name is the phrase

Back tap is the one that actually gets used. Two taps on the back of the phone
while you're still standing at the counter.

---

## Add a category picker (optional)

Between steps 3 and 4, add **Choose from List** with your category names typed
in, then add `&category=` to the URL with that variable. Skip it if you'd
rather categorise later in the app — the queue handles uncategorised rows
perfectly well, and it's one less tap when you're in a hurry.

---

## Other useful endpoints

Same link, different `action`:

| Add to the URL | What you get |
|---|---|
| `&action=summary` | Today's and this month's totals as text |
| `&action=count` | How many rows are waiting for a category |

A widget running `&action=summary` on your home screen is a decent nudge.

---

## Android

Same idea with [HTTP Shortcuts](https://http-shortcuts.rmy.ch/) or Tasker:
a GET request to the same URL with `amount` and `note` filled from prompts.

---

## If it stops working

- **`Unauthorized`** → your token changed (did you run `rotateToken`?). Get the
  link again and update the shortcut.
- **Nothing happens** → make sure **URL Encode** sits between the Text and Get
  Contents steps. Spaces in the note will break the request without it.
- **Wrong amount** → check the first Ask for Input is set to **Number**, not
  Text.
