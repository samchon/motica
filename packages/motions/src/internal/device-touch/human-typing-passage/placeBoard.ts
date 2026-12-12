import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanTypeText,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { WIDTH as HUMAN_TYPING_PASSAGE_WIDTH } from "./WIDTH";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/** Admit the key field before reading the keyboard placement. */
export function placeBoard(
  read: IAutoMovieMotionHumanPropReader,
  subject: string,
  offset: number,
): IAutoMovieResult<
  (frame: IAutoMovieRigidTransform) => IAutoMovieMotionHumanTypeText.IBoard,
  IAutoMovieMotionError,
  null
> {
  const affordances: readonly IAutoMovieAffordance[] =
    read.prop.affordances ?? [];
  function missing(id: string): ReturnType<typeof refuseHumanMotion> {
    return refuseHumanMotion({
        kind: "affordance",
        axis: "keyboard",
        value: subject,
        feasible: {
          kind: "alternatives",
          values: affordances.map((a: IAutoMovieAffordance): string => a.id),
        },
        reason: `${subject} declares no ${id}`,
        fix: `give the keyboard a ${id} contact, as AutoMovieArchetypeKeyboard.create does`,
    }, offset);
  }
  const found: IAutoMovieAffordance | undefined = affordances.find((a: IAutoMovieAffordance): boolean => a.id === "homeRow");
  if (found === undefined) return missing("homeRow");
  const keys: IAutoMovieAffordance | undefined = affordances.find((a: IAutoMovieAffordance): boolean => a.id === "keys");
  if (keys === undefined) return missing("keys");
  if ((keys.width ?? 0) < HUMAN_TYPING_PASSAGE_WIDTH)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "keyboard",
      value: keys.width ?? null,
      feasible: { kind: "range", minimum: HUMAN_TYPING_PASSAGE_WIDTH, maximum: null, unit: "m" },
      reason: `${subject}'s key field is ${(keys.width ?? 0).toFixed(3)} m wide, narrower than the ${HUMAN_TYPING_PASSAGE_WIDTH.toFixed(3)} m its letter rows span`,
      fix: "type on a keyboard whose key field spans the letter rows",
    }, offset);
  return {
    success: true,
    value: (frame: IAutoMovieRigidTransform): IAutoMovieMotionHumanTypeText.IBoard => {
      const away: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        frame.rotation,
        {
          x: 0,
          y: 0,
          z: -1,
        },
      );
      return {
        at: AutoMovieEngineVector3.add(
          frame.position,
          AutoMovieEngineQuaternion.rotateVector(
            frame.rotation,
            found.frame.translation,
          ),
        ),
        yaw: (Math.atan2(away.x, away.z) * 180) / Math.PI,
      };
    },
  };
}
