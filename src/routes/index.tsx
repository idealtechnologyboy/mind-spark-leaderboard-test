import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState, useCallback } from "react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Mind Spark Live Leaderboard" },
      { name: "description", content: "Check the live monthly rankings for the Mind Spark Psychology Society." },
      { property: "og:title", content: "Mind Spark Live Leaderboard" },
      { property: "og:description", content: "Live monthly rankings for the Mind Spark Psychology Society." },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600&display=swap",
      },
    ],
  }),
  component: Leaderboard,
});

const CSV_URL =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vSESvC6W_nMznGsMRDkjJC01YwSB7NGqArUE2qWHAdaqFoTAzJCNJpGzi1uxpJsqRxhaAwP-scJM0T7/pub?gid=488593699&single=true&output=csv";

type Row = { msCode: string; name: string; score: number };

function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let cur: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += c;
    } else {
      if (c === '"') inQuotes = true;
      else if (c === ",") { cur.push(field); field = ""; }
      else if (c === "\n") { cur.push(field); rows.push(cur); cur = []; field = ""; }
      else if (c === "\r") { /* skip */ }
      else field += c;
    }
  }
  if (field.length > 0 || cur.length > 0) { cur.push(field); rows.push(cur); }
  return rows.filter(r => r.some(v => v.trim() !== ""));
}

function findCol(header: string[], candidates: string[]): number {
  const norm = header.map(h => h.toLowerCase().replace(/[^a-z0-9]/g, ""));
  for (const cand of candidates) {
    const c = cand.toLowerCase().replace(/[^a-z0-9]/g, "");
    const idx = norm.findIndex(h => h === c || h.includes(c));
    if (idx !== -1) return idx;
  }
  return -1;
}

function Leaderboard() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${CSV_URL}&_=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      const grid = parseCSV(text);
      if (grid.length < 2) throw new Error("Empty sheet");
      const header = grid[0];
      const codeIdx = findCol(header, ["mscode", "code"]);
      const nameIdx = findCol(header, ["name"]);
      const scoreIdx = findCol(header, ["totalscore", "score", "total"]);
      if (nameIdx === -1 || scoreIdx === -1) throw new Error("Required columns not found");
      const parsed: Row[] = grid.slice(1).map(r => ({
        msCode: codeIdx >= 0 ? (r[codeIdx] ?? "").trim() : "",
        name: (r[nameIdx] ?? "").trim(),
        score: Number(String(r[scoreIdx] ?? "0").replace(/[^\d.-]/g, "")) || 0,
      })).filter(r => r.name);
      parsed.sort((a, b) => b.score - a.score);
      setRows(parsed);
      setUpdatedAt(new Date());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const ranked = rows.map((r, i) => ({ ...r, rank: i + 1 }));
    if (!q) return ranked;
    return ranked.filter(r =>
      r.name.toLowerCase().includes(q) || r.msCode.toLowerCase().includes(q)
    );
  }, [rows, query]);

  return (
    <main className="relative min-h-screen overflow-hidden font-body">
      {/* Floating orbs */}
      <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden -z-10">
        <div className="absolute top-[-10%] left-[-10%] h-[28rem] w-[28rem] rounded-full bg-[oklch(0.55_0.25_305_/_0.35)] blur-3xl animate-float-orb" />
        <div className="absolute bottom-[-15%] right-[-10%] h-[32rem] w-[32rem] rounded-full bg-[oklch(0.6_0.2_250_/_0.3)] blur-3xl animate-float-orb" style={{ animationDelay: "-6s" }} />
        <div className="absolute top-[40%] left-[50%] h-[20rem] w-[20rem] rounded-full bg-[oklch(0.7_0.2_90_/_0.18)] blur-3xl animate-float-orb" style={{ animationDelay: "-12s" }} />
      </div>

      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-10 sm:py-16">
        {/* Hero */}
        <header className="text-center mb-10 sm:mb-14">
          <div className="inline-flex items-center gap-2 rounded-full glass px-4 py-1.5 text-xs sm:text-sm text-muted-foreground mb-6">
            <span className="h-2 w-2 rounded-full bg-[oklch(0.75_0.2_140)] animate-pulse-glow" />
            Live • Updated in real-time
          </div>
          <h1 className="font-display text-4xl sm:text-6xl font-bold tracking-tight leading-tight">
            <span className="text-gradient-neon">🧠 Mind Spark</span>
            <br />
            <span className="text-foreground">Live Leaderboard</span>
          </h1>
          <p className="mt-4 text-base sm:text-lg text-muted-foreground max-w-xl mx-auto">
            Check your monthly rankings here
          </p>
        </header>

        {/* Controls */}
        <div className="glass rounded-2xl p-3 sm:p-4 mb-6 flex flex-col sm:flex-row gap-3 sm:items-center">
          <div className="relative flex-1">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by MS Code or Name…"
              className="w-full rounded-xl bg-input/80 border border-border pl-10 pr-3 py-2.5 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring transition"
            />
          </div>
          <button
            onClick={load}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-primary-foreground bg-gradient-to-r from-[oklch(0.7_0.28_305)] to-[oklch(0.78_0.17_90)] hover:opacity-90 transition disabled:opacity-60 glow-purple"
          >
            <svg className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path d="M3 12a9 9 0 0 1 15.5-6.3L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15.5 6.3L3 16"/><path d="M3 21v-5h5"/></svg>
            {loading ? "Refreshing…" : "Refresh Data"}
          </button>
        </div>

        {updatedAt && (
          <p className="text-xs text-muted-foreground text-center mb-4">
            Last updated {updatedAt.toLocaleTimeString()} • {rows.length} participants
          </p>
        )}

        {error && (
          <div className="glass rounded-2xl p-6 text-center mb-6 border-[oklch(0.65_0.25_25_/_0.4)]">
            <p className="text-sm text-foreground">Couldn't load leaderboard: {error}</p>
          </div>
        )}

        {/* List header (desktop) */}
        <div className="hidden sm:grid grid-cols-12 gap-3 px-5 py-2 text-xs uppercase tracking-wider text-muted-foreground">
          <div className="col-span-2">Rank</div>
          <div className="col-span-3">MS Code</div>
          <div className="col-span-5">Name</div>
          <div className="col-span-2 text-right">Score</div>
        </div>

        {/* Rows */}
        <div className="space-y-2.5">
          {loading && rows.length === 0 && (
            Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="glass rounded-2xl h-16 animate-pulse opacity-50" />
            ))
          )}

          {!loading && filtered.length === 0 && rows.length > 0 && (
            <div className="glass rounded-2xl p-8 text-center text-muted-foreground text-sm">
              No matches for "{query}".
            </div>
          )}

          {filtered.map((r, i) => {
            const isTop1 = r.rank === 1;
            const isTop2 = r.rank === 2;
            const isTop3 = r.rank === 3;
            const rowClass = isTop1 ? "row-gold" : isTop2 ? "row-silver" : isTop3 ? "row-bronze" : "glass";
            const medal = isTop1 ? "🥇" : isTop2 ? "🥈" : isTop3 ? "🥉" : null;
            return (
              <div
                key={`${r.msCode}-${r.name}-${r.rank}`}
                className={`${rowClass} rounded-2xl px-4 sm:px-5 py-4 grid grid-cols-12 gap-2 sm:gap-3 items-center animate-rank-in transition hover:translate-x-1`}
                style={{ animationDelay: `${Math.min(i * 30, 600)}ms` }}
              >
                <div className="col-span-2 flex items-center gap-2">
                  {medal ? (
                    <span className="text-2xl sm:text-3xl drop-shadow-[0_0_8px_oklch(0.85_0.17_90_/_0.5)]">{medal}</span>
                  ) : (
                    <span className="font-display text-lg sm:text-xl font-bold text-muted-foreground tabular-nums">
                      #{r.rank}
                    </span>
                  )}
                </div>
                <div className="col-span-4 sm:col-span-3 min-w-0">
                  <div className="sm:hidden text-[10px] uppercase tracking-wider text-muted-foreground">Code</div>
                  <div className="font-mono text-xs sm:text-sm text-accent truncate">{r.msCode || "—"}</div>
                </div>
                <div className="col-span-4 sm:col-span-5 min-w-0">
                  <div className="sm:hidden text-[10px] uppercase tracking-wider text-muted-foreground">Name</div>
                  <div className={`font-semibold truncate ${isTop1 ? "text-lg" : "text-sm sm:text-base"}`}>
                    {r.name}
                  </div>
                </div>
                <div className="col-span-2 text-right">
                  <div className="sm:hidden text-[10px] uppercase tracking-wider text-muted-foreground">Score</div>
                  <div className={`font-display font-bold tabular-nums ${isTop1 ? "text-2xl text-gradient-neon" : "text-lg text-foreground"}`}>
                    {r.score.toLocaleString()}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <footer className="mt-12 text-center text-xs text-muted-foreground">
          Mind Spark Psychology Society • Powered by curiosity
        </footer>
      </div>
    </main>
  );
}
