import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionLaw,
  IAutoMovieMotionHumanPutDown,
  IAutoMovieMotionHumanStrikingHeld,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import { STRIKING_ROLL_LIMITS } from "../striking-held/STRIKING_ROLL_LIMITS";

/**
 * The world destination a put down asks an earlier pickup to plan for.
 *
 * The attitude is the placement's outcome, so the grip must be one the arm can
 * lay it down with (`putDown`'s authored limits hold the same two points to the
 * same bound). The goal posture is planned first and the grasp chosen for it,
 * the end-state comfort a person shows when taking up a thing they will turn
 * over (Rosenbaum, Meulenbroek, Vaughan and Jansen 2001); a grip chosen for the
 * reach alone leaves a card pinched from above, which the forearm's twist
 * cannot turn face up.
 *
 * Keep the mark for a free heading by collapsing the measured line to its
 * origin. The model's current rotation supplies only the fit's reference.
 * An authored attitude instead keeps the prop's up axis for a hand's length.
 * Parameter context: The earlier action's body, props and entry second.
 * Parameter params: The placement as known before it is planned.
 * Returns: The candidate demand reader for a world placement with a contact.
 */
export function preparePutDownRestingDemand(
  context: Pick<IAutoMovieMotionHumanActionContext, "body" | "prop" | "offset">,
  params: IAutoMovieMotionHumanPutDown.IParams,
): IAutoMovieMotionHumanActionContext.Demands | undefined {
  if (params.to === undefined || params.onto !== undefined || params.on !== undefined)
    return undefined;

  // A contact supplies the prop frame in the candidate grip.
  const bound: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, params.prop);
  if (!bound.success) return undefined;
  const prop: typeof bound.value = bound.value;
  const contacts: readonly IAutoMovieAffordance[] = prop.prop.affordances ?? [];
  if (contacts.length === 0) return undefined;
  const destination: IAutoMovieRigidTransform = {
    position: params.to,
    rotation:
      params.rotation === undefined
        ? prop.frame(context.offset).rotation
        : AutoMovieEngineQuaternion.normalize(params.rotation),
  };
  const length: number =
    params.rotation === undefined ? 0 : context.body.measure.hand;
  return (grip) => {
    const admitted: ReturnType<typeof grip.tool> = grip.tool({
      tip: contacts[0]!.id,
    });
    if (!admitted.success) return [];
    const read: IAutoMovieMotionHumanStrikingHeld.ITool = admitted.value;
    if (read.held === undefined) return [];
    const inGrip: IAutoMovieRigidTransform = read.held.frame;
    const axis: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      inGrip.rotation,
      {
        x: 0,
        y: 1,
        z: 0,
      },
    );

    // The line has no edge of its own: its roll about the up axis is the
    // heading the placement leaves free.
    const across: IAutoMovieVector3 =
      Math.abs(axis.x) < 0.9 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 0, z: 1 };
    const tool: IAutoMovieMotionHumanStrikingHeld.ITool = {
      ...read,
      tip: inGrip.position,
      axis,
      edge: AutoMovieEngineVector3.normalize(
        AutoMovieEngineVector3.subtract(
          across,
          AutoMovieEngineVector3.scale(
            axis,
            AutoMovieEngineVector3.dot(across, axis),
          ),
        ),
      ),
      rolls: true,
      length,
      span: null,
    };
    const frame: IAutoMovieRigidTransform =
      AutoMovieEngineRigidTransform.prepareParent(inGrip)(destination);
    return [
      {
        posture: grip.posture,
        tool,
        frame: { point: frame.position, rotation: frame.rotation },
        back: tool.length,
        bound: STRIKING_ROLL_LIMITS.MISS,
      } satisfies IAutoMovieMotionHumanActionLaw.IDemand,
    ];
  };
}
