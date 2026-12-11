import type {
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { IDENTITY } from "../reference-frames/IDENTITY";
import { requireHumanValidation } from "../human-refusal-diagnostics/requireHumanValidation";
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
): (t: number) => IAutoMovieRigidTransform[] {
  const { prop } = state;
  const still: boolean = prop.point === undefined && prop.poseAt === undefined;
  const sites: readonly ISite[] = ids.map((id: string): ISite => {
    const { rest, articulated } = prepareHumanObjectAffordance(prop, id);
    const translation: IAutoMovieVector3 | undefined =
      rest?.frame.translation ?? prop.points[id]?.point;
    if (still && articulated === undefined && translation !== undefined)
      return { translation, turn: rest?.frame.rotation ?? IDENTITY };
    const read: ReturnType<typeof prepareHumanPropSite> = prepareHumanPropSite(state, frame, id);
    return { read: (t: number): IAutoMovieRigidTransform => requireHumanValidation(read(t)) };
  });
  const fixed: boolean = sites.some(
    (site: ISite): boolean => site.read === undefined,
  );
  return (t: number): IAutoMovieRigidTransform[] => {
    const world: IAutoMovieRigidTransform | undefined = fixed
      ? frame(t)
      : undefined;
    return sites.map((site: ISite): IAutoMovieRigidTransform =>
      site.read === undefined
        ? composeHumanPropSite(world!, site.translation, site.turn)
        : site.read(t),
    );
  };
}
