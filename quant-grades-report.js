// 購入候補のクオンツ成績表。データは data/quant_grades/ のJSON
// (SNSdata/scripts/build_quant_grades.py が作る)。行を押すと指標ごとの詳細が開く

function escHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const QG_FACTOR_KEYS = ['valuation', 'growth', 'profitability', 'momentum', 'revisions'];
const QG_GRADE_ORDER = ['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'D-', 'F'];
// 倍率で表す指標(それ以外は%で表す)
const QG_SHORT_LABELS = { valuation: '割安度', growth: '成長性', profitability: '収益性', momentum: '勢い', revisions: '予想修正' };
const QG_MULTIPLE_KEYS = ['forward_pe', 'peg', 'ev_ebitda', 'ps', 'p_fcf'];

const qgState = { data: null, sector: 'all', sortKey: 'overall', sortDir: -1, open: new Set() };

function gradeClass(g) {
  if (!g) return 'g-none';
  return 'g-' + g[0].toLowerCase();
}

function gradeHtml(g) {
  return `<span class="qg-grade ${gradeClass(g)}">${g ? escHtml(g) : '—'}</span>`;
}

function fmtMetric(key, v) {
  if (v === null || v === undefined) return '—';
  if (QG_MULTIPLE_KEYS.includes(key)) {
    if (v <= 0) return 'マイナス';
    return v >= 1000 ? '999倍超' : v.toFixed(1) + '倍';
  }
  const pct = v * 100;
  const sign = pct > 0 ? '+' : '';
  // 利益率などは符号を付けない
  if (['gross_margin', 'op_margin', 'roa', 'fcf_margin'].includes(key)) return pct.toFixed(1) + '%';
  return sign + pct.toFixed(1) + '%';
}

function fmtMarketCap(v) {
  if (!v) return '—';
  if (v >= 1e12) return (v / 1e12).toFixed(2) + '兆ドル';
  return (v / 1e8).toLocaleString('ja-JP', { maximumFractionDigits: 0 }) + '億ドル';
}

function overallClass(v) {
  if (v === null || v === undefined) return '';
  if (v >= 3.5) return 'strong';
  if (v >= 2.5) return 'mid';
  return 'weak';
}

function gradeSortValue(g) {
  const i = QG_GRADE_ORDER.indexOf(g);
  return i < 0 ? null : QG_GRADE_ORDER.length - i;
}

function sortValue(s, key) {
  if (key === 'ticker') return s.ticker;
  if (key === 'sector') return s.sector;
  if (key === 'overall') return s.overall;
  if (key === 'price') return s.price;
  if (key === 'rank') return s.sector_rank && s.sector_count ? s.sector_rank / s.sector_count : null;
  return s.factors[key] ? gradeSortValue(s.factors[key].grade) : null;
}

function headers() {
  const f = qgState.data.factors;
  return [
    { key: 'ticker', label: '銘柄' },
    { key: 'sector', label: 'セクター' },
    { key: 'price', label: '株価', cls: 'num' },
    { key: 'overall', label: '総合点', cls: 'qg-c' },
    { key: 'rank', label: '順位', title: '同じセクターの大型株の中での総合点の順位', cls: 'qg-c' },
    ...QG_FACTOR_KEYS.map((k) => ({ key: k, label: QG_SHORT_LABELS[k], title: f[k].label, cls: 'qg-c' })),
  ];
}

function renderHead() {
  const cells = headers().map((h) => {
    let cls = 'sortable ' + (h.cls || '');
    if (qgState.sortKey === h.key) cls += qgState.sortDir > 0 ? ' sorted-asc' : ' sorted-desc';
    const title = h.title ? ` title="${escHtml(h.title)}"` : '';
    return `<th class="${cls}" data-key="${h.key}"${title}>${escHtml(h.label)}</th>`;
  });
  document.getElementById('qgTableHead').innerHTML = `<tr>${cells.join('')}</tr>`;
  document.querySelectorAll('#qgTableHead th').forEach((th) => {
    th.addEventListener('click', () => {
      const key = th.dataset.key;
      if (qgState.sortKey === key) qgState.sortDir = -qgState.sortDir;
      else { qgState.sortKey = key; qgState.sortDir = ['ticker', 'sector'].includes(key) ? 1 : -1; }
      renderHead();
      renderBody();
    });
  });
}

function detailHtml(s) {
  const cards = QG_FACTOR_KEYS.map((k) => {
    const f = s.factors[k];
    const rows = f.metrics.map((m) => `
      <tr>
        <td>${escHtml(m.label)}</td>
        <td>${fmtMetric(m.key, m.value)}</td>
        <td class="qg-med">${fmtMetric(m.key, m.sector_median)}</td>
        <td>${gradeHtml(m.grade)}</td>
      </tr>`).join('');
    return `
      <div class="qg-factor">
        <div class="qg-factor-head"><h3>${escHtml(qgState.data.factors[k].label)}</h3>${gradeHtml(f.grade)}</div>
        <table>
          <thead><tr><th>指標</th><th>この銘柄</th><th>中央値</th><th>評価</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>`;
  }).join('');
  const rev = s.revisions_up_30d === null ? '' :
    `<span>直近30日のEPS予想の修正：<b>上方 ${s.revisions_up_30d}件 / 下方 ${s.revisions_down_30d}件</b>(今期・来期の合計)</span>`;
  return `
    <div class="qg-detail-head">
      <span>業種：<b>${escHtml(s.industry || '—')}</b></span>
      <span>時価総額：<b>${fmtMarketCap(s.market_cap_usd)}</b></span>
      <span>比べた相手：<b>${escHtml(s.sector)}の大型株 ${s.sector_count ?? '—'}社</b></span>
      ${rev}
    </div>
    <div class="qg-factor-grid">${cards}</div>`;
}

function renderBody() {
  const d = qgState.data;
  let stocks = d.stocks.filter((s) => qgState.sector === 'all' || s.sector === qgState.sector);
  stocks = stocks.slice().sort((a, b) => {
    const va = sortValue(a, qgState.sortKey);
    const vb = sortValue(b, qgState.sortKey);
    if (va === null && vb === null) return 0;
    if (va === null) return 1;
    if (vb === null) return -1;
    const r = typeof va === 'string' ? va.localeCompare(vb, 'ja') : va - vb;
    return r * qgState.sortDir;
  });
  const colCount = headers().length;
  const html = stocks.map((s) => {
    const open = qgState.open.has(s.ticker);
    const overall = s.overall === null ? '—' :
      `<span class="qg-overall ${overallClass(s.overall)}">${s.overall.toFixed(2)}<small>/5</small></span>`;
    const rank = s.sector_rank ? `<span class="qg-rank">${s.sector_rank}<small> / ${s.sector_count}</small></span>` : '—';
    const row = `
      <tr class="qg-row${open ? ' open' : ''}" data-ticker="${escHtml(s.ticker)}" aria-expanded="${open}">
        <td><div class="qg-name"><span class="qg-ticker"><span class="qg-toggle">${open ? '▾' : '▸'}</span>${escHtml(s.ticker)}</span><span class="qg-company">${escHtml(s.name)}</span></div></td>
        <td>${escHtml(s.sector)}</td>
        <td class="num">${s.price === null ? '—' : '$' + s.price.toFixed(2)}</td>
        <td class="qg-c">${overall}</td>
        <td class="qg-c">${rank}</td>
        ${QG_FACTOR_KEYS.map((k) => `<td class="qg-c">${gradeHtml(s.factors[k].grade)}</td>`).join('')}
      </tr>`;
    const detail = open ? `<tr class="qg-detail"><td colspan="${colCount}"><div class="qg-detail-inner">${detailHtml(s)}</div></td></tr>` : '';
    return row + detail;
  }).join('');
  const body = document.getElementById('qgTableBody');
  body.innerHTML = html;
  fitDetails();
  body.querySelectorAll('tr.qg-row').forEach((tr) => {
    tr.addEventListener('click', () => {
      const t = tr.dataset.ticker;
      if (qgState.open.has(t)) qgState.open.delete(t); else qgState.open.add(t);
      renderBody();
    });
  });
  document.getElementById('qgTableNote').textContent =
    `${stocks.length}銘柄を表示中。株価は${d.stocks[0] && d.stocks[0].price_date ? d.stocks[0].price_date.replace(/-/g, '/') : '—'}の終値です。`;
}

// 詳しい表示は、表を横に動かしても画面の幅に収まるようにする
function fitDetails() {
  const wrap = document.querySelector('#qgTable').closest('.table-wrap');
  document.querySelectorAll('.qg-detail-inner').forEach((el) => {
    el.style.width = Math.max(wrap.clientWidth - 28, 240) + 'px';
  });
}
window.addEventListener('resize', fitDetails);

function renderFilters() {
  const counts = {};
  qgState.data.stocks.forEach((s) => { counts[s.sector] = (counts[s.sector] || 0) + 1; });
  const sectors = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
  const btn = (key, label) =>
    `<button class="gc-filter-btn${qgState.sector === key ? ' active' : ''}" data-sector="${escHtml(key)}">${escHtml(label)}</button>`;
  const el = document.getElementById('qgFilters');
  el.innerHTML = btn('all', `すべて(${qgState.data.stocks.length})`) + sectors.map((s) => btn(s, `${s}(${counts[s]})`)).join('');
  el.querySelectorAll('button').forEach((b) => {
    b.addEventListener('click', () => {
      qgState.sector = b.dataset.sector;
      renderFilters();
      renderBody();
    });
  });
}

function renderKpis() {
  const st = qgState.data.stocks.filter((s) => s.overall !== null);
  const avg = st.reduce((a, s) => a + s.overall, 0) / (st.length || 1);
  const best = st.slice().sort((a, b) => b.overall - a.overall)[0];
  const aCount = st.filter((s) => QG_FACTOR_KEYS.filter((k) => (s.factors[k].grade || '')[0] === 'A').length >= 3).length;
  const kpi = (label, value, sub, accent) =>
    `<div class="gc-kpi"><div class="label">${label}</div><div class="value${accent ? ' accent' : ''}">${value}</div><div class="sub">${sub}</div></div>`;
  document.getElementById('qgKpis').innerHTML = [
    kpi('評価した銘柄', qgState.data.stocks.length, `${Object.keys(qgState.data.peer_counts).length}セクター`),
    kpi('総合点の平均', avg.toFixed(2), '5点満点(3.0がセクター内の真ん中)'),
    kpi('総合点の最高', best ? escHtml(best.ticker) : '—', best ? `${best.overall.toFixed(2)}点・${escHtml(best.name)}` : '', true),
    kpi('A評価が3つ以上', aCount, '5つの観点のうち'),
  ].join('');
}

function renderLegend() {
  const samples = ['A+', 'A', 'B', 'C', 'D', 'F'].map(gradeHtml).join('');
  document.getElementById('qgLegend').innerHTML =
    `<span class="qg-legend-text">成績の目安：同じセクターの大型株の中での順位</span>${samples}<span class="qg-legend-text">(A+ ＝ 上位8%、F ＝ 下位8%)</span>`;
}

function renderMethod() {
  const d = qgState.data;
  const peers = Object.entries(d.peer_counts).map(([k, v]) => `${k} ${v}社`).join('、');
  const factorCards = QG_FACTOR_KEYS.map((k) => `
    <div><h3>${escHtml(d.factors[k].label)}</h3><ul>${d.factors[k].metrics.map((m) => `<li>${escHtml(m.label)}</li>`).join('')}</ul></div>`).join('');
  document.getElementById('qgMethodGrid').innerHTML = factorCards + `
    <div><h3>比べる相手</h3><p>${escHtml(d.universe)}のうち、同じセクターの会社。今回は${escHtml(peers)}。</p></div>
    <div><h3>成績の付け方</h3><p>指標ごとにセクター内の順位(0〜100%)を出し、観点ごとに平均して、もう一度順位にします。指標が2つ未満しか取れない観点は評価しません。総合点 ＝ 1 ＋ 4 × 5つの観点の順位の平均。</p></div>`;
}

function renderAll() {
  renderKpis();
  renderFilters();
  renderLegend();
  renderHead();
  renderBody();
  renderMethod();
}

async function loadDate(date) {
  const res = await fetch(`data/quant_grades/${date}.json`);
  qgState.data = await res.json();
  qgState.open.clear();
  if (qgState.sector !== 'all' && !qgState.data.stocks.some((s) => s.sector === qgState.sector)) qgState.sector = 'all';
  renderAll();
}

async function initQuantGrades() {
  try {
    const res = await fetch('data/quant_grades/index.json');
    const index = await res.json();
    const select = document.getElementById('qgDateSelect');
    select.innerHTML = index.map((e) =>
      `<option value="${e.date}">${e.date.slice(0, 4)}/${e.date.slice(4, 6)}/${e.date.slice(6, 8)}(${e.count}銘柄)</option>`).join('');
    select.addEventListener('change', () => loadDate(select.value));
    if (index.length) await loadDate(index[0].date);
  } catch (e) {
    document.getElementById('qgTableNote').textContent = 'データを読み込めませんでした。';
  }
}

initQuantGrades();
