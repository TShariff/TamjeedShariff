import { Box } from "@mui/material";
import { useEffect, useState } from "react";
import { VscGitCommit, VscSourceControl } from "react-icons/vsc";
import { useUI } from "../context/UIContext";

const REPO = "TShariff/TamjeedShariff";

interface Commit {
  sha: string;
  message: string;
  date: string;
  url: string;
}

function ago(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  const units: [number, string][] = [[31536000, "yr"], [2592000, "mo"], [86400, "d"], [3600, "h"], [60, "min"]];
  for (const [n, u] of units) if (s >= n) return `${Math.floor(s / n)} ${u} ago`;
  return "just now";
}

export default function GitView() {
  const { vs } = useUI();
  const [commits, setCommits] = useState<Commit[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const cached = sessionStorage.getItem("commits");
    if (cached) {
      setCommits(JSON.parse(cached));
      return;
    }
    fetch(`https://api.github.com/repos/${REPO}/commits?per_page=15`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data: any[]) => {
        const list: Commit[] = data.map((c) => ({
          sha: c.sha.slice(0, 7),
          message: String(c.commit.message).split("\n")[0].trim(),
          date: c.commit.author.date,
          url: c.html_url,
        }));
        sessionStorage.setItem("commits", JSON.stringify(list));
        setCommits(list);
      })
      .catch(() => setFailed(true));
  }, []);

  return (
    <Box>
      <Box sx={{ px: 2, height: 35, display: "flex", alignItems: "center", fontSize: 11, color: vs.muted, letterSpacing: 0.5 }}>
        SOURCE CONTROL
      </Box>
      <Box sx={{ px: 2, pb: 1, fontSize: 13 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.7 }}>
          <VscSourceControl /> main
        </Box>
        <Box sx={{ mt: 0.5, color: vs.muted, fontSize: 12 }}>
          No changes. <Box component="a" href={`https://github.com/${REPO}`} target="_blank" rel="noreferrer" sx={{ color: vs.accent }}>Open on GitHub</Box>
        </Box>
      </Box>
      <Box sx={{ px: 1, height: 22, display: "flex", alignItems: "center", fontSize: 11, fontWeight: 700 }}>
        COMMITS
      </Box>
      {commits === null && !failed && (
        <Box sx={{ px: 2, py: 0.5, fontSize: 12, color: vs.muted }}>Loading commits…</Box>
      )}
      {failed && (
        <Box sx={{ px: 2, py: 0.5, fontSize: 12, color: vs.muted }}>
          Couldn't reach GitHub right now. See the full history on GitHub.
        </Box>
      )}
      {commits?.map((c) => (
        <Box
          key={c.sha}
          component="a"
          href={c.url}
          target="_blank"
          rel="noreferrer"
          sx={{ display: "flex", gap: 1, px: 2, py: 0.6, textDecoration: "none", color: vs.text, "&:hover": { backgroundColor: vs.listHoverBg } }}
        >
          <Box sx={{ pt: 0.3, color: vs.accent }}><VscGitCommit /></Box>
          <Box sx={{ minWidth: 0 }}>
            <Box sx={{ fontSize: 13, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.message}</Box>
            <Box sx={{ fontSize: 11, color: vs.muted }}>{c.sha} · {ago(c.date)}</Box>
          </Box>
        </Box>
      ))}
    </Box>
  );
}
