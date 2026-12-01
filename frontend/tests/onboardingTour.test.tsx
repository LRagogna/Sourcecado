import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { OnboardingTour } from "../src/app/OnboardingTour";
import { TOUR_STEPS } from "../src/onboarding";

describe("guided tour steps", () => {
  it("gives every click step something to click and every task a finish line", () => {
    for (const step of TOUR_STEPS) {
      if (step.click) expect(step.clickOn ?? step.target, step.id).toBeTruthy();
      if (step.task) expect(step.task.doneWhenGone, step.id).toBeTruthy();
      expect(step.click && step.task, step.id).toBeFalsy();
    }
    expect(new Set(TOUR_STEPS.map((step) => step.id)).size).toBe(TOUR_STEPS.length);
  });

  it("ends on the Settings tutorial card", () => {
    expect(TOUR_STEPS[TOUR_STEPS.length - 1].target).toBe(".settings-tutorial");
  });
});

describe("OnboardingTour", () => {
  it("moves on by itself once a task is done", async () => {
    const index = TOUR_STEPS.findIndex((step) => step.task);
    const task = TOUR_STEPS[index].task!;
    render(<OnboardingTour onExit={vi.fn()} onFinish={vi.fn()} onRailNeeded={vi.fn()} />);
    for (let i = 0; i < index; i += 1) {
      fireEvent.click(await screen.findByRole("button", { name: "Next" }, { timeout: 3000 }));
    }
    const card = document.createElement("div");
    card.className = task.doneWhenGone.replace(/^\./, "");
    document.body.append(card);
    const step = await screen.findByRole("dialog", { name: TOUR_STEPS[index].title });
    expect(within(step).getByText(task.hint)).toBeInTheDocument();

    await new Promise((resolve) => setTimeout(resolve, 300));
    card.remove();
    expect(await screen.findByRole("dialog", { name: TOUR_STEPS[index + 1].title }, { timeout: 3000 })).toBeInTheDocument();
  }, 30000);

  it("offers Next on a click step whose target never shows up", async () => {
    // Nothing on the page matches the second step's New chat target.
    render(<OnboardingTour onExit={vi.fn()} onFinish={vi.fn()} onRailNeeded={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    const step = await screen.findByRole("dialog", { name: "Chat is where the work happens" });
    expect(within(step).queryByRole("button", { name: "Next" })).not.toBeInTheDocument();
    expect(await within(step).findByRole("button", { name: "Next" }, { timeout: 3000 })).toBeInTheDocument();
    expect(within(step).queryByText("Click New chat.")).not.toBeInTheDocument();
  });

  it("finishes from the last step with Start a chat", async () => {
    const onFinish = vi.fn();
    render(<OnboardingTour onExit={vi.fn()} onFinish={onFinish} onRailNeeded={vi.fn()} />);

    // Walk to the end; click steps without a target fall back to Next, and
    // the task step (nothing to do here) is skipped.
    for (let i = 0; i < TOUR_STEPS.length - 1; i += 1) {
      const next = await screen.findByRole("button", { name: /^(Next|Skip)$/ }, { timeout: 3000 });
      fireEvent.click(next);
    }

    const last = await screen.findByRole("dialog", { name: "You're all set!" });
    fireEvent.click(within(last).getByRole("button", { name: "Start a chat" }));
    await waitFor(() => expect(onFinish).toHaveBeenCalledTimes(1));
  }, 30000);
});
