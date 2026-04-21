import type { BranchInfo } from "./github";

// ─── colour themes ───────────────────────────────────────────────────────────

interface Theme {
  bg: string;
  headerBg: string;
  rowAlt: string;
  border: string;
  text: string;
  textMuted: string;
  textCode: string;
  codeBg: string;
}

const THEMES: Record<string, Theme> = {
  light: {
    bg: "#ffffff",
    headerBg: "#f6f8fa",
    rowAlt: "#f6f8fa",
    border: "#d0d7de",
    text: "#1f2328",
    textMuted: "#656d76",
    textCode: "#0550ae",
    codeBg: "#eef1f5",
  },
  dark: {
    bg: "#0d1117",
    headerBg: "#161b22",
    rowAlt: "#161b22",
    border: "#30363d",
    text: "#e6edf3",
    textMuted: "#8b949e",
    textCode: "#79c0ff",
    codeBg: "#1c2128",
  },
};

// ─── status labels / colours ─────────────────────────────────────────────────

interface StatusStyle {
  dot: string;
  label: string;
}

const STATUS_STYLE: Record<BranchInfo["status"], StatusStyle> = {
  synced:   { dot: "#3fb950", label: "synced"   },
  ahead:    { dot: "#3fb950", label: "ahead"     },
  behind:   { dot: "#d29922", label: "behind"    },
  diverged: { dot: "#f85149", label: "diverged"  },
  stale:    { dot: "#8b949e", label: "stale"     },
  unknown:  { dot: "#8b949e", label: "unknown"   },
};

// ─── helpers ──────────────────────────────────────────────────────────────────

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function relativeTime(iso: string): string {
  if (!iso) return "—";
  const ms = Date.now() - new Date(iso).getTime();
  const sec = Math.floor(ms / 1000);
  if (sec < 60) return "just now";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const d = Math.floor(hr / 24);
  if (d < 30) return `${d}d ago`;
  const mo = Math.floor(d / 30);
  if (mo < 12) return `${mo}mo ago`;
  return `${Math.floor(mo / 12)}y ago`;
}

function truncate(s: string, n: number): string {
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}

// ─── layout constants ─────────────────────────────────────────────────────────

const W = 860;            // total SVG width
const RADIUS = 8;         // card corner radius
const PAD_X = 16;         // horizontal padding inside card
const HEADER_H = 52;      // height of the title row
const COL_H = 32;         // height of column header row
const ROW_H = 28;         // height of each data row
const FOOTER_H = 0;       // no extra footer

// Column x-offsets (left edge of each cell text)
const COL = {
  branch:  PAD_X,
  status:  PAD_X + 240,
  ahead:   PAD_X + 360,
  behind:  PAD_X + 410,
  msg:     PAD_X + 470,
  author:  PAD_X + 670,
  time:    PAD_X + 780,
};

// ─── main export ──────────────────────────────────────────────────────────────

export function buildSvg(
  owner: string,
  repo: string,
  base: string,
  branches: BranchInfo[],
  themeName = "light"
): string {
  const t = THEMES[themeName] ?? THEMES.light;

  const totalH =
    HEADER_H + COL_H + branches.length * ROW_H + FOOTER_H + PAD_X;

  const now = new Date().toUTCString();

  // ── header ──
  let body = `
  <!-- card background -->
  <rect x="0" y="0" width="${W}" height="${totalH}" rx="${RADIUS}" ry="${RADIUS}"
        fill="${t.bg}" stroke="${t.border}" stroke-width="1"/>

  <!-- header band -->
  <rect x="0" y="0" width="${W}" height="${HEADER_H}" rx="${RADIUS}" ry="${RADIUS}"
        fill="${t.headerBg}" stroke="${t.border}" stroke-width="1"/>
  <rect x="0" y="${HEADER_H - RADIUS}" width="${W}" height="${RADIUS}"
        fill="${t.headerBg}"/>

  <!-- title -->
  <text x="${PAD_X}" y="${HEADER_H / 2 + 5}" font-family="ui-monospace,SFMono-Regular,Menlo,monospace"
        font-size="14" font-weight="600" fill="${t.text}">Branch Status · ${esc(owner)}/${esc(repo)}</text>
  <!-- updated -->
  <text x="${W - PAD_X}" y="${HEADER_H / 2 + 5}" text-anchor="end"
        font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif"
        font-size="11" fill="${t.textMuted}">base: ${esc(base)} · updated ${esc(now)}</text>`;

  // ── column headers ──
  const colY = HEADER_H + COL_H / 2 + 5;
  const colStyle = `font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif" font-size="11" font-weight="600" fill="${t.textMuted}"`;

  body += `
  <line x1="${PAD_X}" y1="${HEADER_H}" x2="${W - PAD_X}" y2="${HEADER_H}"
        stroke="${t.border}" stroke-width="1"/>
  <text x="${COL.branch}" y="${colY}" ${colStyle}>BRANCH</text>
  <text x="${COL.status}" y="${colY}" ${colStyle}>STATUS</text>
  <text x="${COL.ahead}"  y="${colY}" text-anchor="middle" ${colStyle}>+</text>
  <text x="${COL.behind}" y="${colY}" text-anchor="middle" ${colStyle}>-</text>
  <text x="${COL.msg}"    y="${colY}" ${colStyle}>LAST COMMIT</text>
  <text x="${COL.author}" y="${colY}" ${colStyle}>AUTHOR</text>
  <text x="${COL.time}"   y="${colY}" text-anchor="end" ${colStyle}>WHEN</text>
  <line x1="${PAD_X}" y1="${HEADER_H + COL_H}" x2="${W - PAD_X}" y2="${HEADER_H + COL_H}"
        stroke="${t.border}" stroke-width="1"/>`;

  // ── data rows ──
  const baseY = HEADER_H + COL_H;

  branches.forEach((b, i) => {
    const rowY = baseY + i * ROW_H;
    const midY = rowY + ROW_H / 2;
    const textY = midY + 5;

    // alternating row bg
    if (i % 2 === 1) {
      body += `
  <rect x="1" y="${rowY}" width="${W - 2}" height="${ROW_H}" fill="${t.rowAlt}"
        ${i === branches.length - 1 ? `rx="${RADIUS}"` : ""} ry="0"/>`;
    }

    const st = STATUS_STYLE[b.status];

    // branch name — code style chip
    const branchText = truncate(b.name, 32);
    const chipW = Math.min(branchText.length * 7.2 + 10, 230);
    body += `
  <rect x="${COL.branch - 3}" y="${midY - 9}" width="${chipW}" height="17"
        rx="3" fill="${t.codeBg}"/>
  <text x="${COL.branch + 2}" y="${textY - 1}"
        font-family="ui-monospace,SFMono-Regular,Menlo,monospace"
        font-size="11" fill="${t.textCode}">${esc(branchText)}</text>`;

    // status dot + label
    body += `
  <circle cx="${COL.status + 5}" cy="${midY}" r="5" fill="${st.dot}"/>
  <text x="${COL.status + 16}" y="${textY}"
        font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif"
        font-size="12" fill="${t.text}">${esc(st.label)}</text>`;

    // ahead / behind
    const aheadColor = b.ahead > 0 ? "#3fb950" : t.textMuted;
    const behindColor = b.behind > 0 ? "#f85149" : t.textMuted;
    body += `
  <text x="${COL.ahead}"  y="${textY}" text-anchor="middle"
        font-family="ui-monospace,SFMono-Regular,Menlo,monospace"
        font-size="12" fill="${aheadColor}">${b.ahead}</text>
  <text x="${COL.behind}" y="${textY}" text-anchor="middle"
        font-family="ui-monospace,SFMono-Regular,Menlo,monospace"
        font-size="12" fill="${behindColor}">${b.behind}</text>`;

    // last commit message
    body += `
  <text x="${COL.msg}" y="${textY}"
        font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif"
        font-size="11" fill="${t.textMuted}">${esc(truncate(b.lastCommitMessage, 28))}</text>`;

    // author
    body += `
  <text x="${COL.author}" y="${textY}"
        font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif"
        font-size="11" fill="${t.textMuted}">${esc(truncate(b.lastCommitAuthor, 14))}</text>`;

    // relative time
    body += `
  <text x="${COL.time}" y="${textY}" text-anchor="end"
        font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif"
        font-size="11" fill="${t.textMuted}">${esc(relativeTime(b.lastCommitDate))}</text>`;
  });

  // empty state
  if (branches.length === 0) {
    body += `
  <text x="${W / 2}" y="${baseY + 40}" text-anchor="middle"
        font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif"
        font-size="13" fill="${t.textMuted}">No branches found.</text>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${totalH}" viewBox="0 0 ${W} ${totalH}">
  <title>Branch Status · ${esc(owner)}/${esc(repo)}</title>${body}
</svg>`;
}
