import { Box } from "@mui/material";
import { ReactNode } from "react";
import {
  SiAmazonaws, SiCplusplus, SiGit, SiGithubactions, SiGo, SiHtml5,
  SiJavascript, SiMicrosoftazure, SiPostgresql, SiPowerbi, SiPython,
  SiPytorch, SiQt, SiReact, SiRos, SiSnyk, SiSpringboot, SiStreamlit, SiTypescript,
} from "react-icons/si";
import { FaJava } from "react-icons/fa";
import { VscVerified } from "react-icons/vsc";
import { useUI } from "../context/UIContext";
import { pages } from "../pages/pages";

interface Ext {
  name: string;
  desc: string;
  by: string;
  icon: ReactNode;
  color: string;
}

const EXTENSIONS: Ext[] = [
  { name: "Python", desc: "RBC agentic pipeline, OPG dashboards, ML workshops", by: "Tamjeed", icon: <SiPython />, color: "#3776ab" },
  { name: "C++17", desc: "SPARROW traversal planner and Qt 6 ground-control app", by: "Tamjeed", icon: <SiCplusplus />, color: "#00599c" },
  { name: "Java", desc: "RBC CI/CD and EDL REST API, card game backend", by: "Tamjeed", icon: <FaJava />, color: "#e76f00" },
  { name: "Go", desc: "RBC EDL onboarding questionnaires", by: "Tamjeed", icon: <SiGo />, color: "#00add8" },
  { name: "React", desc: "OPG tracker, Fritz EV, card game, this site", by: "Tamjeed", icon: <SiReact />, color: "#61dafb" },
  { name: "TypeScript", desc: "This portfolio", by: "Tamjeed", icon: <SiTypescript />, color: "#3178c6" },
  { name: "JavaScript", desc: "Web apps from OPG to Fritz EV", by: "Tamjeed", icon: <SiJavascript />, color: "#f7df1e" },
  { name: "HTML & CSS", desc: "Responsive front ends", by: "Tamjeed", icon: <SiHtml5 />, color: "#e34f26" },
  { name: "Spring Boot", desc: "Fritz EV REST services, RBC EDL API", by: "Tamjeed", icon: <SiSpringboot />, color: "#6db33f" },
  { name: "PostgreSQL", desc: "OPG data layer, Fritz EV database-side filtering", by: "Tamjeed", icon: <SiPostgresql />, color: "#4169e1" },
  { name: "ROS 2", desc: "SPARROW rover software", by: "Tamjeed", icon: <SiRos />, color: "#22314e" },
  { name: "Qt 6 / QML", desc: "SPARROW cross-platform ground-control app", by: "Tamjeed", icon: <SiQt />, color: "#41cd52" },
  { name: "PyTorch", desc: "RBC pipeline, AWS Student Builder Group ML projects", by: "Tamjeed", icon: <SiPytorch />, color: "#ee4c2c" },
  { name: "Azure AI", desc: "OpenAI, AI Search and Document Intelligence at RBC", by: "Tamjeed", icon: <SiMicrosoftazure />, color: "#0078d4" },
  { name: "AWS", desc: "Student Builder Group workshops, card game data layer", by: "Tamjeed", icon: <SiAmazonaws />, color: "#ff9900" },
  { name: "Streamlit", desc: "OPG dashboard, RBC pipeline", by: "Tamjeed", icon: <SiStreamlit />, color: "#ff4b4b" },
  { name: "Power BI", desc: "OPG safety-learning and meeting-report automation", by: "Tamjeed", icon: <SiPowerbi />, color: "#f2c811" },
  { name: "GitHub Actions", desc: "CI/CD at RBC and OPG", by: "Tamjeed", icon: <SiGithubactions />, color: "#2088ff" },
  { name: "Snyk", desc: "Security scanning in CI/CD at RBC", by: "Tamjeed", icon: <SiSnyk />, color: "#4c4a73" },
  { name: "Git", desc: "Version control", by: "Tamjeed", icon: <SiGit />, color: "#f05032" },
];

export default function ExtensionsView() {
  const ui = useUI();
  const { vs } = ui;
  const skills = pages.find((p) => p.name === "skills.md")!;
  return (
    <Box>
      <Box sx={{ px: 2, height: 35, display: "flex", alignItems: "center", fontSize: 11, color: vs.muted, letterSpacing: 0.5 }}>
        EXTENSIONS
      </Box>
      <Box sx={{ px: 1, height: 22, display: "flex", alignItems: "center", fontSize: 11, fontWeight: 700 }}>
        INSTALLED ({EXTENSIONS.length})
      </Box>
      {EXTENSIONS.map((e) => (
        <Box
          key={e.name}
          onClick={() => ui.openPage(skills.index)}
          sx={{ display: "flex", gap: 1.2, px: 1.5, py: 0.8, cursor: "pointer", "&:hover": { backgroundColor: vs.listHoverBg } }}
        >
          <Box
            sx={{
              width: 38, height: 38, flexShrink: 0, borderRadius: "6px", display: "flex",
              alignItems: "center", justifyContent: "center", fontSize: 22,
              color: e.color === "#22314e" || e.color === "#4c4a73" ? "#e8eef7" : e.color,
              backgroundColor: vs.type === "dark" ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)",
            }}
          >
            {e.icon}
          </Box>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, fontSize: 13, fontWeight: 700 }}>
              {e.name} <Box sx={{ color: vs.accent, display: "flex", fontSize: 12 }}><VscVerified /></Box>
            </Box>
            <Box sx={{ fontSize: 12, color: vs.muted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {e.desc}
            </Box>
            <Box sx={{ fontSize: 11, color: vs.muted, display: "flex", justifyContent: "space-between", mt: 0.2 }}>
              <span>{e.by}</span>
              <Box component="span" sx={{ px: 0.8, backgroundColor: vs.statusBar, color: "#fff", borderRadius: "2px", fontSize: 10 }}>
                Installed
              </Box>
            </Box>
          </Box>
        </Box>
      ))}
    </Box>
  );
}
