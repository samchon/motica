import { AutoMovieArchetypeSeat } from "@automovie/archetypes";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieMotionHumanProp, IAutoMovieMotionHumanSeated } from "@automovie/interface";

import { requireArchetypeFixture } from "../../../internal/object-affordances/requireArchetypeFixture";
import { AutoMovieMotionHumanObject } from "../../../perform/AutoMovieMotionHumanObject";

/** Put the chair's named face at the existing sweep's front edge and height. */
export function placeSeatedSweepChair(seat: IAutoMovieMotionHumanSeated.ISeat): IAutoMovieMotionHumanProp {
  const model = requireArchetypeFixture(AutoMovieArchetypeSeat.create({
    kind: "dining", ...(seat.depth === undefined ? {} : { seatDepth: seat.depth }),
  }));
  const edge = model.affordance("seat").frame.translation;
  const turn = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(seat.yaw);
  return AutoMovieMotionHumanObject.prop("chair", model, {
    at: AutoMovieEngineVector3.subtract(seat.at, AutoMovieEngineQuaternion.rotateVector(turn, edge)),
    yaw: seat.yaw,
    fixed: true,
  });
}
