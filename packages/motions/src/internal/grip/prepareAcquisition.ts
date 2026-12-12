import { withContactWarnings } from "../partner-contact/withContactWarnings";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGrip,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { prepareAssembleHumanPosture } from "../body-kinematics/prepareAssembleHumanPosture";
import { prepareCloseHumanGrip } from "../grasp-target/prepareCloseHumanGrip";
import { HUMAN_GRIP_CLOSING } from "../grasp/HUMAN_GRIP_CLOSING";
import type { ISelectiveSetDownGripMeasure } from "../grasp/ISelectiveSetDownGripMeasure";
import { mapHumanGripGeometryFinding } from "../grasp/mapHumanGripGeometryFinding";
import { prepareHumanGripMaterial } from "../grasp/prepareHumanGripMaterial";
import { prepareSelectiveSetDownGripMeasure } from "../grasp/prepareSelectiveSetDownGripMeasure";
import { humanOutgoingTrackSecond } from "../prepared-track-sampling/humanOutgoingTrackSecond";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import type { IGrasp } from "./IGrasp";
import { acquiredGrip } from "./acquiredGrip";
import { readGripSocket } from "./readGripSocket";

/** Verify the material digits on the wrist the prepared arm displays. */
export function prepareAcquisition<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanGrip.IOn<Instant>,
  grasp: IGrasp,
  closed: number,
): (part: IAutoMovieMotionHumanPreparedPart) => IAutoMovieResult<IGrasp | undefined, IAutoMovieMotionError, null> {
  const { body } = context;
  const hand = `${props.side}Hand` as const;
  const index = AutoMovieEngineBoneIndex[hand];
  const read = body.poseResolution.prepareBones([hand]);
  const assemble = prepareAssembleHumanPosture(body);
  const close = prepareCloseHumanGrip(body, props.side, grasp.kind);
  const digits = props.digits?.close ?? HUMAN_GRIP_CLOSING[grasp.kind];
  const target: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> =
    AutoMovieMotionHumanFrame.prepareAt(context, { target: props.target })(closed);
  if (!target.success) return (): typeof target => target;
  const local: ReturnType<typeof AutoMovieEngineRigidTransform.prepareRelative> =
    AutoMovieEngineRigidTransform.prepareRelative(target.value);
  const rest = readGripSocket(body, props.side);
  const colliders = grasp.colliders ?? [];
  const material = grasp.fixedWrist === true
    ? prepareHumanGripMaterial(body, props.side, colliders)
    : undefined;
  const box =
    grasp.opposedPads === true && colliders[0]?.shape.kind === "box"
      ? colliders[0]
      : undefined;
  const measure =
    box === undefined
      ? undefined
      : prepareSelectiveSetDownGripMeasure(body, props.side);
  return (part: IAutoMovieMotionHumanPreparedPart): IAutoMovieResult<IGrasp | undefined, IAutoMovieMotionError, null> => {
    const posed: ReturnType<ReturnType<typeof prepareHumanBeneathObservation>> = prepareHumanBeneathObservation(
      AutoMovieMotionHumanAuthoring.over(context, [part]),
    )(humanOutgoingTrackSecond(closed, props.phases.end));
    if (!posed.success) return withContactWarnings(posed, target);
    const pose: ReturnType<typeof assemble>["pose"] = assemble(posed.value).pose;
    const bone = read.map(pose)[index]!;
    const wrist = { point: bone.worldPosition, rotation: bone.worldRotation };
    let held: IGrasp["fingers"];
    const warnings: IAutoMovieMotionError[] = [...(target.warnings ?? []), ...(posed.warnings ?? [])];
    if (box?.shape.kind === "box" && measure !== undefined) {
      const fingers = grasp.fingers ?? {};
      const bones = body.poseResolution.resolveMap({
        ...pose,
        joints: [
          ...pose.joints.filter(({ bone }) => fingers[bone] === undefined),
          ...Object.entries(fingers).map(([bone, angles]) =>
            body.projection.values(
              bone as AutoMovieHumanoidBone,
              angles[0],
              angles[1],
              angles[2],
            ),
          ),
        ],
      });
      const received = measure(bones);
      const contact: ReturnType<ISelectiveSetDownGripMeasure["selected"]> = received.selected(box.shape, box.frame);
      for (const source of contact.warnings ?? [])
        warnings.push(mapHumanGripGeometryFinding(source, context.offset + closed, context.subject));
      if (!contact.success)
        return { success: false, value: null, errors: contact.errors.map((source: (typeof contact.errors)[number]): IAutoMovieMotionError => mapHumanGripGeometryFinding(source, context.offset + closed, context.subject)), warnings };
      if (!contact.value || !received.clear(box.shape, box.frame))
        return { success: true, value: undefined, warnings };
      held = fingers;
    } else {
      const fingers = close(wrist, colliders);
      const touches = (digit: IAutoMovieMotionHumanGrip.Digit): boolean =>
        (fingers.gaps[digit] ?? Infinity) <= AutoMovieEngineFilmTolerance.SITE;
      if (
        digits.some((digit) =>
          (fingers.gaps[digit] ?? -Infinity) < -AutoMovieEngineFilmTolerance.RIGID,
        )
      )
        return { success: true, value: undefined, warnings };
      if (digits.includes("Thumb") && !touches("Thumb")) return { success: true, value: undefined, warnings };
      if (
        digits.some((digit) => digit !== "Thumb") &&
        !digits.some((digit) => digit !== "Thumb" && touches(digit))
      )
        return { success: true, value: undefined, warnings };
      if (material?.(wrist, fingers.joints) === false) return { success: true, value: undefined, warnings };
      held = fingers.joints;
    }
    return { success: true, value: acquiredGrip(grasp, props.target, local, rest, wrist, held), warnings };
  };
}
