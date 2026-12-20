export interface VSTheme {
  id: string;
  label: string;
  type: "dark" | "light";
  editor: string;
  sidebar: string;
  activityBar: string;
  activityFg: string;
  activityFgActive: string;
  tabActive: string;
  tabInactive: string;
  tabBorder: string;
  tabFg: string;
  tabFgInactive: string;
  statusBar: string;
  statusFg: string;
  statusHover: string;
  panel: string;
  text: string;
  muted: string;
  border: string;
  listActiveBg: string;
  listActiveFg: string;
  listHoverBg: string;
  accent: string;
  widgetBg: string;
  inputBg: string;
  scrollThumb: string;
  syntax: {
    heading: string;
    bold: string;
    code: string;
    link: string;
    url: string;
    punct: string;
    italic: string;
  };
}

export const themes: VSTheme[] = [
  {
    id: "dark-plus",
    label: "Dark+ (default dark)",
    type: "dark",
    editor: "#1e1e1e",
    sidebar: "#252527",
    activityBar: "#333333",
    activityFg: "#858585",
    activityFgActive: "#ffffff",
    tabActive: "#1e1e1e",
    tabInactive: "#2d2d2d",
    tabBorder: "#252525",
    tabFg: "#ffffff",
    tabFgInactive: "#817d7a",
    statusBar: "#3279CB",
    statusFg: "#ffffff",
    statusHover: "#1f8ad2",
    panel: "#1e1e1e",
    text: "#d4d4d4",
    muted: "#858585",
    border: "#3c3c3c",
    listActiveBg: "rgba(144,202,249,0.16)",
    listActiveFg: "#ffffff",
    listHoverBg: "rgba(255,255,255,0.06)",
    accent: "#3794ff",
    widgetBg: "#252526",
    inputBg: "#3c3c3c",
    scrollThumb: "#535353",
    syntax: {
      heading: "#569cd6",
      bold: "#ce9178",
      code: "#ce9178",
      link: "#4ec9b0",
      url: "#6a9955",
      punct: "#808080",
      italic: "#c586c0",
    },
  },
  {
    id: "light-plus",
    label: "Light+ (default light)",
    type: "light",
    editor: "#ffffff",
    sidebar: "#f3f3f3",
    activityBar: "#2c2c2c",
    activityFg: "#858585",
    activityFgActive: "#ffffff",
    tabActive: "#ffffff",
    tabInactive: "#ececec",
    tabBorder: "#f3f3f3",
    tabFg: "#524a5f",
    tabFgInactive: "#716f74",
    statusBar: "#3279CB",
    statusFg: "#ffffff",
    statusHover: "#1f8ad2",
    panel: "#ffffff",
    text: "#333333",
    muted: "#6f6f6f",
    border: "#e0e0e0",
    listActiveBg: "#295fbf",
    listActiveFg: "#e2ffff",
    listHoverBg: "rgba(0,0,0,0.06)",
    accent: "#0066bf",
    widgetBg: "#f3f3f3",
    inputBg: "#ffffff",
    scrollThumb: "#8c8c8c",
    syntax: {
      heading: "#800000",
      bold: "#a31515",
      code: "#a31515",
      link: "#0451a5",
      url: "#008000",
      punct: "#6f6f6f",
      italic: "#af00db",
    },
  },
  {
    id: "monokai",
    label: "Monokai",
    type: "dark",
    editor: "#272822",
    sidebar: "#1e1f1c",
    activityBar: "#171814",
    activityFg: "#75715e",
    activityFgActive: "#f8f8f2",
    tabActive: "#272822",
    tabInactive: "#34352f",
    tabBorder: "#1e1f1c",
    tabFg: "#f8f8f2",
    tabFgInactive: "#90908a",
    statusBar: "#75715e",
    statusFg: "#f8f8f2",
    statusHover: "#8a866f",
    panel: "#272822",
    text: "#f8f8f2",
    muted: "#90908a",
    border: "#3e3d32",
    listActiveBg: "rgba(166,226,46,0.16)",
    listActiveFg: "#ffffff",
    listHoverBg: "rgba(255,255,255,0.06)",
    accent: "#66d9ef",
    widgetBg: "#1e1f1c",
    inputBg: "#3e3d32",
    scrollThumb: "#4b4b3f",
    syntax: {
      heading: "#a6e22e",
      bold: "#fd971f",
      code: "#e6db74",
      link: "#66d9ef",
      url: "#75715e",
      punct: "#f92672",
      italic: "#ae81ff",
    },
  },
  {
    id: "dracula",
    label: "Dracula",
    type: "dark",
    editor: "#282a36",
    sidebar: "#21222c",
    activityBar: "#343746",
    activityFg: "#7d86b3",
    activityFgActive: "#f8f8f2",
    tabActive: "#282a36",
    tabInactive: "#21222c",
    tabBorder: "#191a21",
    tabFg: "#f8f8f2",
    tabFgInactive: "#7d86b3",
    statusBar: "#6272a4",
    statusFg: "#f8f8f2",
    statusHover: "#7686b8",
    panel: "#282a36",
    text: "#f8f8f2",
    muted: "#8b92b8",
    border: "#44475a",
    listActiveBg: "rgba(189,147,249,0.2)",
    listActiveFg: "#ffffff",
    listHoverBg: "rgba(255,255,255,0.06)",
    accent: "#8be9fd",
    widgetBg: "#21222c",
    inputBg: "#44475a",
    scrollThumb: "#44475a",
    syntax: {
      heading: "#bd93f9",
      bold: "#ffb86c",
      code: "#f1fa8c",
      link: "#8be9fd",
      url: "#6272a4",
      punct: "#ff79c6",
      italic: "#50fa7b",
    },
  },
  {
    id: "one-dark",
    label: "One Dark Pro",
    type: "dark",
    editor: "#282c34",
    sidebar: "#21252b",
    activityBar: "#333842",
    activityFg: "#7f848e",
    activityFgActive: "#d7dae0",
    tabActive: "#282c34",
    tabInactive: "#21252b",
    tabBorder: "#181a1f",
    tabFg: "#d7dae0",
    tabFgInactive: "#7f848e",
    statusBar: "#4d78cc",
    statusFg: "#ffffff",
    statusHover: "#5e88dd",
    panel: "#282c34",
    text: "#abb2bf",
    muted: "#7f848e",
    border: "#3b4048",
    listActiveBg: "rgba(97,175,239,0.18)",
    listActiveFg: "#ffffff",
    listHoverBg: "rgba(255,255,255,0.06)",
    accent: "#61afef",
    widgetBg: "#21252b",
    inputBg: "#1d1f23",
    scrollThumb: "#4e5666",
    syntax: {
      heading: "#e06c75",
      bold: "#d19a66",
      code: "#98c379",
      link: "#61afef",
      url: "#5c6370",
      punct: "#c678dd",
      italic: "#c678dd",
    },
  },
];

export function getTheme(id: string | null | undefined): VSTheme {
  return themes.find((t) => t.id === id) ?? themes[0];
}

export function initialThemeId(): string {
  const saved = localStorage.getItem("vsTheme");
  if (saved && themes.some((t) => t.id === saved)) return saved;
  // older versions stored just "dark" / "light"
  return localStorage.getItem("theme") === "light" ? "light-plus" : "dark-plus";
}
