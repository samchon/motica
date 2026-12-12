import { AutoMovieEnginePhysics } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanSegment,
  IAutoMoviePhysicalShape,
  IAutoMovieResolvedBones,
} from "@automovie/interface";

import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareHumanColliderPlacement } from "../collider-placement/prepareHumanColliderPlacement";
import { prepareReadHumanFrame } from "../frame-composition/prepareReadHumanFrame";
import type { IHumanFrame } from "../human-performance-reading/IHumanFrame";
import type { IHumanGroupEndpoint as IEndpoint } from "./IHumanGroupEndpoint";
import type { IHumanGroupPlaced } from "./IHumanGroupPlaced";
import type { IHumanGroupPose as IGroupPose } from "./IHumanGroupPose";
import type { IHumanGroupShape as IShape } from "./IHumanGroupShape";
import type { IHumanGroupShapeQuery as IShapeQuery } from "./IHumanGroupShapeQuery";
import type { IHumanGroupShapeRange as IShapeRange } from "./IHumanGroupShapeRange";
import type { IHumanGroupSite as ISite } from "./IHumanGroupSite";
import { prepareGroupContactShapeRanges } from "./prepareGroupContactShapeRanges";
import { refuseHumanGroupContact as refuse } from "./refuseHumanGroupContact";

/** Use the displayed pose and reuse shape bindings through preparation. */
export function prepareHumanGroupPose(
  axis: string,
  person: IAutoMovieMotionHumanSegment.IPerson,
  segment: IAutoMovieMotionHumanSegment,
  sites: readonly IEndpoint[],
): IHumanGroupPlaced["read"] {
  const { body, subject } = person.performer;
  const frame: ReturnType<typeof prepareReadHumanFrame> = prepareReadHumanFrame(
    person,
  );
  const demanded: Set<AutoMovieHumanoidBone> = new Set(
    body.colliders.segments.map(({ bone }) => bone as AutoMovieHumanoidBone),
  );
  for (const { bone } of sites) demanded.add(bone);
  const resolve: ReturnType<typeof preparePoseBones> = preparePoseBones(body, [
    ...demanded,
  ]);
  const place: ReturnType<typeof prepareHumanColliderPlacement> = prepareHumanColliderPlacement(
    body,
  );
  const queries: Map<IAutoMoviePhysicalShape, IShapeQuery> = new Map();
  for (const { shapes } of body.colliders.segments)
    for (const shape of shapes)
      if (!queries.has(shape))
        queries.set(shape, { shape, bounds: AutoMovieEnginePhysics.preparePhysicalShapeBounds(shape) });
  const last: number = person.segments.at(-1)?.end ?? Infinity;
  const representative: (t: number) => number = segment.composed.representative;
  const poses: Map<number, IGroupPose> = new Map();
  return (time: number): IAutoMovieResult<IGroupPose, IAutoMovieMotionError, null> => {
    // The admitted span owns each read. Its representative is the display's
    // actual time when the film second lies inside the reader's clamp.
    const shown: number = time <= last ? representative(time) : time;
    const prior: IGroupPose | undefined = poses.get(shown);
    if (prior !== undefined) return { success: true, value: prior };
    const displayed: IHumanFrame = frame(time);
    const bones: IAutoMovieResolvedBones = resolve(displayed.pose);
    const colliders = place(bones);
    if (colliders.length === 0 || colliders.length !== body.colliders.segments.length)
      return refuse(axis, subject, "every group member needs its complete displayed colliders", {
        subject, time, point: displayed.posture.root,
      });
    const shapes: IShape[] = colliders.flatMap(({ pose, bone, shapes }) =>
      shapes.map((shape): IShape => {
        const query: IShapeQuery = queries.get(shape)!;
        return { bone, pose, query, bounds: query.bounds(pose) };
      }),
    );
    let regions: Map<IEndpoint["region"], ISite> | undefined;
    let ranges: readonly IShapeRange[] | undefined;
    const current: IGroupPose = {
      root: displayed.posture.root,
      shapes,
      site(endpoint): ISite {
        regions ??= new Map();
        const prior: ISite | undefined = regions.get(endpoint.region);
        if (prior !== undefined) return prior;
        const site: ISite = endpoint.point(bones);
        regions.set(endpoint.region, site);
        return site;
      },
      ranges: (): readonly IShapeRange[] => {
        ranges ??= prepareGroupContactShapeRanges(shapes);
        return ranges;
      },
    };
    poses.set(shown, current);
    return { success: true, value: current };
  };
}
