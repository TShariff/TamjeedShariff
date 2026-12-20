import { Box } from "@mui/material";
import { VscChevronRight } from "react-icons/vsc";
import PageIcon from "./PageIcon";
import { pages } from "../pages/pages";
import { useUI } from "../context/UIContext";

export default function Breadcrumbs({ file, onHome }: { file?: string; onHome: () => void }) {
  const { vs } = useUI();
  const item = (label: string, onClick?: () => void, last = false) => (
    <Box
      component="span"
      onClick={onClick}
      sx={{
        cursor: onClick ? "pointer" : "default",
        color: last ? vs.text : vs.muted,
        display: "inline-flex",
        alignItems: "center",
        gap: 0.5,
        "&:hover": onClick ? { color: vs.text } : undefined,
      }}
    >
      {last && file && <PageIcon page={pages.find((p) => p.name === file)} />}
      {label}
    </Box>
  );
  const sep = (
    <Box component="span" sx={{ color: vs.muted, display: "inline-flex", mx: 0.3 }}>
      <VscChevronRight />
    </Box>
  );
  return (
    <Box
      sx={{
        height: 22,
        flexShrink: 0,
        px: 2,
        display: "flex",
        alignItems: "center",
        fontSize: 12,
        whiteSpace: "nowrap",
        overflow: "hidden",
        backgroundColor: vs.editor,
      }}
    >
      {item("TamjeedShariff", onHome, !file)}
      {file ? (
        <>
          {sep}
          {item("pages")}
          {sep}
          {item(file, undefined, true)}
        </>
      ) : (
        <>
          {sep}
          {item("Welcome", undefined, true)}
        </>
      )}
    </Box>
  );
}
