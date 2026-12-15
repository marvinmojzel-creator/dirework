export {
  CHECKIN_EFFECTS,
  CHECKIN_LAYOUTS,
  CHECKIN_POSITIONS,
  CHECKIN_LIMITS,
  DEFAULT_CHECKIN,
  DEFAULT_TASK_DESIGN,
  GLASS_FINISHES,
  GLASS_RANGES,
  GLASS_REFLECTIONS,
  TASK_DESIGN_RANGES,
  TASK_HEADER_ALIGNMENTS,
  TASK_TEXT_RELIEFS,
  TASK_TITLE_MAX_LENGTH,
  TEXTURED_GLASS_FINISHES,
} from "@dirework/db/task-design";

export interface CheckinCard {
  key: string;
  kind?: "welcome" | "choose" | "view" | "complete" | "single";
  name: string;
  avatar?: string;
  badges: { label: string; image?: string }[];
  lastWeek?: number;
  previous?: string | null;
  streak?: number;
  visits?: number;
  tasks: { id: string; text: string; status: string }[];
  duration: number;
  remaining: number;
}
