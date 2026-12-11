import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieArchetypeError,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanPerformancePropSnapshot } from "../material-contact/site/IHumanPerformancePropSnapshot";
import { IDENTITY } from "../reference-frames/IDENTITY";
import { composeHumanPropSite } from "./composeHumanPropSite";
import {
  prepareHumanObjectAffordance,
} from "./prepareHumanObjectAffordance";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { locateHumanObjectFinding } from "./locateHumanObjectFinding";

/** One named site, with each sample sharing a single articulation state. */
export function prepareHumanPropSite(
  state: IAutoMovieMotionHumanPerformanceState.IPropState,
  frame: IAutoMovieMotionHumanPropReader["frame"],
  id: string,
  fallback?: (t: number) => IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, IAutoMovieRigidTransform | null>,
): (
  t: number,
  sampled?: IHumanPerformancePropSnapshot,
  named?: IAutoMovieAffordance,
) => IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, IAutoMovieRigidTransform | null> {
  const { prop }: IAutoMovieMotionHumanPerformanceState.IPropState = state;
  const { subject }: IAutoMovieMotionHumanProp = prop;
  const siteOf: ReturnType<typeof prepareHumanObjectAffordance> =
    prepareHumanObjectAffordance(prop, id);
  const stated: IAutoMovieVector3 | undefined = prop.points[id]?.point;
  const moves: ReturnType<NonNullable<typeof prop.point>> | undefined =
    prop.point?.(id);
  const readsTravel: boolean =
    moves !== undefined ||
    prop.poseAt !== undefined ||
    siteOf.articulated !== undefined;
  return (
    t: number,
    sampled?: IHumanPerformancePropSnapshot,
    named?: IAutoMovieAffordance,
  ): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, IAutoMovieRigidTransform | null> => {
    const world: IAutoMovieRigidTransform = sampled?.frame ?? frame(t);
    const travel: Readonly<Record<string, number>> | undefined =
      sampled?.traveled === true
        ? sampled.travel
        : readsTravel
          ? state.travel(t)
          : undefined;
    const written: Readonly<Record<string, number>> = travel ?? {};
    // A part the prop itself moves (a pedal on its crank, a stirrup on a
    // trotting horse) is where the prop places it, in the world, with the
    // articulations the performance has moved composed on it.
    const placed: IAutoMovieMotionHumanProp.IPlacedPoint | undefined =
      moves?.(t, written);
    const errors: IAutoMovieMotionError[] = [];
    const warnings: IAutoMovieMotionError[] = [];
    function report(finding: IAutoMovieArchetypeError): void {
      (finding.severity === "warning" ? warnings : errors).push(
        locateHumanObjectFinding(finding, t, world.position),
      );
    }
    for (const diagnostic of sampled?.diagnostics ?? []) report(diagnostic);
    function realized(value: IAutoMovieRigidTransform): ReturnType<NonNullable<typeof fallback>> {
      return errors.length > 0 ? { success: false, value, errors, warnings }
        : warnings.length > 0 ? { success: true, value, warnings } : { success: true, value };
    }
    if (placed !== undefined)
      return realized({
        position: placed.point,
        rotation: AutoMovieEngineQuaternion.normalize(placed.rotation ?? world.rotation),
      });
    const external: IAutoMovieMotionHumanProp.IPosed | undefined =
      sampled === undefined ? prop.poseAt?.(t, written) : undefined;
    const site: IAutoMovieAffordance | undefined =
      sampled !== undefined
        ? named
        : external?.affordances !== undefined
          ? siteOf.posed(external.affordances)
          : travel !== undefined && siteOf.articulated !== undefined
            ? siteOf.articulated(travel, report)
            : siteOf.rest;
    const translation: IAutoMovieVector3 | undefined =
      site?.frame.translation ??
      (external === undefined && sampled?.external !== true ? stated : undefined);
    if (translation === undefined) {
      const alternative: ReturnType<NonNullable<typeof fallback>> = fallback?.(t) ?? refuseHumanMotion({
        kind: "affordance",
        axis: "point",
        value: id,
        reason: `the prop ${subject} names no point ${id}`,
        fix: "name one of the prop's own points",
      }, t, world.position);
      if (errors.length === 0 && warnings.length === 0) return alternative;
      warnings.push(...(alternative.warnings ?? []));
      if (!alternative.success) errors.push(...alternative.errors);
      return errors.length === 0 ? { ...alternative, warnings }
        : { success: false, value: alternative.value, errors, warnings };
    }
    const value: IAutoMovieRigidTransform = composeHumanPropSite(
      world,
      translation,
      site?.frame.rotation ?? IDENTITY,
    );
    return realized(value);
  };
}
