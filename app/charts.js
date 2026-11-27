// charts.js — the site's only charts, drawn as plain SVG by hand.
// One job: turn per-envelope numbers into readable bars and a savings
// donut. No chart library, no images: every pixel is computed here.


function escapeText(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// Horizontal bars: one row per envelope, spent against its cap. The bar
// length is spent / cap, capped visually at 100% with an "over" marker.
function categoryBars(summary) {
  const rows = summary.map((env) => {
    const pct = Math.min(1, env.usedPct) * 100;
    const over = env.over ? ' over' : '';
    return '' +
      '<div class="chart-row">' +
        '<span class="chart-name">' + escapeText(env.name) + '</span>' +
        '<span class="chart-bar"><span class="' + (env.over ? 'over' : '') + '" style="width:' + pct.toFixed(1) + '%"></span></span>' +
        '<span class="chart-value"><span class="money' + over + '">' + money(env.spent) + '</span><br>' +
        '<span class="muted small">of ' + money(env.cap) + '</span></span>' +
      '</div>';
  }).join('');
  return rows;
}

// A donut for the savings rate: saved slice in green, spent slice in sand.
function savingsDonut(saved, income) {
  const rate = income > 0 ? saved / income : 0;
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const savedLen = Math.max(0, Math.min(1, rate)) * circumference;
  return '' +
    '<div class="donut-wrap">' +
      '<svg width="130" height="130" viewBox="0 0 130 130" role="img" aria-label="Savings rate ' + Math.round(rate * 100) + ' percent">' +
        '<circle cx="65" cy="65" r="' + radius + '" fill="none" stroke="#e7dfcb" stroke-width="16"></circle>' +
        '<circle cx="65" cy="65" r="' + radius + '" fill="none" stroke="#2f6b4f" stroke-width="16" ' +
          'stroke-dasharray="' + savedLen.toFixed(1) + ' ' + circumference.toFixed(1) + '" ' +
          'stroke-dashoffset="0" transform="rotate(-90 65 65)" stroke-linecap="butt"></circle>' +
        '<text x="65" y="61" text-anchor="middle" font-size="21" font-weight="800" fill="#2b2620">' + Math.round(rate * 100) + '%</text>' +
        '<text x="65" y="80" text-anchor="middle" font-size="11" fill="#6d6357">saved</text>' +
      '</svg>' +
      '<div class="donut-legend">' +
        '<span><span class="dot green"></span>Saved ' + money(saved) + '</span>' +
        '<span><span class="dot sand"></span>Spent ' + money(income - saved) + '</span>' +
        '<span class="muted">of ' + money(income) + ' income</span>' +
      '</div>' +
    '</div>';
}
