import type { IAutoMovieMotionError } from "@automovie/interface";

import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";

/** Record one located finding per occurrence and witness. */
export function recordHumanMotionFinding(
  state: Pick<IHumanPerformanceState, "diagnostics">,
  finding: IAutoMovieMotionError,
): void {
  const { diagnostics } = state;
  const at = finding.location;
  if (diagnostics === undefined || diagnostics.some((earlier) =>
    earlier.performer === finding.performer && earlier.act === finding.act &&
    earlier.instance === finding.instance && earlier.path === finding.path &&
    earlier.kind === finding.kind && earlier.reason === finding.reason &&
    earlier.severity === finding.severity && Object.is(earlier.value, finding.value) &&
    earlier.location?.filmTime === at?.filmTime &&
    earlier.location?.point?.x === at?.point?.x &&
    earlier.location?.point?.y === at?.point?.y &&
    earlier.location?.point?.z === at?.point?.z
  )) return;
  diagnostics.push(finding);
}
