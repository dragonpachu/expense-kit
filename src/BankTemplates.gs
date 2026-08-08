/**
 * BankTemplates.gs — the portable half of the parser.
 *
 * A template is a bank's alert format described as data, not code. To support a
 * new bank you add an entry here (or, without touching code at all, add a row
 * to the Categories sheet's sibling "Patterns" section — see docs/banks.md).
 *
 * Each pattern is tried in order. The first one that matches wins.
 * Named capture groups do the work:
 *   (?<amount>)   required — digits, commas and dots
 *   (?<merchant>) optional — who was paid
 *   (?<account>)  optional — last 4 digits of card/account
 * Anything not captured is left blank rather than guessed.
 */

var BANK_TEMPLATES = {

  // ── India ────────────────────────────────────────────────────────────────
  hdfc_in: {
    label: 'HDFC Bank (India)',
    senders: ['alerts@hdfcbank.net', 'alerts@hdfcbank.bank.in'],
    patterns: [
      { name: 'rupay-cc-upi',
        re: /Rs\.(?<amount>[\d.,]+) has been debited from your .*?Credit Card XX(?<account>\d+) to (?:VPA )?\S+ (?<merchant>.+?) on \d{2}-\d{2}-\d{2}/i,
        payment: 'upi' },
      { name: 'cc-direct',
        re: /Rs\.\s?(?<amount>[\d.,]+) (?:is|has been) debited from your .*?Credit Card ending (?<account>\d+) towards (?<merchant>.+?) on \d{2} \w+, \d{4}/i,
        payment: 'card' },
      { name: 'savings-upi',
        re: /Rs\.(?<amount>[\d.,]+) has been debited from account (?<account>\d+) to VPA \S+ (?<merchant>.+?) on \d{2}-\d{2}-\d{2}/i,
        payment: 'upi' },
      { name: 'cc-upi-vpa-paren',
        re: /Rs\.(?<amount>[\d.,]+) is debited from your .*?Credit Card ending (?<account>\d+) and credited to VPA \S+ \((?<merchant>.+?)\) on/i,
        payment: 'upi' },
      { name: 'savings-upi-paren',
        re: /Rs\.(?<amount>[\d.,]+) is debited from your account ending (?<account>\d+) towards VPA \S+ \((?<merchant>.+?)\) on/i,
        payment: 'upi' },
      { name: 'cc-upi-no-merchant',
        re: /Rs\.(?<amount>[\d.,]+) has been debited from your .*?Credit Card (?:ending )?(?<account>\d+)?\s*Paid to (?<merchant>\S+) Date:/i,
        payment: 'upi' },
      { name: 'debit-card-pos',
        re: /Rs\.(?<amount>[\d.,]+) is debited from your .*?Debit Card ending (?<account>\d+) at (?<merchant>.+?) on/i,
        payment: 'card' }
    ]
  },

  icici_in: {
    label: 'ICICI Bank (India)',
    senders: ['credit_cards@icicibank.com', 'alert@icicibank.com'],
    patterns: [
      { name: 'acct-debit',
        re: /(?:INR|Rs\.?)\s?(?<amount>[\d.,]+) debited from A\/c\s?(?:XX)?(?<account>\d+).*?(?:to|towards)\s(?<merchant>.+?)(?:\.|on)/i,
        payment: 'upi' },
      { name: 'card-spend',
        re: /(?:INR|Rs\.?)\s?(?<amount>[\d.,]+) (?:spent|charged) (?:on|using) .*?Card (?:XX)?(?<account>\d+) (?:on|at) .*?at (?<merchant>.+?)(?:\.|$)/i,
        payment: 'card' }
    ]
  },

  sbi_in: {
    label: 'State Bank of India',
    senders: ['sbiinb@sbi.co.in', 'alerts@sbi.co.in'],
    patterns: [
      { name: 'acct-debit',
        re: /(?:Rs|INR)\.?\s?(?<amount>[\d.,]+) (?:has been )?debited (?:from|to) (?:your )?A\/c\s?(?:X+)?(?<account>\d+).*?(?:transfer to|to)\s(?<merchant>.+?)(?:\.|Ref|$)/i,
        payment: 'upi' }
    ]
  },

  axis_in: {
    label: 'Axis Bank (India)',
    senders: ['alerts@axisbank.com', 'cc.statements@axisbank.com'],
    patterns: [
      { name: 'card-spend',
        re: /(?:INR|Rs\.?)\s?(?<amount>[\d.,]+) (?:spent|debited) .*?(?:Card|A\/c) (?:no\.\s?)?(?:XX)?(?<account>\d+) .*?at (?<merchant>.+?) on/i,
        payment: 'card' }
    ]
  },

  kotak_in: {
    label: 'Kotak Mahindra Bank',
    senders: ['creditcardalerts@kotak.com', 'alerts@kotak.com'],
    patterns: [
      { name: 'card-spend',
        re: /(?:INR|Rs\.?)\s?(?<amount>[\d.,]+) (?:spent|debited) .*?(?:Card|A\/c).*?(?<account>\d{4}).*?(?:at|to) (?<merchant>.+?) on/i,
        payment: 'card' }
    ]
  },

  // ── Generic fallback. Deliberately loose: gets the amount, admits it does ──
  // ── not know the merchant, and lets you fix the row in the app.          ──
  generic: {
    label: 'Generic (amount only)',
    senders: [],
    patterns: [
      { name: 'any-debit',
        re: /(?:INR|Rs\.?|USD|\$|£|€)\s?(?<amount>[\d][\d.,]*)\s*(?:has been |is |was )?(?:debited|spent|charged|paid|withdrawn)/i,
        payment: '' },
      { name: 'debited-trailing-amount',
        re: /(?:debited|spent|charged)\D{0,40}(?:INR|Rs\.?|USD|\$|£|€)\s?(?<amount>[\d][\d.,]*)/i,
        payment: '' }
    ]
  }
};

/** Templates the user can pick from, for the setup sidebar. */
function listBankTemplates() {
  return Object.keys(BANK_TEMPLATES).map(function(k) {
    return { id: k, label: BANK_TEMPLATES[k].label, patterns: BANK_TEMPLATES[k].patterns.length };
  });
}

/**
 * Which templates to try, in order:
 *   the one you chose  →  generic
 * 'auto' tries every template. Slower, but fine at 50 emails a run.
 */
function activeTemplates_() {
  var chosen = prop_(PROP.BANK, 'auto');
  if (chosen === 'auto') {
    return Object.keys(BANK_TEMPLATES).map(function(k) { return BANK_TEMPLATES[k]; });
  }
  var out = [];
  if (BANK_TEMPLATES[chosen]) out.push(BANK_TEMPLATES[chosen]);
  out.push(BANK_TEMPLATES.generic);
  return out;
}
