import { withContactWarnings } from "../../../partner-contact/withContactWarnings";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanGive,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanVariation,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanFrame,
} from "../../../../authoring/AutoMovieMotionHumanFrame";
import {
  AutoMovieMotionHumanLook,
} from "../../../../authoring/AutoMovieMotionHumanLook";
import {
  AutoMovieMotionHumanVariation,
} from "../../../../authoring/AutoMovieMotionHumanVariation";
import { prepareHumanPart } from "../../../action-preparation/prepareHumanPart";
import type { ContactResponseInstant } from "../ContactResponseInstant";
import { FAR } from "./FAR";
import { TILT } from "./TILT";
import { TURN } from "./TURN";

/**
 * The head's give: a look at a point `TURN` off the facing at eye height on
 * the side away from the contact (toward it for a pull), and a roll the same
 * way. A contact straight ahead, or none, turns the head to the left.
 */
export function head(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanGive.IParams>,
  phases: IAutoMovieMotionHumanPhases<ContactResponseInstant>,
  window: { start: "start"; end: "end"; rise: number; fall: number },
  contact: IAutoMovieMotionFrameTarget | undefined,
  pull: boolean,
  intensity: number,
): IAutoMovieResult<IAutoMovieMotionHumanAuthoring.IPartOutcome[], IAutoMovieMotionError, null> {
  const contactFrame: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareRelative>> | undefined =
    contact === undefined
      ? undefined
      : AutoMovieMotionHumanFrame.prepareRelative(context, {
          target: contact,
          in: { type: "root" },
        })(0);
  if (contactFrame?.success === false) return contactFrame;
  const across: number = contactFrame?.value.position.x ?? 0;
  const side: number = (across > 0) !== pull ? -1 : 1;
  const face: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareRelative>> =
    AutoMovieMotionHumanFrame.prepareRelative(context, {
      target: { type: "site", site: "face" },
      in: { type: "root" },
    })(0);
  if (!face.success) return withContactWarnings(face, contactFrame);
  const eyes: number = face.value.position.y;
  const turned: IAutoMovieMotionHumanVariation.IQuantified =
    AutoMovieMotionHumanVariation.quantity(context, { range: TURN });
  const tilted: IAutoMovieMotionHumanVariation.IQuantified =
    AutoMovieMotionHumanVariation.quantity(context, { range: TILT });
  const value: IAutoMovieMotionHumanAuthoring.IPartOutcome[] = [
    prepareHumanPart({
      variations: [turned.use, tilted.use],
    }),
    AutoMovieMotionHumanLook.at(context, {
      phases,
      ...window,
      recruit: "head",
      track: "frozen",
      // `FAR` ahead at eye height, in the root's frame turned about the
      // vertical by the give's turn.
      target: {
        type: "offset",
        of: {
          type: "offset",
          of: { type: "root" },
          transform: {
            position: { x: 0, y: 0, z: 0 },
            rotation: AutoMovieEngineQuaternion.prepareAxisAngle({
              x: 0,
              y: 1,
              z: 0,
            })(side * turned.value * intensity),
          },
        },
        transform: {
          position: { x: 0, y: eyes, z: FAR },
          rotation: { x: 0, y: 0, z: 0, w: 1 },
        },
      },
    }),
    AutoMovieMotionHumanLook.tilt(context, {
      phases,
      ...window,
      roll: side * tilted.value * intensity,
    }),
  ];
  return withContactWarnings({ success: true, value }, contactFrame, face);
}
