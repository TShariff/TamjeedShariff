import { Box, Divider, Link, Menu, MenuItem, ListItemText, Tooltip } from "@mui/material";
import DarkModeOutlinedIcon from "@mui/icons-material/DarkModeOutlined";
import LightModeOutlinedIcon from "@mui/icons-material/LightModeOutlined";
import { ReactNode, useState } from "react";
import { VscExtensions, VscFiles, VscSearch, VscSettingsGear, VscSourceControl } from "react-icons/vsc";
import { SideView, useUI } from "../context/UIContext";
import { buildCommands } from "../commands/commands";
import { links } from "../pages/links";

export default function Sidebar() {
  const ui = useUI();
  const { vs, sideView, sideOpen, modKey } = ui;
  const [anchor, setAnchor] = useState<null | HTMLElement>(null);

  const views: { id: SideView; title: string; icon: ReactNode }[] = [
    { id: "explorer", title: `Explorer (${modKey}⇧E)`, icon: <VscFiles /> },
    { id: "search", title: `Search (${modKey}⇧F)`, icon: <VscSearch /> },
    { id: "git", title: `Source Control (${modKey}⇧G)`, icon: <VscSourceControl /> },
    { id: "extensions", title: `Extensions (${modKey}⇧X)`, icon: <VscExtensions /> },
  ];

  const iconSx = (active: boolean) => ({
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    height: 48,
    fontSize: 24,
    cursor: "pointer",
    color: active ? vs.activityFgActive : vs.activityFg,
    borderLeft: `2px solid ${active ? vs.activityFgActive : "transparent"}`,
    WebkitTapHighlightColor: "rgba(0,0,0,0)",
    "&:hover": { color: vs.activityFgActive },
  });

  const toggleTheme = () => ui.setThemeId(vs.type === "dark" ? "light-plus" : "dark-plus");
  const cmds = buildCommands(ui, modKey);
  const menuItem = (label: string, run: () => void, keys?: string) => (
    <MenuItem
      key={label}
      dense
      onClick={() => {
        setAnchor(null);
        run();
      }}
    >
      <ListItemText primary={label} />
      {keys && <Box sx={{ ml: 3, fontSize: 12, opacity: 0.6 }}>{keys}</Box>}
    </MenuItem>
  );

  return (
    <Box
      sx={{
        width: 48,
        flexShrink: 0,
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        backgroundColor: vs.activityBar,
        zIndex: 1300,
      }}
    >
      <Box>
        {views.map((v) => (
          <Tooltip key={v.id} title={v.title} arrow placement="right">
            <Box
              role="button"
              aria-label={v.title}
              sx={iconSx(sideOpen && sideView === v.id)}
              onClick={() =>
                sideOpen && sideView === v.id ? ui.setSideOpen(false) : ui.showSideView(v.id)
              }
            >
              {v.icon}
            </Box>
          </Tooltip>
        ))}

        <Divider sx={{ m: 0.8, borderColor: "rgba(255,255,255,0.15)" }} />

        {links.map((link) => (
          <Tooltip title={link.title} arrow placement="right" key={link.index}>
            <Link target="_blank" href={link.href} underline="none" color="inherit">
              <Box sx={{ ...iconSx(false), height: 40, fontSize: 22 }}>{link.icon}</Box>
            </Link>
          </Tooltip>
        ))}
      </Box>

      <Box sx={{ pb: 0.5 }}>
        <Tooltip title={vs.type === "dark" ? "Turn on the light" : "Turn off the light"} placement="right" arrow>
          <Box sx={{ ...iconSx(false), height: 40 }} onClick={toggleTheme}>
            {vs.type === "dark" ? <LightModeOutlinedIcon /> : <DarkModeOutlinedIcon />}
          </Box>
        </Tooltip>
        <Tooltip title="Manage" placement="right" arrow>
          <Box
            role="button"
            aria-label="Manage"
            sx={{ ...iconSx(Boolean(anchor)), height: 40 }}
            onClick={(e) => setAnchor(e.currentTarget)}
          >
            <VscSettingsGear />
          </Box>
        </Tooltip>
        <Menu
          anchorEl={anchor}
          open={Boolean(anchor)}
          onClose={() => setAnchor(null)}
          anchorOrigin={{ vertical: "top", horizontal: "right" }}
          transformOrigin={{ vertical: "bottom", horizontal: "left" }}
        >
          {menuItem("Command Palette...", () => ui.openPalette("commands"), `${modKey}⇧P`)}
          {menuItem("Go to File...", () => ui.openPalette("files"), `${modKey}P`)}
          {menuItem("Color Theme", () => ui.openPalette("themes"))}
          {cmds
            .filter((c) => ["terminal", "minimap", "mdmode", "problems"].includes(c.id))
            .map((c) => menuItem(c.label, c.run, c.keys))}
        </Menu>
      </Box>
    </Box>
  );
}
