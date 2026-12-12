import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { PrepareHumanObstacleOfContext as OfContext } from "./PrepareHumanObstacleOfContext";
import type { IObstacle as IHumanObstacleObstacle } from "./human-obstacle/IObstacle";
import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * The obstacle a prop is, where the action starts.
 * @param context The action's context.
 * @param subject The obstacle's prop subject.
 * @returns For where the performer stands, world metres (from behind the
 * edge's face the near side is the top's far edge), the near side, the height
 * and the depth.
 * Missing props, edges and dimensions or non-positive dimensions leave no reader.
 */
export function prepareHumanObstacle(
  context: Pick<IAutoMovieMotionHumanActionContext, OfContext>,
  subject: string,
): IAutoMovieResult<(from?: IAutoMovieVector3) => IHumanObstacleObstacle, IAutoMovieMotionError, null> {
  const bound: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, subject);
  if (!bound.success) return bound;
  const read: IAutoMovieMotionHumanPropReader = bound.value;
  const affordances: readonly IAutoMovieAffordance[] =
    read.prop.affordances ?? [];
  function find(id: string): IAutoMovieAffordance | undefined {
    return affordances.find((a: IAutoMovieAffordance): boolean => a.id === id);
  }
  function refuse(reason: string): ReturnType<typeof humanValidationFailure> {
    return humanValidationFailure(context, [{
      kind: "affordance",
      axis: "obstacle",
      value: subject,
      feasible: {
        kind: "alternatives",
        values: affordances.map((a: IAutoMovieAffordance): string => a.id),
      },
      reason,
      fix: "step over a kerb or a hurdle, whose edge and depth their contacts declare (AutoMovieArchetypeKerb.create, AutoMovieArchetypeHurdle.create)",
    }]);
  }
  const edge: IAutoMovieAffordance | undefined = find("edge") ?? find("top");
  if (edge === undefined)
    return refuse(`${subject} declares no edge or top to step over`);
  const depth: number | undefined =
    edge.id === "edge" ? find("top")?.depth : find("bar")?.aperture;
  if (depth === undefined)
    return refuse(`${subject} declares no depth behind its ${edge.id}`);
  const frame: IAutoMovieRigidTransform = read.frame(context.offset);
  const near: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    frame.position,
    AutoMovieEngineQuaternion.rotateVector(
      frame.rotation,
      edge.frame.translation,
    ),
  );
  const height: number = near.y - frame.position.y;
  if (height <= 0 || depth <= 0)
    return refuse(
      `${subject} stands ${height.toFixed(3)} m high and ${depth.toFixed(3)} m deep; an obstacle has a positive height and depth`,
    );
  // The near side is whichever of the edge and the top's far side, a depth
  // back across it, faces the performer: stepping out of a tub, the inner
  // side of its apron.
  const outward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    AutoMovieEngineQuaternion.multiply(frame.rotation, edge.frame.rotation),
    { x: 0, y: 0, z: 1 },
  );
  const across: IAutoMovieVector3 = AutoMovieEngineVector3.normalize({
    x: outward.x,
    y: 0,
    z: outward.z,
  });
  const back: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    near,
    AutoMovieEngineVector3.scale(across, depth),
  );
  return { ...bound, value: (from?: IAutoMovieVector3): IHumanObstacleObstacle => {
    const side: IAutoMovieVector3 =
      from !== undefined &&
      Math.abs(
        AutoMovieEngineVector3.dot(
          AutoMovieEngineVector3.subtract(from, back),
          across,
        ),
      ) <
        Math.abs(
          AutoMovieEngineVector3.dot(
            AutoMovieEngineVector3.subtract(from, near),
            across,
          ),
        )
        ? back
        : near;
    return {
      at: { x: side.x, y: frame.position.y, z: side.z },
      height,
      depth,
    };
  } };
}
