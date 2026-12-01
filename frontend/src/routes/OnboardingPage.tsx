import { ONBOARDING_STEPS } from "../onboarding";

/** The tutorial's opening screen. "Start the tour" hands over to the owl's guided tour. */
export function OnboardingPage({ onStartTour, onSkip }: { onStartTour: () => void; onSkip: () => void }) {
  const step = ONBOARDING_STEPS[0];
  return (
    <main className="route-page welcome-page onboarding-page" aria-labelledby="onboarding-title">
      <div className="welcome-copy">
        <p className="eyebrow">{step.eyebrow}</p>
        <h1 id="onboarding-title">{step.title}</h1>
        {step.body.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
        <div className="welcome-actions">
          <button type="button" onClick={onStartTour}>
            Start the tour
          </button>
          <button type="button" className="is-secondary" onClick={onSkip}>
            Skip for now
          </button>
        </div>
        <p className="onboarding-note">The tour takes about two minutes. You can replay it any time from Settings.</p>
      </div>
    </main>
  );
}
