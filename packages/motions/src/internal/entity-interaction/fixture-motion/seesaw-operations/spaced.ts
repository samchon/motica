import type { IFixtureFinding } from "../../fixtureAdmission-operations/IFixtureFinding";
import type { IAutoMovieMotionFixture } from "@automovie/interface";

/**
 * A push-off that starts before the previous rock has landed.
 */
export function spaced<Link extends string>(
  props: IAutoMovieMotionFixture.ISeesawProps<Link>,
): (IFixtureFinding & { index: number; value: number }) | null {
  for (let k: number = 0; k < props.pushes.length; ++k) {
    const before: number = k === 0 ? props.settle : props.pushes[k - 1]!;
    const at: number = props.pushes[k]!;
    if (at >= before + props.rock) continue;
    return {
      index: k,
      axis: `pushes[${k}]`,
      value: at,
      feasible: {
        kind: "range",
        minimum: before + props.rock,
        maximum: null,
        unit: "s",
      },
      reason: `push-off ${k + 1} at ${at} s starts before the previous rock lands at ${before + props.rock} s`,
      fix: "space the push-offs at least one rock apart, the first one rock after the release",
    };
  }
  return null;
}
