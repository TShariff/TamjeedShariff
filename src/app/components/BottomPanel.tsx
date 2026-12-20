import { Box } from "@mui/material";
import { ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { VscClose, VscWarning, VscInfo } from "react-icons/vsc";
import { useUI } from "../context/UIContext";
import { loadPage } from "../content/pageContent";
import { links } from "../pages/links";
import { pages } from "../pages/pages";
import { themes } from "../theme/themes";

const MONO = "Menlo, Monaco, Consolas, 'Courier New', monospace";

export const PROBLEMS = [
  {
    severity: "warning" as const,
    message: "Candidate is available for hire but no offer was found (hire-me/no-offer)",
    source: "portfolio.tsx [Ln 1, Col 1]",
    action: "contact",
  },
  {
    severity: "info" as const,
    message: "Consider adding this developer to your team (suggestion)",
    source: "recruiter.config",
    action: "contact",
  },
];

interface Line {
  id: number;
  node: ReactNode;
  color?: string;
}

const COMMANDS = [
  "help", "about", "whoami", "ls", "cat", "open", "projects", "skills", "experience",
  "education", "contact", "theme", "resume", "github", "linkedin", "email", "git",
  "neofetch", "date", "echo", "clear", "exit", "npm", "sudo",
];

function ProblemsView() {
  const ui = useUI();
  const { vs } = ui;
  return (
    <Box sx={{ fontSize: 13, py: 0.5, overflowY: "auto", height: "100%" }}>
      <Box sx={{ px: 2, py: 0.3, color: vs.muted, fontSize: 12 }}>
        portfolio.tsx · 0 errors, 1 warning
      </Box>
      {PROBLEMS.map((p, i) => (
        <Box
          key={i}
          onClick={() => ui.openPage(pages.find((x) => x.name === "contact.md")!.index)}
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1,
            px: 2,
            height: 24,
            cursor: "pointer",
            "&:hover": { backgroundColor: vs.listHoverBg },
          }}
        >
          {p.severity === "warning" ? (
            <VscWarning color="#cca700" />
          ) : (
            <VscInfo color="#3794ff" />
          )}
          <Box sx={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {p.message}
          </Box>
          <Box sx={{ color: vs.muted, fontSize: 12, whiteSpace: "nowrap" }}>{p.source}</Box>
        </Box>
      ))}
    </Box>
  );
}

function Terminal({ active }: { active: boolean }) {
  const ui = useUI();
  const { vs } = ui;
  const idRef = useRef(0);
  const [lines, setLines] = useState<Line[]>(() => [
    { id: -3, node: "Tamjeed Shariff's portfolio terminal v1.0", color: undefined },
    { id: -2, node: "Type `help` to see what you can run. Tab autocompletes.", color: undefined },
    { id: -1, node: "", color: undefined },
  ]);
  const [input, setInput] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [hIdx, setHIdx] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  const print = useCallback((...ls: { node: ReactNode; color?: string }[]) => {
    setLines((cur) => [
      ...cur,
      ...ls.map((l) => ({ id: idRef.current++, node: l.node, color: l.color })),
    ]);
  }, []);
  const out = (s: string, color?: string) => ({ node: s, color });

  useEffect(() => {
    if (active) setTimeout(() => inputRef.current?.focus(), 0);
  }, [active]);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight });
  }, [lines]);

  const linkNode = (label: string, href: string) => (
    <a href={href} target="_blank" rel="noreferrer" style={{ color: vs.accent }}>
      {label}
    </a>
  );

  const openFile = (name: string, gotoText?: string) => {
    const p = pages.find((x) => x.name === name || x.name === `${name}.md`);
    if (!p) return false;
    ui.openPage(p.index, gotoText ? { text: gotoText } : undefined);
    return true;
  };

  async function run(raw: string) {
    const cmdline = raw.trim();
    print({ node: <><span style={{ color: "#4ec9b0" }}>visitor@tamjeed</span>:<span style={{ color: "#569cd6" }}>~/portfolio</span>$ {cmdline}</> });
    if (!cmdline) return;
    const [cmd, ...args] = cmdline.split(/\s+/);
    const arg = args.join(" ");
    switch (cmd) {
      case "help":
        print(
          out("Available commands:"),
          out("  about            who I am"),
          out("  ls               list files"),
          out("  cat <file>       print a file (e.g. cat projects.md)"),
          out("  open <file>      open a file in the editor"),
          out("  projects | skills | experience | education | contact"),
          out("  theme [name]     list or switch color themes"),
          out("  resume           open my resume"),
          out("  github | linkedin | email"),
          out("  git log          recent commits of this site"),
          out("  neofetch         system info"),
          out("  clear | exit"),
        );
        break;
      case "about":
      case "whoami":
        print(
          out("Tamjeed Shariff, CS student at York University (Lassonde), Toronto."),
          out("Software lead on SPARROW, a ROS 2 lunar rover testbed for the Canadian Space Agency."),
          out("Ex-RBC Borealis AI (agentic AI + CI/CD), ex-Ontario Power Generation."),
          out("AWS Student Builder Group leader & ML tech lead at York."),
        );
        break;
      case "ls":
        print({ node: pages.map((p) => p.name).join("   ") }, out("(`cat <file>` to read, `open <file>` to jump to it)", vs.muted));
        break;
      case "cat": {
        if (!arg) return print(out("usage: cat <file>", "#f48771"));
        const p = pages.find((x) => x.name === arg || x.name === `${arg}.md`);
        if (!p) return print(out(`cat: ${arg}: No such file or directory`, "#f48771"));
        const text = await loadPage(p.name);
        print({ node: <pre style={{ margin: 0, whiteSpace: "pre-wrap", font: "inherit" }}>{text}</pre> });
        break;
      }
      case "open":
        if (!arg) return print(out("usage: open <file>", "#f48771"));
        if (arg === "sparrow") {
          openFile("projects.md", "SPARROW Rover");
          print(out("Opening SPARROW in projects.md ..."));
        } else if (arg === "shark") {
          openFile("projects.md", "SHARK");
          print(out("Opening SHARK in projects.md ..."));
        } else if (openFile(arg)) print(out(`Opening ${arg} ...`));
        else print(out(`open: ${arg}: No such file`, "#f48771"));
        break;
      case "projects":
      case "skills":
      case "experience":
      case "education":
      case "contact":
        openFile(`${cmd}.md`);
        print(out(`Opening ${cmd}.md ...`));
        break;
      case "theme": {
        if (!arg) {
          print(
            out("Themes (use `theme <id>`):"),
            ...themes.map((t) => out(`  ${t.id.padEnd(11)} ${t.label}${t.id === ui.themeId ? "  (current)" : ""}`))
          );
        } else {
          const t = themes.find((x) => x.id === arg || x.id.startsWith(arg) || x.label.toLowerCase().startsWith(arg.toLowerCase()));
          if (t) {
            ui.setThemeId(t.id);
            print(out(`Color theme set to ${t.label}`));
          } else print(out(`theme: unknown theme '${arg}'`, "#f48771"));
        }
        break;
      }
      case "resume":
        if (ui.resumeUrl) {
          window.open(ui.resumeUrl, "_blank", "noopener");
          print(out("Opening resume ..."));
        } else print(out("Resume PDF isn't uploaded yet. Try `email` instead.", "#cca700"));
        break;
      case "github":
      case "linkedin":
      case "email": {
        const l = links.find((x) => x.href.includes(cmd === "email" ? "mailto" : cmd));
        if (l) {
          window.open(l.href, "_blank", "noopener");
          print({ node: <>Opening {linkNode(l.href.replace("mailto:", ""), l.href)}</> });
        }
        break;
      }
      case "git":
        if (args[0] === "log" || args[0] === "status") {
          print(out(args[0] === "status" ? "On branch main\nnothing to commit, working tree clean (just hire me)" : "Open the Source Control view in the sidebar for live commits."));
          if (args[0] === "log") ui.showSideView("git");
        } else print(out(`git: '${args[0] ?? ""}' is not supported here`, "#f48771"));
        break;
      case "neofetch":
        print(
          out("visitor@tamjeed", "#4ec9b0"),
          out("---------------"),
          out("OS:       Portfolio OS (React 18)"),
          out(`Theme:    ${themes.find((t) => t.id === ui.themeId)?.label}`),
          out("Editor:   VS Code (lookalike)"),
          out("Shell:    tamjeed-sh"),
          out("Langs:    Python, Java, C++, Go, JS/TS, SQL"),
          out("Uptime:   since Sept 2021"),
        );
        break;
      case "date":
        print(out(new Date().toString()));
        break;
      case "echo":
        print(out(arg));
        break;
      case "clear":
        setLines([]);
        break;
      case "exit":
        ui.closePanel();
        break;
      case "npm":
        print(out("> portfolio@0.1.0 start"), out("> react-scripts start"), out(""), out("Compiled successfully!", "#4ec9b0"), out("You can now view the portfolio in the browser. (You already are.)"));
        break;
      case "sudo":
        print(out("visitor is not in the sudoers file. This incident will be reported. 🚨", "#f48771"));
        break;
      case "rm":
        print(out("nice try. 😄", "#cca700"));
        break;
      case "vim":
      case "vi":
      case "nano":
        print(out("You're in a VS Code lookalike. Escape is not required. (But Ctrl+P works.)"));
        break;
      default:
        print(out(`${cmd}: command not found. Try \`help\`.`, "#f48771"));
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      const v = input;
      setHistory((h) => (v.trim() ? [v, ...h] : h));
      setHIdx(-1);
      setInput("");
      run(v);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const n = Math.min(hIdx + 1, history.length - 1);
      if (n >= 0) {
        setHIdx(n);
        setInput(history[n]);
      }
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      const n = hIdx - 1;
      setHIdx(n);
      setInput(n >= 0 ? history[n] : "");
    } else if (e.key === "Tab") {
      e.preventDefault();
      const parts = input.split(/\s+/);
      const last = parts[parts.length - 1];
      const pool = parts.length === 1 ? COMMANDS : [...pages.map((p) => p.name), ...themes.map((t) => t.id), "sparrow", "shark"];
      const m = pool.filter((c) => c.startsWith(last));
      if (m.length === 1) {
        parts[parts.length - 1] = m[0];
        setInput(parts.join(" ") + (parts.length === 1 ? " " : ""));
      } else if (m.length > 1) print(out(m.join("   ")));
    } else if (e.key === "l" && e.ctrlKey) {
      e.preventDefault();
      setLines([]);
    } else if (e.key === "c" && e.ctrlKey) {
      print(out(`${input}^C`));
      setInput("");
    }
  }

  return (
    <Box
      ref={bodyRef}
      onClick={() => !window.getSelection()?.toString() && inputRef.current?.focus()}
      sx={{ fontFamily: MONO, fontSize: 12.5, lineHeight: 1.5, px: 2, py: 1, height: "100%", overflowY: "auto", color: vs.text, cursor: "text" }}
    >
      {lines.map((l) => (
        <Box key={l.id} sx={{ whiteSpace: "pre-wrap", wordBreak: "break-word", color: l.color, minHeight: "1.5em" }}>
          {l.node}
        </Box>
      ))}
      <Box sx={{ display: "flex", alignItems: "center" }}>
        <span style={{ color: "#4ec9b0" }}>visitor@tamjeed</span>
        <span>:</span>
        <span style={{ color: "#569cd6" }}>~/portfolio</span>
        <span style={{ marginRight: 8 }}>$</span>
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          aria-label="terminal input"
          style={{
            flex: 1,
            background: "transparent",
            border: "none",
            outline: "none",
            color: vs.text,
            font: "inherit",
            caretColor: vs.text,
            minWidth: 0,
          }}
        />
      </Box>
    </Box>
  );
}

export default function BottomPanel() {
  const ui = useUI();
  const { vs, panelOpen, panelTab, panelHeight, setPanelHeight } = ui;

  function startDrag(e: React.MouseEvent) {
    e.preventDefault();
    const startY = e.clientY;
    const startH = panelOpen ? panelHeight : 0;
    let opened = panelOpen;
    const move = (ev: MouseEvent) => {
      const h = startH + (startY - ev.clientY);
      if (h < 70) {
        // dragged (nearly) all the way down: collapse like VS Code
        if (opened) {
          ui.closePanel();
          opened = false;
        }
        return;
      }
      if (!opened) {
        ui.openPanel(panelTab);
        opened = true;
      }
      setPanelHeight(Math.min(window.innerHeight * 0.8, Math.max(120, h)));
    };
    const up = () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  }

  const tab = (id: "terminal" | "problems", label: string, badge?: number) => (
    <Box
      onClick={() => ui.openPanel(id)}
      sx={{
        px: 1.2,
        height: "100%",
        display: "flex",
        alignItems: "center",
        gap: 0.7,
        cursor: "pointer",
        fontSize: 11,
        letterSpacing: 0.3,
        textTransform: "uppercase",
        color: panelTab === id ? vs.text : vs.muted,
        borderBottom: `1px solid ${panelTab === id ? vs.text : "transparent"}`,
        "&:hover": { color: vs.text },
      }}
    >
      {label}
      {badge ? (
        <Box sx={{ backgroundColor: vs.statusBar, color: "#fff", borderRadius: "8px", px: 0.7, fontSize: 10, lineHeight: "14px" }}>
          {badge}
        </Box>
      ) : null}
    </Box>
  );

  return (
    <>
    {!panelOpen && (
      <Box
        onMouseDown={startDrag}
        title="Drag up to open the terminal"
        sx={{ height: 5, flexShrink: 0, cursor: "ns-resize", marginTop: "-5px", zIndex: 5, position: "relative", "&:hover": { backgroundColor: vs.accent, opacity: 0.6 } }}
      />
    )}
    <Box
      sx={{
        display: panelOpen ? "flex" : "none",
        flexDirection: "column",
        height: panelHeight,
        flexShrink: 0,
        backgroundColor: vs.panel,
        borderTop: `1px solid ${vs.border}`,
        position: "relative",
      }}
    >
      <Box
        onMouseDown={startDrag}
        sx={{ position: "absolute", top: -3, left: 0, right: 0, height: 5, cursor: "ns-resize", zIndex: 5, "&:hover": { backgroundColor: vs.accent, opacity: 0.6 } }}
      />
      <Box sx={{ display: "flex", alignItems: "center", height: 30, flexShrink: 0, px: 1 }}>
        {tab("problems", "Problems", PROBLEMS.length)}
        {tab("terminal", "Terminal")}
        <Box sx={{ flex: 1 }} />
        <Box
          onClick={ui.closePanel}
          sx={{ display: "flex", p: 0.5, cursor: "pointer", color: vs.muted, "&:hover": { color: vs.text } }}
          aria-label="Close panel"
        >
          <VscClose />
        </Box>
      </Box>
      <Box sx={{ flex: 1, minHeight: 0 }}>
        <Box sx={{ height: "100%", display: panelTab === "terminal" ? "block" : "none" }}>
          <Terminal active={panelOpen && panelTab === "terminal"} />
        </Box>
        {panelTab === "problems" && <ProblemsView />}
      </Box>
    </Box>
    </>
  );
}

