import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanRopeTraverseRope,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanEntry } from "../../authoring/AutoMovieMotionHumanEntry";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanObject } from "../../perform/AutoMovieMotionHumanObject";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { readStagedHangHold } from "../suspension-exercise/readStagedHangHold";
import type { IEnteredStation } from "./prepare-monkey-traverse-entry/IEnteredStation";
import type { IMonkeyTraverseEntry } from "./prepare-monkey-traverse-entry/IMonkeyTraverseEntry";
import type { ILine } from "./rope-line/ILine";
import { refusal } from "./rope-line/refusal";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Read the four stationary contacts that are still borne at the prior action's end. */
export function prepareMonkeyTraverseEntry(
  context: IAutoMovieMotionHumanActionContext,
  route: IAutoMovieMotionHumanRopeTraverseRope,
  line: ILine,
): IAutoMovieResult<IMonkeyTraverseEntry, IAutoMovieMotionError, null> {
  const { entry, body }: IAutoMovieMotionHumanActionContext = context;
  const { from }: IAutoMovieMotionHumanEntryState = entry;
  if (from === undefined || entry.pose.root === null || from.motion.ends?.kind !== "hanging")
    return refuse("base", "a placed hanging action must supply the opening supports");
  if (entry.time !== from.offset + from.motion.end)
    return refuseHumanMotion({
      kind: "cut",
      axis: "cut",
      value: from.share,
      reason: "the crawl continues immediately from the preceding hanging action's natural end",
      fix: "let the preceding crawl finish and start the continuation at that instant",
    }, entry.time);

  const bones: IAutoMovieResolvedBones = preparePoseBones(body, [
    "hips", "head", "leftHand", "rightHand", "leftToes", "rightToes",
  ])(entry.pose);
  const ahead: number = AutoMovieEngineVector3.dot(
    AutoMovieEngineVector3.subtract(
      bones[AutoMovieEngineBoneIndex.head]!.worldPosition,
      bones[AutoMovieEngineBoneIndex.hips]!.worldPosition,
    ),
    line.axis,
  );
  if (Math.sign(route.along) * ahead <= AutoMovieEngineFilmTolerance.SITE)
    return refusal("along", route.along, "the crawl must continue toward the entered head", entry.time);

  const leftHand: ReturnType<typeof read> = read("hand", "left");
  if (!leftHand.success) return leftHand;
  const rightHand: ReturnType<typeof read> = read("hand", "right");
  if (!rightHand.success) return withContactWarnings(rightHand, leftHand);
  const leftFoot: ReturnType<typeof read> = read("foot", "left");
  if (!leftFoot.success) return withContactWarnings(leftFoot, leftHand, rightHand);
  const rightFoot: ReturnType<typeof read> = read("foot", "right");
  if (!rightFoot.success) return withContactWarnings(rightFoot, leftHand, rightHand, leftFoot);
  return withContactWarnings({ success: true, value: {
    hands: { left: leftHand.value, right: rightHand.value },
    feet: { left: leftFoot.value, right: rightFoot.value },
  } }, leftHand, rightHand, leftFoot, rightFoot);

  function read(type: "hand" | "foot", side: AutoMovieHumanSide): IAutoMovieResult<IEnteredStation, IAutoMovieMotionError, null> {
    const hand: boolean = type === "hand";
    const part = hand ? `${side}Hand` as const : `${side}Foot` as const;
    // Grip custody is kept apart from the entry's bearing-support list.
    const window: IAutoMovieMotionHumanContactWindow | undefined =
      from!.motion.contacts.find(({ part: name, kind, end }): boolean =>
        name === part && kind === (hand ? "grip" : "plant") && end === 1,
      );
    const support: IAutoMovieMotionHumanContactWindow.ISupport | undefined = window?.support;
    const entering: IAutoMovieMotionHumanEntryState.ISupport | null =
      AutoMovieMotionHumanEntry.support(context, part);
    const holding: string | undefined = entry.holds[side];
    if (support?.kind !== "prop" || support.subject !== route.rope ||
      (hand && holding !== undefined && holding !== route.rope) ||
      (!hand && (entering?.kind !== "plant" || entering.support.kind !== "prop" ||
        entering.support.subject !== support.subject || entering.support.point !== support.point)))
      return refuse(part, `the entered ${part} must still bear on the selected rope`);
    const target: ReturnType<typeof readStagedHangHold> = readStagedHangHold(
      route.rope,
      support.point,
    );
    if (target?.of.site !== route.line)
      return refusal("line", route.line, `the entered ${part} bears on a different site`, entry.time);

    const readHold: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> =
      AutoMovieMotionHumanFrame.prepareAt(context, { target })(0);
    if (!readHold.success) return readHold;
    const held: IAutoMovieVector3 = readHold.value.position;
    const shown: IAutoMovieVector3 = hand
      ? AutoMovieMotionHumanObject.prepareGrip(body, { side })(bones).position
      : bones[AutoMovieEngineBoneIndex[`${side}Toes`]]!.worldPosition;
    const station: number = AutoMovieEngineVector3.dot(
      AutoMovieEngineVector3.subtract(held, line.low),
      line.axis,
    );
    const onLine: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
      line.low,
      line.axis,
      Math.max(0, Math.min(line.length, station)),
    );
    if (AutoMovieEngineVector3.distance(held, onLine) > AutoMovieEngineFilmTolerance.REFINEMENT ||
      AutoMovieEngineVector3.distance(shown, held) > AutoMovieEngineFilmTolerance.SITE / 2)
      return withContactWarnings(refuse(part, `the displayed ${part} no longer meets its retained station`), readHold);
    return { ...readHold, value: { station, hold: { effector: { type, side }, target } } };
  }

  function refuse(value: string, reason: string): ReturnType<typeof refuseHumanMotion> {
    return refuseHumanMotion({
      kind: "base",
      axis: "base",
      value,
      reason,
      fix: "finish the preceding crawl with both grips and both foot hooks on the named bar",
    }, entry.time);
  }
}
