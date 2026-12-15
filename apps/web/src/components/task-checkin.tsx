"use client";

import { type CSSProperties, useEffect, useState } from "react";
import { sanitizeDisplayText } from "@dirework/api/chat-text";
import type { CheckinCard } from "@dirework/api/task-design";
import type { TaskStylesConfig } from "@/lib/config-types";
import { taskGlassProps, checkinStyle } from "@/lib/task-glass";
import { colorWithOpacity, quoteFontFamily } from "@/lib/timer-utils";
import { viewerInitials } from "@/lib/task-utils";
import { AutoScale } from "@/components/auto-scale";

function ViewerAvatar({ name, src }: { name: string; src?: string }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <span aria-hidden className="ci-avatar" data-loaded={loaded}>
      <span>{viewerInitials(name)}</span>
      {src && (
        // biome-ignore lint/performance/noImgElement: public Twitch CDN URL validated by the bot.
        <img
          src={src}
          alt=""
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
          onError={() => setLoaded(false)}
        />
      )}
    </span>
  );
}

export default function CheckinPage({
  card,
  config,
  anchor,
}: {
  card: CheckinCard;
  config: TaskStylesConfig;
  anchor?: { x: number; y: number };
}) {
  const c = config.design.checkin;
  const pages = Math.max(1, Math.ceil(card.tasks.length / c.pageSize));
  const complete = card.kind === "complete";
  const welcome = !card.tasks.length && !complete;
  const [seconds, setSeconds] = useState(Math.ceil(card.remaining / 1000));
  useEffect(() => {
    const deadline = Date.now() + card.remaining;
    const update = () => setSeconds(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    update();
    const clock = setInterval(() => {
      if (card.key === "demo" && Date.now() >= deadline) {
        setSeconds(Math.ceil((card.duration - ((Date.now() - deadline) % card.duration)) / 1000));
      } else update();
    }, 250);
    return () => clearInterval(clock);
  }, [card.remaining, card.duration, card.key]);
  const [index, setIndex] = useState(0);
  const [initialDelay] = useState(card.remaining - card.duration);
  // All numbers are absolute, even when a long plan rotates across subpages.
  const interval = Math.min(6000, Math.max(1000, (card.duration + initialDelay) / pages));
  useEffect(() => {
    if (pages < 2) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % pages), interval);
    return () => clearInterval(timer);
  }, [pages, interval]);
  const page = index % pages;
  const start = page * c.pageSize;
  // Use only visible task numbers, including a one-row final page.
  const example = Math.min(start + 2, card.tasks.length);
  const stats = [
    c.lastWeek && [card.lastWeek ?? 0, "Last week"],
    c.previous && [
      card.previous ? ((card.streak ?? 0) > 1 ? "Yesterday" : card.previous) : "Today",
      card.previous ? "Last check-in" : "First check-in",
    ],
    c.streak && [card.streak === 1 ? "1 day" : (card.streak ?? 1) + " days", "Streak"],
    c.visits && [card.visits ?? 1, "Check-in days"],
    c.open && [card.tasks.length, "Open tasks"],
  ] as const;
  const pane = taskGlassProps(
    config.body.background.glass,
    config.design.glass.panel,
    config.body.background.opacity,
    config.design.glass.lightColor,
  );
  const surface = taskGlassProps(
    config.body.background.glass,
    config.design.glass.cards,
    config.task.background.opacity,
    config.design.glass.lightColor,
  );
  const name = sanitizeDisplayText(card.name);
  return (
    <AutoScale margin={1} anchor={anchor}>
      <section
        {...pane}
        className="ci-page"
        data-profile={c.layout}
        data-turn={c.effect}
        style={
          {
            ...pane?.style,
            ...checkinStyle(config),
            fontFamily: quoteFontFamily(config.fonts.body),
            fontSize: (22 * c.scale) / 100,
            borderRadius: c.radius,
            color: config.task.fontColor,
            backgroundColor: colorWithOpacity(
              config.body.background.color,
              config.body.background.opacity,
            ),
            "--ci-halo": c.glow / 100,
            "--ci-corner": c.radius + "px",
            "--ci-card": colorWithOpacity(
              config.task.background.color,
              config.task.background.opacity,
            ),
          } as CSSProperties
        }
      >
        <div className="ci-identity">
          <ViewerAvatar key={card.avatar ?? name} name={name} src={card.avatar} />
          <div className="ci-profile">
            <div className="ci-caption">{sanitizeDisplayText(c.welcome)}</div>
            <div className="ci-name" style={{ fontFamily: quoteFontFamily(config.fonts.header) }}>
              {c.badges &&
                card.badges.map((badge) => (
                  <span key={badge.label} className="ci-badge">
                    {badge.image ? (
                      // biome-ignore lint/performance/noImgElement: pre-sized Twitch CDN badges on a transparent OBS source.
                      <img
                        alt={badge.label}
                        referrerPolicy="no-referrer"
                        src={badge.image}
                        width={32}
                        height={32}
                      />
                    ) : (
                      badge.label
                    )}
                  </span>
                ))}
              <bdi dir="auto">{name}</bdi>
            </div>
          </div>
        </div>
        {stats.some(Boolean) && (
          <div className="ci-stats">
            {stats.map(
              (stat) =>
                stat && (
                  <div key={stat[1]}>
                    <strong>{stat[0]}</strong>
                    <span>{stat[1]}</span>
                  </div>
                ),
            )}
          </div>
        )}
        {complete || welcome ? (
          <div className="ci-event" data-complete={complete}>
            <div className="ci-symbol" aria-hidden>
              {complete ? "✓" : "+"}
            </div>
            <strong>{complete ? "All tasks complete!" : "Ready to get started?"}</strong>
            <p>
              {complete
                ? "Great work, " + name + "!"
                : "Add one task or separate several with semicolons."}
            </p>
            {welcome && <code>!task Read; Write; Review</code>}
          </div>
        ) : (
          <>
            <div className="ci-list-cap ci-caption">
              <span>Your tasks</span>
              {pages > 1 && (
                <span>
                  Page {page + 1} / {pages}
                </span>
              )}
            </div>
            <div className="ci-tasks" key={page}>
              {card.tasks.slice(start, start + c.pageSize).map((t, i) => (
                <div
                  {...surface}
                  className="ci-item"
                  data-focused={t.status === "active"}
                  key={t.id}
                  style={{ ...surface?.style, animationDelay: i * 45 + "ms" }}
                >
                  <b>#{start + i + 1}</b>
                  <bdi dir="auto">{sanitizeDisplayText(t.text)}</bdi>
                  {t.status === "active" && <span>Focus</span>}
                </div>
              ))}
            </div>
            <footer className="ci-footer">
              <strong>
                {card.kind === "single" ? "Your task is active" : sanitizeDisplayText(c.prompt)}
              </strong>
              <div>
                {card.kind === "single" ? (
                  <>
                    <code>!done</code> to finish
                  </>
                ) : (
                  <code>!focus #{example}</code>
                )}
              </div>
            </footer>
          </>
        )}
        {c.countdown && !complete && (
          <div className="ci-count" role="timer">
            <span>{card.kind === "choose" ? "Auto-focus #1 in" : "Back to the board in"}</span>
            <b>
              {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
            </b>
          </div>
        )}
        {c.countdown && !complete && (
          <div className="ci-time" aria-hidden>
            <span
              style={{
                transform: `scaleX(${card.remaining / card.duration})`,
                animationIterationCount: card.key === "demo" ? "infinite" : 1,
                animationDuration: card.duration + "ms",
                animationDelay: initialDelay + "ms",
              }}
            />
          </div>
        )}
      </section>
    </AutoScale>
  );
}

export function CommandBox({ config }: { config: TaskStylesConfig }) {
  const c = config.design.checkin;
  const hints = [
    ...(c.enabled && c.helpAuto
      ? [
          "!checkin Join",
          "!mypage List",
          "!focus #1",
          ...(c.allowCheckout ? ["!checkout Leave"] : []),
        ]
      : []),
    ...sanitizeDisplayText(c.help)
      .split("·")
      .map((t) => t.trim())
      .filter(Boolean),
  ];
  if (!hints.length) return null;
  const base = config.body.background;
  return (
    <div
      className="ci-help"
      data-hints={c.helpStyle}
      style={{
        justifyContent: c.helpAlign,
        paddingBlock: c.helpPadding,
        fontSize: `calc(clamp(14px, ${config.task.fontSize} * .78, 22px) * ${c.helpSize / 100})`,
        color: c.helpTint ? c.helpColor : config.task.fontColor,
        backgroundColor: c.helpTint
          ? colorWithOpacity(c.helpBackground, c.helpOpacity / 100)
          : colorWithOpacity(base.color, base.opacity),
      }}
    >
      {[...new Set(hints)].map((hint) => {
        const [cmd, ...words] = hint.split(/\s+/);
        return (
          <span key={hint}>
            {cmd?.startsWith("!") ? (
              <>
                <b style={{ color: c.helpTint ? c.helpCommand : config.task.usernameColor }}>
                  {cmd}
                </b>{" "}
                {words.join(" ")}
              </>
            ) : (
              hint
            )}
          </span>
        );
      })}
    </div>
  );
}
