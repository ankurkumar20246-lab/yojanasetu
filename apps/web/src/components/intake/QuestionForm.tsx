import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import {
  ENUM_OPTIONS,
  INPUT_KIND,
  NUMBER_RULES,
  coerceFieldValue,
  type Profile,
  type ProfileField,
  type ProfileValue,
} from "../../lib/profileFields";

/** Suggested state choices; `UP` is highlighted first because the starter schemes cover it. */
const STATE_OPTIONS = ["UP", "BR", "MP", "MH", "RJ", "GJ", "WB", "KA", "TN", "DL"] as const;

const PLACEHOLDER_KEYS: Partial<Record<ProfileField, string>> = {
  age: "intake.agePlaceholder",
  annual_income_inr: "intake.incomePlaceholder",
  land_holding_hectares: "intake.landPlaceholder",
  family_size: "intake.familyPlaceholder",
  district: "intake.districtPlaceholder",
};

interface RadioOption {
  readonly value: string;
  readonly label: string;
  readonly meta?: string;
  readonly badge?: string;
}

interface RadioGroupProps {
  readonly name: string;
  readonly labelledBy: string;
  readonly options: readonly RadioOption[];
  readonly selectedValue: string;
  readonly onChoose: (value: string) => void;
}

/**
 * Native radios styled as large cards. Choosing an option auto-advances the
 * flow; clicking the already-checked radio re-advances so revisiting an
 * answered question never traps the user.
 */
function RadioGroup({ name, labelledBy, options, selectedValue, onChoose }: RadioGroupProps) {
  return (
    <div className="option-list" role="radiogroup" aria-labelledby={labelledBy}>
      {options.map((option) => {
        const checked = option.value === selectedValue;
        return (
          <label
            key={option.value}
            className={`option-label${checked ? " option-label-selected" : ""}`}
          >
            <input
              type="radio"
              className="option-input"
              name={name}
              value={option.value}
              checked={checked}
              onChange={() => onChoose(option.value)}
              onClick={() => {
                if (checked) onChoose(option.value);
              }}
            />
            <span className="option-text">{option.label}</span>
            {option.meta ? (
              <span className="option-meta" aria-hidden="true">
                {option.meta}
              </span>
            ) : null}
            {option.badge ? (
              <span className="tag tag-accent option-badge" aria-hidden="true">
                {option.badge}
              </span>
            ) : null}
          </label>
        );
      })}
    </div>
  );
}

interface QuestionFormProps {
  readonly field: ProfileField;
  readonly profile: Profile;
  readonly onAnswer: (value: ProfileValue) => void;
}

/**
 * One intake question. Enum and boolean answers auto-advance; numeric, text,
 * and state answers confirm with Continue. The component is keyed by field by
 * its parent, so local input state resets whenever the question changes.
 */
export function QuestionForm({ field, profile, onAnswer }: QuestionFormProps) {
  const { t } = useTranslation();
  const headingId = useId();
  const errorId = useId();
  const inputId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);

  const rawStored = profile[field];
  const storedString = rawStored === undefined ? "" : String(rawStored);

  const [text, setText] = useState<string>(() =>
    typeof rawStored === "number" || typeof rawStored === "string" ? String(rawStored) : "",
  );
  const [error, setError] = useState<string | null>(null);

  const storedState = typeof profile.state === "string" ? profile.state : "";
  const storedStateIsSuggested = (STATE_OPTIONS as readonly string[]).includes(storedState);
  const [selectedState, setSelectedState] = useState<string>(
    field === "state" && storedStateIsSuggested ? storedState : "UP",
  );
  const [codeInput, setCodeInput] = useState<string>(
    field === "state" && storedState !== "" && !storedStateIsSuggested ? storedState : "",
  );

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const kind = INPUT_KIND[field];
  const question = t(`fields.${field}.question`);
  const errorElement = error ? (
    <p id={errorId} role="alert" className="form-error">
      {error}
    </p>
  ) : null;

  function handleNumberSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const coerced = coerceFieldValue(field, text);
    if (coerced === null) {
      const rules = NUMBER_RULES[field];
      if (rules?.max !== undefined) {
        setError(t("intake.invalidNumber", { min: rules.min, max: rules.max }));
      } else if (rules) {
        setError(t("intake.invalidNumberMin", { min: rules.min }));
      } else {
        setError(t("intake.requiredError"));
      }
      return;
    }
    onAnswer(coerced);
  }

  function handleTextSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const coerced = coerceFieldValue(field, text);
    if (coerced === null) {
      setError(t("intake.requiredError"));
      return;
    }
    if (typeof coerced === "string") onAnswer(coerced);
  }

  function handleStateSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const typedCode = codeInput.trim();
    if (typedCode !== "") {
      const coerced = coerceFieldValue("state", typedCode);
      if (coerced === null) {
        setError(t("intake.stateInvalid"));
        return;
      }
      if (typeof coerced === "string") onAnswer(coerced);
      return;
    }
    onAnswer(selectedState);
  }

  function renderAnswer() {
    if (field === "state") {
      const stateOptions: RadioOption[] = STATE_OPTIONS.map((code) => ({
        value: code,
        label: t(`stateValues.${code}`, { defaultValue: code }),
        meta: code,
        badge: code === "UP" ? t("intake.suggested") : undefined,
      }));
      return (
        <>
          <p className="muted section-help">{t("intake.stateHelp")}</p>
          <form className="answer-form" onSubmit={handleStateSubmit} noValidate>
            <RadioGroup
              name="state"
              labelledBy={headingId}
              options={stateOptions}
              selectedValue={selectedState}
              onChoose={(value) => {
                setSelectedState(value);
                setCodeInput("");
                setError(null);
              }}
            />
            <div className="form-field">
              <label htmlFor={inputId} className="field-label">
                {t("intake.stateCodeLabel")}
              </label>
              <input
                id={inputId}
                className="field-input state-code-input"
                type="text"
                name="state_code"
                value={codeInput}
                maxLength={2}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                placeholder={t("intake.stateCodePlaceholder")}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? errorId : undefined}
                onChange={(event) => {
                  setCodeInput(event.target.value);
                  if (error) setError(null);
                }}
              />
            </div>
            {errorElement}
            <div className="form-actions">
              <button type="submit" className="btn btn-primary btn-large">
                {t("intake.next")}
              </button>
            </div>
          </form>
        </>
      );
    }

    if (kind === "boolean") {
      const options: RadioOption[] = [
        { value: "true", label: t("common.yes") },
        { value: "false", label: t("common.no") },
      ];
      return (
        <RadioGroup
          name={field}
          labelledBy={headingId}
          options={options}
          selectedValue={typeof rawStored === "boolean" ? String(rawStored) : ""}
          onChoose={(value) => onAnswer(value === "true")}
        />
      );
    }

    if (kind === "enum") {
      const options: RadioOption[] = (ENUM_OPTIONS[field] ?? []).map((value) => ({
        value,
        label: t(`optionValues.${value}`, { defaultValue: value }),
      }));
      return (
        <RadioGroup
          name={field}
          labelledBy={headingId}
          options={options}
          selectedValue={storedString}
          onChoose={(value) => onAnswer(value)}
        />
      );
    }

    const placeholderKey = PLACEHOLDER_KEYS[field];
    const placeholder = placeholderKey ? t(placeholderKey) : undefined;

    if (kind === "integer" || kind === "number") {
      const rules = NUMBER_RULES[field];
      return (
        <form className="answer-form" onSubmit={handleNumberSubmit} noValidate>
          <input
            id={inputId}
            className="field-input"
            type="number"
            name={field}
            inputMode={rules?.integer ? "numeric" : "decimal"}
            min={rules?.min}
            max={rules?.max}
            step={rules?.step ?? "1"}
            value={text}
            placeholder={placeholder}
            autoComplete="off"
            aria-labelledby={headingId}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            onChange={(event) => {
              setText(event.target.value);
              if (error) setError(null);
            }}
          />
          {errorElement}
          <div className="form-actions">
            <button type="submit" className="btn btn-primary btn-large">
              {t("intake.next")}
            </button>
          </div>
        </form>
      );
    }

    return (
      <form className="answer-form" onSubmit={handleTextSubmit} noValidate>
        <input
          id={inputId}
          className="field-input"
          type="text"
          name={field}
          value={text}
          maxLength={100}
          placeholder={placeholder}
          autoComplete="off"
          aria-labelledby={headingId}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          onChange={(event) => {
            setText(event.target.value);
            if (error) setError(null);
          }}
        />
        {errorElement}
        <div className="form-actions">
          <button type="submit" className="btn btn-primary btn-large">
            {t("intake.next")}
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="question-block">
      <h2 id={headingId} ref={headingRef} tabIndex={-1} className="question-title">
        {question}
      </h2>
      {renderAnswer()}
    </div>
  );
}
