import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ token: "" }));
vi.mock("../src/auth", () => ({ currentAccessToken: () => auth.token }));

import { hasSeenOnboarding, markOnboardingSeen, ONBOARDING_HASH, startOnboarding } from "../src/onboarding";

function tokenFor(sub: string): string {
  const payload = btoa(JSON.stringify({ sub })).replace(/=+$/, "");
  return `header.${payload}.signature`;
}

describe("onboarding state", () => {
  beforeEach(() => {
    window.localStorage.clear();
    auth.token = "";
    window.location.hash = "";
  });

  it("is unseen until marked", () => {
    expect(hasSeenOnboarding()).toBe(false);
    markOnboardingSeen();
    expect(hasSeenOnboarding()).toBe(true);
  });

  it("keeps a separate first visit for each signed-in account", () => {
    auth.token = tokenFor("user-a");
    markOnboardingSeen();
    expect(hasSeenOnboarding()).toBe(true);

    auth.token = tokenFor("user-b");
    expect(hasSeenOnboarding()).toBe(false);
  });

  it("falls back to one local key for a token it cannot read", () => {
    auth.token = "not-a-jwt";
    markOnboardingSeen();
    auth.token = "";
    expect(hasSeenOnboarding()).toBe(true);
  });

  it("starting the tutorial marks it seen and opens the welcome route", () => {
    startOnboarding();
    expect(hasSeenOnboarding()).toBe(true);
    expect(window.location.hash).toBe(ONBOARDING_HASH);
  });
});
