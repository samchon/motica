import type { IAutoMovieInspectionDiagnostics } from "@automovie/interface";

import { HUMAN_VERDICT_UNITS } from "./HUMAN_VERDICT_UNITS";
import type { IHumanVerdictGroup } from "./IHumanVerdictGroup";
import { humanVerdictFindingPlace } from "./humanVerdictFindingPlace";
import { humanVerdictReading } from "./humanVerdictReading";

/**
 * One collapsed bound as a finding of the shared type.
 */
export function humanVerdictFinding(group: IHumanVerdictGroup): IAutoMovieInspectionDiagnostics.IFinding {
  const { worst } = group;
  const timing: boolean = worst.check === "timing";
  const unit: string = HUMAN_VERDICT_UNITS[worst.check]!;
  const rank: number = timing ? group.faults.length : worst.value;
  return {
    check: `human-${worst.check}`,
    key: worst.subject,
    code: `${worst.check}-${timing ? "faulty" : "exceeded"}`,
    paths: group.paths,
    category: "error",
    confidence: "confirmed",
    message: timing
      ? `${worst.subject} timing: ${group.faults.join("; ")}`
      : `${worst.subject}${humanVerdictFindingPlace(worst)} ${worst.check} ${humanVerdictReading(worst.value, unit)} over ${humanVerdictReading(worst.limit, unit)} at ${worst.time.toFixed(3)} s (${worst.where})`,
    witness: {
      // A non-finite angle reads infinitely out of range; a rank is finite.
      rank: rank === Infinity ? Number.MAX_VALUE : rank,
      ...(timing ? {} : { time: { filmTime: worst.time } }),
      measurements: timing
        ? [{ name: "faults", value: rank, unit }]
        : [
            {
              name: worst.check,
              value: worst.value === Infinity ? "Infinity" : worst.value,
              limit: worst.limit,
              unit,
            },
            { name: "seconds", value: worst.time, unit: "s" },
          ],
    },
  };
}
