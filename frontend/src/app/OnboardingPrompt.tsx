import { useEffect, useRef } from "react";

/** Asks a first-time user whether to take the tutorial. Either answer is remembered. */
export function OnboardingPrompt({
  onStart,
  onDismiss,
}: {
  onStart: () => void;
  onDismiss: () => void;
}) {
  const startRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    startRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onDismiss();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onDismiss]);

  return (
    <div className="onboarding-prompt-backdrop">
      <section
        className="onboarding-prompt"
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-prompt-title"
        aria-describedby="onboarding-prompt-description"
      >
        <h2 id="onboarding-prompt-title">New to Sourcecado?</h2>
        <p id="onboarding-prompt-description">
          Take a quick tour of how Sourcecado works. You can start it again later from Settings.
        </p>
        <div className="onboarding-prompt-actions">
          <button type="button" className="is-secondary" onClick={onDismiss}>
            Not now
          </button>
          <button ref={startRef} type="button" onClick={onStart}>
            Take the tour
          </button>
        </div>
      </section>
    </div>
  );
}
