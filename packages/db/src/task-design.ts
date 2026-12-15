export const GLASS_FINISHES = [
  "glossy",
  "satin",
  "frosted",
  "smoked",
  "brushed",
  "ribbed",
  "hammered",
  "sandblasted",
  "metallic",
] as const;

export const GLASS_REFLECTIONS = ["ribbon", "broad", "soft", "none"] as const;
export const TEXTURED_GLASS_FINISHES = ["brushed", "ribbed", "hammered", "sandblasted"] as const;
export const TASK_HEADER_ALIGNMENTS = ["start", "center", "end"] as const;
export const TASK_TEXT_RELIEFS = ["flat", "engraved", "raised"] as const;
export const TASK_TITLE_MAX_LENGTH = 48;

export const GLASS_RANGES = {
  angle: [0, 360],
  reflectionStrength: [0, 100],
  edgeStrength: [0, 100],
  thickness: [0, 32],
  blur: [0, 32],
  milkiness: [0, 100],
  textureStrength: [0, 100],
  textureScale: [50, 440],
  shadowDepth: [0, 32],
} as const;

export const TASK_DESIGN_RANGES = {
  rowGap: [0, 24],
  headerGap: [0, 24],
  authorTint: [0, 35],
  activeTint: [0, 45],
  textDepth: [0, 4],
} as const;

export interface GlassSurface {
  enabled: boolean;
  finish: (typeof GLASS_FINISHES)[number];
  reflection: (typeof GLASS_REFLECTIONS)[number];
  angle: number;
  reflectionStrength: number;
  edgeStrength: number;
  thickness: number;
  blur: number;
  milkiness: number;
  textureStrength: number;
  textureScale: number;
  shadowDepth: number;
}

const panel: GlassSurface = {
  enabled: true,
  finish: "glossy",
  reflection: "ribbon",
  angle: 128,
  reflectionStrength: 56,
  edgeStrength: 72,
  thickness: 14,
  blur: 18,
  milkiness: 0,
  textureStrength: 52,
  textureScale: 210,
  shadowDepth: 18,
};

const header: GlassSurface = {
  ...panel,
  finish: "satin",
  reflection: "soft",
  angle: 125,
  thickness: 11,
  shadowDepth: 0,
};

const cards: GlassSurface = {
  ...panel,
  finish: "satin",
  reflection: "soft",
  angle: 118,
  reflectionStrength: 62,
  edgeStrength: 65,
  thickness: 5,
  blur: 0,
  textureScale: 150,
  shadowDepth: 8,
};

export const CHECKIN_EFFECTS = ["rise", "slide", "dissolve", "none"] as const;
export const CHECKIN_POSITIONS = ["right", "left", "above", "below", "replace"] as const;
export const CHECKIN_LAYOUTS = ["banner", "center", "compact"] as const;
export const CHECKIN_LIMITS = {
  panelGap: [0, 160],
  panelSize: [40, 150],
  boardWidth: [360, 1100],
  boardHeight: [360, 1300],
  helpSize: [70, 145],
  helpPadding: [0, 24],
  helpOpacity: [0, 100],
  panelAlign: [0, 100],
  seconds: [15, 90],
  motion: [150, 1000],
  pageSize: [2, 6],
  radius: [0, 40],
  glow: [0, 100],
  scale: [75, 120],
} as const;

export const DEFAULT_CHECKIN = {
  enabled: false,
  autoShow: true,
  autoCheckin: true,
  autoSingle: true,
  timeoutFirst: true,
  chooseAfterDone: false,
  celebrate: true,
  allowCheckout: true,
  seconds: 30,
  boardWidth: 668,
  boardHeight: 768,
  helpAuto: true,
  helpStyle: "plain" as "plain" | "chips",
  helpPosition: "top" as "top" | "bottom",
  helpAlign: "center" as "start" | "center" | "end",
  helpSize: 100,
  helpPadding: 11,
  helpTint: false,
  helpColor: "#f8f4ff",
  helpCommand: "#e2c9ff",
  helpBackground: "#262430",
  helpOpacity: 82,
  showHelp: false,
  help: "!task Add · !done Finish",
  welcome: "Your check-in",
  prompt: "Choose your focus",
  badges: true,
  lastWeek: true,
  previous: true,
  streak: true,
  visits: false,
  open: false,
  countdown: true,
  position: "right" as (typeof CHECKIN_POSITIONS)[number],
  panelGap: 32,
  panelSize: 90,
  panelAlign: 0,
  layout: "banner" as (typeof CHECKIN_LAYOUTS)[number],
  effect: "rise" as (typeof CHECKIN_EFFECTS)[number],
  motion: 480,
  pageSize: 4,
  radius: 24,
  glow: 55,
  scale: 100,
  accent: "#d9b8ff",
  secondary: "#efd4ff",
};

export const DEFAULT_TASK_DESIGN = {
  checkin: DEFAULT_CHECKIN,
  glass: {
    lightColor: "#d9b8ff",
    panel,
    header,
    cards,
  },
  layout: {
    title: "Tasks",
    showHeader: true,
    titleAlignment: "start" as (typeof TASK_HEADER_ALIGNMENTS)[number],
    showAuthorNames: true,
    showAuthorProgress: true,
    showStatusLabels: true,
    useTwitchColors: true,
    rowGap: 2,
    headerGap: 0,
    authorTint: 6,
    activeTint: 10,
  },
  typography: {
    relief: "flat" as (typeof TASK_TEXT_RELIEFS)[number],
    depth: 1,
  },
};
