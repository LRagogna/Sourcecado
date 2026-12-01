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
 * One stop on the guided tour. The owl highlights `target` (one or more CSS
 * selectors, comma-separated; the spotlight covers all of them) and places
 * its bubble where it doesn't cover the highlight.
 *
 * - `click`: the step waits for the person to click `clickOn` (or the target).
 * - `task`: the step waits until the page shows the task is done.
 * - `passive`: the highlighted area is shown but takes no clicks.
 */
export type TourStep = {
  readonly id: string;
  readonly title: string;
  readonly body: string;
  readonly target?: string;
  readonly click?: string;
  readonly clickOn?: string;
  readonly task?: { readonly hint: string; readonly doneWhenGone: string };
  readonly passive?: boolean;
  /** The target sits in the sidebar, which is a drawer on narrow screens. */
  readonly inRail?: boolean;
};

const railLink = (hash: string) => `.app-rail a.rail-link[href="${hash}"]`;

export const TOUR_STEPS: readonly TourStep[] = [
  {
    id: "sidebar",
    title: "This is your sidebar",
    body: "Every part of Sourcecado is one click away from here. For this tour I've filled the app with a made-up club so you can try things. None of it touches your real workspace.",
    target: ".app-rail-nav",
    inRail: true,
  },
  {
    id: "new-chat",
    title: "Chat is where the work happens",
    body: "You tell me who you're looking for, and I do the searching and drafting.",
    target: ".new-chat-button",
    click: "Click New chat.",
    inRail: true,
  },
  {
    id: "composer",
    title: "Tell me who you need",
    body: "Type a target here, like \u201cfind ML researchers at Berkeley.\u201d I'll search, explain who I found, and draft outreach for the ones you keep. The suggestions are a quick way to start.",
    target: ".sourcecado-composer, .sourcecado-suggestions",
    passive: true,
  },
  {
    id: "recent-chat",
    title: "Here's a finished chat",
    body: "Your past chats are listed under Recent. I already ran one search in this demo.",
    target: `.app-rail a.thread-link[href="#/chat/tour-chat-robotics"]`,
    click: "Click \u201cRobotics sponsors for spring.\u201d",
    inRail: true,
  },
  {
    id: "chat-result",
    title: "What a result looks like",
    body: "I say who I found and why they fit, and save the best people to Contacts. When I want to send an email, I show you the draft and wait for your OK.",
    target: ".sourcecado-transcript .sourcecado-assistant-message",
  },
  {
    id: "search",
    title: "Find anything fast",
    body: "Search jumps to any chat or page. Press \u2318K from anywhere.",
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
    title: "Your contacts",
    body: "Each saved person is a row. Sequence shows where they are: Open, In conversation, or Done. Attention flags who needs you. Priya replied, so she's marked \u201cReply to review.\u201d",
    target: ".contacts-table",
  },
  {
    id: "contact-row",
    title: "Take a closer look",
    body: "Let's look at the robotics lead from that chat.",
    target: `tr.contacts-row[aria-label="Preview person Maya Chen"]`,
    click: "Click Maya Chen.",
  },
  {
    id: "preview",
    title: "A quick look",
    body: "The preview shows her details, tasks, and email history without leaving the list.",
    target: ".person-preview",
  },
  {
    id: "open-file",
    title: "Open the full file",
    body: "Everything about a person lives in their file.",
    target: ".person-preview a.preview-icon-link",
    click: "Click the open icon at the top of the preview.",
  },
  {
    id: "person-file",
    title: "Maya's person file",
    body: "Overview says why she fits. Emails, Tasks, Notes, and History keep everything about her in one place, so the next officer can pick up where you left off. Start chat opens a chat about just her.",
    target: ".pf-header, .pf-main",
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
    body: "Weekly sourcing runs every Monday. Its last run found 3 people and drafted 2 emails, and those wait for your OK before anything is sent.",
    target: ".scheduled-table",
  },
  {
    id: "inbox-link",
    title: "Nothing gets guessed at",
    body: "One more safety net before we finish.",
    target: railLink("#/quarantine"),
    click: "Click Inbox.",
    inRail: true,
  },
  {
    id: "inbox",
    title: "Things I couldn't confirm",
    body: "If I start something that reaches the outside world, like an email, and can't tell whether it finished, it waits here instead of being sent twice. Here Gmail timed out on a follow-up to Priya.",
    target: ".quarantine-operator, .quarantine-card",
    task: {
      hint: "Type your name, then click \u201cIt did not happen.\u201d",
      doneWhenGone: ".quarantine-card",
    },
  },
  {
    id: "connections-link",
    title: "Nice, that's settled!",
    body: "In real life you'd check your Sent folder first. Next, your tools.",
    target: railLink("#/connections"),
    click: "Click Connections.",
    inRail: true,
  },
  {
    id: "connections",
    title: "Connections",
    body: "Connect Gmail, Calendar, Drive, and research tools here so I can work with your real email, meetings, and files. Each row shows whether it's connected.",
    target: ".connections-catalog",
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
    body: "A skill tells me how your club does something, like the voice of your outreach or what makes a good sponsor. Pick one on the left to read it. I follow them in every chat.",
    target: ".sk-layout",
  },
  {
    id: "memory-link",
    title: "What I remember",
    body: "I keep short notes about your club between chats.",
    target: railLink("#/memory"),
    click: "Click Memory.",
    inRail: true,
  },
  {
    id: "memory",
    title: "Memory",
    body: "These notes help me in future chats, like the hackathon date or how Priya likes to be contacted. Edit or delete anything that's wrong.",
    target: ".mem-list",
  },
  {
    id: "settings-link",
    title: "Last stop",
    body: "Settings has your account, your model, and this tutorial.",
    target: railLink("#/settings"),
    click: "Click Settings.",
    inRail: true,
  },
  {
    id: "done",
    title: "You're all set!",
    body: "Replay this tour any time from here. When you finish, the demo club disappears and your real workspace comes back. Let's find your first people.",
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
