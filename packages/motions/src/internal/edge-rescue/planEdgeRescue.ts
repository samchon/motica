import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanEdgeRescue,
} from "@automovie/interface";

import type { IEdgeRescueScene } from "./IEdgeRescueScene";
import { edgeRescueFaller } from "./edgeRescueFaller";
import { edgeRescueRescuer } from "./edgeRescueRescuer";
import { prepareEdgeRescueScene } from "./prepareEdgeRescueScene";

/**
 * Plan one role of an edge rescue. Both roles prepare the same scene from the
 * ledge and both bodies, the partner's read from the performance, so the grip,
 * the timeline and the refusals agree whichever is planned first.
 *
 * @param context The performer's context.
 * @returns The role's plan or the scene's preparation findings.
 */
export function planEdgeRescue(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanEdgeRescue.IParams>,
): ReturnType<typeof edgeRescueRescuer> {
  const p: IAutoMovieMotionHumanEdgeRescue.IParams = context.params;
  const partner: IAutoMovieMotionHumanBody = context.performer(p.partner).body;
  const rescuer: IAutoMovieMotionHumanBody =
    p.role === "rescuer" ? context.body : partner;
  const faller: IAutoMovieMotionHumanBody =
    p.role === "faller" ? context.body : partner;
  const scene: ReturnType<typeof prepareEdgeRescueScene> =
    prepareEdgeRescueScene(context, p, rescuer, faller);
  if (!scene.success) return scene;
  const staged: IEdgeRescueScene = scene.value;
  const role: ReturnType<typeof edgeRescueRescuer> = p.role === "rescuer"
    ? edgeRescueRescuer(context, p, staged)
    : { success: true, value: edgeRescueFaller(context, p, staged) };
  return scene.warnings === undefined
    ? role
    : { ...role, warnings: [...scene.warnings, ...(role.warnings ?? [])] };
}
