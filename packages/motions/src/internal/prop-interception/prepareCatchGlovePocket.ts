import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";

import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { preparePoint as humanHandPreparePoint } from "../hand-placement/human-hand/preparePoint";
import type { PocketContext } from "./prepare-catch-glove-pocket/PocketContext";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/*
 * A glove a catching hand wears, as a catch reads it: where its `pocket` stands
 * from the palm (`createGlove`'s contacts).
 */
/**
 * Where a glove's pocket stands from the palm of the hand that wears it, in
 * the hand's own axes, read at the action's entry: the glove rides the hand
 * rigidly, so the offset holds through the catch.
 * Parameter context: The action's context.
 * Parameter subject: The glove's prop subject.
 * Parameter sides: The catching hands.
 * Returns: The pocket from the palm in hand axes, metres, or the findings
 * for an unavailable pocket, an unworn glove or a two-handed reception.
 */
export function prepareCatchGlovePocket(
  context: Pick<IAutoMovieMotionHumanActionContext, PocketContext>,
  subject: string,
  sides: readonly AutoMovieHumanSide[],
): IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
  const bound: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, subject);
  if (!bound.success) return bound;
  const read: IAutoMovieMotionHumanPropReader = bound.value;
  const side: AutoMovieHumanSide = sides[0]!;
  const worn: Pick<IAutoMovieMotionHumanProp.IWorn, "subject" | "bone"> | undefined = read.wearerAt === undefined
    ? read.prop.worn
    : read.wearerAt(context.offset);
  if (
    sides.length !== 1 ||
    worn === undefined ||
    worn.subject !== context.subject ||
    worn.bone !== `${side}Hand`
  )
    return refuseHumanMotion({
      kind: "affordance",
      axis: "glove",
      value: subject,
      reason:
        sides.length !== 1
          ? "a glove catches in one hand, and this catch is two-handed"
          : `${subject} is not worn on ${context.subject}'s ${side} hand`,
      fix: `wear ${subject} on the catching hand (IHumanProp.worn on ${side}Hand), or catch bare-handed`,
    }, context.offset);
  const pocket: IAutoMovieAffordance | undefined = (
    read.prop.affordances ?? []
  ).find((a: IAutoMovieAffordance): boolean => a.id === "pocket");
  if (pocket === undefined)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "glove",
      value: subject,
      feasible: {
        kind: "alternatives",
        values: (read.prop.affordances ?? []).map(
          (a: IAutoMovieAffordance): string => a.id,
        ),
      },
      reason: `${subject} declares no pocket to catch in`,
      fix: "wear a glove that declares its pocket, as createGlove does",
    }, context.offset);
  const site: ReturnType<NonNullable<typeof read.prepareSite>> | undefined = read.prepareSite?.(pocket.id);
  const frame: ReturnType<NonNullable<typeof site>> = site === undefined
    ? readHumanValidation(context, (): IAutoMovieRigidTransform => read.frame(context.offset))
    : site(context.offset);
  if (!frame.success) return { ...frame, value: null };
  const at: IAutoMovieVector3 = site === undefined
    ? AutoMovieEngineVector3.add(
        frame.value.position,
        AutoMovieEngineQuaternion.rotateVector(frame.value.rotation, pocket.frame.translation),
      )
    : frame.value.position;
  const bones: IAutoMovieResolvedBones = preparePoseBones(context.body, [
    `${side}Hand`,
  ])(context.entry.pose);
  const palm: IAutoMovieVector3 = humanHandPreparePoint(
    context.body,
    side,
    "palm",
  )(bones);
  return { ...frame, value: AutoMovieEngineQuaternion.rotateVector(
    AutoMovieEngineQuaternion.inverse(
      bones[AutoMovieEngineBoneIndex[`${side}Hand`]]!.worldRotation,
    ),
    AutoMovieEngineVector3.subtract(at, palm),
  ) };
}
