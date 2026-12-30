import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { Users } from "lucide-react";
import { getActiveMember } from "../lib/family";
import { useApp } from "../state/AppContext";

/** Shows which household member is being evaluated and links to Family Mode. */
export function ActiveMemberPill() {
  const { t } = useTranslation();
  const app = useApp();
  if (app.familyMembers.length <= 1) return null;
  const member = getActiveMember(app.familyMembers, app.activeMemberId);
  const label = member.id === "self" ? t("optionValues.self") : member.label;
  return (
    <div className="active-member-pill" role="status" aria-live="polite">
      <Users size={18} strokeWidth={1.5} aria-hidden="true" className="decorative" />
      <span>{t("family.activeMemberPill", { label })}</span>
      <Link to="/family" className="btn btn-compact">
        {t("family.switchMember")}
      </Link>
    </div>
  );
}
