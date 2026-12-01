import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  createSession,
  getBoard,
  getPerson,
  getQuarantinedEffects,
  getSessions,
  getSettings,
  renameSession,
  settleQuarantinedEffect,
} from "../src/api";
import { disableTourSandbox, enableTourSandbox, tourSandboxActive } from "../src/tour/sandbox";

describe("tour sandbox", () => {
  let backend: ReturnType<typeof vi.fn>;
  let original: typeof fetch;

  beforeEach(() => {
    original = window.fetch;
    backend = vi.fn(async () =>
      new Response(JSON.stringify({ persona: { id: "sourcing", name: "Real" }, model: "m", gmail: { connected: false, email: null }, apollo: { configured: false } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    window.fetch = backend as unknown as typeof fetch;
  });

  afterEach(() => {
    disableTourSandbox();
    window.fetch = original;
  });

  it("serves the demo workspace without asking the backend", async () => {
    enableTourSandbox();

    const board = await getBoard();
    expect([...board.open, ...board.in_conversation, ...board.done].map((p) => p.first_name)).toContain("Maya");
    expect((await getSessions()).sessions.map((s) => s.title)).toContain("Robotics sponsors for spring");
    expect((await getPerson("tour-maya-chen")).person.company).toBe("Lumen Robotics");
    expect(backend).not.toHaveBeenCalled();
  });

  it("keeps the tour's changes in the browser and never sends them", async () => {
    enableTourSandbox();

    const created = await createSession();
    expect(created.id).toMatch(/^tour-chat-new-/);
    const [held] = await getQuarantinedEffects();
    await settleQuarantinedEffect(held.effectId, "resolved_failed", "Leo");
    expect(await getQuarantinedEffects()).toHaveLength(0);
    await expect(renameSession("real-chat", "Renamed")).rejects.toThrow();

    expect(backend).not.toHaveBeenCalled();
  });

  it("lets plain reads it doesn't cover go to the backend", async () => {
    enableTourSandbox();
    await getSettings();
    expect(backend).toHaveBeenCalledTimes(1);
  });

  it("puts the real backend back and forgets the demo changes when it ends", async () => {
    enableTourSandbox();
    const [held] = await getQuarantinedEffects();
    await settleQuarantinedEffect(held.effectId, "resolved_failed", "Leo");

    disableTourSandbox();
    expect(tourSandboxActive()).toBe(false);
    expect(window.fetch).toBe(backend);

    enableTourSandbox();
    expect(await getQuarantinedEffects()).toHaveLength(1);
  });
});
