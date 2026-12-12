import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanReach,
} from "@automovie/interface";

import { readHumanFrameProp } from "../reference-frames/readHumanFrameProp";

/**
 * A shared moving material site may carry an authored trajectory. Restrict
 * this to a rigid prop with its own motion and one site throughout. For posed
 * geometry the site must declare a material frame that the prop reader can
 * bind by name. A frozen goal or a released wrist left in the world cannot
 * share this live frame. Like MoveIt
 * `AttachedBody::computeTransform`, the live transform carries the local pose.
 */
export function movingReachSite(
  context: IAutoMovieMotionHumanActionContext,
  props: Pick<IAutoMovieMotionHumanReach.IArm<string>, "stages" | "phases" | "back">,
): IAutoMovieMotionFrameTargetSite | undefined {
  const last: IAutoMovieMotionHumanReach.IStage<string> | undefined =
    props.stages.at(-1);
  if (
    last?.type !== "goal" ||
    (props.back === undefined &&
      last.end !== undefined &&
      props.phases.time(last.end) < props.phases.end)
  )
    return undefined;
  let site: IAutoMovieMotionFrameTargetSite | undefined;
  for (const stage of props.stages) {
    if (stage.type !== "goal" || stage.goal.track === "frozen") return undefined;
    let target: IAutoMovieMotionFrameTarget = stage.goal.target;
    while (target.type === "offset") target = target.of;
    if (
      target.type !== "site" ||
      target.entity === undefined ||
      target.entity === context.subject ||
      (site !== undefined &&
        (site.entity !== target.entity || site.site !== target.site))
    )
      return undefined;
    site = target;
  }
  if (site?.entity === undefined) return undefined;
  const reader: IAutoMovieMotionHumanPropReader | undefined =
    readHumanFrameProp(context, site.entity);
  if (reader === undefined) return undefined;
  const { prop }: IAutoMovieMotionHumanPropReader = reader;
  if (prop.motion === undefined || prop.soft !== undefined ||
    prop.held !== undefined || prop.worn !== undefined || prop.mounted !== undefined)
    return undefined;
  if (prop.point === undefined && prop.poseAt === undefined) return site;
  const name: string = site.site;
  return reader.prepareSite !== undefined && prop.affordances?.some(({ id }) => id === name)
    ? site
    : undefined;
}
