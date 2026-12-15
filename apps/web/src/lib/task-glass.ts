import type { CSSProperties } from "react";

import type { TaskStylesConfig } from "@/lib/config-types";

type GlassSurface = TaskStylesConfig["design"]["glass"]["panel"];

/** CSS inputs only come from the bounded task-design settings. */
export function taskGlassProps(
  glassEnabled: boolean,
  surface: GlassSurface,
  opacity: number,
  lightColor: string,
) {
  if (!glassEnabled || !surface.enabled || opacity <= 0) return undefined;

  return {
    "data-task-glass": surface.finish,
    "data-task-reflection": surface.reflection,
    style: {
      "--task-glass-light": lightColor,
      "--task-glass-angle": `${surface.angle}deg`,
      "--task-glass-reflection": `${surface.reflectionStrength * 0.36}%`,
      "--task-glass-edge": `${surface.edgeStrength * 0.55}%`,
      "--task-glass-thickness": `${surface.thickness}px`,
      "--task-glass-blur": surface.blur > 0 ? `blur(${surface.blur}px) saturate(130%)` : "none",
      "--task-glass-milkiness": `${surface.milkiness * 0.45}%`,
      "--task-glass-texture-opacity": surface.textureStrength / 100,
      "--task-glass-texture-size": `${surface.textureScale}px`,
      "--task-glass-shadow-offset": `${Math.round(surface.shadowDepth / 2)}px`,
      "--task-glass-shadow-blur": `${surface.shadowDepth}px`,
      "--task-glass-shadow-color": surface.shadowDepth > 0 ? "#0e0a1759" : "transparent",
    } as CSSProperties,
  };
}

export function checkinStyle(config: TaskStylesConfig) {
  const c = config.design.checkin;
  return { "--ci-a": c.accent, "--ci-b": c.secondary, "--ci-ms": c.motion + "ms" } as CSSProperties;
}
