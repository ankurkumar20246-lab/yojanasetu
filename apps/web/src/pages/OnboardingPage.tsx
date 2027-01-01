import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, ChevronDown, ChevronUp, Headphones, ShieldCheck } from "lucide-react";
import { StepIndicator } from "../components/StepIndicator";
import { coreLanguages, otherLanguages } from "../lib/languages";
import { countAnsweredFields } from "../lib/profileFields";
import { useApp } from "../state/AppContext";

export function OnboardingPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const app = useApp();
  const [showAllLanguages, setShowAllLanguages] = useState(false);
  const answeredCount = countAnsweredFields(app.profile);

  function handleStart() {
    app.acceptConsent();
    navigate("/intake");
  }

  return (
    <div className="page onboarding-page">
      <StepIndicator current={1} />
      <div className="page-intro">
        <h1 className="page-title">
          {t(app.lowLiteracyMode ? "onboarding.titleShort" : "onboarding.title")}
        </h1>
        <p className="lede">
          {t(app.lowLiteracyMode ? "onboarding.subtitleShort" : "onboarding.subtitle")}
        </p>
      </div>

      <section className="card section-card" aria-labelledby="language-heading">
        <h2 id="language-heading" className="section-title">
          {t("onboarding.languageHeading")}
        </h2>
        <p className="muted section-help">{t("onboarding.languageHelp")}</p>

        <div
          className="language-grid language-grid-core"
          role="group"
          aria-label={t("onboarding.languageHeading")}
        >
          {coreLanguages.map((entry) => (
            <button
              key={entry.code}
              type="button"
              lang={entry.code}
              data-language={entry.code}
              className="language-card"
              aria-pressed={app.language === entry.code}
              onClick={() => app.setLanguage(entry.code)}
            >
              <span className="language-native">{entry.native_name}</span>
              <span className="language-english">{entry.english_name}</span>
              <span className="tag tag-accent language-badge">{t("onboarding.coreBadge")}</span>
            </button>
          ))}
        </div>

        {showAllLanguages ? (
          <div
            id="all-languages-region"
            className="language-grid language-grid-all"
            role="group"
            aria-label={t("onboarding.allLanguages")}
          >
            {otherLanguages.map((entry) => (
              <button
                key={entry.code}
                type="button"
                lang={entry.code}
                dir={entry.rtl ? "rtl" : undefined}
                data-language={entry.code}
                className="language-option"
                aria-pressed={app.language === entry.code}
                onClick={() => app.setLanguage(entry.code)}
              >
                <span className="language-native">{entry.native_name}</span>
                <span className="language-english">{entry.english_name}</span>
              </button>
            ))}
          </div>
        ) : null}

        <button
          type="button"
          className="btn btn-ghost expand-btn"
          aria-expanded={showAllLanguages}
          aria-controls={showAllLanguages ? "all-languages-region" : undefined}
          onClick={() => setShowAllLanguages((previous) => !previous)}
        >
          <span>
            {showAllLanguages
              ? t("onboarding.showFewerLanguages")
              : t("onboarding.allLanguages")}
          </span>
          {showAllLanguages ? (
            <ChevronUp size={18} aria-hidden="true" className="decorative" />
          ) : (
            <ChevronDown size={18} aria-hidden="true" className="decorative" />
          )}
        </button>
      </section>

      <section className="card section-card privacy-card" aria-labelledby="privacy-heading">
        <h2 id="privacy-heading" className="section-title">
          <ShieldCheck size={22} aria-hidden="true" className="inline-icon decorative" />
          <span>{t("onboarding.privacyHeading")}</span>
        </h2>
        <ul className="check-list">
          <li>{t("onboarding.privacyNoLogin")}</li>
          <li>{t("onboarding.privacyNoIds")}</li>
          <li>{t("onboarding.privacyOnDevice")}</li>
          <li>{t("onboarding.privacyFree")}</li>
        </ul>
        <p className="consent-line">{t("onboarding.consentLine")}</p>
        <div className="cta-row">
          <button type="button" className="btn btn-primary btn-large" onClick={handleStart}>
            <span>{t("onboarding.cta")}</span>
            <ArrowRight size={20} aria-hidden="true" className="decorative" />
          </button>
          <Link
            to="/voice"
            className="btn btn-large"
            onClick={() => app.acceptConsent()}
          >
            <Headphones size={20} strokeWidth={1.5} aria-hidden="true" className="decorative" />
            <span>{t("onboarding.startByVoice")}</span>
          </Link>
          {answeredCount > 0 ? (
            <Link to="/results" className="btn btn-large">
              {t("onboarding.continueExisting")}
            </Link>
          ) : null}
        </div>
        <p className="muted cta-hint">{t("onboarding.startByVoiceHint")}</p>
      </section>

      <section className="section-block" aria-labelledby="options-heading">
        <h2 id="options-heading" className="section-title">
          {t("onboarding.optionsHeading")}
        </h2>
        <div className="toggle-grid">
          <button
            type="button"
            className="card toggle-card"
            aria-pressed={app.lowLiteracyMode}
            onClick={() => app.setLowLiteracyMode(!app.lowLiteracyMode)}
          >
            <span className="toggle-card-title">{t("onboarding.easyReadTitle")}</span>
            <span className="toggle-card-desc">{t("onboarding.easyReadDescription")}</span>
            <span className="toggle-card-state">
              {app.lowLiteracyMode ? t("common.on") : t("common.off")}
            </span>
          </button>
          <button
            type="button"
            className="card toggle-card"
            aria-pressed={app.lowBandwidthMode}
            onClick={() => app.setLowBandwidthMode(!app.lowBandwidthMode)}
          >
            <span className="toggle-card-title">{t("onboarding.lowDataTitle")}</span>
            <span className="toggle-card-desc">{t("onboarding.lowDataDescription")}</span>
            <span className="toggle-card-state">
              {app.lowBandwidthMode ? t("common.on") : t("common.off")}
            </span>
          </button>
          <button
            type="button"
            className="card toggle-card"
            aria-pressed={app.assistedMode}
            onClick={() => app.setAssistedMode(!app.assistedMode)}
          >
            <span className="toggle-card-title">{t("assisted.modeLabel")}</span>
            <span className="toggle-card-desc">{t("assisted.modeDescription")}</span>
            <span className="toggle-card-state">
              {app.assistedMode ? t("common.on") : t("common.off")}
            </span>
          </button>
        </div>
      </section>

      <section className="section-block" aria-labelledby="how-heading">
        <h2 id="how-heading" className="section-title">
          {t("onboarding.howHeading")}
        </h2>
        <ol className="how-list">
          <li>{t("onboarding.howStep1")}</li>
          <li>{t("onboarding.howStep2")}</li>
          <li>{t("onboarding.howStep3")}</li>
        </ol>
      </section>
    </div>
  );
}
