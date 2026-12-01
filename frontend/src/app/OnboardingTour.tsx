import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";

import { TOUR_STEPS } from "../onboarding";

type Rect = { top: number; left: number; width: number; height: number };
type Side = "right" | "left" | "bottom" | "top" | "free";
type Spot = { side: Side; top: number; left: number; arrow: number };

const GAP = 18;
const EDGE = 12;
// The owl pokes out above the card, so keep the card this far from the top.
const EDGE_TOP = 34;
const PAD = 6;
// A click step whose target never shows up gets a Next button after this long,
// so the tour can't get stuck.
const MISSING_TARGET_MS = 1500;

function sameRect(a: Rect | null, b: Rect | null): boolean {
  if (!a || !b) return a === b;
  return a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height;
}

function onScreen(box: DOMRect): boolean {
  return (
    box.width > 0 &&
    box.height > 0 &&
    box.right > 0 &&
    box.bottom > 0 &&
    box.left < window.innerWidth &&
    box.top < window.innerHeight
  );
}

/** The box around every visible match of `selector`, clipped to the screen. */
function spotlightRect(selector: string | undefined): { rect: Rect | null; found: boolean } {
  if (!selector) return { rect: null, found: true };
  const boxes = [...document.querySelectorAll(selector)].map((el) => el.getBoundingClientRect()).filter(onScreen);
  const found = document.querySelector(selector) !== null;
  if (boxes.length === 0) return { rect: null, found };
  const top = Math.max(0, Math.min(...boxes.map((b) => b.top)));
  const left = Math.max(0, Math.min(...boxes.map((b) => b.left)));
  const bottom = Math.min(window.innerHeight, Math.max(...boxes.map((b) => b.bottom)));
  const right = Math.min(window.innerWidth, Math.max(...boxes.map((b) => b.right)));
  return { rect: { top, left, width: right - left, height: bottom - top }, found };
}

function clamp(value: number, low: number, high: number): number {
  return Math.max(low, Math.min(high, value));
}

function overlap(a: Rect, b: Rect): number {
  const x = Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left);
  const y = Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top);
  return x > 0 && y > 0 ? x * y : 0;
}

/**
 * Where the bubble goes. Every candidate spot (beside the highlight on each
 * side, or in a corner of the screen) is scored, and the bubble takes the one
 * that covers the least of the highlight, preferring spots right beside it
 * where the arrow can point at it.
 */
export function placeBubble(hole: Rect | null, bubble: { width: number; height: number }): Spot {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const { width: bw, height: bh } = bubble;
  const maxTop = Math.max(EDGE_TOP, vh - bh - EDGE);
  const maxLeft = Math.max(EDGE, vw - bw - EDGE);
  if (!hole) {
    return { side: "free", top: clamp((vh - bh) / 2, EDGE_TOP, maxTop), left: clamp((vw - bw) / 2, EDGE, maxLeft), arrow: 0 };
  }
  const cx = hole.left + hole.width / 2;
  const cy = hole.top + hole.height / 2;
  const right = hole.left + hole.width;
  const bottom = hole.top + hole.height;
  const candidates: Spot[] = [];
  const vertical = (side: "right" | "left", left: number) => {
    for (const top of [cy - bh / 2, hole.top, bottom - bh]) {
      const t = clamp(top, EDGE_TOP, maxTop);
      candidates.push({ side, left, top: t, arrow: clamp(cy - t, 44, bh - 20) });
    }
  };
  const horizontal = (side: "bottom" | "top", top: number) => {
    for (const left of [cx - bw / 2, hole.left, right - bw]) {
      const l = clamp(left, EDGE, maxLeft);
      candidates.push({ side, top, left: l, arrow: clamp(cx - l, 48, bw - 24) });
    }
  };
  if (right + GAP + bw <= vw - EDGE) vertical("right", right + GAP);
  if (hole.left - GAP - bw >= EDGE) vertical("left", hole.left - GAP - bw);
  if (bottom + GAP + bh <= vh - EDGE) horizontal("bottom", bottom + GAP);
  if (hole.top - GAP - bh >= EDGE_TOP) horizontal("top", hole.top - GAP - bh);
  for (const top of [EDGE_TOP, maxTop]) {
    for (const left of [EDGE, maxLeft]) candidates.push({ side: "free", top, left, arrow: 0 });
  }

  let best = candidates[0];
  let bestScore = Infinity;
  for (const spot of candidates) {
    const box = { top: spot.top, left: spot.left, width: bw, height: bh };
    const covered = overlap(box, hole);
    // The arrow only makes sense when the target is in reach of the bubble's edge.
    const pointsAtIt =
      spot.side === "left" || spot.side === "right"
        ? cy >= spot.top && cy <= spot.top + bh
        : spot.side === "top" || spot.side === "bottom"
          ? cx >= spot.left && cx <= spot.left + bw
          : false;
    const distance = Math.hypot(spot.left + bw / 2 - cx, spot.top + bh / 2 - cy);
    const score = covered * 10 + (pointsAtIt ? 0 : spot.side === "free" ? 4000 : 2500) + distance;
    if (score < bestScore) {
      bestScore = score;
      best = pointsAtIt || spot.side === "free" ? spot : { ...spot, side: "free" };
    }
  }
  return best;
}

/**
 * The owl's guided tour. It dims the app, cuts a hole around the current
 * step's target, and puts a speech bubble with an arrow next to it.
 */
export function OnboardingTour({
  onExit,
  onFinish,
  onRailNeeded,
}: {
  onExit: () => void;
  onFinish: () => void;
  /** Ask the shell to open (or close) the sidebar drawer on narrow screens. */
  onRailNeeded: (open: boolean) => void;
}) {
  const [index, setIndex] = useState(0);
  const [target, setTarget] = useState<Rect | null>(null);
  const [found, setFound] = useState(true);
  const [bubbleSize, setBubbleSize] = useState({ width: 340, height: 220 });
  const [expanded, setExpanded] = useState(false);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  // The address each step was first shown on, so Back can return there.
  const visited = useRef<string[]>([]);

  const step = TOUR_STEPS[index];
  const last = index === TOUR_STEPS.length - 1;
  const waiting = (Boolean(step.click) || Boolean(step.task)) && found;

  const goTo = useCallback((next: number) => {
    if (next < 0 || next >= TOUR_STEPS.length) return;
    setIndex(next);
    setExpanded(false);
  }, []);

  const back = useCallback(() => {
    const earlier = visited.current[index - 1];
    if (earlier !== undefined && earlier !== window.location.hash) window.location.hash = earlier;
    goTo(index - 1);
  }, [goTo, index]);

  // Remember where this step lives, and open the drawer for sidebar steps.
  useEffect(() => {
    if (visited.current[index] === undefined) visited.current[index] = window.location.hash;
    visited.current.length = index + 1;
    const narrow = window.matchMedia?.("(max-width: 1179px)").matches ?? false;
    onRailNeeded(Boolean(step.inRail) && narrow);
    titleRef.current?.focus();
  }, [index, onRailNeeded, step.inRail]);

  // Keep the spotlight on the target as pages load, scroll, and resize.
  // Task steps also finish here, once the page shows the task is done.
  useLayoutEffect(() => {
    setFound(true);
    let missingSince: number | null = null;
    let taskSeen = false;
    const measure = () => {
      const { rect, found: present } = spotlightRect(step.target);
      setTarget((previous) => (sameRect(previous, rect) ? previous : rect));
      if (step.target && !present) {
        missingSince ??= Date.now();
        if (Date.now() - missingSince > MISSING_TARGET_MS) setFound(false);
      } else {
        missingSince = null;
        setFound(true);
      }
      if (step.task) {
        const there = document.querySelector(step.task.doneWhenGone) !== null;
        if (there) taskSeen = true;
        else if (taskSeen) goTo(index + 1);
      }
      const bubble = bubbleRef.current;
      if (bubble) {
        const size = { width: bubble.offsetWidth, height: bubble.offsetHeight };
        if (size.width > 0 && size.height > 0) {
          setBubbleSize((previous) =>
            previous.width === size.width && previous.height === size.height ? previous : size,
          );
        }
      }
    };
    measure();
    const timer = window.setInterval(measure, 120);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [goTo, index, step.target, step.task]);

  // Click steps: the person's own click on the target moves the tour on.
  useEffect(() => {
    const selector = step.click ? step.clickOn ?? step.target : undefined;
    if (!selector) return;
    const onClick = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest(selector)) {
        window.setTimeout(() => goTo(index + 1), 0);
      }
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [goTo, index, step.click, step.clickOn, step.target]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onExit();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onExit]);

  // Close the drawer when the tour ends.
  useEffect(() => () => onRailNeeded(false), [onRailNeeded]);

  const hole = target && {
    top: target.top - PAD,
    left: target.left - PAD,
    width: target.width + PAD * 2,
    height: target.height + PAD * 2,
  };
  // On a small screen a big highlight leaves no free room for the bubble, so
  // it shrinks to the title, the hint and the buttons, with the rest a tap away.
  const crowded =
    hole !== null &&
    window.innerWidth < 600 &&
    hole.width * hole.height > 0.4 * window.innerWidth * window.innerHeight;
  const compact = crowded && !expanded;
  const spot = placeBubble(hole, bubbleSize);
  const bubbleStyle = { top: spot.top, left: spot.left, "--tour-arrow": `${spot.arrow}px` } as CSSProperties;

  // Panes around the hole take stray clicks; the hole itself stays live
  // unless the step is only for looking.
  const blockers: CSSProperties[] =
    hole && !step.passive
      ? [
          { top: 0, left: 0, right: 0, height: Math.max(0, hole.top) },
          { top: hole.top + hole.height, left: 0, right: 0, bottom: 0 },
          { top: hole.top, left: 0, width: Math.max(0, hole.left), height: hole.height },
          { top: hole.top, left: hole.left + hole.width, right: 0, height: hole.height },
        ]
      : [{ inset: 0 }];
  const hint = step.click ?? step.task?.hint;

  return (
    <div className="tour-layer">
      {blockers.map((style, i) => (
        <div key={i} className="tour-blocker" style={style} aria-hidden="true" />
      ))}
      {hole ? (
        <div className={`tour-spotlight${waiting ? " is-waiting" : ""}`} style={hole} aria-hidden="true" />
      ) : (
        <div className="tour-dim" aria-hidden="true" />
      )}
      <div
        ref={bubbleRef}
        className="tour-bubble"
        data-side={spot.side}
        style={bubbleStyle}
        role="dialog"
        aria-modal="false"
        aria-labelledby="tour-title"
        aria-describedby="tour-body"
      >
        <img className="tour-owl" src="/favicon.png" alt="" width={52} height={52} />
        <div className="tour-card">
          <div className="tour-top">
            <span className="tour-count">
              {index + 1} of {TOUR_STEPS.length}
            </span>
            <button type="button" className="tour-exit" aria-label="Exit tour" onClick={onExit}>
              ×
            </button>
          </div>
          <h2 id="tour-title" ref={titleRef} tabIndex={-1}>
            {step.title}
          </h2>
          <p id="tour-body" hidden={compact}>
            {step.body}
          </p>
          {crowded && (
            <button type="button" className="tour-more" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
              {expanded ? "Less" : "More"}
            </button>
          )}
          {hint && found && (
            <p className="tour-hint" role="status">
              <span aria-hidden="true">👆 </span>
              {hint}
            </p>
          )}
          <div className="tour-progress" aria-hidden="true" hidden={compact}>
            {TOUR_STEPS.map((item, i) => (
              <span key={item.id} className={i === index ? "is-current" : i < index ? "is-done" : ""} />
            ))}
          </div>
          <div className="tour-actions">
            {step.task && found && (
              <button type="button" className="tour-skip" onClick={() => goTo(index + 1)}>
                Skip
              </button>
            )}
            <button type="button" className="tour-back" onClick={back} disabled={index === 0}>
              Back
            </button>
            {last ? (
              <button type="button" className="tour-next" onClick={onFinish}>
                Start a chat
              </button>
            ) : (
              !waiting && (
                <button type="button" className="tour-next" onClick={() => goTo(index + 1)}>
                  Next
                </button>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
