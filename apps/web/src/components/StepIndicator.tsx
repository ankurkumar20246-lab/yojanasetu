import { useTranslation } from "react-i18next";

export type StepNumber = 1 | 2 | 3;

interface StepDefinition {
  readonly number: StepNumber;
  readonly labelKey: string;
}

const STEPS: readonly StepDefinition[] = [
  { number: 1, labelKey: "steps.language" },
  { number: 2, labelKey: "steps.household" },
  { number: 3, labelKey: "steps.schemes" },
];

interface StepIndicatorProps {
  readonly current: StepNumber;
}

/** Numbered government-style progress bar shared by the three application steps. */
export function StepIndicator({ current }: StepIndicatorProps) {
  const { t } = useTranslation();

  return (
    <nav className="step-progress no-print" aria-label={t("steps.label")}>
      <ol className="step-progress-list">
        {STEPS.map((step) => {
          const state =
            step.number < current ? "done" : step.number === current ? "current" : "upcoming";
          return (
            <li
              key={step.number}
              className={`step-progress-item step-progress-${state}`}
              aria-current={step.number === current ? "step" : undefined}
            >
              <span className="step-progress-number" aria-hidden="true">
                {step.number}
              </span>
              <span className="step-progress-label">
                <span className="sr-only">{`${step.number}. `}</span>
                {t(step.labelKey)}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
