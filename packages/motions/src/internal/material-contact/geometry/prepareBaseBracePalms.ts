import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBalance,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanFrame,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBalance } from "../../../authoring/AutoMovieMotionHumanBalance";
import { AutoMovieMotionHumanBearing } from "../../../authoring/AutoMovieMotionHumanBearing";
import { AutoMovieMotionHumanFrame } from "../../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanHandFrame } from "../../../authoring/AutoMovieMotionHumanHandFrame";
import { AutoMovieMotionHumanPosture } from "../../../posture/AutoMovieMotionHumanPosture";
import { HUMAN_ARM_CLEARANCE_DIGITS } from "../../arm-clearance/HumanArmClearance";
import { prepareHandReach } from "../../body-kinematics/prepareHandReach";
import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { prepareOffset as humanHandPrepareOffset } from "../../hand-placement/human-hand/prepareOffset";
import { humanValidationFailure } from "../../human-refusal-diagnostics/humanValidationFailure";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { joinHumanParts } from "../../part-composition/joinHumanParts";
import { prepareBasePhaseSupport } from "../../phase-clock/prepareBasePhaseSupport";
import { prepareHumanBeneathObservation } from "../../reference-frames/prepareHumanBeneathObservation";
import { readHumanFrameProp } from "../../reference-frames/readHumanFrameProp";
import { BRACE_PALM_OPPOSITION } from "./BRACE_PALM_OPPOSITION";
import { HUMAN_MATERIAL_CONTACT_NORMAL } from "./HUMAN_MATERIAL_CONTACT_NORMAL";
import type { IBracePalm } from "./IBracePalm";
import { prepareHumanMaterialContactBody } from "./prepareHumanMaterialContactBody";
import { prepareHumanMaterialContactPoint } from "./prepareHumanMaterialContactPoint";

/** Bind the two stationary pads, then fit the palms on the lowered stance. */
export function prepareBaseBracePalms<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  phases: IAutoMovieMotionHumanPhases<Instant>,
  time: Instant,
  pads: NonNullable<IAutoMovieMotionHumanBase.IBrace<Instant>["palms"]>,
  set: number,
  correction: IAutoMovieMotionHumanBalance.Window,
): IAutoMovieResult<
  (stance: IAutoMovieMotionHumanPreparedPart) => IAutoMovieResult<
    IAutoMovieMotionHumanPreparedPart,
    IAutoMovieMotionError
  >,
  IAutoMovieMotionError,
  null
> {
  const body: IAutoMovieMotionHumanBody = context.body;
  const end: number = phases.end;
  if (set >= end)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "time",
      value: set,
      reason: `the pads need a bearing interval after set at ${set} s`,
      fix: "put the set instant before the end of the phases",
    }], set);
  if (pads.left.prop === pads.right.prop && pads.left.site === pads.right.site)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "palms",
      value: pads,
      reason: "both palms name the same pad",
      fix: "give each palm its own named pad",
    }], set);
  if (context.carrier !== undefined || correction !== null)
    return humanValidationFailure(context, [{
      kind: "base",
      axis: "palms",
      value: pads,
      reason: "the palm bearings need a stationary held stance",
      fix: "brace from stationary foot plants with no active balance correction",
    }], set);
  const footwork: ReturnType<typeof prepareBasePhaseSupport> = prepareBasePhaseSupport(context, end);
  if (!footwork.success) return footwork;
  const left: ReturnType<typeof bind> = bind("left");
  const right: ReturnType<typeof bind> = bind("right");
  if (!left.success || !right.success)
    return withContactWarnings({
      success: false, value: null,
      errors: [...(left.success ? [] : left.errors), ...(right.success ? [] : right.errors)],
    }, footwork, left, right);
  const contacts: readonly IBracePalm[] = [left.value, right.value];
  const display: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
    AutoMovieMotionHumanPosture.prepareDisplay(body, context.entry.pose);
  const bones: ReturnType<typeof preparePoseBones> = preparePoseBones(
    body,
    contacts.flatMap(
      ({ bones }: IBracePalm): readonly AutoMovieHumanoidBone[] => bones,
    ),
  );
  const balance: ReturnType<typeof AutoMovieMotionHumanBalance.prepareMeasure> =
    AutoMovieMotionHumanBalance.prepareMeasure(context);

  return withContactWarnings({ success: true, value: fit }, footwork, left, right);

  function fit(
    stance: IAutoMovieMotionHumanPreparedPart,
  ): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError> {
    const lowered: IAutoMovieMotionHumanActionContext =
      AutoMovieMotionHumanAuthoring.over(context, [stance]);
    const warnings: IAutoMovieMotionError[] = [];
    const bearings: IAutoMovieMotionHumanPreparedPart[] = [];
    for (const { side, target } of contacts) {
      const fitted: ReturnType<typeof AutoMovieMotionHumanBearing.bear> =
        AutoMovieMotionHumanBearing.bear(lowered, {
          phases,
          effector: { type: "hand", side, surface: "palm" },
          target,
          start: time,
          load: {
            type: "segments",
            segments: [`${side}LowerArm`, `${side}Hand`],
            share: 1,
          },
        });
      warnings.push(...(fitted.warnings ?? []));
      if (!fitted.success) return declined(fitted.errors);
      bearings.push(fitted.value);
    }
    const observed: ReturnType<ReturnType<typeof prepareHumanBeneathObservation>> = prepareHumanBeneathObservation(
      AutoMovieMotionHumanAuthoring.over(lowered, bearings),
    )(set);
    if (observed.warnings !== undefined) warnings.push(...observed.warnings);
    if (!observed.success) return declined(observed.errors);
    const held: IAutoMovieMotionHumanPosture = observed.value;
    const shown: IAutoMovieResolvedBones = bones(display(held));
    const certified: IAutoMovieMotionHumanPreparedPart[] = [];
    for (const [index, { side, check }] of contacts.entries()) {
      const measured: ReturnType<typeof check> = check(shown);
      warnings.push(...(measured.warnings ?? []));
      if (!measured.success) return declined(measured.errors);
      const material: IAutoMovieMotionHumanContactWindow.IMaterial = measured.value;
      const bearing: IAutoMovieMotionHumanPreparedPart = bearings[index]!;
      certified.push({
        ...bearing,
        contacts: bearing.contacts.map((window) =>
          window.part === `${side}Hand` && window.kind === "bear"
            ? { ...window, material }
            : window,
        ),
      });
    }
    const { margin }: IAutoMovieMotionHumanBalance.IMeasured =
      balance({ posture: held });
    if (margin < 0)
      return declined(humanValidationFailure(context, [{
        kind: "base",
        axis: "palms",
        value: margin,
        feasible: { kind: "range", minimum: 0, maximum: null, unit: "m" },
        reason: `with both palms on their pads at ${set} s the centre of mass is outside the planted soles`,
        fix: "place the pads where the lowered stance can reach them while balanced",
      }], set).errors);
    return {
      success: true,
      value: joinHumanParts([stance, ...certified]),
      ...(warnings.length === 0 ? {} : { warnings }),
    };

    function declined(
      errors: readonly IAutoMovieMotionError[],
    ): IAutoMovieResult.IFailure<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError> {
      return {
        success: false,
        value: stance,
        errors,
        ...(warnings.length === 0 ? {} : { warnings }),
      };
    }
  }

  function bind(side: AutoMovieHumanSide): IAutoMovieResult<IBracePalm, IAutoMovieMotionError, null> {
    const pad: IAutoMovieMotionHumanBase.IBracePad = pads[side];
    const axis: string = `palms.${side}`;
    const prop: IAutoMovieMotionHumanPropReader | undefined =
      readHumanFrameProp(context, pad.prop);
    if (
      context.entry.holds[side] !== undefined ||
      prop?.prop.fixed !== true ||
      prop.restsThrough?.(context.offset + end) !== true
    )
      return humanValidationFailure(context, [{
        kind: "affordance",
        axis,
        value: pad,
        reason: "a palm bearing needs a free hand and a fixture proven stationary through the hold",
        fix: "free the hand and name a stationary fixture in the performance",
      }], set);
    const opening: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareFace>> =
      AutoMovieMotionHumanFrame.prepareFace(context, pad)(set);
    if (!opening.success) return opening;
    const face: IAutoMovieMotionHumanFrame.IFace | null = opening.value;
    if (face === null)
      return withContactWarnings(humanValidationFailure(context, [{
        kind: "affordance",
        axis,
        value: pad,
        reason: "the named pad has no finite receiving face",
        fix: "give the pad a finite outline or positive width and depth",
      }], set), opening);
    const outward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      face.frame.rotation,
      HUMAN_MATERIAL_CONTACT_NORMAL,
    );
    const locate: ReturnType<typeof prepareHumanMaterialContactPoint> =
      prepareHumanMaterialContactPoint(face);
    const palm: ReturnType<typeof AutoMovieMotionHumanHandFrame.prepareOf> =
      AutoMovieMotionHumanHandFrame.prepareOf(body, side, "palm", "flat");
    const handBone: AutoMovieHumanoidBone = `${side}Hand`;
    const fingers: AutoMovieHumanoidBone[] = body.colliders.bones.filter(
      (bone: AutoMovieHumanoidBone): boolean =>
        bone.startsWith(side) && HUMAN_ARM_CLEARANCE_DIGITS.test(bone),
    );
    const identity: ReturnType<typeof AutoMovieEngineQuaternion.identity> =
      AutoMovieEngineQuaternion.identity();
    const localPalm: IAutoMovieMotionHumanHand.IFrame =
      humanHandPrepareOffset(body, side, "palm", "flat")();
    // Leave room for the palm heel and fingers beyond the anatomical socket.
    const reach: ReturnType<ReturnType<typeof prepareHandReach>> =
      prepareHandReach(body, side, "palm", "flat")(context.entry.posture);
    const standoff: number = Math.max(0, reach(identity, localPalm.normal));
    const query: ReturnType<typeof AutoMovieEnginePhysics.preparePhysicalShapeFaceContact> =
      AutoMovieEnginePhysics.preparePhysicalShapeFaceContact(
        { position: { x: 0, y: 0, z: 0 }, rotation: identity },
        face.outline,
      );
    const palmContact: ReturnType<typeof prepareHumanMaterialContactBody> =
      prepareHumanMaterialContactBody(body, [handBone], query);
    if (!palmContact.success) return withContactWarnings(palmContact, opening);
    const fingerContact: ReturnType<typeof prepareHumanMaterialContactBody> =
      prepareHumanMaterialContactBody(body, fingers, query);
    if (!fingerContact.success) return withContactWarnings(fingerContact, opening);
    return withContactWarnings({ ...palmContact, value: {
      side,
      bones: [handBone, ...fingers],
      target: {
        type: "offset",
        of: { type: "site", entity: pad.prop, site: pad.site },
        transform: { position: { x: 0, y: standoff, z: 0 }, rotation: identity },
      },
      check(shown: IAutoMovieResolvedBones): ReturnType<IBracePalm["check"]> {
        const hand: IAutoMovieMotionHumanHand.IFrame = palm(shown);
        const bearing: ReturnType<typeof locate> = locate(hand.point);
        const gap: number =
          bearing === undefined ? Infinity : AutoMovieEngineVector3.length(bearing.point);
        const opposition: number = AutoMovieEngineVector3.dot(hand.normal, outward);
        const material: ReturnType<typeof palmContact.value> =
          palmContact.value(shown, face.frame);
        const digit: ReturnType<typeof fingerContact.value> =
          fingerContact.value(shown, face.frame);
        if (
          material === undefined ||
          gap > AutoMovieEngineFilmTolerance.SITE ||
          opposition > BRACE_PALM_OPPOSITION ||
          material.clearance > AutoMovieEngineFilmTolerance.SITE ||
          Math.min(material.clearance, digit?.clearance ?? Infinity) <
            -AutoMovieEngineFilmTolerance.RIGID
        )
          return humanValidationFailure(context, [{
            kind: "reach",
            axis,
            value: pad,
            reason: `the displayed palm at ${set} s misses the pad outline or contact bounds (${gap} m along the face, normal dot ${opposition}, palm clearance ${material?.clearance ?? "off face"}, finger clearance ${digit?.clearance ?? "off face"})`,
            fix: "place and face the pad so the palm can lie flat on it from the planted stance",
          }], set, hand.point);
        return { success: true, value: material };
      },
    } }, opening);
  }
}
