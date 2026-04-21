import type { NextPage } from "next";
import Head from "next/head";
import { useState, useEffect } from "react";

const EXAMPLE_REPO = "orbbec/OrbbecSDK_ROS2";

const Home: NextPage = () => {
  const [repo, setRepo] = useState(EXAMPLE_REPO);
  const [base, setBase] = useState("main");
  const [staleDays, setStaleDays] = useState("30");
  const [exclude, setExclude] = useState("dependabot/*,renovate/*");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const params = new URLSearchParams({ repo, base, stale_days: staleDays, theme });
  if (exclude.trim()) params.set("exclude", exclude.trim());
  const apiUrl = `/api/branch-status?${params}`;
  const absoluteUrl = origin ? `${origin}${apiUrl}` : apiUrl;

  const markdown = `[![Branch Status](${absoluteUrl})](https://github.com/${repo}/branches)`;

  return (
    <>
      <Head>
        <title>Branch Status Card</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>

      <main style={{ fontFamily: "-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif", maxWidth: 900, margin: "0 auto", padding: "40px 24px", color: "#1f2328" }}>
        <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 4 }}>Branch Status Card</h1>
        <p style={{ color: "#656d76", marginTop: 0, marginBottom: 32 }}>
          Generate a dynamic SVG card showing branch status for any GitHub repository. Embed it in your README.
        </p>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 24 }}>
          <label style={labelStyle}>
            Repository (owner/repo)
            <input style={inputStyle} value={repo} onChange={e => setRepo(e.target.value)} placeholder="owner/repo" />
          </label>
          <label style={labelStyle}>
            Base branch
            <input style={inputStyle} value={base} onChange={e => setBase(e.target.value)} placeholder="main" />
          </label>
          <label style={labelStyle}>
            Stale after (days)
            <input style={inputStyle} type="number" value={staleDays} onChange={e => setStaleDays(e.target.value)} min={1} max={3650} />
          </label>
          <label style={labelStyle}>
            Exclude (glob, comma-separated)
            <input style={inputStyle} value={exclude} onChange={e => setExclude(e.target.value)} placeholder="dependabot/*,renovate/*" />
          </label>
          <label style={labelStyle}>
            Theme
            <select style={inputStyle} value={theme} onChange={e => setTheme(e.target.value as "light" | "dark")}>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </label>
        </div>

        <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 12 }}>Preview</h2>
        <div style={{ border: "1px solid #d0d7de", borderRadius: 8, padding: 16, background: theme === "dark" ? "#0d1117" : "#f6f8fa", marginBottom: 24, overflow: "auto" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={apiUrl} alt="Branch Status" style={{ display: "block", maxWidth: "100%" }} />
        </div>

        <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>Markdown snippet</h2>
        <pre style={{ background: "#f6f8fa", border: "1px solid #d0d7de", borderRadius: 6, padding: "12px 16px", fontSize: 13, overflowX: "auto", userSelect: "all" }}>
          {markdown}
        </pre>

        <p style={{ color: "#656d76", fontSize: 13, marginTop: 32 }}>
          The card is cached for 30 minutes on Vercel's edge network.{" "}
          <a href="https://github.com" style={{ color: "#0969da" }}>GitHub API rate limits</a> apply — set a{" "}
          <code style={{ background: "#eef1f5", padding: "1px 4px", borderRadius: 3 }}>GITHUB_TOKEN</code> environment variable for higher limits.
        </p>
      </main>
    </>
  );
};

const labelStyle: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 6,
  fontSize: 13,
  fontWeight: 600,
  color: "#1f2328",
};

const inputStyle: React.CSSProperties = {
  padding: "6px 10px",
  border: "1px solid #d0d7de",
  borderRadius: 6,
  fontSize: 14,
  fontFamily: "inherit",
  color: "#1f2328",
  background: "#fff",
};

export default Home;
