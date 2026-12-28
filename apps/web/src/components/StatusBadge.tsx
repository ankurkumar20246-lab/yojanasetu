import type { EvaluationStatus } from "@yojanasetu/rules-engine";
import { useTranslation } from "react-i18next";
import { statusTone } from "../lib/evaluation";

export function StatusBadge({ status }: { readonly status: EvaluationStatus }) {
  const { t } = useTranslation();
  return <span className={`tag tag-${statusTone(status)}`}>{t(`results.status.${status}`)}</span>;
}
