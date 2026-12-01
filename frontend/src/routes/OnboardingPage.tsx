import { useState } from "react";

import { ONBOARDING_STEPS } from "../onboarding";

/**
 * The tutorial. Today it has one step, the welcome screen. With more steps in
 * ONBOARDING_STEPS it shows Back and Next, and the last step finishes.
 */
export function OnboardingPage({ onFinish }: { onFinish: () => void }) {
  const [index, setIndex] = useState(0);
  const step = ONBOARDING_STEPS[index];
  const total = ONBOARDING_STEPS.length;
  const last = index === total - 1;

  return (
    <main className="route-page welcome-page onboarding-page" aria-labelledby="onboarding-title">
      <div className="welcome-copy">
        <p className="eyebrow">
          {step.eyebrow}
          {total > 1 && ` · Step ${index + 1} of ${total}`}
        </p>
        <h1 id="onboarding-title">{step.title}</h1>
        {step.body.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
        <div className="welcome-actions">
          {index > 0 && (
            <button type="button" className="is-secondary" onClick={() => setIndex(index - 1)}>
              Back
            </button>
          )}
          <button type="button" onClick={last ? onFinish : () => setIndex(index + 1)}>
            {last ? "Get started" : "Next"}
          </button>
        </div>
        <p className="onboarding-note">You can replay this tutorial any time from Settings.</p>
      </div>
    </main>
  );
}
