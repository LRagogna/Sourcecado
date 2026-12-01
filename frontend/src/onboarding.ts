// Onboarding: the first-visit prompt and the tutorial share this module.
//
// For now the tutorial is one welcome screen. Later steps are added to
// ONBOARDING_STEPS; the prompt, the Settings button, and the route all start
// the same flow, so nothing else has to change when the flow grows.
import { currentAccessToken } from "./auth";

export const ONBOARDING_HASH = "#/welcome";

export type OnboardingStep = {
  readonly id: string;
  readonly eyebrow: string;
  readonly title: string;
  readonly body: readonly string[];
};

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
