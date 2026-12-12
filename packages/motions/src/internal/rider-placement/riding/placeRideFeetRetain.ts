import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
  type AutoMovieEngineRigidCarrierSample,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IPlaceRideFeetRetain } from "./IPlaceRideFeetRetain";
import type { IPlaceRideFeetRetained } from "./IPlaceRideFeetRetained";
import { retainedSocket } from "./placeRideFeetRetain-operations/retainedSocket";

/**
 * Change frames only when an astride entry actually carries the named
 * stirrup's plant. The displayed ankle and its bend keep their relative pose
 * in the stirrup, and the declared contact stays in the ankle's rest frame.
 * Parameter input: The entering foot, goal and support.
 * Returns: A material-relative foot reader when the mount owns the plant.
 */
export function placeRideFeetRetain(input: IPlaceRideFeetRetain): IAutoMovieResult<IPlaceRideFeetRetained | undefined, IAutoMovieMotionError, null> {
  const { entry, foot, goal, support, side, id, start } = input;
  const prepareSite: IAutoMovieMotionHumanPropReader["prepareSite"] =
    support.prepareSite;
  if (
    entry.base.kind !== "seated" ||
    entry.base.seat?.astride !== true ||
    !foot.planted ||
    goal.on !== undefined ||
    goal.contact === undefined ||
    prepareSite === undefined ||
    !support.prop.affordances?.some(
      (a: IAutoMovieAffordance): boolean =>
        a.id === id && a.kind === "stirrup",
    )
  )
    return { success: true, value: undefined };

  const bearing: IAutoMovieMotionHumanEntryState.ISupport | undefined =
    entry.supports.find(
      (entry: IAutoMovieMotionHumanEntryState.ISupport): boolean =>
        entry.part === `${side}Foot` &&
        entry.kind === "plant" &&
        entry.support.kind === "prop" &&
        entry.support.subject === support.prop.subject &&
        entry.support.point === id &&
        retainedSocket(entry.socket) !== undefined,
    );
  if (bearing === undefined) return { success: true, value: undefined };
  const site: ReturnType<typeof prepareSite> = prepareSite.call(support, id);
  const opening: IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, IAutoMovieRigidTransform | null> =
    site(start);
  if (!opening.success) return { ...opening, value: null };
  const socket: IPlaceRideFeetRetained["socket"] = retainedSocket(
    bearing.socket,
  )!;
  const contact: IAutoMovieVector3 =
    socket === "ball" ? goal.contact : socket;

  const local: IAutoMovieRigidTransform =
    AutoMovieEngineRigidTransform.prepareRelative(opening.value)({
      position: foot.ankle,
      rotation: foot.rotation,
    });
  const bend: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    AutoMovieEngineQuaternion.inverse(foot.rotation),
    AutoMovieEngineVector3.subtract(goal.bend, foot.ankle),
  );
  const value: IPlaceRideFeetRetained = {
    side,
    id,
    socket,
    at(
      t: number,
      sample?: AutoMovieEngineRigidCarrierSample.IRead,
    ): ReturnType<IPlaceRideFeetRetained["at"]> {
      const part: IAutoMovieTransform | undefined = sample?.point(id);
      const current: ReturnType<typeof site> = part !== undefined
        ? { success: true, value: { position: part.translation, rotation: part.rotation } }
        : t === start ? { success: true, value: opening.value } : site(t);
      if (!current.success && current.value === null) return { ...current, value: null };
      const ankle: IAutoMovieRigidTransform =
        AutoMovieEngineRigidTransform.prepareCompose(current.value!)(local);
      const held: IAutoMovieHumanLimbGoal = {
        ...goal,
        point: ankle.position,
        rotation: ankle.rotation,
        contact,
        bend: AutoMovieEngineVector3.add(
          ankle.position,
          AutoMovieEngineQuaternion.rotateVector(ankle.rotation, bend),
        ),
        planted: current.success,
      };
      return { ...current, value: held };
    },
  };
  return { ...opening, value };
}
