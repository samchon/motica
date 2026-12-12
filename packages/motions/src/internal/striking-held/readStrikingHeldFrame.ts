import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanHeld,
  IAutoMovieMotionHumanStrikingHeld,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { readHumanHeldPoint } from "../held-prop/prepareHumanHeldPoint";
import type { IReadEdged } from "./read-striking-held-frame/IReadEdged";
import { readStrikingHeldEdgeDirection } from "./readStrikingHeldEdgeDirection";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Read a held prop's working points and axes in the same grip frame. */
export function readStrikingHeldFrame(
  held: IAutoMovieMotionHumanHeld.IHeld,
  points: IAutoMovieMotionHumanStrikingHeld.IPoints = {
    tip: "point",
    edge: "edge",
  },
  filmTime?: number,
): IAutoMovieResult<IAutoMovieMotionHumanStrikingHeld.ITool, IAutoMovieMotionError, null> {
  const prop: string = held.prop;
  const side: AutoMovieHumanSide = held.side;
  const pointOf: ReturnType<typeof readHumanHeldPoint> = readHumanHeldPoint(held);
  const at: ReturnType<typeof pointOf> = pointOf(points.tip, filmTime);
  if (!at.success) return at;
  const tip: IReadEdged = at.value;
  // An explicit origin defines the working line separately from the
  // point's normal. Without one, a working
  // affordance whose +Y the archetype declares along the tool (a muzzle, a
  // sword's point) gives it; one whose +Y is a face's normal (a club's
  // strike) gives only the point, and the line is the grip's to it.
  const pointed: IAutoMovieAffordance = held.affordances.find(
    (a: IAutoMovieAffordance): boolean => a.id === points.tip,
  )!;
  const origin: ReturnType<typeof pointOf> | undefined =
    points.from === undefined ? undefined : pointOf(points.from, filmTime);
  if (origin?.success === false) return origin;
  const runFrom: IAutoMovieVector3 | undefined = origin === undefined
    ? undefined
    : AutoMovieEngineVector3.subtract(tip.point, origin.value.point);
  if (runFrom !== undefined && AutoMovieEngineVector3.length(runFrom) === 0)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "from",
      value: points.from,
      reason: `${prop}.${points.from} and ${points.tip} coincide, so they define no working line`,
      fix: "name distinct affordance points for the working line",
    }, filmTime);
  const axis: IAutoMovieVector3 =
    runFrom !== undefined
      ? AutoMovieEngineVector3.normalize(runFrom)
      : pointed.direction === "normal"
        ? AutoMovieEngineVector3.normalize(tip.point)
        : AutoMovieEngineVector3.normalize(tip.direction);
  const pointFrame: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
    held.frame.rotation,
    pointed.frame.rotation,
  );
  const roll: readonly [IAutoMovieVector3, IAutoMovieVector3] = [
    AutoMovieEngineQuaternion.rotateVector(pointFrame, { x: 0, y: 0, z: 1 }),
    AutoMovieEngineQuaternion.rotateVector(pointFrame, { x: 1, y: 0, z: 0 }),
  ];
  const edge: IAutoMovieAffordance | undefined = held.affordances.find(
    (a: IAutoMovieAffordance): boolean => a.id === points.edge,
  );
  const edgePoint: ReturnType<typeof pointOf> | undefined =
    points.edge !== undefined && edge !== undefined
      ? pointOf(points.edge, filmTime)
      : undefined;
  if (edgePoint?.success === false) return edgePoint;
  const edged: IReadEdged | undefined = edgePoint?.value;
  const run: number | undefined = edge?.length;
  const length: number =
    runFrom === undefined
      ? Math.max(0, AutoMovieEngineVector3.dot(tip.point, axis))
      : AutoMovieEngineVector3.length(runFrom);
  const value: IAutoMovieMotionHumanStrikingHeld.ITool = {
    prop,
    side,
    tip: tip.point,
    axis,
    edge: readStrikingHeldEdgeDirection(axis, edged?.direction ?? roll[0], roll),
    rolls: edged === undefined,
    length,
    span:
      edged === undefined || run === undefined
        ? null
        : [
            AutoMovieEngineVector3.dot(
              AutoMovieEngineVector3.subtract(tip.point, edged.point),
              axis,
            ) -
              run / 2,
            AutoMovieEngineVector3.dot(
              AutoMovieEngineVector3.subtract(tip.point, edged.point),
              axis,
            ) +
              run / 2,
          ],
    held,
    wields: {
      prop,
      side,
      tip: points.tip,
      ...(points.from === undefined ? {} : { from: points.from }),
      ...(edged !== undefined && points.edge !== undefined
        ? { edge: points.edge }
        : {}),
    },
  };
  return { success: true, value };
}
