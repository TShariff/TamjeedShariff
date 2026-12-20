import { Box } from "@mui/material";
import { VscChromeClose, VscClose, VscSplitHorizontal } from "react-icons/vsc";
import PageIcon from "../components/PageIcon";
import { useUI } from "../context/UIContext";
import { Page } from "../pages/pages";

export interface DragTab {
  groupId: number;
  index: number;
}

interface Props {
  groupId: number;
  pages: Page[];
  active: number;
  focused: boolean;
  groupCount: number;
  dragTab: DragTab | null;
  onActivate: (index: number) => void;
  onClose: (index: number) => void;
  onFocus: () => void;
  onDragTab: (d: DragTab | null) => void;
  onDropTab: (before: number | null) => void;
  onSplit: () => void;
  onCloseGroup: () => void;
}

export default function AppButtons({
  groupId,
  pages,
  active,
  focused,
  groupCount,
  dragTab,
  onActivate,
  onClose,
  onFocus,
  onDragTab,
  onDropTab,
  onSplit,
  onCloseGroup,
}: Props) {
  const { vs, isMobile } = useUI();

  const action = (label: string, icon: React.ReactNode, onClick: () => void) => (
    <Box
      role="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      sx={{
        display: "flex",
        p: "4px",
        borderRadius: "4px",
        cursor: "pointer",
        fontSize: 16,
        color: vs.muted,
        "&:hover": { backgroundColor: vs.listHoverBg, color: vs.text },
      }}
    >
      {icon}
    </Box>
  );

  return (
    <Box
      onMouseDown={onFocus}
      sx={{ display: "flex", height: 33, flexShrink: 0, backgroundColor: vs.sidebar }}
    >
      <Box
        onDragOver={(e) => {
          if (dragTab) e.preventDefault();
        }}
        onDrop={(e) => {
          e.preventDefault();
          onDropTab(null);
        }}
        sx={{
          display: "flex",
          flex: 1,
          minWidth: 0,
          overflowX: "auto",
          overflowY: "hidden",
          whiteSpace: "nowrap",
          "&::-webkit-scrollbar": { height: "3px" },
          "&::-webkit-scrollbar-thumb": { backgroundColor: vs.scrollThumb },
        }}
      >
        {pages.map((page) => {
          const { index, name } = page;
          const isActive = active === index;
          const dragging = dragTab?.groupId === groupId && dragTab.index === index;
          return (
            <Box
              key={index}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", name);
                // defer so the browser snapshots the tab before the overlay appears
                setTimeout(() => onDragTab({ groupId, index }), 0);
              }}
              onDragOver={(e) => {
                if (!dragTab) return;
                e.preventDefault();
                e.stopPropagation();
              }}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onDropTab(index);
              }}
              onDragEnd={() => onDragTab(null)}
              onClick={() => onActivate(index)}
              onMouseDown={(e) => {
                if (e.button === 1) e.preventDefault(); // stop autoscroll cursor
              }}
              onAuxClick={(e) => {
                if (e.button === 1) onClose(index);
              }}
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 0.8,
                pl: 1.5,
                pr: 0.8,
                flexShrink: 0,
                cursor: "pointer",
                userSelect: "none",
                fontSize: 13,
                borderRight: `1px solid ${vs.tabBorder}`,
                borderTop: `1px solid ${isActive ? (focused ? vs.accent : vs.muted) : "transparent"}`,
                backgroundColor: isActive ? vs.tabActive : vs.tabInactive,
                color: isActive ? (focused ? vs.tabFg : vs.tabFgInactive) : vs.tabFgInactive,
                opacity: dragging ? 0.5 : 1,
                "& .tab-close": { opacity: isActive ? 1 : 0 },
                "&:hover .tab-close": { opacity: 1 },
              }}
            >
              <Box sx={{ display: "flex", fontSize: 16 }}>
                <PageIcon page={page} />
              </Box>
              {name}
              <Box
                className="tab-close"
                role="button"
                aria-label={`Close ${name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onClose(index);
                }}
                sx={{
                  display: "flex",
                  p: "3px",
                  borderRadius: "4px",
                  fontSize: 14,
                  "&:hover": { backgroundColor: vs.listHoverBg },
                }}
              >
                <VscChromeClose />
              </Box>
            </Box>
          );
        })}
      </Box>
      {!isMobile && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.3, px: 1, flexShrink: 0 }}>
          {groupCount < 2 &&
            active !== -1 &&
            action("Split Editor Right", <VscSplitHorizontal />, onSplit)}
          {groupCount > 1 && action("Close Editor Group", <VscClose />, onCloseGroup)}
        </Box>
      )}
    </Box>
  );
}
