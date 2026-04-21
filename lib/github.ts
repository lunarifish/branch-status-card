import { minimatch } from "minimatch";

const GITHUB_API = "https://api.github.com";

function githubHeaders(): HeadersInit {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  const token = process.env.GITHUB_TOKEN;
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  return headers;
}

async function githubFetch(url: string): Promise<Response> {
  const res = await fetch(url, { headers: githubHeaders() });
  if (!res.ok) {
    const msg = await res.text().catch(() => res.statusText);
    throw new Error(`GitHub API ${res.status}: ${msg}`);
  }
  return res;
}

export interface BranchInfo {
  name: string;
  status: "synced" | "ahead" | "behind" | "diverged" | "stale" | "unknown";
  ahead: number;
  behind: number;
  lastCommitMessage: string;
  lastCommitAuthor: string;
  lastCommitDate: string; // ISO 8601
}

/**
 * Fetch all branches (handles pagination automatically).
 */
async function listBranches(owner: string, repo: string): Promise<string[]> {
  const names: string[] = [];
  let page = 1;
  while (true) {
    const url = `${GITHUB_API}/repos/${owner}/${repo}/branches?per_page=100&page=${page}`;
    const res = await githubFetch(url);
    const data: { name: string }[] = await res.json();
    for (const b of data) names.push(b.name);
    if (data.length < 100) break;
    page++;
  }
  return names;
}

/**
 * Compare base...head and return ahead/behind counts + latest commit info.
 */
async function compareBranch(
  owner: string,
  repo: string,
  base: string,
  head: string
): Promise<Pick<BranchInfo, "ahead" | "behind" | "lastCommitMessage" | "lastCommitAuthor" | "lastCommitDate">> {
  const url = `${GITHUB_API}/repos/${owner}/${repo}/compare/${encodeURIComponent(base)}...${encodeURIComponent(head)}`;
  const res = await githubFetch(url);
  const data = await res.json();

  const ahead: number = data.ahead_by ?? 0;
  const behind: number = data.behind_by ?? 0;

  // commits are listed oldest-first; the HEAD commit is the last in the list
  const commit = data.commits?.[data.commits.length - 1] ?? data.base_commit;
  const lastCommitMessage: string =
    (commit?.commit?.message ?? "").split("\n")[0].slice(0, 60);
  const lastCommitAuthor: string =
    commit?.commit?.author?.name ?? commit?.commit?.committer?.name ?? "";
  const lastCommitDate: string =
    commit?.commit?.author?.date ?? commit?.commit?.committer?.date ?? "";

  return { ahead, behind, lastCommitMessage, lastCommitAuthor, lastCommitDate };
}

function isStale(isoDate: string, staleDays: number): boolean {
  if (!isoDate) return false;
  const ms = Date.now() - new Date(isoDate).getTime();
  return ms > staleDays * 24 * 60 * 60 * 1000;
}

function shouldExclude(name: string, patterns: string[]): boolean {
  return patterns.some((p) => minimatch(name, p, { dot: true }));
}

export async function getBranchStatuses(
  owner: string,
  repo: string,
  base: string,
  staleDays: number,
  excludePatterns: string[]
): Promise<BranchInfo[]> {
  const allBranches = await listBranches(owner, repo);
  const branches = allBranches.filter(
    (b) => b !== base && !shouldExclude(b, excludePatterns)
  );

  // Fetch comparisons concurrently (but cap at 20 to avoid rate limiting)
  const CONCURRENCY = 20;
  const results: BranchInfo[] = [];

  for (let i = 0; i < branches.length; i += CONCURRENCY) {
    const chunk = branches.slice(i, i + CONCURRENCY);
    const settled = await Promise.allSettled(
      chunk.map(async (branch): Promise<BranchInfo> => {
        const cmp = await compareBranch(owner, repo, base, branch);
        let status: BranchInfo["status"];

        if (isStale(cmp.lastCommitDate, staleDays)) {
          status = "stale";
        } else if (cmp.ahead === 0 && cmp.behind === 0) {
          status = "synced";
        } else if (cmp.ahead > 0 && cmp.behind === 0) {
          status = "ahead";
        } else if (cmp.ahead === 0 && cmp.behind > 0) {
          status = "behind";
        } else {
          status = "diverged";
        }

        return {
          name: branch,
          status,
          ahead: cmp.ahead,
          behind: cmp.behind,
          lastCommitMessage: cmp.lastCommitMessage,
          lastCommitAuthor: cmp.lastCommitAuthor,
          lastCommitDate: cmp.lastCommitDate,
        };
      })
    );

    for (let j = 0; j < settled.length; j++) {
      const r = settled[j];
      if (r.status === "fulfilled") {
        results.push(r.value);
      } else {
        results.push({
          name: chunk[j],
          status: "unknown",
          ahead: 0,
          behind: 0,
          lastCommitMessage: "",
          lastCommitAuthor: "",
          lastCommitDate: "",
        });
      }
    }
  }

  return results;
}
