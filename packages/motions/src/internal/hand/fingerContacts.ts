import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanHandSites,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanHand } from "../../authoring/AutoMovieMotionHumanHand";
import { fingerSites } from "../hand-kinematics/fingerSites";
import { SIDES } from "../reference-frames/SIDES";
import type { IContactPress } from "./IContactPress";
import type { IStraightDigit } from "./IStraightDigit";
import { TIPS } from "./TIPS";
import { pressWristReader } from "./pressWristReader";
import { straightDigits } from "./straightDigits";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The digit of each contact, finger by finger and hand by hand, with the hand
 * turned once for its first site.
 */
export function fingerContacts(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanHandSites,
): IAutoMovieResult<readonly IAutoMovieMotionHumanHand.IAssignment[], IAutoMovieMotionError, null> {
  if (props.contacts.length === 0) return { success: true, value: [] };
  const hover: number = AutoMovieMotionHumanDefaults.number(context, {
    key: "press.hover",
  }).value;
  const travel: number = AutoMovieMotionHumanDefaults.number(context, {
    key: "press.travel",
  }).value;
  const presses: IContactPress[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  const errors: IAutoMovieMotionError[] = [];
  for (const [note, contact] of props.contacts.entries()) {
    const sampled: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> =
        AutoMovieMotionHumanFrame.prepareAt(context, {
          target: contact.target,
        })(0);
    warnings.push(...(sampled.warnings ?? []));
    if (!sampled.success) {
      errors.push(...sampled.errors);
      continue;
    }
    const frame: IAutoMovieRigidTransform = sampled.value;
    presses.push({
        note,
        side: contact.side ?? props.side ?? "right",
        point: frame.position,
        normal: AutoMovieEngineQuaternion.rotateVector(frame.rotation, {
          x: 0,
          y: 1,
          z: 0,
        }),
        travel: contact.travel ?? travel,
        ...(contact.digit === undefined ? {} : { digit: contact.digit }),
    });
  }
  if (errors.length !== 0) return { success: false, value: null, errors, ...(warnings.length === 0 ? {} : { warnings }) };
  const assigned: IAutoMovieMotionHumanHand.IAssignment[] = [];
  for (const side of SIDES) {
    const hand: readonly IContactPress[] = presses.filter(
      (press: IContactPress): boolean => press.side === side,
    );
    const first: IContactPress | undefined = hand[0];
    if (first === undefined) continue;
    const rotation: IAutoMovieQuaternion = AutoMovieMotionHumanHand.pressFacing(
      {
        side,
        from: context.entry.posture.root,
        point: first.point,
        normal: first.normal,
      },
    );
    const straight: readonly IStraightDigit[] = straightDigits(
      context.body,
      side,
      rotation,
    );
    const free: readonly IAutoMovieMotionHumanHand.DigitSurface[] = TIPS.filter(
      (tip: IAutoMovieMotionHumanHand.DigitSurface): boolean =>
        straight.some(({ digit }: IStraightDigit): boolean => digit === tip),
    );
    if (
      free.length === 0 &&
      hand.some(({ digit }: IContactPress): boolean => digit === undefined)
    ) {
      errors.push(...refuseHumanMotion({
        kind: "parameter",
        axis: "digit",
        value: side,
        reason: `the ${side} hand has no fingertip that can press a site`,
        fix: "choose a hand with a fingertip",
      }).errors);
      continue;
    }
    const digits: ReturnType<typeof fingerSites> =
      fingerSites(hand, free, pressWristReader(straight, { side, hover }));
    warnings.push(...(digits.warnings ?? []));
    if (!digits.success) {
      errors.push(...digits.errors);
      continue;
    }
    for (const [i, { note }] of hand.entries())
      assigned[note] = { note, side, digit: digits.value[i]! };
  }
  const notes: Pick<ReturnType<typeof fingerContacts>, "warnings"> = warnings.length === 0 ? {} : { warnings };
  return errors.length === 0
    ? { success: true, value: assigned, ...notes }
    : { success: false, value: null, errors, ...notes };
}
