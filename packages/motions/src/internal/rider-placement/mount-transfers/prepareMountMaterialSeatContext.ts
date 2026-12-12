import { AutoMovieEngineRigidTransform } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanSeated,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { IBound } from "./IBound";
import type { IHumanMountOnFrameFrame } from "./IHumanMountOnFrameFrame";
import type { IPrepareMountMaterialSeatContext } from "./IPrepareMountMaterialSeatContext";
import type { IPrepareMountMaterialSeatSite } from "./IPrepareMountMaterialSeatSite";
import type { MountContext } from "./MountContext";
import { bind } from "./bind";

/**
 * Prepare one shared seated material observation for the coupled leg fit.
 * Parameter source: The body and its prop reader.
 * Parameter seat: The authored seat and its named treads.
 * Parameter final: The intended terminal pelvis frame.
 * Parameter state: Travels to pose the carrier's articulations at, over
 * those it holds at the mount's start, such as its irons swung out by the
 * rider's legs (`prepareMountHang`); the carrier as it stands when absent.
 * Returns: The bound geometry, or undefined for unqualified seats.
 */
export function prepareMountMaterialSeatContext(
  source: MountContext,
  seat: IAutoMovieMotionHumanSeated.ISeat,
  final: () => IHumanMountOnFrameFrame,
  state?: Readonly<Record<string, number>>,
): IAutoMovieResult<IPrepareMountMaterialSeatContext | undefined, IAutoMovieMotionError, null> {
  const bound: ReturnType<typeof bind> = bind(source, seat, final, true, state);
  if (!bound.success) return bound;
  const body: IBound | undefined = bound.value;
  if (body === undefined) return { ...bound, value: undefined };
  const frame: IAutoMovieRigidTransform =
    body.frame ??
    AutoMovieEngineRigidTransform.prepareParent(body.named)(body.seat.frame);
  const compose: ReturnType<typeof AutoMovieEngineRigidTransform.prepareCompose> = AutoMovieEngineRigidTransform.prepareCompose(frame);
  function site(affordance: IAutoMovieAffordance): IPrepareMountMaterialSeatSite {
    return {
      affordance,
      frame: compose({
        position: affordance.frame.translation,
        rotation: affordance.frame.rotation,
      }),
    };
  }
  const value: IPrepareMountMaterialSeatContext = {
    subject: body.subject,
    reader: body.reader,
    frame,
    affordances: body.affordances,
    shapes: body.shapes,
    seat: body.seat,
    treads: { left: site(body.treads.left), right: site(body.treads.right) },
    domain: body.domain,
    goal: body.goal,
  };
  return { ...bound, value };
}
