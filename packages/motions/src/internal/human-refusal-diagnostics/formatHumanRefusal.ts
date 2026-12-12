import type { IAutoMovieErrorFeasible } from "@automovie/interface";
import type { IHumanMotionAbortProps } from "./IHumanMotionAbortProps";
import { describeHumanRefusalFeasible } from "./describeHumanRefusalFeasible";

/** Include the place and feasible set only when they are known. */
export function formatHumanRefusal(
  props: IHumanMotionAbortProps,
): string {
  const place: string =
    (props.performer ?? "") === "" && (props.act ?? "") === ""
      ? ""
      : `${props.performer ?? ""}${props.performer && props.act ? "." : ""}${props.act ?? ""}${
          (props.instance ?? 0) === 0 ? "" : `#${props.instance}`
        } `;
  const feasible: IAutoMovieErrorFeasible | null =
    props.feasible ?? null;
  return `${place}${props.axis}: ${props.reason}${
    feasible === null ? "" : `; feasible: ${describeHumanRefusalFeasible(feasible)}`
  }; fix: ${props.fix}`;
}
