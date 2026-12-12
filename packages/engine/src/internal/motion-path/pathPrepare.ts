import type {
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineQuaternion } from "../../math/AutoMovieEngineQuaternion";
import { AutoMovieEngineVector3 } from "../../math/AutoMovieEngineVector3";
import { AutoMovieEngineEnvelope } from "../../motion/AutoMovieEngineEnvelope";
import type { AutoMovieEngineMotionPath } from "../../motion/AutoMovieEngineMotionPath";
import type { IPlacedLeaf } from "./IPlacedLeaf";
import type { IPathBake as IBakeMotionPathPathBake } from "./bake-motion-path/IPathBake";
import type { IPathLeaf as IBakeMotionPathPathLeaf } from "./bake-motion-path/IPathLeaf";
import { prepareCubic as bakeMotionPathPrepareCubic } from "./bake-motion-path/prepareCubic";
import { bakeMotionPath } from "./bakeMotionPath";
import type { IPathCubic as ICatmullRomSegmentPathCubic } from "./catmull-rom-segment/IPathCubic";
import { straightSegment } from "./catmull-rom-segment/straightSegment";
import { catmullRomSegment } from "./catmullRomSegment";
import { closingTwist } from "./closingTwist";
import { neighbour } from "./neighbour";
import { prepareLeafSample } from "./prepareLeafSample";
import { prepareNearest } from "./prepareNearest";
import { prepareSample } from "./prepareSample";

/**
 * Prepares a path through points, measured by arc length.
 */
export function pathPrepare(
  props: AutoMovieEngineMotionPath.IProps,
): IAutoMovieResult.ISuccess<AutoMovieEngineMotionPath.IPrepared, AutoMovieEngineMotionPath.IError> | IAutoMovieResult.IFailure<null, AutoMovieEngineMotionPath.IError> {
  const points: readonly IAutoMovieVector3[] = props.points;
  const closed: boolean = props.closed ?? false;
  const least: number = closed ? 3 : 2;
  const errors: AutoMovieEngineMotionPath.IError[] = [];
  if (points.length < least)
    errors.push({
      domain: "constraint",
      kind: "range",
      severity: "error",
      cause: "points",
      path: "$input.points",
      value: points.length,
      expected: `At least ${least} points.`,
      reason: `The ${closed ? "closed" : "open"} path needs more points to form its segments.`,
      fix: `Give at least ${least} points.`,
      feasible: { kind: "range", minimum: least, maximum: null, unit: "points", whole: true },
    });
  const spans: number = closed ? points.length : points.length - 1;
  if (points.length >= 2)
    for (let i: number = 0; i < spans; ++i) {
      const next: number = (i + 1) % points.length;
      const point: IAutoMovieVector3 = points[next]!;
      if (AutoMovieEngineVector3.distance(points[i]!, point) === 0)
        errors.push({
          domain: "constraint",
          kind: "topology",
          severity: "error",
          cause: "coincident",
          path: `$input.points[${next}]`,
          value: 0,
          expected: "Distinct consecutive points.",
          reason: "Two successive points give the path a segment of zero length.",
          fix: "Drop one of the two equal consecutive points.",
          feasible: null,
          location: { point },
        });
    }
  const geometryAdmitted: boolean = errors.length === 0;
  const tilt: readonly number[] | undefined = props.tilt;
  if (tilt !== undefined && tilt.length !== points.length)
    errors.push({
      domain: "constraint",
      kind: "range",
      severity: "error",
      cause: "tilt",
      path: "$input.tilt",
      value: tilt.length,
      expected: `Exactly ${points.length} tilt values.`,
      reason: "The path uses one tilt for each point.",
      fix: "Give one tilt per point.",
      feasible: { kind: "range", minimum: points.length, maximum: points.length, unit: "tilts", whole: true },
    });
  if (!geometryAdmitted) return { success: false, value: null, errors };

  const segment = (i: number): ICatmullRomSegmentPathCubic =>
    props.join === "straight"
        ? straightSegment(points[i]!, points[(i + 1) % points.length]!)
        : catmullRomSegment(
            neighbour(points, closed, i - 1),
            points[i]!,
            points[(i + 1) % points.length]!,
            neighbour(points, closed, i + 2),
          );
  const first: ICatmullRomSegmentPathCubic = segment(0);
  const up: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
    props.up ?? { x: 0, y: 1, z: 0 },
  );
  const across: number = AutoMovieEngineVector3.length(
    AutoMovieEngineVector3.cross(
      up,
      bakeMotionPathPrepareCubic(first).tangent(0),
    ),
  );
  if (across <= Number.EPSILON)
    errors.push({
      domain: "constraint",
      kind: "range",
      severity: "error",
      cause: "up",
      path: "$input.up",
      value: across,
      expected: "An up direction with a transverse component at the path start.",
      reason: "The up direction cannot orient the frame around the first tangent.",
      fix: "Give an up direction across the path's first tangent.",
      feasible: { kind: "range", minimum: Number.EPSILON, maximum: null, unit: "sine of the angle to the tangent", open: "minimum" },
      location: { point: points[0]! },
    });
  if (errors.length !== 0) return { success: false, value: null, errors };
  const segments: ICatmullRomSegmentPathCubic[] = [first];
  for (let i: number = 1; i < spans; ++i) segments.push(segment(i));
  const bake: IBakeMotionPathPathBake = bakeMotionPath(segments, up);
  const twistPerMetre: number = closed ? closingTwist(bake) / bake.length : 0;
  const roll: (degrees: number) => IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 });
  const tilted: readonly ((u: number) => number)[] = segments.map(
    (_: ICatmullRomSegmentPathCubic, index: number): ((u: number) => number) =>
      AutoMovieEngineEnvelope.prepareLerp(
        tilt?.[index] ?? 0,
        tilt?.[(index + 1) % points.length] ?? 0,
      ),
  );
  const placed: readonly IPlacedLeaf[] = bake.leaves.map(
    (leaf: IBakeMotionPathPathLeaf): IPlacedLeaf => ({
      leaf,
      sample: prepareLeafSample(
        leaf,
        bake.cubics[leaf.segment]!,
        tilted[leaf.segment]!,
        twistPerMetre,
        roll,
      ),
    }),
  );
  return {
    success: true,
    value: {
      length: bake.length,
      closed,
      at: prepareSample(bake.length, closed, placed),
      nearest: prepareNearest(segments, bake, placed),
    },
  };
}
