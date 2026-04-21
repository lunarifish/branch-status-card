import type { NextApiRequest, NextApiResponse } from "next";
import { getBranchStatuses } from "@/lib/github";
import { buildSvg } from "@/lib/svg";

// Vercel edge cache: fresh for 30 min, serve stale for up to 1 hour while revalidating
const CACHE_CONTROL =
  "public, s-maxage=1800, stale-while-revalidate=3600, stale-if-error=86400";

function parseExclude(raw: string | string[] | undefined): string[] {
  if (!raw) return [];
  const s = Array.isArray(raw) ? raw.join(",") : raw;
  return s
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "GET") {
    res.status(405).end("Method Not Allowed");
    return;
  }

  const { repo, base, stale_days, exclude, theme } = req.query;

  // ── validate `repo` ──
  if (!repo || Array.isArray(repo)) {
    return sendError(res, 400, "Missing or duplicate `repo` query parameter (expected owner/repo).");
  }
  const parts = repo.split("/");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return sendError(res, 400, "`repo` must be in `owner/repo` format.");
  }
  const [owner, repoName] = parts;

  // Prevent SSRF / path traversal: only accept safe identifier characters
  const safe = /^[A-Za-z0-9_.\-]+$/;
  if (!safe.test(owner) || !safe.test(repoName)) {
    return sendError(res, 400, "`repo` contains invalid characters.");
  }

  const baseBranch = typeof base === "string" ? base : "main";
  const staleDays = parseInt(
    typeof stale_days === "string" ? stale_days : "30",
    10
  );
  if (isNaN(staleDays) || staleDays < 1 || staleDays > 3650) {
    return sendError(res, 400, "`stale_days` must be an integer between 1 and 3650.");
  }

  const excludePatterns = parseExclude(exclude);
  const themeName = typeof theme === "string" ? theme : "light";

  try {
    const branches = await getBranchStatuses(
      owner,
      repoName,
      baseBranch,
      staleDays,
      excludePatterns
    );

    const svg = buildSvg(owner, repoName, baseBranch, branches, themeName);

    res.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
    res.setHeader("Cache-Control", CACHE_CONTROL);
    // Prevent GitHub's image proxy from caching overly aggressively
    res.setHeader("Vary", "Accept-Encoding");
    res.status(200).send(svg);
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Unknown error";
    return sendError(res, 500, message);
  }
}

function sendError(res: NextApiResponse, status: number, message: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="500" height="60" viewBox="0 0 500 60">
  <rect width="500" height="60" rx="6" fill="#fff" stroke="#d0d7de"/>
  <text x="12" y="22" font-family="-apple-system,sans-serif" font-size="12" font-weight="600" fill="#cf222e">Error ${status}</text>
  <text x="12" y="42" font-family="-apple-system,sans-serif" font-size="11" fill="#656d76">${message.slice(0, 80)}</text>
</svg>`;
  res.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.status(status).send(svg);
}
