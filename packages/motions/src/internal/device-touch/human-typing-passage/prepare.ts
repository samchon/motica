import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanFrame,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanTypeText,
  IAutoMovieMotionHumanVariation,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { readHumanPropBinding } from "../../human-performance-reading/readHumanPropBinding";

import { AutoMovieMotionHumanBend } from "../../../authoring/AutoMovieMotionHumanBend";
import { prepareHumanPart } from "../../action-preparation/prepareHumanPart";
import { prepareHumanPlan } from "../../action-preparation/prepareHumanPlan";
import { prepareHumanArmTargetSurfaceGoal } from "../../arm-targeting/prepareHumanArmTargetSurfaceGoal";
import { prepareHumanArmChainContinued } from "../../arm-trajectory/prepareHumanArmChainContinued";
import { HUMAN_BONES_SHOULDERS } from "../../body-kinematics/HUMAN_BONES_SHOULDERS";
import type { ISettling as IEaseHumanArmsSettling } from "../../body-kinematics/ease-human-arms/ISettling";
import { on as easeHumanArmsOn } from "../../body-kinematics/ease-human-arms/on";
import { prepareEased as easeHumanArmsPrepareEased } from "../../body-kinematics/ease-human-arms/prepareEased";
import { prepareSettling } from "../../body-kinematics/ease-human-arms/prepareSettling";
import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { contact as humanSupportFrameContact } from "../../carrier-support/human-support-frame/contact";
import { HumanHandShape } from "../../hand-kinematics/presets/HumanHandShape";
import { prepareRotation } from "../../hand-placement/human-hand/prepareRotation";
import { prepareHumanFramePoint } from "../../reference-frames/prepareHumanFramePoint";
import { prepareTypeTextPresses } from "../prepareTypeTextPresses";
import { typeTextTiming } from "../typeTextTiming";
import { FINGER_SLOPE as HUMAN_TYPING_PASSAGE_FINGER_SLOPE } from "./FINGER_SLOPE";
import { HEIGHT as HUMAN_TYPING_PASSAGE_HEIGHT } from "./HEIGHT";
import { HOVER as HUMAN_TYPING_PASSAGE_HOVER } from "./HOVER";
import { OUT as HUMAN_TYPING_PASSAGE_OUT } from "./OUT";
import { REACH as HUMAN_TYPING_PASSAGE_REACH } from "./REACH";
import { TRAVEL as HUMAN_TYPING_PASSAGE_TRAVEL } from "./TRAVEL";
import { key as humanTypingPassageKey } from "./key";
import { placeBoard as humanTypingPassagePlaceBoard } from "./placeBoard";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { readKeyboardMaterial } from "./readKeyboardMaterial";
import { prepareKeyboardClearance } from "./prepareKeyboardClearance";
import { prepareTypingJointTracks } from "./prepareTypingJointTracks";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/*
 * Typing a text on a keyboard from the posture the performer is in (seated at a
 * desk, or standing at a counter), pressing each key with an index fingertip.
 * The keyboard is the scene's prop: its `homeRow` contact places the keys, its
 * `keys` field must span the letter rows, and the typist faces it from its `+Z`
 * side (`AutoMovieArchetypeKeyboard.create`).
 *
 * Each key press is a goal: the index fingertip of the hand on that key's side
 * comes down onto the key's centre by the key's travel and lifts again, while
 * the other hand's fingertip hovers over its home key. Only the index
 * fingertips are contact surfaces of the body, so this is two-finger typing;
 * touch typing with every finger waits on fingertip surfaces for the other
 * fingers. The keys lie on the standard 19.05 mm pitch with the usual row
 * stagger (ISO/IEC 9995; rows offset by a quarter and three quarters of a key),
 * a QWERTY layout, the space bar two rows below the home row pressed by the
 * right hand where it lies under that hand's home key, the bar being wide
 * enough to strike anywhere; a key the layout lacks is refused.
 *
 * Time between presses comes from typing skill: skilled typists strike about
 * every 0.15 to 0.2 s and novices far slower (Salthouse 1986, Psychol Bull
 * 99:303). Everyday typists, two-finger and touch alike, type 34 to 79 words a
 * minute (Feit, Weir and Oulasvirta 2016, CHI '16, How We Type), five
 * characters a word, so the interval runs from 60 / (34 x 5) s, about 0.35 s,
 * for a novice to 60 / (79 x 5) s, about 0.15 s, for an elite on the `speed`
 * axis, with the cross-task timing variability of `HumanSkill.jitter`. Each
 * press takes the first 40 % of its interval to reach the key, moving from 15
 * mm above it, and the rest to lift; the key travels 4 mm (inside the 1.5 to 6
 * mm of ergonomic keyboard standards). The keyboard should sit near elbow
 * height with the elbows near 90 degrees (ANSI/HFES 100-2007): one whose home
 * row lies more than 0.15 m from the elbows' height, the shoulder joints' mean
 * height less the upper arm, or whose home keys lie beyond 0.95 of each arm's
 * reach from its shoulder is refused (both provisional). When the press after a
 * key on the same hand comes sooner than a whole interval, the reach and the
 * lift share that gap instead, so the fingertip moves on from the key it lifts
 * off. The body holds the posture it is entered in: each planted foot stays on
 * its floor and a seated body on its seat. No action cuts a typing. Events
 * `press1` to `pressN`, one per key.
 */

/**
 * Fit the selected hands to the keyboard and prepare their keystrokes.
 *
 * An overlay writes the selected arm and digit joints in the limb track
 * stage. A typing base carries the entry's planted feet and seat.
 *
 * @param context The typing's entry and variation streams.
 * @param props The keyboard, text, pause, hands and placement.
 * @returns The measured duration and part, or the text, pause or keyboard finding.
 */
export function prepare(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanHand.IPrepareTyping,
): IAutoMovieResult<IAutoMovieMotionHumanHand.IPreparedTyping, IAutoMovieMotionError, null> {
  const body: IAutoMovieMotionHumanBody = context.body;
  const m: IAutoMovieMotionHumanBody["measure"] = body.measure;
  const { text }: IAutoMovieMotionHumanHand.IPrepareTyping = props;
  const only: AutoMovieHumanSide | undefined =
    props.hands === "both" ? undefined : props.hands;
  const sides: readonly AutoMovieHumanSide[] =
    only === undefined ? ["left", "right"] : [only];
  const prop: ReturnType<typeof readHumanPropBinding> =
    readHumanPropBinding(context, props.keyboard);
  if (!prop.success) return prop;
  const read: IAutoMovieMotionHumanPropReader = prop.value;
  const board: ReturnType<typeof humanTypingPassagePlaceBoard> = humanTypingPassagePlaceBoard(
    read,
    props.keyboard,
    context.offset,
  );
  if (!board.success) return board;
  if (text.length === 0)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "text",
      value: text,
      reason: "Typing needs a text",
      fix: "give a text of at least one letter",
    }, context.entry.time);
  const keys: IAutoMovieMotionHumanTypeText.IKeyResult[] = [];
  for (const letter of text) {
    const placed: ReturnType<typeof humanTypingPassageKey> = humanTypingPassageKey(letter, context.entry.time);
    if (!placed.success) return placed;
    keys.push(only === undefined ? placed.value : { ...placed.value, side: only });
  }
  const material: ReturnType<typeof readKeyboardMaterial> = readKeyboardMaterial(read, context.offset);
  if (!material.success) return material;
  const keyboard: IAutoMovieMotionHumanTypeText.IBoard = board.value(material.value.frame);
  const hold: IAutoMovieMotionHumanPosture = context.entry.posture;
  const frame: IAutoMovieMotionHumanFrame = {
    origin: keyboard.at,
    yaw: keyboard.yaw,
  };

  // Fit: the home row near elbow height and within the arms' reach of the
  // shoulders, both read on the entry pose's own shoulder joints.
  const bones: IAutoMovieResolvedBones = preparePoseBones(
    body,
    HUMAN_BONES_SHOULDERS,
  )(context.entry.pose);
  const framePoint: ReturnType<typeof prepareHumanFramePoint> =
    prepareHumanFramePoint(frame);
  const shoulders: Record<AutoMovieHumanSide, IAutoMovieVector3> = {
    left: bones[AutoMovieEngineBoneIndex.leftUpperArm]!.worldPosition,
    right: bones[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition,
  };
  const elbow: number =
    (only === undefined
      ? (shoulders.left.y + shoulders.right.y) / 2
      : shoulders[only].y) - m.upperArm;
  if (Math.abs(keyboard.at.y - elbow) > HUMAN_TYPING_PASSAGE_HEIGHT)
    return withContactWarnings(refuseHumanMotion({
      kind: "reach",
      axis: "keyboard",
      value: keyboard.at.y,
      feasible: {
        kind: "range",
        minimum: elbow - HUMAN_TYPING_PASSAGE_HEIGHT,
        maximum: elbow + HUMAN_TYPING_PASSAGE_HEIGHT,
        unit: "m",
      },
      reason: `the keyboard stands ${(keyboard.at.y - elbow).toFixed(3)} m from the elbows' height; place it within ${HUMAN_TYPING_PASSAGE_HEIGHT} m of ${elbow.toFixed(3)} m`,
      fix: `place the keyboard within ${HUMAN_TYPING_PASSAGE_HEIGHT} m of the elbows' height`,
    }, context.entry.time), material);
  const leftHome: ReturnType<typeof humanTypingPassageKey> = humanTypingPassageKey("f", context.entry.time);
  if (!leftHome.success) return withContactWarnings(leftHome, material);
  const rightHome: ReturnType<typeof humanTypingPassageKey> = humanTypingPassageKey("j", context.entry.time);
  if (!rightHome.success) return withContactWarnings(rightHome, material);
  const home: Record<AutoMovieHumanSide, IAutoMovieVector3> = {
    left: leftHome.value.at,
    right: rightHome.value.at,
  };
  if (
    sides.some(
      (side: AutoMovieHumanSide): boolean =>
        AutoMovieEngineVector3.distance(
          framePoint(home[side]),
          shoulders[side],
        ) >
        HUMAN_TYPING_PASSAGE_REACH * (m.upperArm + m.forearm + m.hand),
    )
  )
    return withContactWarnings(refuseHumanMotion({
      kind: "reach",
      axis: "keyboard",
      value: null,
      reason: `the keyboard is beyond the arms' reach`,
      fix: "place the keyboard nearer, or approach it first",
    }, context.entry.time), material);

  const clearance: ReturnType<typeof prepareKeyboardClearance> = prepareKeyboardClearance(
    material.value,
    props.keyboard,
    framePoint,
    keys,
    sides.map((side: AutoMovieHumanSide): IAutoMovieVector3 => home[side]),
    context.offset,
  );
  if (!clearance.success) return withContactWarnings(clearance, material);

  const timed: ReturnType<typeof typeTextTiming> = typeTextTiming(
    { ...context, params: props },
    keys.length,
  );
  const warnings: IAutoMovieMotionError[] = [
    ...(material.warnings ?? []), ...(clearance.warnings ?? []), ...(timed.warnings ?? []),
  ];
  if (!timed.success) return withContactWarnings(timed, material, clearance);
  const { duration: end, events, interval, times, use }: typeof timed.value = timed.value;

  // Where each fingertip is at a time: on its current key, travelling
  // between keys in the hover plane, or pressing.
  const tips: ReturnType<typeof prepareTypeTextPresses> =
    prepareTypeTextPresses(
      keys,
      times,
      interval,
      home,
      frame,
      HUMAN_TYPING_PASSAGE_HOVER,
      HUMAN_TYPING_PASSAGE_TRAVEL,
    );

  // Each forearm approaches its home key from its shoulder. Align the
  // fingers with that approach so the wrist stays behind the index tip.
  function handRotation(side: AutoMovieHumanSide): IAutoMovieQuaternion {
    const rotate: ReturnType<typeof prepareRotation> =
      prepareRotation(side);
    const homePoint: IAutoMovieVector3 = framePoint(home[side]);
    const approach: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      homePoint,
      shoulders[side],
    );
    const planar: IAutoMovieVector3 =
      approach.x === 0 && approach.z === 0
        ? prepareHumanFramePoint({
            origin: { x: 0, y: 0, z: 0 },
            yaw: keyboard.yaw,
          })({ x: 0, y: 0, z: 1 })
        : AutoMovieEngineVector3.normalize({ ...approach, y: 0 });
    const fingers: IAutoMovieVector3 = {
      ...planar,
      y: HUMAN_TYPING_PASSAGE_FINGER_SLOPE,
    };
    return rotate({ fingers, palm: { x: 0, y: -1, z: 0 } });
  }
  const fingers: IAutoMovieMotionHumanPosture["joints"] = {
    ...(only === "right" ? {} : HumanHandShape("left", "point")),
    ...(only === "left" ? {} : HumanHandShape("right", "point")),
  };
  const joints: IAutoMovieMotionHumanPosture["joints"] = {
    ...hold.joints,
    ...fingers,
  };

  function prepareHand(
    side: AutoMovieHumanSide,
  ): (t: number) => IAutoMovieHumanLimbGoal {
    const bend: IAutoMovieVector3 = AutoMovieMotionHumanBend.prepareHang(
      body,
      side,
      HUMAN_TYPING_PASSAGE_OUT,
    )(hold);
    const rotation: IAutoMovieQuaternion = handRotation(side);
    const goal: ReturnType<typeof prepareHumanArmTargetSurfaceGoal> =
      prepareHumanArmTargetSurfaceGoal(body, side, "indexTip", "point");
    const tip: (t: number) => IAutoMovieVector3 = tips[side];
    return (t: number): IAutoMovieHumanLimbGoal =>
      goal({ point: tip(t), rotation: { ...rotation }, bend: { ...bend } });
  }
  const left: ReturnType<typeof prepareHand> | undefined =
    only === "right" ? undefined : prepareHand("left");
  const right: ReturnType<typeof prepareHand> | undefined =
    only === "left" ? undefined : prepareHand("right");

  // Each fingertip's goal at a second is fitted along the typing's trajectory,
  // each second continuing the swivel the trajectory chose before it, so an
  // elbow does not change its side between two key presses. Every press
  // instant is an instant of that trajectory, so its full key travel is
  // reached rather than blended away between two frames.
  const continued: ReturnType<typeof prepareHumanArmChainContinued> =
    prepareHumanArmChainContinued(
      body,
      end,
      (t: number): IAutoMovieMotionHumanPosture => {
        const at: number = Math.min(end, Math.max(0, t));
        return {
          ...hold,
          joints: { ...joints },
          limbs: {
            ...hold.limbs,
            ...(left === undefined ? {} : { leftArm: left(at) }),
            ...(right === undefined ? {} : { rightArm: right(at) }),
          },
        };
      },
      sides,
      undefined,
      times,
    );
  if (!continued.success) return withContactWarnings(continued, { warnings });
  const typing: (t: number) => IAutoMovieMotionHumanPosture = continued.value;
  warnings.push(...(continued.warnings ?? []));
  const notices: Pick<typeof timed, "warnings"> = warnings.length === 0 ? {} : { warnings };
  // A hand entered off the keyboard (farther than the audit's skin from
  // where the typing's trajectory lays it at the start) settles onto its home
  // key over the lead before the first press: its arm and digits eased from
  // the entered ones onto the trajectory by an IK weight rising from nothing
  // (`easeHumanArms`), instead of snapping there in the entry's cut.
  const lead: number = times[0] ?? 0;
  const settling: IEaseHumanArmsSettling =
    lead > 0
      ? prepareSettling(body)(typing(0), context.entry.pose)
      : { sides: {}, joints: {} };
  const settles: boolean =
    settling.sides.left === true || settling.sides.right === true;
  const eased: ReturnType<typeof easeHumanArmsPrepareEased> | undefined =
    settles
      ? easeHumanArmsPrepareEased(
          body,
          easeHumanArmsOn(settling),
          (bone: AutoMovieHumanoidBone) => settling.joints[bone],
          (): undefined => undefined,
        )
      : undefined;
  const { share }: AutoMovieEngineMotionSampling.IMinimumJerk =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  function posture(t: number): IAutoMovieMotionHumanPosture {
    const at: IAutoMovieMotionHumanPosture = typing(t);
    if (eased === undefined || t >= lead) return at;
    return eased(at, share(Math.max(0, t) / lead));
  }
  const variations: readonly IAutoMovieMotionHumanVariation.IUse[] = [use];
  if (props.placement === "overlay")
    return {
      success: true,
      value: {
        end,
        part: prepareHumanPart({
          events,
          variations,
          tracks: prepareTypingJointTracks(
            posture,
            end,
            times,
            sides,
            Object.keys(fingers) as AutoMovieHumanoidBone[],
          ),
        }),
      },
      ...notices,
    };

  const contacts: IAutoMovieMotionHumanPreparedContact[] = [];
  for (const side of ["left", "right"] as const)
    if (context.entry.feet[side].planted)
      contacts.push({
        part: `${side}Foot`,
        kind: "plant",
        start: 0,
        end: 1,
        support: humanSupportFrameContact(context, `${side}Foot`),
      });
  if (context.entry.base.kind === "seated")
    contacts.push({
      part: "seat",
      kind: "seat",
      start: 0,
      end: 1,
      support: humanSupportFrameContact(context, "seat"),
    });
  return {
    success: true,
    value: { end, part: prepareHumanPlan({ end, events, variations, contacts, posture }) },
    ...notices,
  };
}
