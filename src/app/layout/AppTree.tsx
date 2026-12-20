import { Box } from "@mui/material";
import { useState } from "react";
import { VscChevronDown, VscChevronRight } from "react-icons/vsc";
import PageIcon from "../components/PageIcon";
import { useLocation } from "react-router-dom";
import { useUI } from "../context/UIContext";
import { pages } from "../pages/pages";

export function SectionHeader({
  label,
  open,
  onToggle,
}: {
  label: string;
  open: boolean;
  onToggle: () => void;
}) {
  const { vs } = useUI();
  return (
    <Box
      onClick={onToggle}
      sx={{
        display: "flex",
        alignItems: "center",
        height: 22,
        px: 0.5,
        cursor: "pointer",
        fontSize: 11,
        fontWeight: 700,
        color: vs.text,
        textTransform: "uppercase",
        userSelect: "none",
        "&:hover": { backgroundColor: vs.listHoverBg },
      }}
    >
      {open ? <VscChevronDown /> : <VscChevronRight />}
      <Box sx={{ ml: 0.3 }}>{label}</Box>
    </Box>
  );
}

export default function AppTree() {
  const ui = useUI();
  const { vs } = ui;
  const { pathname } = useLocation();
  const [open, setOpen] = useState(true);
  const row = (
    key: string,
    label: string,
    active: boolean,
    icon: React.ReactNode,
    onClick: () => void,
    indent = 2
  ) => (
    <Box
      key={key}
      onClick={onClick}
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 0.8,
        height: 22,
        pl: indent,
        fontSize: 13,
        cursor: "pointer",
        userSelect: "none",
        color: active ? vs.listActiveFg : vs.text,
        backgroundColor: active ? vs.listActiveBg : "transparent",
        "&:hover": { backgroundColor: active ? vs.listActiveBg : vs.listHoverBg },
      }}
    >
      {icon}
      {label}
    </Box>
  );
  return (
    <Box>
      <SectionHeader label="TamjeedShariff" open={open} onToggle={() => setOpen(!open)} />
      {open && (
        <>
          {row("home", "Welcome", pathname === "/", <Box sx={{ width: 14 }} />, ui.goHome)}
          {pages.map((p) =>
            row(
              p.name,
              p.name,
              pathname === p.route,
              <PageIcon page={p} />,
              () => ui.openPage(p.index)
            )
          )}
        </>
      )}
    </Box>
  );
}
