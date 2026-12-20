import { Box, Button, IconButton, Link, Stack, Tooltip, Typography } from "@mui/material";
import { useEffect, useState } from "react";
import { VscFilePdf } from "react-icons/vsc";
import logo from "../../static/favicon.png";
import { useUI } from "../context/UIContext";
import { links } from "./links";

const MONO = "Menlo, Monaco, Consolas, 'Courier New', monospace";
const ROLES = [
  "Software Engineer",
  "AI / ML builder",
  "Robotics software lead (ROS 2)",
  "Computer Science @ York University",
];
const BOOT = [
  "$ npm start",
  "> compiling portfolio...",
  "> loading experience.md, projects.md, skills.md",
  "✓ Compiled successfully. Welcome!",
];

const reduceMotion = () =>
  window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function useTypedRoles() {
  const [text, setText] = useState("");
  useEffect(() => {
    if (reduceMotion()) {
      setText(ROLES[0]);
      return;
    }
    let role = 0;
    let n = 0;
    let deleting = false;
    let t: ReturnType<typeof setTimeout>;
    const tick = () => {
      const full = ROLES[role];
      n += deleting ? -1 : 1;
      setText(full.slice(0, n));
      let delay = deleting ? 28 : 55;
      if (!deleting && n === full.length) {
        deleting = true;
        delay = 1600;
      } else if (deleting && n === 0) {
        deleting = false;
        role = (role + 1) % ROLES.length;
        delay = 350;
      }
      t = setTimeout(tick, delay);
    };
    t = setTimeout(tick, 400);
    return () => clearTimeout(t);
  }, []);
  return text;
}

function Boot({ onDone }: { onDone: () => void }) {
  const { vs } = useUI();
  const [shown, setShown] = useState(1);
  useEffect(() => {
    if (shown >= BOOT.length) {
      const t = setTimeout(onDone, 650);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setShown((s) => s + 1), 480);
    return () => clearTimeout(t);
  }, [shown, onDone]);
  return (
    <Box
      onClick={onDone}
      sx={{ minHeight: "100%", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
    >
      <Box sx={{ fontFamily: MONO, fontSize: 14, color: vs.text, minWidth: "min(460px, 86vw)" }}>
        {BOOT.slice(0, shown).map((l, i) => (
          <Box key={i} sx={{ color: i === BOOT.length - 1 ? "#4ec9b0" : vs.text }}>
            {l}
          </Box>
        ))}
        <Box component="span" sx={{ animation: "blink 1s steps(1) infinite", "@keyframes blink": { "50%": { opacity: 0 } } }}>
          ▍
        </Box>
      </Box>
    </Box>
  );
}

export default function Home() {
  const ui = useUI();
  const { vs, modKey } = ui;
  const role = useTypedRoles();
  const [booting, setBooting] = useState(
    () => !sessionStorage.getItem("booted") && !reduceMotion()
  );
  const finishBoot = () => {
    sessionStorage.setItem("booted", "1");
    setBooting(false);
  };

  if (booting) return <Boot onDone={finishBoot} />;

  const hint = (keys: string, label: string, onClick: () => void) => (
    <Box
      onClick={onClick}
      sx={{ display: "flex", alignItems: "center", gap: 1, cursor: "pointer", fontSize: 13, color: vs.muted, "&:hover": { color: vs.text } }}
    >
      <Box sx={{ minWidth: 118, textAlign: "right" }}>{label}</Box>
      <Box
        component="kbd"
        sx={{ fontFamily: MONO, fontSize: 12, px: 0.8, py: 0.2, borderRadius: "4px", backgroundColor: vs.inputBg, color: vs.text, border: `1px solid ${vs.border}` }}
      >
        {keys}
      </Box>
    </Box>
  );

  return (
    <Box
      sx={{ minHeight: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", py: 4, px: 2 }}
    >
      <Stack direction={{ xs: "column", sm: "row-reverse" }} spacing={3} alignItems="center">
        <Box sx={{ display: "flex", justifyContent: "center" }}>
          <img src={logo} width="180px" alt="logo" />
        </Box>
        <Box sx={{ textAlign: { xs: "center", sm: "left" } }}>
          <Typography variant="h3" sx={{ fontSize: { xs: "2.2rem", sm: "3rem" } }}>
            Tamjeed Shariff
          </Typography>
          <Typography sx={{ fontFamily: MONO, color: vs.syntax.link, minHeight: "1.8em", fontSize: 16, mt: 0.5 }}>
            {role}
            <Box component="span" sx={{ animation: "blink 1s steps(1) infinite", "@keyframes blink": { "50%": { opacity: 0 } } }}>
              ▍
            </Box>
          </Typography>
          <Typography variant="subtitle1" gutterBottom sx={{ color: vs.muted, mt: 0.5 }}>
            The power of imagination makes us infinite! - John Muir
          </Typography>
          <Stack direction="row" spacing={0.4} justifyContent={{ xs: "center", sm: "flex-start" }} alignItems="center">
            {links.map((link) => (
              <Tooltip key={link.index} title={link.title} arrow>
                <Link target="_blank" href={link.href} underline="none" color="inherit">
                  <IconButton color="inherit">{link.icon}</IconButton>
                </Link>
              </Tooltip>
            ))}
            {ui.resumeUrl && (
              <Button
                size="small"
                variant="outlined"
                startIcon={<VscFilePdf />}
                href={ui.resumeUrl}
                target="_blank"
                sx={{ ml: 1, textTransform: "none", color: vs.text, borderColor: vs.border }}
              >
                Resume
              </Button>
            )}
          </Stack>
        </Box>
      </Stack>

      {!ui.isMobile && (
        <Stack spacing={0.8} sx={{ mt: 6 }}>
          {hint(`${modKey} P`, "Go to file", () => ui.openPalette("files"))}
          {hint(`${modKey} ⇧ P`, "Command palette", () => ui.openPalette("commands"))}
          {hint("Ctrl `", "Terminal", () => ui.openPanel("terminal"))}
        </Stack>
      )}
      {ui.isMobile && (
        <Button
          size="small"
          sx={{ mt: 4, textTransform: "none", color: vs.muted }}
          onClick={() => ui.openPalette("files")}
        >
          Browse files
        </Button>
      )}
    </Box>
  );
}
