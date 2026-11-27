// main.js — the site's wiring, and nothing else.
// One job: boot the state, route between views, and answer every click,
// change and keystroke the views offer. All figures stay in data.js;
// this file only moves them onto the page and back into state.


const viewEl = document.getElementById('view');
const backdrop = document.getElementById('modal-backdrop');
const entryForm = document.getElementById('entry-form');
const modalTitle = document.getElementById('modal-title');

let state = null;
let ledgerFilters = { category: '', payer: '' };
let editingEntryId = null;

function route() {
  const hash = (location.hash || '#/overview').replace(/^#\//, '');
  return VIEWS[hash] ? hash : 'overview';
}

function render() {
  const current = route();
  document.querySelectorAll('.tabs a').forEach((link) => {
    link.classList.toggle('active', link.dataset.route === current);
  });
  const renderer = VIEWS[current];
  viewEl.innerHTML = current === 'ledger'
    ? renderer(state, ledgerFilters)
    : renderer(state);
  document.getElementById('month-label').textContent = state.data.monthLabel;
  document.getElementById('asof-label').textContent = formatDateLong(state.data.asOf);
}

function persist() {
  saveState(state);
}

function nextEntryId() {
  const max = state.data.entries.reduce((top, entry) => {
    const n = parseInt(entry.id.slice(1), 10);
    return Number.isFinite(n) && n > top ? n : top;
  }, 0);
  return 'e' + String(max + 1).padStart(2, '0');
}

function openEntryModal(entry) {
  editingEntryId = entry ? entry.id : null;
  modalTitle.textContent = entry ? 'Edit entry' : 'Add entry';
  entryForm.date.value = entry ? entry.date : state.data.asOf;
  entryForm.description.value = entry ? entry.description : '';
  entryForm.amount.value = entry ? entry.amount : '';
  const categorySelect = document.getElementById('entry-category');
  categorySelect.innerHTML = state.data.envelopes.map((env) =>
    '<option value="' + env.id + '"' + (entry && entry.category === env.id ? ' selected' : '') + '>' +
    escapeHtml(env.name) + '</option>').join('');
  const payerSelect = document.getElementById('entry-payer');
  payerSelect.innerHTML = payerOptions(state, entry ? entry.payer : state.data.earners[0].name);
  backdrop.hidden = false;
  entryForm.description.focus();
}

function closeEntryModal() {
  backdrop.hidden = true;
  editingEntryId = null;
  entryForm.reset();
}

function submitEntry(event) {
  event.preventDefault();
  const form = new FormData(entryForm);
  const amount = Math.round(parseFloat(form.get('amount')) * 100) / 100;
  if (!Number.isFinite(amount) || amount <= 0) return;
  const values = {
    date: String(form.get('date')),
    description: String(form.get('description')).trim(),
    amount,
    category: String(form.get('category')),
    payer: String(form.get('payer')),
  };
  if (!values.description) return;
  if (editingEntryId) {
    const entry = state.data.entries.find((item) => item.id === editingEntryId);
    if (entry) Object.assign(entry, values);
  } else {
    state.data.entries.push({ id: nextEntryId(), ...values });
  }
  persist();
  closeEntryModal();
  render();
}

function deleteEntry(id) {
  const entry = state.data.entries.find((item) => item.id === id);
  if (!entry) return;
  if (!window.confirm('Delete "' + entry.description + '" (' + money(entry.amount) + ')?')) return;
  state.data.entries = state.data.entries.filter((item) => item.id !== id);
  persist();
  render();
}

function updateCap(envelopeId, value) {
  const envelope = state.data.envelopes.find((item) => item.id === envelopeId);
  if (!envelope) return;
  const cap = Math.max(0, Math.round(parseFloat(value) || 0));
  envelope.cap = cap;
  persist();
  render();
}

function toggleBill(billId) {
  const bill = state.data.bills.find((item) => item.id === billId);
  if (!bill) return;
  bill.paid = !bill.paid;
  persist();
  render();
}

function addFunds(goalId, input) {
  const goal = state.data.goals.find((item) => item.id === goalId);
  if (!goal) return;
  const amount = Math.round(parseFloat(input.value) * 100) / 100;
  if (!Number.isFinite(amount) || amount <= 0) return;
  goal.saved = Math.round((goal.saved + amount) * 100) / 100;
  persist();
  render();
}

function updateWhatIf(envelopeId, value) {
  const spent = spentByEnvelope(state);
  if (!state.whatIf) {
    state.whatIf = {};
    for (const env of state.data.envelopes) state.whatIf[env.id] = spent[env.id] || 0;
  }
  state.whatIf[envelopeId] = Math.max(0, Math.round(parseFloat(value) || 0));
  const totals = whatIfTotals(state);
  const out = document.getElementById('wi-out-' + envelopeId);
  if (out) {
    const current = spent[envelopeId] || 0;
    const planned = state.whatIf[envelopeId];
    out.innerHTML = (planned !== current ? '<span class="was">' + money(current) + '</span>' : '') +
      '<strong class="money">' + money(planned) + '</strong>';
  }
  const set = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
  set('wi-spent', money(totals.projectedSpent));
  set('wi-saved', money(totals.projectedSaved));
  set('wi-rate', (totals.projectedRate * 100).toFixed(1) + '%');
  set('wi-safe', money(totals.projectedSafe));
}

function bindEvents() {
  window.addEventListener('hashchange', render);

  viewEl.addEventListener('click', (event) => {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    const action = target.dataset.action;
    if (action === 'add-entry') openEntryModal(null);
    if (action === 'edit-entry') {
      const entry = state.data.entries.find((item) => item.id === target.dataset.id);
      if (entry) openEntryModal(entry);
    }
    if (action === 'delete-entry') deleteEntry(target.dataset.id);
    if (action === 'toggle-bill') toggleBill(target.dataset.id);
    if (action === 'add-funds') {
      const input = viewEl.querySelector('[data-funds-for="' + target.dataset.id + '"]');
      if (input) addFunds(target.dataset.id, input);
    }
    if (action === 'whatif-reset') {
      state.whatIf = null;
      render();
    }
  });

  viewEl.addEventListener('change', (event) => {
    const target = event.target;
    if (target.id === 'month-start') {
      const day = Math.min(28, Math.max(1, parseInt(target.value, 10) || 1));
      state.monthStartDay = day;
      state.data.monthStartDay = day;
      persist();
      render();
      return;
    }
    if (target.id === 'ledger-filter-category') {
      ledgerFilters.category = target.value;
      render();
      return;
    }
    if (target.id === 'ledger-filter-payer') {
      ledgerFilters.payer = target.value;
      render();
      return;
    }
    if (target.dataset.capFor) {
      updateCap(target.dataset.capFor, target.value);
      return;
    }
  });

  viewEl.addEventListener('input', (event) => {
    const target = event.target;
    if (target.dataset.whatif) updateWhatIf(target.dataset.whatif, target.value);
  });

  entryForm.addEventListener('submit', submitEntry);
  document.getElementById('modal-cancel').addEventListener('click', closeEntryModal);
  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) closeEntryModal();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !backdrop.hidden) closeEntryModal();
  });

  document.getElementById('reset-data').addEventListener('click', () => {
    if (!window.confirm('Reset the site to the original November 2026 data? Your added and edited entries will be lost.')) return;
    resetState();
    location.hash = '#/overview';
    location.reload();
  });
}

async function boot() {
  try {
    const seed = await loadHouseholdData();
    const saved = loadSavedState(seed);
    state = createState(seed);
    if (saved) {
      state.data = saved.data;
      state.monthStartDay = saved.monthStartDay || seed.monthStartDay || 1;
    }
    bindEvents();
    render();
  } catch (error) {
    viewEl.innerHTML = '<div class="card"><h2>Could not load the budget data</h2>' +
      '<p class="muted">The site reads its figures from data.json, with an embedded copy as a fallback. ' +
      'Neither could be read: ' + escapeHtml(error.message) + '</p></div>';
  }
}

boot();
