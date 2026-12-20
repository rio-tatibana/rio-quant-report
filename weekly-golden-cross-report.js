// 週足ゴールデンクロス(13週線 > 52週線)のページ。データは data/weekly_golden_cross/ のJSON
// (scripts/publish_weekly_golden_cross.py が作る)。見た目は日足版 golden-cross-report と同じ部品を使う

function escHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function fmtMarketCap(v) {
  if (v >= 1e12) return (v / 1e12).toFixed(2) + '兆ドル';
  return (v / 1e8).toLocaleString('ja-JP', { maximumFractionDigits: 0 }) + '億ドル';
}

function fmtNum(v, digits = 2) {
  return Number(v).toLocaleString('ja-JP', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

function fmtWeek(v) {
  if (!v) return '-';
  return v.slice(5, 10).replace('-', '/');
}

function sortTable(theadCell) {
  const table = theadCell.closest('table');
  const colIndex = Array.prototype.indexOf.call(theadCell.parentNode.children, theadCell);
  const type = theadCell.dataset.type;
  const tbody = table.tBodies[0];
  const rows = Array.prototype.slice.call(tbody.rows);
  const ascending = !theadCell.classList.contains('sorted-asc');
  rows.sort((rowA, rowB) => {
    const cellA = rowA.cells[colIndex];
    const cellB = rowB.cells[colIndex];
    let result;
    if (type === 'num') {
      const valA = cellA.dataset.sortValue;
      const valB = cellB.dataset.sortValue;
      const numA = valA === undefined || valA === '' ? null : parseFloat(valA);
      const numB = valB === undefined || valB === '' ? null : parseFloat(valB);
      if (numA === null && numB === null) result = 0;
      else if (numA === null) result = 1;
      else if (numB === null) result = -1;
      else result = numA - numB;
    } else {
      result = cellA.textContent.localeCompare(cellB.textContent, 'ja');
    }
    return ascending ? result : -result;
  });
  rows.forEach((row) => tbody.appendChild(row));
  Array.prototype.forEach.call(theadCell.parentNode.children, (th) => {
    th.classList.remove('sorted-asc', 'sorted-desc');
  });
  theadCell.classList.add(ascending ? 'sorted-asc' : 'sorted-desc');
}

const WGC_HEADERS = [
  { label: 'ティッカー', type: 'text' },
  { label: '銘柄名', type: 'text' },
  { label: 'セクター', type: 'text' },
  { label: '業種', type: 'text' },
  { label: '時価総額', type: 'num' },
  { label: '終値', type: 'num' },
  { label: '13週線', type: 'num' },
  { label: '52週線', type: 'num' },
  { label: '乖離', type: 'num' },
  { label: 'クロス週', type: 'num' },
  { label: '状態', type: 'text' },
];

// 画面の状態(どのセクター・どのモードで表示しているか)
const wgcState = { sector: 'all', mode: 'all', rows: [] };

function renderTableHead() {
  const thead = document.getElementById('gcTableHead');
  const tr = document.createElement('tr');
  WGC_HEADERS.forEach((h) => {
    const th = document.createElement('th');
    th.className = 'sortable';
    th.dataset.type = h.type;
    th.textContent = h.label;
    th.addEventListener('click', () => sortTable(th));
    tr.appendChild(th);
  });
  thead.innerHTML = '';
  thead.appendChild(tr);
}

function rowBadge(row) {
  return row.crossed_within_4w
    ? '<span class="badge accent">直近クロス(4週以内)</span>'
    : '<span class="badge caution">上抜け継続中</span>';
}

function renderTableBody(rows) {
  const tbody = document.getElementById('gcTableBody');
  tbody.innerHTML = rows
    .map((r) => {
      const crossSort = r.cross_week ? r.cross_week.replace(/-/g, '') : '';
      return `
    <tr data-sector="${escHtml(r.sector)}" data-fresh="${r.crossed_within_4w ? '1' : '0'}">
      <td>${escHtml(r.code.replace('US.', ''))}</td>
      <td>${escHtml(r.name)}</td>
      <td>${escHtml(r.sector)}</td>
      <td>${escHtml(r.industry)}</td>
      <td class="num" data-sort-value="${r.market_val_usd}">${fmtMarketCap(r.market_val_usd)}</td>
      <td class="num" data-sort-value="${r.last_price}">${fmtNum(r.last_price)}</td>
      <td class="num" data-sort-value="${r.ma13w}">${fmtNum(r.ma13w)}</td>
      <td class="num" data-sort-value="${r.ma52w}">${fmtNum(r.ma52w)}</td>
      <td class="num positive" data-sort-value="${r.gap_pct ?? ''}">${r.gap_pct == null ? '-' : '+' + fmtNum(r.gap_pct, 1) + '%'}</td>
      <td class="num" data-sort-value="${crossSort}">${fmtWeek(r.cross_week)}</td>
      <td>${rowBadge(r)}</td>
    </tr>`;
    })
    .join('');
}

function renderKpis(data) {
  const el = document.getElementById('gcKpis');
  const capLabel = data.market_cap_min_usd ? fmtMarketCap(data.market_cap_min_usd) : '200億ドル';
  el.innerHTML = `
    <div class="gc-kpi"><div class="label">判定対象(時価総額${capLabel}以上)</div><div class="value">${data.total_candidates ?? '―'}</div><div class="sub">銘柄</div></div>
    <div class="gc-kpi"><div class="label">13週線が52週線より上</div><div class="value accent">${data.gc_count}</div><div class="sub">銘柄</div></div>
    <div class="gc-kpi"><div class="label">直近4週以内に上抜け</div><div class="value accent">${data.fresh_count}</div><div class="sub">銘柄</div></div>
    <div class="gc-kpi"><div class="label">判定に使った週足</div><div class="value">${fmtWeek(data.data_week)}</div><div class="sub">週(金曜日付)</div></div>
  `;
}

// セクター・モードの選択に合わせて、表の行の表示/非表示と件数の説明を切り替える
function applyFilters() {
  document.querySelectorAll('#gcFilters .gc-filter-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.sector === wgcState.sector);
  });
  document.querySelectorAll('#gcModeFilters .gc-filter-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.mode === wgcState.mode);
  });
  let shown = 0;
  document.querySelectorAll('#gcTableBody tr[data-sector]').forEach((tr) => {
    const sectorOk = wgcState.sector === 'all' || tr.dataset.sector === wgcState.sector;
    const modeOk = wgcState.mode === 'all' || tr.dataset.fresh === '1';
    tr.style.display = sectorOk && modeOk ? '' : 'none';
    if (sectorOk && modeOk) shown += 1;
  });
  const sectorText = wgcState.sector === 'all' ? '全セクター' : wgcState.sector;
  const modeText = wgcState.mode === 'all' ? '上抜け中' : '直近4週以内に上抜け';
  document.getElementById('gcTableNote').textContent =
    `${sectorText}・${modeText}：${shown}銘柄。列見出しクリックで並び替え、上のボタンで絞り込みができます。`;
}

function renderFilters(rows) {
  const el = document.getElementById('gcFilters');
  const counts = {};
  const fresh = {};
  rows.forEach((r) => {
    counts[r.sector] = (counts[r.sector] || 0) + 1;
    if (r.crossed_within_4w) fresh[r.sector] = (fresh[r.sector] || 0) + 1;
  });
  // 銘柄数の多いセクター順に並べる
  const sectors = Object.keys(counts).sort((a, b) => counts[b] - counts[a] || a.localeCompare(b, 'ja'));
  const freshTotal = rows.filter((r) => r.crossed_within_4w).length;
  const label = (n, f) => `${n}${f ? `・新${f}` : ''}`;
  const buttons = [
    `<button class="gc-filter-btn" data-sector="all">すべて (${label(rows.length, freshTotal)})</button>`,
  ].concat(
    sectors.map(
      (s) => `<button class="gc-filter-btn" data-sector="${escHtml(s)}">${escHtml(s)} (${label(counts[s], fresh[s])})</button>`
    )
  );
  el.innerHTML = buttons.join('');
  el.querySelectorAll('.gc-filter-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      wgcState.sector = btn.dataset.sector;
      applyFilters();
    });
  });
}

function renderReport(data) {
  // 初期の並び: 直近クロスを先に、その中は時価総額の大きい順
  const rowsSorted = data.rows.slice().sort((a, b) => {
    if (a.crossed_within_4w !== b.crossed_within_4w) return a.crossed_within_4w ? -1 : 1;
    return b.market_val_usd - a.market_val_usd;
  });
  wgcState.rows = rowsSorted;
  if (wgcState.sector !== 'all' && !rowsSorted.some((r) => r.sector === wgcState.sector)) wgcState.sector = 'all';
  renderKpis(data);
  renderFilters(rowsSorted);
  renderTableHead();
  renderTableBody(rowsSorted);
  applyFilters();
}

document.addEventListener('DOMContentLoaded', async () => {
  const select = document.getElementById('gcDateSelect');
  if (!select) return;

  document.querySelectorAll('#gcModeFilters .gc-filter-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      wgcState.mode = btn.dataset.mode;
      applyFilters();
    });
  });

  let index = [];
  try {
    const res = await fetch('data/weekly_golden_cross/index.json');
    if (!res.ok) throw new Error('index fetch failed');
    index = await res.json();
  } catch (error) {
    console.error('Error loading weekly golden cross index:', error);
    document.getElementById('gcTableNote').textContent = 'データ読み込みエラー';
    return;
  }

  if (!index.length) {
    document.getElementById('gcTableNote').textContent = '公開済みのレポートがまだありません。';
    return;
  }

  // 選択肢は「判定に使った週足」の日付で表示する(無ければ作成日)
  select.innerHTML = index
    .map((e) => {
      const d = e.data_week ? e.data_week.replace(/-/g, '') : e.date;
      return `<option value="${e.date}">${d.slice(0, 4)}/${d.slice(4, 6)}/${d.slice(6, 8)} 週</option>`;
    })
    .join('');

  async function loadDate(date) {
    const res = await fetch(`data/weekly_golden_cross/${date}.json`);
    const data = await res.json();
    renderReport(data);
  }

  select.addEventListener('change', () => loadDate(select.value));
  await loadDate(index[0].date);
});
