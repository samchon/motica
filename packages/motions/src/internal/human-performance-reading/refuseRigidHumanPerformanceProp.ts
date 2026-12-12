import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Report the available soft props for one that declares none.
 */
function refuseRigid(
  state: IHumanPerformanceState,
  subject: string,
): ReturnType<typeof refuseHumanMotion> {
  return refuseHumanMotion({
    kind: "affordance",
    axis: "prop",
    value: subject,
    feasible: {
      kind: "alternatives",
      values: state.props
        .filter(({ prop }): boolean => prop.soft !== undefined)
        .map(({ prop }): string => prop.subject),
    },
    reason: `the prop ${subject} has no soft domain`,
    fix: "read a prop that declares `soft`",
  });
}

export { refuseRigid as refuseRigidHumanPerformanceProp };
