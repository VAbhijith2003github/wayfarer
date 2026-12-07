import React, { useEffect, useRef, useState } from "react";

const steps = [
  { eyebrow: "Welcome to Wayfarer", title: "Your day, in one place.", body: "Overview brings today's tasks, focus timer, habits, and timeline together. Use the left menu to open each section in detail.", detail: "Your workspace saves on this device as you work. An account is optional; sign in later if you want to sync it to another device.", icon: "brand" },
  { eyebrow: "Tasks and planning", title: "Give each task its place.", body: "Select New Task to capture something to do. In Tasks, you can commit it to a day, then set a time if it belongs on the planner timeline.", detail: "A task can have a reminder as well as a scheduled time. You can change either later in Task Details.", icon: "▤" },
  { eyebrow: "Focus timer", title: "Focus on one task at a time.", body: "Choose a task on Overview and start the focus timer. Pause when needed; after a session, you can start a break.", detail: "Completed focus time appears in the task's history and in Reports, so you can see where your time went.", icon: "◷" },
  { eyebrow: "Reflect and keep going", title: "See how your days add up.", body: "Check off daily habits in Habit Tracker, write about your day in Journal, and use Reports to review your progress.", detail: "Journal changes are saved when you press Save Journal. You can return to Overview whenever you want to plan the next step.", icon: "✓" },
];

export function OnboardingFlow({ onComplete }) {
  const [step, setStep] = useState(0);
  const dialog = useRef(null);
  useEffect(() => {
    const node = dialog.current;
    const siblings = [...node.parentElement.children].filter(child => child !== node);
    const previous = siblings.map(child => child.inert);
    siblings.forEach(child => { child.inert = true; });
    node.querySelector('.onboarding-actions .primary')?.focus();
    const keepFocus = event => {
      if (event.key === 'Escape') event.preventDefault();
      if (event.key !== 'Tab') return;
      const buttons = [...node.querySelectorAll('button')];
      const first = buttons[0], last = buttons.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    node.addEventListener('keydown', keepFocus);
    return () => { node.removeEventListener('keydown', keepFocus); siblings.forEach((child, index) => { child.inert = previous[index]; }); };
  }, []);
  const current = steps[step];
  return (
    <div ref={dialog} className="onboarding-overlay" role="dialog" aria-modal="true" aria-labelledby="onboarding-title"><section className="onboarding-dialog">
      <div className="onboarding-layout">
        <div className="onboarding-art" aria-hidden="true">
          <span className="onboarding-brand"><img src="../assets/icons/wayfarer-mark.svg" alt="" /><span>Wayfarer</span></span>
          <span className="onboarding-orbit"><span>{step === 0 ? <img src="../assets/icons/wayfarer-mark.svg" alt="" /> : current.icon}</span></span>
          <p>Make room for what matters.</p>
        </div>
        <div className="onboarding-content">
          <div className="onboarding-top"><span>GETTING STARTED</span><button type="button" className="onboarding-skip" onClick={onComplete}>Skip tour</button></div>
          <div className="onboarding-progress-label"><span>Step {step + 1} of {steps.length}</span><span>{Math.round((step + 1) / steps.length * 100)}%</span></div>
          <div className="onboarding-progress" role="progressbar" aria-label="Onboarding progress" aria-valuemin="0" aria-valuemax={steps.length} aria-valuenow={step + 1}><span style={{ width: `${(step + 1) / steps.length * 100}%` }} /></div>
          <div className="onboarding-copy" key={step}>
            <span className="onboarding-eyebrow">{current.eyebrow}</span>
            <h1 id="onboarding-title">{current.title}</h1>
            <p>{current.body}</p>
            <div className="onboarding-note">{__WAYFARER_LOCAL_ONLY__ && step === 0 ? "Your workspace is saved on this device. Use Settings to export a backup and keep a copy somewhere safe." : current.detail}</div>
          </div>
          <div className="onboarding-actions">
            {step > 0 ? <button type="button" onClick={() => setStep(step - 1)}>Back</button> : <span />}
            <button type="button" className="primary" onClick={() => step === steps.length - 1 ? onComplete() : setStep(step + 1)}>{step === steps.length - 1 ? "Open my workspace" : "Continue"}<span aria-hidden="true"> →</span></button>
          </div>
        </div>
      </div>
    </section></div>
  );
}
