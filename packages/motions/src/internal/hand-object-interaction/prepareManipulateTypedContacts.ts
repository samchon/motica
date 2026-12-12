import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanManipulate,
  IAutoMovieMotionHumanTypeText,
  IAutoMovieQuaternion,
  IAutoMovieResult,
} from "@automovie/interface";

import { TRAVEL as HUMAN_TYPING_PASSAGE_TRAVEL } from "../device-touch/human-typing-passage/TRAVEL";
import { board as humanTypingPassageBoard } from "../device-touch/human-typing-passage/board";
import { key as humanTypingPassageKey } from "../device-touch/human-typing-passage/key";
import { manipulateTypingDigit } from "./manipulateTypingDigit";

/** Place key contacts up to the first unavailable part of authored text. */
export function prepareManipulateTypedContacts(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanManipulate.IParams>,
  text: string,
): IAutoMovieResult<readonly IAutoMovieMotionHumanManipulate.IContactAt[], IAutoMovieMotionError, readonly IAutoMovieMotionHumanManipulate.IContactAt[] | null> {
  const layout: IAutoMovieResult<IAutoMovieMotionHumanTypeText.IBoard, IAutoMovieMotionError, null> =
    humanTypingPassageBoard(context, context.params.prop);
  if (!layout.success) return layout;
  const board: IAutoMovieMotionHumanTypeText.IBoard = layout.value;
  const turn: IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareAxisAngle(
    { x: 0, y: 1, z: 0 },
  )(board.yaw);
  const digit: IAutoMovieMotionHumanManipulate.Finger | undefined = context.params.digit;
  const value: IAutoMovieMotionHumanManipulate.IContactAt[] = [];
  const warnings: IAutoMovieMotionError[] = [...(layout.warnings ?? [])];
  for (const letter of text) {
    const key: IAutoMovieResult<IAutoMovieMotionHumanTypeText.IKeyResult, IAutoMovieMotionError, null> =
      humanTypingPassageKey(letter, context.offset);
    warnings.push(...(key.warnings ?? []));
    if (!key.success) return { ...key, value, ...notices() };
    const entry: ReturnType<typeof manipulateTypingDigit> = digit === undefined
      ? manipulateTypingDigit(letter.toLowerCase())
      : [key.value.side, digit];
    value.push({
      site: letter,
      ...(entry === undefined ? {} : { hand: entry[0], digit: entry[1] }),
      point: AutoMovieEngineVector3.add(
        board.at,
        AutoMovieEngineQuaternion.rotateVector(turn, key.value.at),
      ),
      normal: { x: 0, y: 1, z: 0 },
      depth: HUMAN_TYPING_PASSAGE_TRAVEL,
    });
  }
  return { success: true, value, ...notices() };

  function notices(): Pick<ReturnType<typeof prepareManipulateTypedContacts>, "warnings"> {
    return warnings.length === 0 ? {} : { warnings };
  }
}
