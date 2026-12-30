/** Pure status diff helpers for the non-mutating What-If Simulator. */

import type { EvaluationStatus, EvaluationSummary } from "@yojanasetu/rules-engine";

export interface WhatIfChange {
  readonly schemeId: string;
  readonly from: EvaluationStatus;
  readonly to: EvaluationStatus;
}

export interface WhatIfDelta {
  readonly improved: readonly WhatIfChange[];
  readonly worsened: readonly WhatIfChange[];
  readonly netBenefitChange: number;
  readonly hasChanges: boolean;
}

const STATUS_RANK: Readonly<Record<EvaluationStatus, number>> = {
  NOT_ELIGIBLE: 0,
  NEED_MORE_INFO: 1,
  LIKELY: 2,
  ELIGIBLE: 3,
};

function isActiveStatus(status: EvaluationStatus): boolean {
  return status === "ELIGIBLE" || status === "LIKELY";
}

export function computeWhatIfDelta(
  baseline: EvaluationSummary,
  draft: EvaluationSummary,
): WhatIfDelta {
  const baseById = new Map(baseline.results.map((result) => [result.scheme_id, result]));
  const draftById = new Map(draft.results.map((result) => [result.scheme_id, result]));
  const ids = Array.from(new Set([...baseById.keys(), ...draftById.keys()])).sort();

  const improved: WhatIfChange[] = [];
  const worsened: WhatIfChange[] = [];
  for (const schemeId of ids) {
    const before = baseById.get(schemeId);
    const after = draftById.get(schemeId);
    if (!before || !after || before.status === after.status) continue;
    const beforeRank = STATUS_RANK[before.status];
    const afterRank = STATUS_RANK[after.status];
    const change: WhatIfChange = {
      schemeId,
      from: before.status,
      to: after.status,
    };
    if (afterRank > beforeRank && isActiveStatus(after.status)) {
      improved.push(change);
    } else if (afterRank < beforeRank && isActiveStatus(before.status)) {
      worsened.push(change);
    }
  }

  const netBenefitChange =
    draft.total_estimated_annual_benefit_inr - baseline.total_estimated_annual_benefit_inr;
  return {
    improved,
    worsened,
    netBenefitChange,
    hasChanges: improved.length > 0 || worsened.length > 0 || netBenefitChange !== 0,
  };
}
