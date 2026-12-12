import type {
  IAutoMovieBuiltEnvironmentPlacementOverlap,
  IAutoMovieBuiltPlacementOverlapResult,
  IAutoMovieConstraintError,
  IAutoMovieResult,
  IAutoMovieSubjectBox,
} from "@automovie/interface";

import { AutoMovieEngineProp } from "../../film/AutoMovieEngineProp";
import { environmentElementPartBounds } from "./environmentElementPartBounds";
import { resolvePlacementBody } from "./resolvePlacementBody";

export function environmentPlacementOverlap(
  props: IAutoMovieBuiltEnvironmentPlacementOverlap.IProps,
): IAutoMovieResult<IAutoMovieBuiltPlacementOverlapResult, IAutoMovieConstraintError> {
  function parts(elementId: string): IAutoMovieSubjectBox[] | null {
    return environmentElementPartBounds(props.environment, elementId);
  }
  const leftResult = resolvePlacementBody({
    environment: props.environment,
    target: props.left,
    parts,
  });
  const rightResult = resolvePlacementBody({
    environment: props.environment,
    target: props.right,
    parts,
  });
  const left = leftResult.value;
  const right = rightResult.value;
  const unresolved: ("left" | "right")[] = [];
  if (left === null) unresolved.push("left");
  if (right === null) unresolved.push("right");
  const value: IAutoMovieBuiltPlacementOverlapResult = {
    status:
      left === null || right === null
        ? "unresolved"
        : left.solids.some((leftPart: IAutoMovieSubjectBox): boolean =>
              right.solids.some((rightPart: IAutoMovieSubjectBox): boolean =>
                AutoMovieEngineProp.propBoundsOverlap(leftPart, rightPart),
              ),
            )
          ? "overlapping"
          : "separate",
    unresolved,
    leftBasis: left?.bounds.basis ?? null,
    rightBasis: right?.bounds.basis ?? null,
  };
  const warnings = [...(leftResult.warnings ?? []), ...(rightResult.warnings ?? [])];
  const findings = warnings.length > 0 ? { warnings } : {};
  return leftResult.success && rightResult.success
    ? { success: true, value, ...findings }
    : {
        success: false,
        value,
        ...findings,
        errors: [
          ...(leftResult.success ? [] : leftResult.errors),
          ...(rightResult.success ? [] : rightResult.errors),
        ],
      };
}
