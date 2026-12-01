import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";

import { TOUR_STEPS } from "../onboarding";

type Rect = { top: number; left: number; width: number; height: number };
type Side = "right" | "bottom" | "top" | "left" | "center";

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

function visibleRect(element: Element | null): Rect | null {
  if (!element) return null;
  const box = element.getBoundingClientRect();
  if (box.width <= 0 || box.height <= 0) return null;
  if (box.right <= 0 || box.bottom <= 0 || box.left >= window.innerWidth || box.top >= window.innerHeight) return null;
  return { top: box.top, left: box.left, width: box.width, height: box.height };
}

function clamp(value: number, low: number, high: number): number {
  return Math.max(low, Math.min(high, value));
}

/** Where the bubble goes, and where its arrow points along its edge. */
function place(target: Rect | null, bubble: { width: number; height: number }) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const { width: bw, height: bh } = bubble;
  const centered = {
    side: "center" as Side,
    top: Math.max(EDGE_TOP, (vh - bh) / 2),
    left: Math.max(EDGE, (vw - bw) / 2),
    arrow: 0,
  };
  if (!target) return centered;
  const cx = target.left + target.width / 2;
  const cy = target.top + target.height / 2;
  const right = target.left + target.width;
  const bottom = target.top + target.height;

  if (right + GAP + bw <= vw - EDGE) {
    const top = clamp(cy - bh / 2, EDGE_TOP, vh - bh - EDGE);
    return { side: "right" as Side, top, left: right + GAP, arrow: clamp(cy - top, 44, bh - 20) };
  }
  if (bottom + GAP + bh <= vh - EDGE) {
    const left = clamp(cx - bw / 2, EDGE, vw - bw - EDGE);
    return { side: "bottom" as Side, top: Math.max(EDGE_TOP, bottom + GAP), left, arrow: clamp(cx - left, 48, bw - 24) };
  }
  if (target.top - GAP - bh >= EDGE_TOP) {
    const left = clamp(cx - bw / 2, EDGE, vw - bw - EDGE);
    return { side: "top" as Side, top: target.top - GAP - bh, left, arrow: clamp(cx - left, 48, bw - 24) };
  }
  if (target.left - GAP - bw >= EDGE) {
    const top = clamp(cy - bh / 2, EDGE_TOP, vh - bh - EDGE);
    return { side: "left" as Side, top, left: target.left - GAP - bw, arrow: clamp(cy - top, 44, bh - 20) };
  }
  // The target fills the screen (or the screen is tiny): float over it.
  return { ...centered, top: Math.max(EDGE, vh - bh - EDGE) };
}

/**
 * The owl's guided tour. It dims the app, cuts a hole around the current
 * step's target, and puts a speech bubble with an arrow next to it. Steps with
 * `click` wait for the person to click the target; the rest use Next.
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
  const bubbleRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  // The address each step was first shown on, so Back can return there.
  const visited = useRef<string[]>([]);

  const step = TOUR_STEPS[index];
  const last = index === TOUR_STEPS.length - 1;
  const waitingForClick = Boolean(step.click) && found;

  const goTo = useCallback((next: number) => {
    if (next < 0 || next >= TOUR_STEPS.length) return;
    setIndex(next);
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
  useLayoutEffect(() => {
    setFound(true);
    let missingSince: number | null = null;
    const measure = () => {
      const element = step.target ? document.querySelector(step.target) : null;
      const rect = visibleRect(element);
      setTarget((previous) => (sameRect(previous, rect) ? previous : rect));
      if (step.target && !element) {
        missingSince ??= Date.now();
        if (Date.now() - missingSince > MISSING_TARGET_MS) setFound(false);
      } else {
        missingSince = null;
        setFound(true);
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
  }, [step.target]);

  // Click steps: the person's own click on the target moves the tour on.
  useEffect(() => {
    if (!step.click || !step.target) return;
    const selector = step.target;
    const onClick = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest(selector)) {
        window.setTimeout(() => goTo(index + 1), 0);
      }
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [goTo, index, step.click, step.target]);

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
  const spot = place(hole, bubbleSize);
  const bubbleStyle = { top: spot.top, left: spot.left, "--tour-arrow": `${spot.arrow}px` } as CSSProperties;

  // Four panes around the hole take stray clicks; the hole itself stays live.
  const blockers: CSSProperties[] = hole
    ? [
        { top: 0, left: 0, right: 0, height: Math.max(0, hole.top) },
        { top: hole.top + hole.height, left: 0, right: 0, bottom: 0 },
        { top: hole.top, left: 0, width: Math.max(0, hole.left), height: hole.height },
        { top: hole.top, left: hole.left + hole.width, right: 0, height: hole.height },
      ]
    : [{ inset: 0 }];

  return (
    <div className="tour-layer">
      {blockers.map((style, i) => (
        <div key={i} className="tour-blocker" style={style} aria-hidden="true" />
      ))}
      {hole ? (
        <div
          className={`tour-spotlight${waitingForClick ? " is-waiting" : ""}`}
          style={hole}
          aria-hidden="true"
        />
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
        <img className="tour-owl" src="/favicon.png" alt="" width={56} height={56} />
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
          <p id="tour-body">{step.body}</p>
          {step.click && found && (
            <p className="tour-hint" role="status">
              <span aria-hidden="true">👆 </span>
              {step.click}
            </p>
          )}
          <div className="tour-progress" aria-hidden="true">
            {TOUR_STEPS.map((item, i) => (
              <span key={item.id} className={i === index ? "is-current" : i < index ? "is-done" : ""} />
            ))}
          </div>
          <div className="tour-actions">
            <button type="button" className="tour-back" onClick={back} disabled={index === 0}>
              Back
            </button>
            {last ? (
              <button type="button" className="tour-next" onClick={onFinish}>
                Start a chat
              </button>
            ) : (
              !waitingForClick && (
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
