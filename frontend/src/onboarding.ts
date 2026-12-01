// Onboarding: the first-visit prompt and the tutorial share this module.
//
// The tutorial is a welcome screen followed by a guided tour (TOUR_STEPS) that
// the owl walks through over the real app. The first-visit prompt and the
// Settings button both start it the same way.
import { currentAccessToken } from "./auth";

export const ONBOARDING_HASH = "#/welcome";

export type OnboardingStep = {
  readonly id: string;
  readonly eyebrow: string;
  readonly title: string;
  readonly body: readonly string[];
};

/** The full-page welcome that opens the tutorial. */
export const ONBOARDING_STEPS: readonly OnboardingStep[] = [
  {
    id: "welcome",
    eyebrow: "Tutorial",
    title: "Welcome to Sourcecado",
    body: [
      "Sourcecado is your sourcing assistant. Name a target in chat and it finds people, prepares tailored outreach, and keeps each conversation moving.",
      "Everyone you keep gets a person file in Contacts, so the next officer can pick up where you left off. Nothing is sent until you review and approve it.",
    ],
  },
];

/**
 * One stop on the guided tour. The owl points at `target` (a CSS selector)
 * when it is on screen, and sits in the middle of the screen otherwise.
 * A step with `click` waits for the person to click the target.
 */
export type TourStep = {
  readonly id: string;
  readonly title: string;
  readonly body: string;
  readonly target?: string;
  /** Text that tells the person what to click. The step advances on that click. */
  readonly click?: string;
  /** The target sits in the sidebar, which is a drawer on narrow screens. */
  readonly inRail?: boolean;
};

const railLink = (hash: string) => `.app-rail a.rail-link[href="${hash}"]`;
const pageTitle = ".shell-content main h1";

export const TOUR_STEPS: readonly TourStep[] = [
  {
    id: "sidebar",
    title: "This is your sidebar",
    body: "Every part of Sourcecado is one click away from here. Let me show you around.",
    target: ".app-rail-nav",
    inRail: true,
  },
  {
    id: "new-chat",
    title: "Chat is where the work happens",
    body: "You tell me who you're looking for, and I do the searching and drafting.",
    target: ".new-chat-button",
    click: "Click New chat to open one.",
    inRail: true,
  },
  {
    id: "composer",
    title: "Tell me who you need",
    body: "Type a target here, like \u201cfind ML researchers at Berkeley.\u201d I'll search, show you who I found, and draft outreach for the ones you keep. The suggestions above are a quick way to start.",
    target: ".sourcecado-composer",
  },
  {
    id: "search",
    title: "Find anything fast",
    body: "Search jumps to any conversation or page. Press \u2318K from anywhere.",
    target: ".rail-search-button",
    inRail: true,
  },
  {
    id: "contacts-link",
    title: "Your people live in Contacts",
    body: "Everyone you keep from a chat lands here.",
    target: railLink("#/board"),
    click: "Click Contacts.",
    inRail: true,
  },
  {
    id: "contacts",
    title: "Contacts",
    body: "Each person moves from Open to In conversation to Done. Click a person to open their file: who they are, why they fit, and every message so far.",
    target: pageTitle,
  },
  {
    id: "scheduled-link",
    title: "Work that runs on its own",
    body: "Some sourcing should happen every week without you asking.",
    target: railLink("#/scheduled"),
    click: "Click Scheduled.",
    inRail: true,
  },
  {
    id: "scheduled",
    title: "Scheduled",
    body: "Scheduled tasks run on a timer, like a weekly check for new candidates. Anything they want to send still waits for your approval.",
    target: pageTitle,
  },
  {
    id: "inbox-link",
    title: "You stay in control",
    body: "I never send anything on my own.",
    target: railLink("#/quarantine"),
    click: "Click Inbox.",
    inRail: true,
  },
  {
    id: "inbox",
    title: "Inbox",
    body: "Actions that need your yes wait here. Approve or deny each one. You can also answer them right in chat.",
    target: pageTitle,
  },
  {
    id: "connections-link",
    title: "Connect your tools",
    body: "I work better with your email, calendar, and files.",
    target: railLink("#/connections"),
    click: "Click Connections.",
    inRail: true,
  },
  {
    id: "connections",
    title: "Connections",
    body: "Connect Gmail, Calendar, Drive, and research tools here. Each card shows whether it's connected and what I can do with it.",
    target: pageTitle,
  },
  {
    id: "skills-link",
    title: "Teach me how you work",
    body: "Skills are playbooks I follow.",
    target: railLink("#/skills"),
    click: "Click Skills.",
    inRail: true,
  },
  {
    id: "skills",
    title: "Skills",
    body: "A skill tells me how your club does something, like how you write outreach or what makes a good fit. Turn them on and I'll follow them in every chat.",
    target: pageTitle,
  },
  {
    id: "memory",
    title: "Memory",
    body: "Memory is what I've learned about your club from past chats. Check it now and then so I stay accurate.",
    target: railLink("#/memory"),
    inRail: true,
  },
  {
    id: "settings-link",
    title: "Last stop",
    body: "Settings has your account, model, and this tutorial.",
    target: railLink("#/settings"),
    click: "Click Settings.",
    inRail: true,
  },
  {
    id: "done",
    title: "You're all set!",
    body: "You can replay this tour any time from here. Now let's find your first people.",
    target: ".settings-tutorial",
  },
];

const KEY_PREFIX = "sourcecado.onboarding.v1";

/**
 * The signed-in user's id from the access token, so two accounts in one
 * browser each get their own first visit. Local mode has no token.
 */
function userKey(): string {
  const token = currentAccessToken();
  const payload = token.split(".")[1];
  if (!payload) return "local";
  try {
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    const sub: unknown = JSON.parse(json).sub;
    return typeof sub === "string" && sub ? sub : "local";
  } catch {
    return "local";
  }
}

function storageKey(): string {
  return `${KEY_PREFIX}:${userKey()}`;
}

/** True once the user has answered the first-visit prompt or opened the tutorial. */
export function hasSeenOnboarding(): boolean {
  try {
    return window.localStorage.getItem(storageKey()) !== null;
  } catch {
    // Storage can be unavailable (private mode, blocked). Don't nag every load.
    return true;
  }
}

export function markOnboardingSeen(): void {
  try {
    window.localStorage.setItem(storageKey(), new Date().toISOString());
  } catch {
    // Nothing to do; the prompt may show again next visit.
  }
}

/** Open the tutorial. Used by the first-visit prompt and by Settings. */
export function startOnboarding(): void {
  markOnboardingSeen();
  window.location.hash = ONBOARDING_HASH;
}
