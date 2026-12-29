// サイドバーのメニュー(全ページ共通)。ページを増やしたら、ここに1行足すだけで全ページに反映される
const NAV_ITEMS = [
  { href: 'index.html', label: 'ホーム' },
  { href: 'index.html#market', label: 'マーケット' },
  { href: 'index.html#research', label: '銘柄' },
  { href: 'minervini-report.html', label: 'トレンドテンプレート' },
  { href: 'wyckoff-guide.html', label: 'ワイコフ入門' },
  { href: 'index.html#sectors', label: 'セクター' },
  { href: 'daily-report.html', label: 'デイリーレポート' },
  { href: 'earnings-week-2026-11-02.html', label: '週間決算レビュー' },
  { href: 'golden-cross-report.html', label: 'ゴールデンクロス' },
  { href: 'weekly-golden-cross-report.html', label: '週足ゴールデンクロス' },
  { href: 'quant-grades-report.html', label: '購入候補 クオンツ成績表' },
  { href: 'energy-peers-report.html', label: 'エネルギー比較' },
  { href: 'dell-vs-hpe-report.html', label: 'DELL vs HPE比較' },
  { href: 'dell-vs-hpe-editorial.html', label: 'DELL vs HPE(読み物)' },
  { href: 'photonics-5stocks-report.html', label: '光電融合5銘柄' },
  { href: '408a-holdings-report.html', label: '408A構成銘柄' },
  { href: 'tempus-ai-report.html', label: 'Tempus AI(オンリーワン)' },
  { href: 'japan-report.html', label: '日本株' },
  { href: 'japan-list-report.html', label: 'List 日本株' },
  { href: 'nikkei-options-report.html', label: '日経225オプション建玉' },
  { href: 'about.html', label: 'サイトについて' },
];

function renderSiteNav() {
  const nav = document.querySelector('#sidebar nav');
  if (!nav) return;
  const current = location.pathname.split('/').pop() || 'index.html';
  nav.innerHTML = NAV_ITEMS.map((item) => {
    const [file, hash] = item.href.split('#');
    // トップページ上では「index.html#market」を「#market」にして、再読み込みせずにスクロールさせる
    const href = file === current && hash !== undefined ? `#${hash}` : item.href;
    const active = file === current && hash === undefined ? ' class="active"' : '';
    return `<a href="${href}"${active}>${item.label}</a>`;
  }).join('');
}

renderSiteNav();

const navToggle = document.getElementById('navToggle');
const sidebar = document.getElementById('sidebar');
const sidebarBackdrop = document.getElementById('sidebarBackdrop');
if (navToggle && sidebar) {
  const closeNav = () => {
    sidebar.classList.remove('open');
    if (sidebarBackdrop) sidebarBackdrop.classList.remove('open');
    navToggle.classList.remove('open');
    navToggle.setAttribute('aria-expanded', 'false');
  };
  navToggle.addEventListener('click', () => {
    const isOpen = sidebar.classList.toggle('open');
    if (sidebarBackdrop) sidebarBackdrop.classList.toggle('open', isOpen);
    navToggle.classList.toggle('open', isOpen);
    navToggle.setAttribute('aria-expanded', String(isOpen));
  });
  sidebar.querySelectorAll('a').forEach((a) => a.addEventListener('click', closeNav));
  if (sidebarBackdrop) sidebarBackdrop.addEventListener('click', closeNav);
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.sidebar, .mobile-bar')) closeNav();
  });
}

let stockData = {};

function scoreBand(score) {
  if (score >= 70) return 'strong';
  if (score >= 40) return 'mid';
  return 'weak';
}

function renderTable(data, sortBy) {
  const body = document.getElementById('stocks-table-body');
  if (!body) return;
  body.innerHTML = '';

  // データをソート可能な配列に変換
  const items = Object.entries(data);

  // ソート処理（sub_scores: growth / profitability / momentum / value）
  items.sort((a, b) => {
    const infoA = a[1];
    const infoB = b[1];
    if (sortBy === 'growth') {
      return infoB.sub_scores.growth - infoA.sub_scores.growth;
    } else if (sortBy === 'value') {
      return infoB.sub_scores.value - infoA.sub_scores.value;
    } else if (sortBy === 'momentum') {
      return infoB.sub_scores.momentum - infoA.sub_scores.momentum;
    } else {
      // 総合 (デフォルト): クオンツスコアの降順
      return infoB.quant_score - infoA.quant_score;
    }
  });

  // ランキング行を描画（赤=上昇／青=下落）
  items.forEach(([ticker, info], i) => {
    const row = document.createElement('div');
    row.className = 'rank-row';

    const retClass = info.ret_1d >= 0 ? 'up' : 'down';
    const distClass = info.dist_high_52w >= 0 ? 'up' : 'down';
    const scoreClass = scoreBand(info.quant_score);

    row.innerHTML = `
      <span class="rank-num">${i + 1}</span>
      <div class="name-cell"><span class="ticker">${ticker}</span><span class="company">${info.name || ''}</span></div>
      <span class="quant-score ${scoreClass}">${info.quant_score.toFixed(1)}</span>
      <span>${info.price.toFixed(2)}</span>
      <span class="${retClass}">${info.ret_1d >= 0 ? '+' : ''}${info.ret_1d.toFixed(2)}%</span>
      <span>${info.ma50.toFixed(2)}</span>
      <span class="${distClass}">${info.dist_high_52w >= 0 ? '+' : ''}${info.dist_high_52w.toFixed(2)}%</span>
      <span>${info.vol_20d.toFixed(2)}%</span>
    `;
    body.appendChild(row);
  });
}

document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('.tabs button').forEach(x => x.classList.remove('active'));
  b.classList.add('active');

  const tabName = b.textContent.trim();
  let sortBy = 'general';
  if (tabName === '成長') sortBy = 'growth';
  else if (tabName === '割安') sortBy = 'value';
  else if (tabName === 'モメンタム') sortBy = 'momentum';

  renderTable(stockData, sortBy);
}));

// ===== 米政府の金融ストレス指数（市場シグナル） =====
// データは scripts/fetch_market_stress.py が作る data/market_stress.json

// 4つの区分。区切りの 0・2・5 は、過去の下落時の値をもとに決めた、このサイト独自の目安。
// 変えるときは scripts/fetch_market_stress.py の share_by_zone も同じ値にする
const STRESS_ZONES = [
  { from: -6, to: 0, cls: 'stress-z1', range: '0未満', name: '落ち着いている', hint: '買い時の合図は出ていません。ふだんの状態です。' },
  { from: 0, to: 2, cls: 'stress-z2', range: '0〜2', name: '不安が出てきた', hint: '買いたい株の候補を見直し始める目安です。' },
  { from: 2, to: 5, cls: 'stress-z3', range: '2〜5', name: 'ショック級', hint: '何回かに分けて買うことを考え始める目安です。' },
  { from: 5, to: 15, cls: 'stress-z4', range: '5以上', name: '大きな危機', hint: '大底もこの範囲で出ています。ただし、下落が1年以上続いた例もあります。' },
];

function stressZone(value) {
  let i = STRESS_ZONES.length - 1;
  while (i > 0 && value < STRESS_ZONES[i].from) i -= 1;
  return i;
}

// 半円の目盛り。4つの区分を同じ幅で並べ、針は区分の中の位置に合わせる
function stressGauge(value) {
  const i = stressZone(value);
  const z = STRESS_ZONES[i];
  const inZone = Math.max(0, Math.min(1, (value - z.from) / (z.to - z.from)));
  const angle = (i + inZone) * 45;
  const point = (deg) => {
    const t = (deg * Math.PI) / 180;
    return `${(150 - 110 * Math.cos(t)).toFixed(1)} ${(150 - 110 * Math.sin(t)).toFixed(1)}`;
  };
  const arcs = STRESS_ZONES.map((zone, n) => `<path class="${zone.cls}" stroke="currentColor" d="M${point(45 * n)}A110 110 0 0 1 ${point(45 * n + 44)}"/>`).join('');
  return `
    <svg class="stress-gauge" viewBox="0 0 300 172" role="img" aria-label="金融ストレス指数 ${signed(value)}、${z.name}">
      <g fill="none" stroke-width="26">${arcs}</g>
      <g class="stress-ticks" text-anchor="middle"><text x="53" y="57">0</text><text x="150" y="20">2</text><text x="247" y="57">5</text></g>
      <path class="stress-needle" d="M150 145L62 150L150 155Z" transform="rotate(${angle.toFixed(1)} 150 150)"/>
      <circle class="stress-needle" cx="150" cy="150" r="8"/>
    </svg>`;
}

function signed(value) {
  return `${value > 0 ? '+' : ''}${value.toFixed(2)}`;
}

// 「2026-12-24」を「2026年12月24日」にする
function stressDate(text) {
  const [y, m, d] = text.split('-').map(Number);
  return `${y}年${m}月${d}日`;
}

function renderMarketStress(data) {
  const panel = document.getElementById('stressPanel');
  const grid = document.getElementById('stressSignals');
  if (!panel || !grid) return;
  const now = stressZone(data.value);
  const zone = STRESS_ZONES[now];

  panel.innerHTML = `
    <div class="fng-main">
      <div class="stress-dial">
        ${stressGauge(data.value)}
        <b class="${zone.cls}">${signed(data.value)}</b>
      </div>
      <div class="fng-summary">
        <span class="fng-rating ${zone.cls}">${zone.name}</span>
        <p>米財務省の調査部門（OFR）が33種類の市場データから計算する、金融市場の不安の強さです。0が平均で、大きいほど不安が強いことを表します。</p>
        <div class="fng-history">
          ${data.history.map((h) => `<div><span>${h.label}</span><b class="${STRESS_ZONES[stressZone(h.value)].cls}">${signed(h.value)}</b></div>`).join('')}
        </div>
        <small class="fng-asof">${stressDate(data.as_of)}の数字（公式の公開は2営業日遅れ）</small>
      </div>
    </div>
  `;

  renderStressGuide(data, now);

  grid.innerHTML = data.categories.map((c) => `
    <div class="signal">
      <span>${c.label}</span>
      <strong>${signed(c.value)}</strong>
      <small>${c.note}</small>
    </div>
  `).join('');
}

// 買い時を考える目安と、過去のショック時の数値
function renderStressGuide(data, now) {
  const box = document.getElementById('stressGuide');
  if (!box || !data.shocks) return;
  box.innerHTML = `
    <div class="card">
      <h3>買い時を考える目安</h3>
      <ol class="stress-zones">
        ${STRESS_ZONES.map((z, i) => `
          <li class="${i === now ? 'now' : ''}">
            <b class="${z.cls}">${z.range}</b>
            <div><strong>${z.name}${i === now ? '<em>いまはここ</em>' : ''}</strong><p>${z.hint}</p><small>2000年からの営業日の${data.zone_share_pct[i]}%</small></div>
          </li>`).join('')}
      </ol>
    </div>
    <div class="card">
      <h3>過去のショック時の数値</h3>
      <div class="table-wrap"><table class="data stress-table">
        <thead><tr><th>場面</th><th>米国株の下落</th><th>株価の底の日の値</th><th>下落中の最大</th></tr></thead>
        <tbody>
          ${data.shocks.map((k) => `<tr>
            <td>${k.name}<small>底は${stressDate(k.bottom_date)}</small></td>
            <td class="num">−${Math.abs(k.fall_pct)}%</td>
            <td class="num ${STRESS_ZONES[stressZone(k.bottom_value)].cls}"><b>${signed(k.bottom_value)}</b></td>
            <td class="num">${signed(k.max_value)}<small>${stressDate(k.max_date)}</small></td>
          </tr>`).join('')}
        </tbody>
      </table></div>
    </div>`;
}

async function loadMarketStress() {
  const panel = document.getElementById('stressPanel');
  if (!panel) return; // 市場シグナル欄が無いページでは何もしない
  try {
    const res = await fetch('data/market_stress.json');
    if (!res.ok) throw new Error('Network response was not ok');
    renderMarketStress(await res.json());
  } catch (err) {
    console.error('Error loading market stress data:', err);
    panel.innerHTML = '<p style="padding:20px;color:var(--text-tertiary)">市場シグナルのデータを読み込めませんでした。</p>';
  }
}

document.addEventListener('DOMContentLoaded', loadMarketStress);

// ===== 本日のマーケット(主要指数) =====

function renderMarketIndices(data) {
  const grid = document.getElementById('marketIndices');
  const note = document.getElementById('marketIndicesNote');
  if (!grid) return;

  grid.innerHTML = data.indices.map((idx) => {
    const isUp = idx.change_pct >= 0;
    const cls = isUp ? 'up' : 'down';
    const arrow = isUp ? '▲' : '▼';
    const sign = isUp ? '+' : '';
    return `
      <div class="index-card">
        <span class="idx-name">${idx.label}</span>
        <span class="idx-value">${idx.value}</span>
        <span class="idx-change ${cls}">${arrow} ${sign}${idx.change_pct.toFixed(2)}%</span>
      </div>
    `;
  }).join('');

  if (note) {
    const d = new Date(data.generated_at);
    const asOf = isNaN(d) ? '' : `　${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}時点`;
    note.textContent = `出典：${data.source_name}${asOf}`;
  }
}

async function loadMarketIndices() {
  const grid = document.getElementById('marketIndices');
  if (!grid) return; // 本日のマーケット欄が無いページでは何もしない
  try {
    const res = await fetch('data/market_indices.json');
    if (!res.ok) throw new Error('Network response was not ok');
    renderMarketIndices(await res.json());
  } catch (err) {
    console.error('Error loading market indices data:', err);
    grid.innerHTML = '<p style="padding:20px;color:var(--text-tertiary)">マーケットデータを読み込めませんでした。</p>';
  }
}

document.addEventListener('DOMContentLoaded', loadMarketIndices);

// ===== マーケットレジーム／マーケットスコア =====

// 総合スコアに応じた配色。0=赤 / 50=黄（アンバー） / 100=緑 の3点を基準に、
// 途中のスコアは色をなめらかにつないで決める。
// HSL＝色相(h)・彩度(s)・明度(l)で色を表す方式で、この3つを別々に補間すると
// 「赤→橙→黄→黄緑→緑」と自然に変化する（RGBで補間すると途中が濁ってしまう）。
// 3点の値は、サイトの配色 --red-500 / --amber-500 / --green-500 をHSLに直したもの。
const SCORE_COLOR_STOPS = [
  { at: 0, h: 0, s: 64, l: 55 },     // --red-500   #d64545
  { at: 50, h: 38, s: 70, l: 51 },   // --amber-500 #d99a2b
  { at: 70, h: 75, s: 55, l: 42 },   // 黄緑。ここだけ彩度を落として原色っぽさを抑える
  { at: 100, h: 150, s: 72, l: 36 }, // --green-500 #1a9e5c
];

function scoreColor(score) {
  const v = Math.max(0, Math.min(100, Number(score) || 0));
  const stops = SCORE_COLOR_STOPS;
  // スコアが入る区間を探し、その両端の色を混ぜる
  let i = 0;
  while (i < stops.length - 2 && v > stops[i + 1].at) i += 1;
  const a = stops[i];
  const b = stops[i + 1];
  const t = (v - a.at) / (b.at - a.at);
  const h = Math.round(a.h + (b.h - a.h) * t);
  const s = Math.round(a.s + (b.s - a.s) * t);
  const l = Math.round(a.l + (b.l - a.l) * t);
  return {
    main: `hsl(${h},${s}%,${l}%)`,               // 点・ゲージの輪の色
    bg: `hsl(${h},${Math.round(s * 0.72)}%,93%)`, // バッジの背景（薄い色）
    text: `hsl(${h},${s}%,30%)`,                  // 文字の色（濃い色）
  };
}

// detailの数値を「10年債4.72% − 3ヶ月債3.73% ＝ +0.99%」のような補足文にする
function regimeDetailText(f) {
  const d = f.detail || {};
  const pct = (v) => `${v >= 0 ? '+' : ''}${v}%`;
  const pt = (v) => `${v >= 0 ? '+' : ''}${v}pt`;

  if (f.key === 'trend') return `50日線 ${pct(d.ma50_dev_pct)}／200日線 ${pct(d.ma200_dev_pct)}`;

  if (f.key === 'volume_trend') {
    // 加重値が単純平均より高い＝上昇した日のほうに出来高が寄っている、という読み方
    const backed = d.volume_backed ? '上昇日に出来高が集まっている' : '下落日に出来高が集まっている';
    return `出来高加重の${d.window_days}日騰落率 ${pct(d.weighted_return_pct)}／単純平均 ${pct(d.simple_return_pct)}　※${backed}`;
  }

  if (f.key === 'breadth') {
    let s = `騰落レシオ ${d.ad_ratio}%（S&P500 ${d.universe}銘柄の25日集計）`;
    if (d.overbought) s += '　※120%超は買われすぎのサイン';
    if (d.oversold) s += '　※70%未満は売られすぎのサイン';
    return s;
  }

  if (f.key === 'rotation') {
    const top = (d.top || []).map((s) => `${s.label} ${pct(s.return_1m_pct)}`).join('、');
    return `景気敏感−ディフェンシブ 1ヶ月 ${pt(d.spread_1m_pt)}／3ヶ月 ${pt(d.spread_3m_pt)}　上位：${top}`;
  }

  if (f.key === 'volatility') {
    let s = `VIX ${d.vix}（過去1年で下位${d.percentile_1y}%）`;
    if (d.complacency) s += '　※低すぎるVIXは楽観の行き過ぎのサイン';
    return s;
  }

  if (f.key === 'rates') return `10年債 ${d.yield_10y}% − 3ヶ月債 ${d.yield_3m}% ＝ ${pct(d.spread)}`;
  return '';
}

function renderMarketRegime(data) {
  const badge = document.getElementById('regimeBadge');
  const factors = document.getElementById('regimeFactors');
  const scorePanel = document.getElementById('regimeScore');
  const note = document.getElementById('regimeNote');
  if (!badge || !factors || !scorePanel) return;

  // バッジも下のゲージも、同じ総合スコアから作った同じ色を使う
  const st = scoreColor(data.total_score);
  badge.innerHTML = `
    <div class="regime-badge" style="background:${st.bg}">
      <span class="dot" style="background:${st.main}"></span>
      <span style="color:${st.text}">${data.regime}（${data.regime_ja}）</span>
    </div>
  `;

  factors.innerHTML = data.factors.map((f) => `
    <div class="score-bar-row">
      <div class="score-bar-head"><span>${f.label}</span><b>${f.score}</b></div>
      <div class="score-bar-track"><div class="score-bar-fill ${f.band}" style="width:${f.score}%"></div></div>
      <small style="display:block;margin-top:4px;color:var(--text-tertiary)">${regimeDetailText(f)}</small>
    </div>
  `).join('');

  const deg = (data.total_score / 100) * 360;
  scorePanel.innerHTML = `
    <div class="score-gauge" style="background:conic-gradient(${st.main} ${deg}deg, var(--gray-200) ${deg}deg)">
      <div class="score-gauge-inner">
        <span class="val">${data.total_score}</span>
        <span class="max">/ 100</span>
        <span class="status" style="color:${st.text}">${data.regime}</span>
      </div>
    </div>
    <div style="flex:1">
      <p style="margin:0 0 12px;color:var(--text-secondary)">下記${data.factors.length}項目のスコア（各0〜100）を平均した総合点です。60以上でリスクオン、40未満でリスクオフと判定しています。</p>
      <ul class="factor-list">
        ${data.factors.map((f) => `<li>${f.label}：${f.score}（${f.note}）</li>`).join('')}
      </ul>
    </div>
  `;

  if (note) {
    note.textContent = `出典：${data.source_name}${asOfText(data.generated_at)}　※スコアへの換算方法は当サイト独自の目安であり、投資助言ではありません。CNN Fear & Greed Index とは算出方法が異なるため、数値は一致しません。`;
  }
}

// ===== ページ上部の TODAY'S FOCUS（S&P500の上昇率トップ5） =====

function renderFocus(data) {
  const box = document.getElementById('tickerFocus');
  if (!box) return;

  const focus = data.focus || [];
  if (!focus.length) {
    box.innerHTML = '';
    return;
  }

  box.innerHTML = focus.map((f) => {
    // 全銘柄が下落した日でも正しく見えるよう、マイナスのときは色を青にする
    const color = f.change_pct >= 0 ? '' : 'style="color:var(--down)"';
    const sign = f.change_pct >= 0 ? '+' : '−';
    return `<span>${f.symbol} <b ${color}>${sign}${Math.abs(f.change_pct).toFixed(2)}%</b></span>`;
  }).join('');
}

// ===== 市場のトレンド =====

// 「値上がり54% / 値下がり46%」のような左右2色のバーを並べる
function renderMarketTrend(data) {
  const box = document.getElementById('marketTrend');
  const note = document.getElementById('marketTrendNote');
  if (!box) return;

  const rows = data.trend_rows || [];
  if (!rows.length) {
    box.innerHTML = '<p style="color:var(--text-tertiary)">市場のトレンドのデータを取得できませんでした。</p>';
    return;
  }

  box.innerHTML = rows.map((r) => `
    <div class="breadth-row">
      <span class="breadth-label">${r.label}</span>
      <div class="breadth-track">
        <div class="pos" style="width:${r.pos_pct}%"></div>
        <div class="neg" style="width:${(100 - r.pos_pct).toFixed(1)}%"></div>
      </div>
      <span class="breadth-value">${r.value}</span>
    </div>
  `).join('');

  if (note) {
    const breadth = (data.factors || []).find((f) => f.key === 'breadth');
    const universe = breadth && breadth.detail ? breadth.detail.universe : null;
    const target = universe ? `S&P500の全${universe}銘柄` : 'S&P500の構成銘柄';
    note.textContent = `出典：${data.source_name}${asOfText(data.generated_at)}　※${target}と、S&P500指数の出来高から算出しています。赤が強気側、青が弱気側です。`;
  }
}

// ===== セクター別パフォーマンス =====

// 赤＝上昇 / 青＝下落。±2%で最も濃くなるよう透明度を決める
function sectorTileStyle(v) {
  const alpha = Math.min(Math.abs(v) / 2, 1) * 0.46 + 0.08;
  const rgb = v >= 0 ? '214,69,69' : '47,111,237';
  const color = alpha > 0.4 ? '#fff' : 'var(--text-primary)';
  return `background:rgba(${rgb},${alpha.toFixed(2)});color:${color}`;
}

function renderSectors(data) {
  const grid = document.getElementById('sectorGrid');
  const note = document.getElementById('sectorNote');
  if (!grid) return;

  const sectors = data.sectors || [];
  if (!sectors.length) {
    grid.innerHTML = '<p style="color:var(--text-tertiary)">セクターのデータを取得できませんでした。</p>';
    return;
  }

  // マイナス記号は見やすさのため全角のマイナス（−）にそろえる
  const fmt = (v, digits) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(digits) + '%';

  grid.innerHTML = sectors.map((s) => {
    const day = s.change_1d_pct;
    return `
      <div class="sector-tile" style="${sectorTileStyle(day == null ? 0 : day)}">
        <span class="name">${s.label}</span>
        <span class="change">${day == null ? '—' : fmt(day, 2)}</span>
        <small style="font:var(--text-body-sm);opacity:.8">1ヶ月 ${fmt(s.change_1m_pct, 1)}</small>
      </div>
    `;
  }).join('');

  if (note) {
    note.textContent = `出典：${data.source_name}（SPDRセクターETF）${asOfText(data.generated_at)}　※大きい数字が前日比、小さい数字が1ヶ月の騰落率です。`;
  }
}

// 「　2026年8月31日時点」のような日付の補足文を作る（取得できないときは空文字）
function asOfText(generatedAt) {
  const d = new Date(generatedAt);
  return isNaN(d) ? '' : `　${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日時点`;
}

async function loadMarketRegime() {
  const factors = document.getElementById('regimeFactors');
  if (!factors) return; // マーケットレジーム欄が無いページでは何もしない
  try {
    const res = await fetch('data/market_regime.json');
    if (!res.ok) throw new Error('Network response was not ok');
    // 1つのJSONで「TODAY'S FOCUS」「マーケットレジーム」「市場のトレンド」
    // 「セクター別パフォーマンス」の4か所をまかなう
    const data = await res.json();
    renderFocus(data);
    renderMarketRegime(data);
    renderMarketTrend(data);
    renderSectors(data);
  } catch (err) {
    console.error('Error loading market regime data:', err);
    factors.innerHTML = '<p style="padding:20px;color:var(--text-tertiary)">マーケットレジームのデータを読み込めませんでした。</p>';
    const box = document.getElementById('marketTrend');
    if (box) box.innerHTML = '<p style="color:var(--text-tertiary)">市場のトレンドのデータを読み込めませんでした。</p>';
    const grid = document.getElementById('sectorGrid');
    if (grid) grid.innerHTML = '<p style="color:var(--text-tertiary)">セクターのデータを読み込めませんでした。</p>';
  }
}

document.addEventListener('DOMContentLoaded', loadMarketRegime);

document.addEventListener('DOMContentLoaded', async () => {
  if (!document.getElementById('stocks-table-body')) return; // ランキング表が無いページ(minervini-report.html等)では何もしない

  try {
    const response = await fetch('data/stocks.json');
    if (!response.ok) throw new Error('Network response was not ok');
    stockData = await response.json();
    renderTable(stockData, 'general');
  } catch (error) {
    console.error('Error loading stock data:', error);
    document.getElementById('stocks-table-body').innerHTML = '<p style="padding:20px;color:var(--text-inverse-secondary)">データ読み込みエラー</p>';
  }
});
