import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanPerformancePropSnapshot } from "../material-contact/site/IHumanPerformancePropSnapshot";
import { prepareHumanPerformancePropSnapshot } from "../performance-state/prepareHumanPerformancePropSnapshot";
import { locateHumanObjectFinding } from "./locateHumanObjectFinding";
import { IDENTITY } from "../reference-frames/IDENTITY";
import { composeHumanPropSite } from "./composeHumanPropSite";
import type { ISite } from "./prepare-human-prop-sites/ISite";
import { prepareHumanObjectAffordance } from "./prepareHumanObjectAffordance";
import { prepareHumanPropSite } from "./prepareHumanPropSite";

/**
 * Several prop sites' world frames read together.
 *
 * A site the prop holds still on itself (no moving point, external pose or
 * articulation) composes its fixed local transform on the prop frame, read
 * once per call. MuJoCo's `mj_kinematics` (engine_core_smooth.c) composes
 * every body's frame in one pass over its tree, and Drake's `RigidTransform`
 * composes fixed frames. Any other site reads through its own site reader.
 * Element `i` equals the admitted frame from `prepareHumanPropSite` for the
 * same id and time. Both compose through {@link composeHumanPropSite}.
 *
 * @param state The prop's performance state.
 * @param frame The prop's displayed frame reader.
 * @param ids The sites' point or affordance names, in the order of the read.
 * @returns The sites' world frames at a film second, one per id.
 */
export function prepareHumanPropSites(
  state: IAutoMovieMotionHumanPerformanceState.IPropState,
  frame: IAutoMovieMotionHumanPropReader["frame"],
  ids: readonly string[],
): ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSites"]>> {
  const { prop }: IAutoMovieMotionHumanPerformanceState.IPropState = state;
  const still: boolean = prop.point === undefined && prop.poseAt === undefined;
  const sites: readonly ISite[] = ids.map((id: string): ISite => {
    const { rest, articulated }: ReturnType<typeof prepareHumanObjectAffordance> = prepareHumanObjectAffordance(prop, id);
    const translation: IAutoMovieVector3 | undefined =
      rest?.frame.translation ?? prop.points[id]?.point;
    if (still && articulated === undefined && translation !== undefined)
      return { translation, turn: rest?.frame.rotation ?? IDENTITY };
    return { id, read: prepareHumanPropSite(state, frame, id) };
  });
  const snapshot: ReturnType<typeof prepareHumanPerformancePropSnapshot> | undefined =
    sites.some((site: ISite): boolean => site.read !== undefined)
      ? prepareHumanPerformancePropSnapshot(prop, frame, (t: number): ReturnType<typeof state.travel> => state.travel(t))
      : undefined;
  return (t: number): ReturnType<ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSites"]>>> => {
    const sample: IHumanPerformancePropSnapshot | undefined = snapshot?.(t);
    const world: IAutoMovieRigidTransform | undefined = sample?.frame ?? (sites.length > 0 ? frame(t) : undefined);
    const frames: IAutoMovieRigidTransform[] = [];
    const errors: IAutoMovieMotionError[] = [];
    const warnings: IAutoMovieMotionError[] = [];
    for (const finding of sample?.diagnostics ?? [])
      (finding.severity === "warning" ? warnings : errors).push(locateHumanObjectFinding(finding, t, world!.position));
    const material: IHumanPerformancePropSnapshot | undefined =
      sample?.diagnostics === undefined ? sample : { ...sample, diagnostics: [] };
    for (const site of sites) {
      if (site.read === undefined) {
        frames.push(composeHumanPropSite(world!, site.translation, site.turn));
        continue;
      }
      const named: IAutoMovieAffordance | undefined = material?.posed.affordances?.find(
        (entry: IAutoMovieAffordance): boolean => entry.id === site.id,
      );
      const sampled: ReturnType<typeof site.read> = site.read(t, material, named);
      warnings.push(...(sampled.warnings ?? []));
      if (!sampled.success) errors.push(...sampled.errors);
      if (sampled.value !== null) frames.push(sampled.value);
    }
    if (errors.length > 0) return {
      success: false,
      value: frames.length === sites.length ? frames : null,
      errors,
      ...(warnings.length === 0 ? {} : { warnings }),
    };
    return { success: true, value: frames, ...(warnings.length === 0 ? {} : { warnings }) };
  };
}
