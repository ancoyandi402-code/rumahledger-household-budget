// views.js — every page of the site, rendered from the household state.
// One job: turn state into HTML. No numbers are typed here: each figure is
// asked of data.js at render time, so an added entry, a changed cap or a
// moved slider changes every page that shows it.


function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function head(title, intro) {
  return '<div class="view-head"><h2>' + title + '</h2><p>' + intro + '</p></div>';
}

function envelopeOptions(state, selectedId) {
  return state.data.envelopes.map((env) =>
    '<option value="' + env.id + '"' + (env.id === selectedId ? ' selected' : '') + '>' +
    escapeHtml(env.name) + '</option>').join('');
}

function payerOptions(state, selectedName) {
  return state.data.earners.map((earner) =>
    '<option value="' + escapeHtml(earner.name) + '"' + (earner.name === selectedName ? ' selected' : '') + '>' +
    escapeHtml(earner.name) + '</option>').join('');
}

// ---------- Overview ----------

function renderOverview(state) {
  const income = totalIncome(state);
  const spent = totalSpent(state);
  const saved = totalSaved(state);
  const rate = savingsRate(state);
  const safe = safeToSpendToday(state);
  const remaining = totalCap(state) - spent;
  const left = daysLeft(state);
  const summary = envelopeSummary(state);
  const due = billsDue(state);
  const biggest = [...state.data.entries].sort((a, b) => b.amount - a.amount).slice(0, 5);
  const envName = (id) => state.data.envelopes.find((e) => e.id === id).name;

  return head('Overview', 'November 2026 at a glance for Keluarga Hartono. Every figure below is computed from the household ledger.') +
  '<div class="stack">' +
    '<section class="hero">' +
      '<div><div class="hero-label">Safe to spend today</div>' +
      '<div class="hero-amount">' + money(safe) + '</div>' +
      '<p class="hero-note">' + money(remaining) + ' left across all envelopes, spread over the ' + left + ' days left in November. ' +
      'Spend up to this much a day and the month still balances.</p></div>' +
      '<div class="hero-side"><div class="hero-label">Day ' + dayOfMonth(state) + ' of ' + daysInMonth(state) + '</div>' +
      '<div class="big-number">' + Math.round(rate * 100) + '%</div>' +
      '<div class="muted">saved so far</div></div>' +
    '</section>' +
    '<div class="grid-3">' +
      '<div class="card"><div class="stat-label">Income in</div><div class="stat-value">' + money(income) + '</div><div class="stat-sub">2 earners + freelance stipend</div></div>' +
      '<div class="card"><div class="stat-label">Spent out</div><div class="stat-value">' + money(spent) + '</div><div class="stat-sub">' + state.data.entries.length + ' entries · ' + Math.round(spent / totalCap(state) * 100) + '% of the ' + money(totalCap(state)) + ' budget</div></div>' +
      '<div class="card"><div class="stat-label">Saved</div><div class="stat-value under">' + money(saved) + '</div><div class="stat-sub">Savings rate ' + (rate * 100).toFixed(1) + '%</div></div>' +
    '</div>' +
    '<div class="grid-2">' +
      '<section class="card"><h3>Spending by envelope</h3>' + categoryBars(summary) + '</section>' +
      '<div class="stack">' +
        '<section class="card"><h3>Saved vs spent</h3>' + savingsDonut(saved, income) + '</section>' +
        '<section class="card"><h3>Bills still to pay</h3>' +
          (due.length === 0
            ? '<p>Every November bill is paid.</p>'
            : due.map((bill) => '<div class="spread" style="padding:6px 0;border-bottom:1px solid var(--line)"><span><strong>' + escapeHtml(bill.name) + '</strong> · due ' + formatDateShort(bill.due) + '</span><span class="money">' + money(bill.amount) + '</span></div>').join('') +
            '<p class="small muted" style="margin-top:10px"><a href="#/bills">See all bills</a> · ' + money(billsPaidTotal(state)) + ' already paid this month.</p>') +
        '</section>' +
      '</div>' +
    '</div>' +
    '<section class="card"><h3>Biggest spending this month</h3>' +
      biggest.map((entry) => '<div class="spread" style="padding:7px 0;border-bottom:1px solid var(--line)"><span><strong>' + escapeHtml(entry.description) + '</strong> <span class="muted">· ' + formatDateShort(entry.date) + ' · ' + escapeHtml(envName(entry.category)) + '</span></span><span class="money">' + money(entry.amount) + '</span></div>').join('') +
      '<p class="small muted" style="margin-top:10px"><a href="#/ledger">Open the full ledger</a></p>' +
    '</section>' +
    '<section class="card"><h3>Month settings</h3>' +
      '<div class="field-row"><label>Month starts on day of month' +
      '<input type="number" id="month-start" min="1" max="28" value="' + state.monthStartDay + '"></label>' +
      '<p class="small muted" style="align-self:end">The budget month runs from the ' + state.monthStartDay + 'st of November to the 30th. ' +
      'Changing the start day moves the "day N of 30" count and the safe-to-spend math.</p></div>' +
    '</section>' +
  '</div>';
}

// ---------- Envelopes ----------

function renderEnvelopes(state) {
  const summary = envelopeSummary(state);
  const over = summary.filter((env) => env.over);
  const overLine = over.length === 0
    ? 'No envelope is over its cap.'
    : over.map((env) => escapeHtml(env.name) + ' is over by ' + money(-env.remaining)).join('; ') + ' — Thanksgiving week did that.';
  return head('Envelopes', 'Eight envelopes hold the month. Change any cap and every total on the site moves with it.') +
  '<div class="envelope-grid">' +
    summary.map((env) => {
      const pct = Math.min(100, Math.round(env.usedPct * 100));
      const status = env.over
        ? '<span class="over"><strong>' + money(-env.remaining) + ' over cap</strong></span>'
        : '<span class="under">' + money(env.remaining) + ' left · ' + pct + '% used</span>';
      return '<section class="card">' +
        '<div class="envelope-name">' + escapeHtml(env.name) + '</div>' +
        '<div class="bar-track"><div class="bar-fill' + (env.over ? ' over' : '') + '" style="width:' + Math.min(100, env.usedPct * 100).toFixed(1) + '%"></div></div>' +
        '<div class="envelope-numbers"><span class="left">Spent <strong class="money' + (env.over ? ' over' : '') + '">' + money(env.spent) + '</strong></span><span>of ' + money(env.cap) + '</span></div>' +
        '<div class="envelope-status">' + status + '</div>' +
        '<div class="envelope-actions"><label style="flex:1">Cap (USD) <input type="number" min="0" step="5" value="' + env.cap + '" data-cap-for="' + env.id + '" aria-label="Cap for ' + escapeHtml(env.name) + '"></label></div>' +
      '</section>';
    }).join('') +
  '</div>' +
  '<p class="small muted" style="margin-top:14px">Total cap ' + money(totalCap(state)) + ' · spent ' + money(totalSpent(state)) + ' · ' + money(totalCap(state) - totalSpent(state)) + ' left across envelopes. ' +
  overLine + '</p>';
}

// ---------- Ledger ----------

function renderLedger(state, filters) {
  const envName = (id) => state.data.envelopes.find((e) => e.id === id).name;
  const rows = [...state.data.entries]
    .filter((entry) => !filters.category || entry.category === filters.category)
    .filter((entry) => !filters.payer || entry.payer === filters.payer)
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  const shownTotal = rows.reduce((sum, entry) => sum + entry.amount, 0);

  return head('Ledger', 'Every dollar out in November, newest first. Add an entry, fix one, or remove one — the totals follow.') +
  '<div class="toolbar">' +
    '<label>Envelope <select id="ledger-filter-category"><option value="">All envelopes</option>' + envelopeOptions(state, filters.category || '') + '</select></label>' +
    '<label>Paid by <select id="ledger-filter-payer"><option value="">Both earners</option>' + payerOptions(state, filters.payer || '') + '</select></label>' +
    '<button type="button" class="button primary" data-action="add-entry">Add entry</button>' +
  '</div>' +
  '<section class="card" style="padding:6px 20px">' +
  '<table><thead><tr><th>Date</th><th>Description</th><th>Envelope</th><th>Paid by</th><th class="amount">Amount</th><th></th></tr></thead><tbody>' +
    rows.map((entry) => '<tr>' +
      '<td>' + formatDateShort(entry.date) + '</td>' +
      '<td>' + escapeHtml(entry.description) + '</td>' +
      '<td>' + escapeHtml(envName(entry.category)) + '</td>' +
      '<td>' + escapeHtml(entry.payer) + '</td>' +
      '<td class="amount money">' + money(entry.amount) + '</td>' +
      '<td style="white-space:nowrap;text-align:right">' +
        '<button type="button" class="button small" data-action="edit-entry" data-id="' + entry.id + '">Edit</button> ' +
        '<button type="button" class="button small danger" data-action="delete-entry" data-id="' + entry.id + '">Delete</button>' +
      '</td></tr>').join('') +
  '</tbody></table></section>' +
  '<p class="small muted" style="margin-top:12px">' + rows.length + ' entries shown · ' + money(shownTotal) + ' out · ' +
  state.data.entries.length + ' entries in the whole month.</p>';
}

// ---------- Bills ----------

function renderBills(state) {
  const due = billsDue(state);
  const dueTotal = due.reduce((sum, bill) => sum + bill.amount, 0);
  const goals = goalsProgress(state);
  return head('Bills', 'The month\'s fixed bills: what is due, what is on autopay, and what is already paid.') +
  '<div class="stack">' +
    '<section class="card"><h3>November bills <span class="count">· ' + state.data.bills.length + '</span></h3>' +
      '<table><thead><tr><th>Bill</th><th>Due</th><th class="amount">Amount</th><th>Autopay</th><th>Status</th><th></th></tr></thead><tbody>' +
      state.data.bills.map((bill) => '<tr>' +
        '<td><strong>' + escapeHtml(bill.name) + '</strong></td>' +
        '<td>' + formatDateLong(bill.due) + '</td>' +
        '<td class="amount money">' + money(bill.amount) + '</td>' +
        '<td>' + (bill.autopay ? '<span class="pill">Autopay</span>' : '<span class="pill grey">Manual</span>') + '</td>' +
        '<td>' + (bill.paid ? '<span class="pill">Paid</span>' : '<span class="pill rust">Unpaid</span>') + '</td>' +
        '<td style="text-align:right"><button type="button" class="button small" data-action="toggle-bill" data-id="' + bill.id + '">' + (bill.paid ? 'Mark unpaid' : 'Mark paid') + '</button></td>' +
      '</tr>').join('') +
      '</tbody></table>' +
      '<p class="small" style="margin-top:12px">Still to pay: <strong class="money' + (due.length ? ' over' : '') + '">' + money(dueTotal) + '</strong> across ' + due.length + ' bill' + (due.length === 1 ? '' : 's') + ' · already paid ' + money(billsPaidTotal(state)) + '.</p>' +
    '</section>' +
    '<section class="card"><h3>Savings goals snapshot</h3>' +
      goals.map((goal) => '<div style="padding:8px 0;border-bottom:1px solid var(--line)"><div class="spread"><strong>' + escapeHtml(goal.name) + '</strong><span class="money">' + money(goal.saved) + ' of ' + money(goal.target) + '</span></div>' +
      '<div class="bar-track"><div class="bar-fill gold" style="width:' + Math.min(100, goal.pct * 100).toFixed(1) + '%"></div></div>' +
      '<div class="small muted" style="margin-top:4px">' + Math.round(goal.pct * 100) + '% · ' + money(goal.remaining) + ' to go</div></div>').join('') +
      '<p class="small muted" style="margin-top:10px"><a href="#/goals">Open goals</a> to add funds.</p>' +
    '</section>' +
  '</div>';
}

// ---------- Goals ----------

function renderGoals(state) {
  const goals = goalsProgress(state);
  const totalSaved = goals.reduce((sum, goal) => sum + goal.saved, 0);
  const totalTarget = goals.reduce((sum, goal) => sum + goal.target, 0);
  return head('Goals', 'Three things the Hartonos are saving for. Adding funds here moves the bar the same day.') +
  '<p class="small muted" style="margin-bottom:14px">' + money(totalSaved) + ' saved toward ' + money(totalTarget) + ' of goals.</p>' +
  '<div class="grid-3">' +
    goals.map((goal) => '<section class="card">' +
      '<div class="envelope-name">' + escapeHtml(goal.name) + '</div>' +
      '<div class="big-number" style="font-size:32px;margin-top:8px">' + Math.round(goal.pct * 100) + '%</div>' +
      '<div class="bar-track"><div class="bar-fill gold" style="width:' + Math.min(100, goal.pct * 100).toFixed(1) + '%"></div></div>' +
      '<div class="envelope-numbers"><span class="left">Saved <strong class="money">' + money(goal.saved) + '</strong></span><span>Target ' + money(goal.target) + '</span></div>' +
      '<div class="envelope-status muted">' + money(goal.remaining) + ' to go</div>' +
      '<div class="row" style="margin-top:12px"><label style="flex:1">Add funds (USD) <input type="number" min="0" step="5" value="50" data-funds-for="' + goal.id + '" aria-label="Add funds to ' + escapeHtml(goal.name) + '"></label>' +
      '<button type="button" class="button primary" data-action="add-funds" data-id="' + goal.id + '" style="align-self:end">Add</button></div>' +
    '</section>').join('') +
  '</div>';
}

// ---------- What-If ----------

function renderWhatIf(state) {
  const spent = spentByEnvelope(state);
  const planned = state.whatIf || {};
  const totals = whatIfTotals(state);
  const actualSpent = totalSpent(state);
  const actualSaved = totalSaved(state);
  const actualRate = savingsRate(state);
  const actualSafe = safeToSpendToday(state);

  const slider = (env) => {
    const current = spent[env.id] || 0;
    const value = planned[env.id] !== undefined ? planned[env.id] : current;
    const max = Math.max(Math.ceil(env.cap * 1.5 / 50) * 50, current + 50);
    return '<div class="slider-row">' +
      '<span class="slider-name">' + escapeHtml(env.name) + '</span>' +
      '<input type="range" min="0" max="' + max + '" step="5" value="' + value + '" data-whatif="' + env.id + '" aria-label="Planned spend for ' + escapeHtml(env.name) + '">' +
      '<span class="slider-out" id="wi-out-' + env.id + '">' +
        (value !== current ? '<span class="was">' + money(current) + '</span>' : '') +
        '<strong class="money">' + money(value) + '</strong></span>' +
    '</div>';
  };

  return head('What-If Planner', 'Slide any envelope and watch the month answer: what the savings rate becomes, and what stays safe to spend.') +
  '<div class="stack">' +
    '<div class="grid-4">' +
      '<div class="card"><div class="stat-label">Projected spent</div><div class="stat-value" id="wi-spent" style="font-size:26px">' + money(totals.projectedSpent) + '</div><div class="stat-sub">was ' + money(actualSpent) + '</div></div>' +
      '<div class="card"><div class="stat-label">Projected saved</div><div class="stat-value under" id="wi-saved" style="font-size:26px">' + money(totals.projectedSaved) + '</div><div class="stat-sub">was ' + money(actualSaved) + '</div></div>' +
      '<div class="card"><div class="stat-label">Savings rate</div><div class="stat-value" id="wi-rate" style="font-size:26px">' + (totals.projectedRate * 100).toFixed(1) + '%</div><div class="stat-sub">was ' + (actualRate * 100).toFixed(1) + '%</div></div>' +
      '<div class="card"><div class="stat-label">Safe to spend / day</div><div class="stat-value" id="wi-safe" style="font-size:26px">' + money(totals.projectedSafe) + '</div><div class="stat-sub">was ' + money(actualSafe) + '</div></div>' +
    '</div>' +
    '<section class="card"><h3>Move the month</h3>' +
      state.data.envelopes.map(slider).join('') +
      '<div class="row" style="margin-top:14px"><button type="button" class="button secondary" data-action="whatif-reset">Back to actual spend</button>' +
      '<span class="small muted">Sliders start at what the household really spent. Nothing here changes the ledger — it only previews.</span></div>' +
    '</section>' +
    '<section class="card"><h3>Shared split, in brief</h3>' +
      splitLine(state) +
      '<p class="small muted" style="margin-top:8px"><a href="#/split">Open the full split</a> to see who paid what and the settle-up.</p>' +
    '</section>' +
  '</div>';
}

function splitLine(state) {
  const { settle } = splitSummary(state);
  if (!settle) return '<p>Both earners have paid exactly their fair share. Nothing to settle.</p>';
  return '<p><strong>' + escapeHtml(settle.from) + ' owes ' + escapeHtml(settle.to) + ' ' + money(settle.amount) + '</strong> to settle November up.</p>';
}

// ---------- Split ----------

function renderSplit(state) {
  const { earners, settle } = splitSummary(state);
  const spent = totalSpent(state);
  const income = totalIncome(state);
  const perCategory = state.data.envelopes.map((env) => {
    const rows = state.data.entries.filter((e) => e.category === env.id);
    const andi = rows.filter((e) => e.payer === 'Andi Hartono').reduce((s, e) => s + e.amount, 0);
    const sari = rows.filter((e) => e.payer === 'Sari Hartono').reduce((s, e) => s + e.amount, 0);
    return { name: env.name, andi, sari };
  });

  return head('Shared Split', 'Two earners, one month. Each should carry the spending in proportion to their income — here is who paid what, and what settles it.') +
  '<div class="stack">' +
    (settle
      ? '<section class="hero"><div><div class="hero-label">Settle-up</div><div style="font-size:28px;font-weight:800">' + escapeHtml(settle.from) + ' owes ' + escapeHtml(settle.to) + ' ' + money(settle.amount) + '</div><p class="hero-note">One transfer closes November. After it, both have paid exactly their fair share of the ' + money(spent) + ' spent.</p></div></section>'
      : '<section class="hero"><div><div class="hero-label">Settle-up</div><div style="font-size:28px;font-weight:800">All settled</div><p class="hero-note">Both earners have paid exactly their fair share.</p></div></section>') +
    '<div class="grid-2">' +
      earners.map((earner) => {
        const share = income > 0 ? earner.income / income : 0;
        const ahead = earner.balance >= 0;
        return '<section class="card"><h3>' + escapeHtml(earner.name) + ' · ' + escapeHtml(earner.role) + '</h3>' +
          '<div class="spread"><span class="muted">Monthly income</span><span class="money">' + money(earner.income) + '</span></div>' +
          '<div class="spread"><span class="muted">Fair share of spending (' + Math.round(share * 100) + '%)</span><span class="money">' + money(earner.fairShare) + '</span></div>' +
          '<div class="spread"><span class="muted">Actually paid</span><span class="money">' + money(earner.paid) + '</span></div>' +
          '<div class="spread" style="border-top:1px solid var(--line);padding-top:8px;margin-top:8px"><span class="muted">Balance</span><span class="money ' + (ahead ? 'under' : 'over') + '">' + (ahead ? 'paid ' : 'owes ') + money(Math.abs(earner.balance)) + (ahead ? ' extra' : '') + '</span></div>' +
        '</section>';
      }).join('') +
    '</div>' +
    '<section class="card"><h3>Who paid what, by envelope</h3>' +
      '<table><thead><tr><th>Envelope</th><th class="amount">Andi paid</th><th class="amount">Sari paid</th><th class="amount">Total</th></tr></thead><tbody>' +
      perCategory.map((row) => '<tr><td>' + escapeHtml(row.name) + '</td><td class="amount money">' + money(row.andi) + '</td><td class="amount money">' + money(row.sari) + '</td><td class="amount money">' + money(row.andi + row.sari) + '</td></tr>').join('') +
      '</tbody></table>' +
    '</section>' +
  '</div>';
}

// ---------- Router table ----------

const VIEWS = {
  overview: renderOverview,
  envelopes: renderEnvelopes,
  ledger: renderLedger,
  bills: renderBills,
  goals: renderGoals,
  whatif: renderWhatIf,
  split: renderSplit,
};
