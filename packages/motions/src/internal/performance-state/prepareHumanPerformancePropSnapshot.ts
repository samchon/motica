import type {
  IAutoMovieMotionHumanProp,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { IHumanPerformancePropSnapshot } from "../material-contact/site/IHumanPerformancePropSnapshot";

/**
 * Read displayed placement and material at one film second. The external
 * pose and driven fallback share the same articulation state.
 */
export function prepareHumanPerformancePropSnapshot(
  prop: IAutoMovieMotionHumanProp,
  frame: (t: number) => IAutoMovieRigidTransform,
  travelAt: (t: number) => Readonly<Record<string, number>> | undefined,
): (t: number) => IHumanPerformancePropSnapshot {
  const rest: IAutoMovieMotionHumanProp.IPosed = {
    affordances: prop.affordances ?? [],
    ...(prop.shapes === undefined ? {} : { shapes: prop.shapes }),
  };
  const needsTravel: boolean =
    prop.poseAt !== undefined || prop.articulate !== undefined;
  return (t: number): IHumanPerformancePropSnapshot => {
    const displayed: IAutoMovieRigidTransform = frame(t);
    const travel: Readonly<Record<string, number>> | undefined =
      needsTravel ? travelAt(t) : undefined;
    const external: IAutoMovieMotionHumanProp.IPosed | undefined =
      prop.poseAt?.(t, travel ?? {});
    const articulated =
      external === undefined && travel !== undefined ? prop.articulate?.(travel) : undefined;
    const posed = articulated !== undefined && "success" in articulated
      ? articulated.value
      : articulated;
    const diagnostics = articulated === undefined || !("success" in articulated)
      ? []
      : articulated.success
        ? (articulated.warnings ?? [])
        : [...articulated.errors, ...(articulated.warnings ?? [])];
    return {
      frame: displayed,
      posed: external ?? posed ?? { ...rest },
      ...(diagnostics.length === 0 ? {} : { diagnostics }),
      external: external !== undefined,
      traveled: needsTravel,
      travel,
    };
  };
}
