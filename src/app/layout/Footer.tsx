import { Box } from "@mui/material";
import { ReactNode } from "react";
import { VscBell, VscCheck, VscError, VscFeedback, VscRemote, VscSync, VscWarning } from "react-icons/vsc";
import { IoIosGitBranch } from "react-icons/io";
import { useLocation } from "react-router-dom";
import { useUI } from "../context/UIContext";
import { pages } from "../pages/pages";

export default function Footer() {
  const ui = useUI();
  const { vs, cursor, isMobile } = ui;
  const { pathname } = useLocation();
  const page = pages.find((p) => p.route === pathname);
  const isPage = Boolean(page && !page.app);

  const item = (children: ReactNode, onClick?: () => void, title?: string) => (
    <Box
      title={title}
      onClick={onClick}
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 0.5,
        px: 0.8,
        height: "100%",
        fontSize: 12,
        whiteSpace: "nowrap",
        cursor: onClick ? "pointer" : "default",
        "&:hover": { backgroundColor: vs.statusHover },
      }}
    >
      {children}
    </Box>
  );

  return (
    <Box
      sx={{
        height: 22,
        flexShrink: 0,
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        backgroundColor: vs.statusBar,
        color: vs.statusFg,
        overflow: "hidden",
      }}
    >
      <Box sx={{ display: "flex", height: "100%" }}>
        <Box
          onClick={() => ui.openPalette("commands")}
          title="Open command palette"
          sx={{
            display: "flex",
            alignItems: "center",
            px: 1.2,
            cursor: "pointer",
            backgroundColor: "#2E8461",
            "&:hover": { backgroundColor: "#329171" },
          }}
        >
          <VscRemote fontSize="0.9rem" />
        </Box>
        {item(
          <>
            <IoIosGitBranch fontSize="0.95rem" /> main
          </>,
          () => ui.showSideView("git"),
          "Source Control: main"
        )}
        {!isMobile && item(<VscSync fontSize="0.85rem" />, undefined, "Synced")}
        {item(
          <>
            <VscError fontSize="0.9rem" /> 0 <VscWarning fontSize="0.9rem" /> 1
          </>,
          () => ui.openPanel("problems"),
          "No errors, 1 warning. Click to view problems"
        )}
      </Box>
      <Box sx={{ display: "flex", height: "100%" }}>
        {isPage && !isMobile && item(`Ln ${cursor.ln}, Col ${cursor.col}`, undefined, "Cursor position")}
        {!isMobile && item("Spaces: 2")}
        {!isMobile && item("UTF-8")}
        {item(isPage ? "Markdown" : page?.app ? "WebAssembly" : "Welcome", undefined, "Language mode")}
        {item(
          <>
            <VscCheck fontSize="0.9rem" /> Prettier
          </>,
          () => ui.toast("Formatted. Looking good ✨"),
          "Prettier"
        )}
        {item(<VscFeedback fontSize="0.9rem" />, () => ui.openPage(pages.find((p) => p.name === "contact.md")!.index), "Send feedback")}
        {item(<VscBell fontSize="0.9rem" />, () => ui.toast("No new notifications"), "Notifications")}
      </Box>
    </Box>
  );
}
