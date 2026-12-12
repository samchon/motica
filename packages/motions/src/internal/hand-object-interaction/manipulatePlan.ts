import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKeyframeSearch,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  AutoMovieHumanDigit,
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanManipulate,
  IAutoMovieMotionHumanPosture,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBend } from "../../authoring/AutoMovieMotionHumanBend";
import { AutoMovieMotionHumanHand } from "../../authoring/AutoMovieMotionHumanHand";
import type { IHumanPoseBones } from "../body-kinematics/IHumanPoseBones";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { HOVER as HUMAN_TYPING_PASSAGE_HOVER } from "../device-touch/human-typing-passage/HOVER";

/**
 * Prepare the keyed contacts once and evaluate only each hand's active press.
 * Wrist placement, digit shape, elbow hint and activation windows depend on the
 * immutable body, entry posture, contacts and skill interval of this plan. Each
 * posture still supplies fresh mutable joint, limb and digit records.
 * Parameter body: The performer whose measured digits place the wrist.
 * Parameter hold: The posture held throughout the sequence.
 * Parameter presses: Resolved contacts in authored order, with world points and
 * seconds.
 * Parameter span: The skill-derived press interval, seconds.
 * Parameter reach: The share of the interval spent approaching each contact.
 * Returns: The plan with its original press events and ground contacts.
 */
export function manipulatePlan(
  body: IAutoMovieMotionHumanBody,
  hold: IAutoMovieMotionHumanPosture,
  presses: readonly IAutoMovieMotionHumanManipulate.IPress[],
  span: number,
  reach: number,
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, null> {
  // The act lasts to the latest press's lift, which with authored times need
  // not be the last one named.
  const duration: number =
    Math.max(
      ...presses.map(
        (press: IAutoMovieMotionHumanManipulate.IPress): number => press.time,
      ),
    ) +
    reach * span;
  const hands: IHand[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  const errors: IAutoMovieMotionError[] = [];
  for (const side of ["left", "right"] as const) {
    const mine: IAutoMovieMotionHumanManipulate.IPress[] = presses.filter(
      (press: IAutoMovieMotionHumanManipulate.IPress): boolean =>
        press.side === side,
    );
    if (mine.length === 0) continue;
    const rotation: IAutoMovieQuaternion = AutoMovieMotionHumanHand.pressFacing(
      { side, from: hold.root, point: mine[0]!.site, normal: mine[0]!.normal },
    );
    const handBone: AutoMovieHumanoidBone = `${side}Hand`;
    const bones: readonly AutoMovieHumanoidBone[] = [handBone];
    const handFrame: IHumanPoseBones = preparePoseBones(body, bones);
    const bend: IAutoMovieVector3 = AutoMovieMotionHumanBend.prepareHang(
      body,
      side,
      0.1,
    )(hold);
    const wristOf: ReturnType<typeof AutoMovieMotionHumanHand.preparePressWrist> =
      AutoMovieMotionHumanHand.preparePressWrist(body, {
        side,
        rotation,
        hover: HUMAN_TYPING_PASSAGE_HOVER,
      });
    const shapeOf: ReturnType<typeof AutoMovieMotionHumanHand.preparePressShape> =
      AutoMovieMotionHumanHand.preparePressShape(body, {
        side,
        hover: HUMAN_TYPING_PASSAGE_HOVER,
      });
    const resolve: ReturnType<typeof prepareResolveHumanPosture> =
      prepareResolveHumanPosture(body, bones);
    const prepared: IPress[] = [];
    for (const press of mine) {
        const placed: ReturnType<typeof wristOf> = wristOf({
          digit: `${press.digit}Tip`,
          point: press.site,
          normal: press.normal,
          travel: press.depth,
        });
        warnings.push(...(placed.warnings ?? []));
        if (!placed.success) {
          errors.push(...placed.errors);
          continue;
        }
        const wrist: IAutoMovieVector3 = placed.value;
        const contact: IAutoMovieVector3 =
          AutoMovieEngineQuaternion.rotateVector(
            AutoMovieEngineQuaternion.inverse(rotation),
            AutoMovieEngineVector3.subtract(
              AutoMovieEngineVector3.addScaled(
                press.site,
                press.normal,
                -press.depth,
              ),
              wrist,
            ),
          );
        const goal: IAutoMovieHumanLimbGoal = {
          point: wrist,
          rotation,
          bend,
          elbow: "strain",
          contact,
        };
        const posed: IAutoMovieMotionHumanPosture = {
          ...hold,
          limbs:
            side === "left"
              ? { ...hold.limbs, leftArm: goal }
              : { ...hold.limbs, rightArm: goal },
        };
        const achieved: IAutoMovieResolvedBone = handFrame(
          resolve(posed).pose,
        )[AutoMovieEngineBoneIndex[handBone]]!;
        const shape: IAutoMovieMotionHumanHand.IPressShaped = shapeOf({
          digit: `${press.digit}Tip`,
          wrist: {
            point: achieved.worldPosition,
            rotation: achieved.worldRotation,
          },
          point: press.site,
          normal: press.normal,
        });
        prepared.push({
          press,
          ...shape,
          digit:
            `${side}${press.digit[0]!.toUpperCase()}${press.digit.slice(1)}` as AutoMovieHumanDigit,
          wrist,
          contact,
        });
    }
    if (prepared.length !== mine.length) continue;
    const ordered: IWindow[] = mine
      .map(
        (
          press: IAutoMovieMotionHumanManipulate.IPress,
          index: number,
        ): IWindow => ({
          from: press.time - reach * span,
          index,
        }),
      )
      .sort((a: IWindow, b: IWindow): number => a.from - b.from);
    // The last authored contact begun, not the last in time.
    const windows: IWindow[] = [];
    let latest: number = 0;
    for (const window of ordered) {
      latest = Math.max(latest, window.index);
      windows.push({ from: window.from, index: latest });
    }
    hands.push({
      side,
      rotation,
      prepared,
      wrist: prepared.map(({ wrist }: IPress, i: number): ReturnType<typeof AutoMovieEngineVector3.prepareLerp> =>
        AutoMovieEngineVector3.prepareLerp(
          prepared[Math.max(0, i - 1)]!.wrist,
          wrist,
        ),
      ),
      active: prepareActive(windows),
      bend,
    });
  }
  const notices: Pick<ReturnType<typeof manipulatePlan>, "warnings"> = warnings.length === 0 ? {} : { warnings };
  if (errors.length !== 0) return { success: false, errors, value: null, ...notices };
  const contacts: IAutoMovieMotionHumanContactWindow[] = (
    ["leftFoot", "rightFoot"] as const
  ).map(
    (part: ManipulatePlanContactsPart): IAutoMovieMotionHumanContactWindow => ({
      part,
      kind: "plant",
      start: 0,
      end: 1,
      support: { kind: "ground" },
    }),
  );
  const { share }: AutoMovieEngineMotionSampling.IMinimumJerk =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  return { success: true, ...notices, value: {
    end: duration,
    events: presses.map(
      (
        press: IAutoMovieMotionHumanManipulate.IPress,
        index: number,
      ): IAutoMovieMotionHumanActionPlan["events"][number] => ({
        name: `press${index + 1}`,
        time: press.time,
      }),
    ),
    contacts,
    posture: (t: number): IAutoMovieMotionHumanPosture => {
      const clamped: number = Math.min(duration, Math.max(0, t));
      const joints: IAutoMovieMotionHumanPosture["joints"] = { ...hold.joints };
      const limbs: IAutoMovieMotionHumanPosture["limbs"] = { ...hold.limbs };
      const digits: NonNullable<IAutoMovieMotionHumanPosture["digits"]> = {};
      for (const hand of hands) {
        const index: number = hand.active(clamped);
        const current: IPress = hand.prepared[index]!;
        const press: IAutoMovieMotionHumanManipulate.IPress = current.press;
        Object.assign(joints, current.joints);
        Object.assign(digits, current.lifted);
        const approach: number = share(
          Math.min(
            1,
            Math.max(
              0,
              (clamped - (press.time - reach * span)) / (reach * span),
            ),
          ),
        );
        const goal: IAutoMovieHumanLimbGoal = {
          point: hand.wrist[index]!(approach),
          rotation: hand.rotation,
          bend: hand.bend,
          elbow: "strain",
          contact: current.contact,
        };
        if (hand.side === "left") limbs.leftArm = goal;
        else limbs.rightArm = goal;
        const down: number =
          clamped < press.time
            ? approach * approach
            : 1 - share(Math.min(1, (clamped - press.time) / ((1 - reach) * span)));
        const lift: number =
          HUMAN_TYPING_PASSAGE_HOVER - (HUMAN_TYPING_PASSAGE_HOVER + press.depth) * down;
        digits[current.digit] = {
          point: AutoMovieEngineVector3.add(
            press.site,
            AutoMovieEngineVector3.scale(press.normal, lift),
          ),
          normal: press.normal,
          surface: "tip",
          contact: lift <= 0,
        };
      }
      return { ...hold, joints, limbs, digits };
    },
  } };
}

/**
 * The alternatives of `ManipulatePlanContactsPart`'s site.
 */
type ManipulatePlanContactsPart = "leftFoot" | "rightFoot";

/**
 * One immutable contact's placement and hand shape.
 */
interface IPress {
  press: IAutoMovieMotionHumanManipulate.IPress;
  wrist: IAutoMovieVector3;
  /**
   * Wrist-local pressed tip used to preserve contact when wrist rotation is
   * limited.
   */
  contact: IAutoMovieVector3;
  joints: IAutoMovieMotionHumanPosture["joints"];
  lifted: NonNullable<IAutoMovieMotionHumanPosture["digits"]>;
  digit: AutoMovieHumanDigit;
}

/**
 * A hand's contact windows and geometry, owned by its sequence plan.
 */
interface IHand {
  side: AutoMovieHumanSide;
  rotation: IAutoMovieQuaternion;
  bend: IAutoMovieVector3;
  prepared: readonly IPress[];
  wrist: readonly ((ratio: number) => IAutoMovieVector3)[];
  active: (t: number) => number;
}

/**
 * The last authored contact active from this time onward, in seconds.
 */
interface IWindow {
  from: number;
  index: number;
}

/**
 * Find the last begun approach; the first contact is the pre-approach default.
 */
function prepareActive(
  windows: readonly IWindow[],
): (t: number) => number {
  const after: (t: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAfter(
      windows.length,
      (index: number): number => windows[index]!.from,
    );
  return (t: number): number => {
    const low: number = after(t);
    return low === 0 ? 0 : windows[low - 1]!.index;
  };
}
