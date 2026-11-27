// data.js — the household's numbers, and nothing else.
// One job: load the November 2026 data file, hold the household state, and
// answer every derived question (totals, per-envelope spend, safe-to-spend,
// savings rate, who paid what) from that state. No figure on the site is
// written anywhere else: every number the views show comes from here.

const STORAGE_KEY = 'rumahledger-v1';

const DEFAULT_MONTH_START_DAY = 1;

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function embeddedData() {
  if (typeof window !== 'undefined' && window.__RUMAHLEDGER_EMBEDDED__) {
    return clone(window.__RUMAHLEDGER_EMBEDDED__);
  }
  return null;
}

async function loadHouseholdData() {
  try {
    const response = await fetch('data.json', { cache: 'no-store' });
    if (!response.ok) throw new Error('data.json returned ' + response.status);
    const data = await response.json();
    validateData(data);
    return data;
  } catch (error) {
    const fallback = embeddedData();
    if (!fallback) throw error;
    validateData(fallback);
    return fallback;
  }
}

function validateData(data) {
  if (!data || !Array.isArray(data.entries) || !Array.isArray(data.envelopes)) {
    throw new Error('data file is missing entries or envelopes');
  }
  const envelopeIds = new Set(data.envelopes.map((e) => e.id));
  for (const entry of data.entries) {
    if (!envelopeIds.has(entry.category)) {
      throw new Error('entry ' + entry.id + ' names unknown envelope ' + entry.category);
    }
  }
}

// ---------- State ----------

function createState(data) {
  return {
    data: clone(data),
    monthStartDay: data.monthStartDay || DEFAULT_MONTH_START_DAY,
    whatIf: null, // { envelopeId: plannedSpend } — null means "use actual spend"
  };
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      data: state.data,
      monthStartDay: state.monthStartDay,
    }));
  } catch (error) {
    // Private mode or a full store: the site keeps working in memory.
  }
}

function loadSavedState(seed) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw);
    if (!saved || !saved.data || saved.data.month !== seed.month) return null;
    validateData(saved.data);
    return saved;
  } catch (error) {
    return null;
  }
}

function resetState() {
  try { localStorage.removeItem(STORAGE_KEY); } catch (error) { /* in-memory only */ }
}

// ---------- Money ----------

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
function money(amount) {
  return usd.format(amount);
}

function signedMoney(amount) {
  return (amount < 0 ? '-' : '') + usd.format(Math.abs(amount));
}

// ---------- Derived figures: everything below is computed, never stored ----------

function totalIncome(state) {
  return state.data.income.reduce((sum, item) => sum + item.amount, 0);
}

function entriesOf(state, categoryId) {
  return state.data.entries.filter((entry) => entry.category === categoryId);
}

function spentByEnvelope(state) {
  const spent = {};
  for (const envelope of state.data.envelopes) spent[envelope.id] = 0;
  for (const entry of state.data.entries) {
    spent[entry.category] = (spent[entry.category] || 0) + entry.amount;
  }
  return spent;
}

function totalSpent(state) {
  return state.data.entries.reduce((sum, entry) => sum + entry.amount, 0);
}

function totalCap(state) {
  return state.data.envelopes.reduce((sum, envelope) => sum + envelope.cap, 0);
}

function totalSaved(state) {
  return totalIncome(state) - totalSpent(state);
}

function savingsRate(state) {
  const income = totalIncome(state);
  return income > 0 ? totalSaved(state) / income : 0;
}

function envelopeSummary(state) {
  const spent = spentByEnvelope(state);
  return state.data.envelopes.map((envelope) => {
    const used = spent[envelope.id] || 0;
    return {
      ...envelope,
      spent: used,
      remaining: envelope.cap - used,
      usedPct: envelope.cap > 0 ? used / envelope.cap : 0,
      over: used > envelope.cap,
    };
  });
}

function daysInMonth(state) {
  const [year, month] = state.data.month.split('-').map(Number);
  return new Date(year, month, 0).getDate();
}

function daysLeft(state) {
  const asOf = new Date(state.data.asOf + 'T12:00:00');
  return Math.max(0, daysInMonth(state) - asOf.getDate());
}

function dayOfMonth(state) {
  const asOf = new Date(state.data.asOf + 'T12:00:00');
  return asOf.getDate() - state.monthStartDay + 1;
}

function safeToSpendToday(state) {
  const remaining = totalCap(state) - totalSpent(state);
  const left = daysLeft(state);
  return left > 0 ? remaining / left : remaining;
}

function paidByPerson(state, personName) {
  return state.data.entries
    .filter((entry) => entry.payer === personName)
    .reduce((sum, entry) => sum + entry.amount, 0);
}

function billsDue(state) {
  return state.data.bills.filter((bill) => !bill.paid);
}

function billsPaidTotal(state) {
  return state.data.bills
    .filter((bill) => bill.paid)
    .reduce((sum, bill) => sum + bill.amount, 0);
}

function goalsProgress(state) {
  return state.data.goals.map((goal) => ({
    ...goal,
    pct: goal.target > 0 ? goal.saved / goal.target : 0,
    remaining: goal.target - goal.saved,
  }));
}

// What-If: the planner slides planned spend per envelope; the projected
// month re-uses the same arithmetic as the real month, with planned spend
// standing in for actual spend on the envelopes the user moved.

function whatIfTotals(state) {
  const planned = state.whatIf || {};
  const spent = spentByEnvelope(state);
  let projectedSpent = 0;
  for (const envelope of state.data.envelopes) {
    projectedSpent += planned[envelope.id] !== undefined ? planned[envelope.id] : spent[envelope.id];
  }
  const income = totalIncome(state);
  const projectedSaved = income - projectedSpent;
  return {
    projectedSpent,
    projectedSaved,
    projectedRate: income > 0 ? projectedSaved / income : 0,
    projectedSafe: daysLeft(state) > 0 ? (totalCap(state) - projectedSpent) / daysLeft(state) : totalCap(state) - projectedSpent,
  };
}

// Shared split: each earner should carry the month's spend in proportion to
// their income — every income line in the data file, salary and stipend
// alike, counts toward the earner it names; whoever paid more than their
// fair share is owed the difference.

function earnerIncome(state, personName) {
  return state.data.income
    .filter((item) => item.source.indexOf(personName) === 0)
    .reduce((sum, item) => sum + item.amount, 0);
}

function splitSummary(state) {
  const spent = totalSpent(state);
  const earners = state.data.earners.map((earner) => {
    const income = earnerIncome(state, earner.name);
    const paid = paidByPerson(state, earner.name);
    const fairShare = spent * (income / totalIncome(state));
    return { ...earner, income, paid, fairShare, balance: paid - fairShare };
  });
  const [first, second] = earners;
  let settle = null;
  if (first && second) {
    const amount = Math.abs(first.balance);
    if (amount >= 0.01) {
      settle = first.balance > 0
        ? { from: second.name, to: first.name, amount }
        : { from: first.name, to: second.name, amount };
    }
  }
  return { earners, settle };
}

function formatDateLong(isoDate) {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
  });
}

function formatDateShort(isoDate) {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric',
  });
}
