// 問題で使う図（public/figures/）を計算して生成する。使い方: node scripts/generate-figures.mjs
import { mkdirSync, writeFileSync } from 'node:fs';

/** X'X=I のときの罰則付き最小二乗 ||y-Xβ||²+λ1Σ|βj|+λ2Σβj² の解（OLS 推定値 b からの閉じた形） */
const penalized = (b, l1, l2) => b.map((x) => (Math.sign(x) * Math.max(Math.abs(x) - l1 / 2, 0)) / (1 + l2));

const OLS = [4, -3.2, 2.4, 1.6, -1.2, 0.9, -0.7, 0.4, -0.3, 0.25];
const PANELS = [
  ['最小二乗推定値', OLS],
  ['A', penalized(OLS, 0, 1)],
  ['B', penalized(OLS, 1, 0.5)],
  ['C', penalized(OLS, 2, 0)],
];

const W = 300;
const H = 260;
const LEFT = 42;
const TOP = 34;
const PLOT_W = W - LEFT - 12;
const PLOT_H = H - TOP - 46;
const Y_MIN = -4;
const Y_MAX = 4;
const yOf = (v) => TOP + ((Y_MAX - v) / (Y_MAX - Y_MIN)) * PLOT_H;
const xOf = (j) => LEFT + ((j + 0.5) / OLS.length) * PLOT_W;
const r1 = (v) => Math.round(v * 10) / 10;

function panel([title, values], ox, oy) {
  const ticks = [-4, -2, 0, 2, 4].map((v) => {
    const y = r1(yOf(v));
    const line = `<line x1="${LEFT}" x2="${W - 12}" y1="${y}" y2="${y}" stroke="${v === 0 ? '#333' : '#ddd'}"/>`;
    return `${line}<text x="${LEFT - 6}" y="${y + 6}" text-anchor="end">${v}</text>`;
  });
  const stems = values.map((v, j) => {
    const x = r1(xOf(j));
    const y = r1(yOf(v));
    return `<line x1="${x}" x2="${x}" y1="${r1(yOf(0))}" y2="${y}" stroke="#2563eb" stroke-width="2"/><circle cx="${x}" cy="${y}" r="4" fill="#2563eb"/><text x="${x}" y="${H - 26}" text-anchor="middle">${j + 1}</text>`;
  });
  return `<g transform="translate(${ox},${oy})"><text x="${LEFT}" y="22" font-size="20" font-weight="bold">${title}</text>${ticks.join('')}${stems.join('')}<text x="${LEFT + PLOT_W / 2}" y="${H - 4}" text-anchor="middle">係数の番号 j</text></g>`;
}

const body = PANELS.map((p, i) => panel(p, (i % 2) * W + 10, Math.floor(i / 2) * H + 6)).join('');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${2 * W + 20}" height="${2 * H + 12}" viewBox="0 0 ${2 * W + 20} ${2 * H + 12}" font-family="sans-serif" font-size="16" fill="#222"><rect width="100%" height="100%" fill="#fff"/>${body}</svg>\n`;

mkdirSync('public/figures', { recursive: true });
writeFileSync('public/figures/regularization-coefficients.svg', svg);

// ---- 因果グラフ（DAG） ----
/** nodes: {名前: [x, y, 未観測なら true]}、edges: [始点, 終点] の配列 */
function dag(file, width, height, nodes, edges) {
  const R = 22;
  const defs = '<defs><marker id="arrow" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#222"/></marker></defs>';
  const lines = edges.map(([a, b]) => {
    const [x1, y1] = nodes[a];
    const [x2, y2] = nodes[b];
    const d = Math.hypot(x2 - x1, y2 - y1);
    const ux = (x2 - x1) / d;
    const uy = (y2 - y1) / d;
    const dash = nodes[a][2] ? ' stroke-dasharray="6 4"' : '';
    return `<line x1="${r1(x1 + ux * R)}" y1="${r1(y1 + uy * R)}" x2="${r1(x2 - ux * (R + 2))}" y2="${r1(y2 - uy * (R + 2))}" stroke="#222" stroke-width="2"${dash} marker-end="url(#arrow)"/>`;
  });
  const circles = Object.entries(nodes).map(([name, [x, y, hidden]]) => {
    const style = hidden ? 'fill="#fff" stroke="#222" stroke-width="2" stroke-dasharray="5 3"' : 'fill="#fff" stroke="#222" stroke-width="2"';
    return `<circle cx="${x}" cy="${y}" r="${R}" ${style}/><text x="${x}" y="${y + 7}" text-anchor="middle" font-size="20" font-style="italic">${name}</text>`;
  });
  const out = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="serif" fill="#222"><rect width="100%" height="100%" fill="#fff"/>${defs}${lines.join('')}${circles.join('')}</svg>\n`;
  writeFileSync(`public/figures/${file}`, out);
}

dag('causal-dsep.svg', 420, 240,
  { A: [60, 50], B: [300, 50], C: [180, 130], D: [180, 210], E: [380, 140] },
  [['A', 'C'], ['B', 'C'], ['C', 'D'], ['B', 'E']]);

dag('causal-backdoor.svg', 460, 300,
  { A: [80, 50], B: [380, 50], C: [230, 130], X: [80, 230], M: [230, 260], Y: [380, 230] },
  [['A', 'X'], ['A', 'C'], ['B', 'C'], ['B', 'Y'], ['C', 'X'], ['C', 'Y'], ['X', 'M'], ['M', 'Y']]);

dag('causal-frontdoor.svg', 420, 220,
  { U: [210, 50, true], X: [60, 170], M: [210, 170], Y: [360, 170] },
  [['U', 'X'], ['U', 'Y'], ['X', 'M'], ['M', 'Y']]);
