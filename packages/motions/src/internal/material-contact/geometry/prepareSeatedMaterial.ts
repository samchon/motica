import { AutoMovieEngineQuaternion } from "@automovie/engine";
import { readHumanPropBinding } from "../../human-performance-reading/readHumanPropBinding";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanSeated,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanPoseBones } from "../../body-kinematics/IHumanPoseBones";
import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../../body-kinematics/prepareResolveHumanPosture";
import { HUMAN_FOOT_BEARING } from "../../foot-support/HUMAN_FOOT_BEARING";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { prepareHumanMaterialContactPosture } from "../posture/prepareHumanMaterialContactPosture";
import {
  prepareHumanMaterialContact,
} from "../site/prepareHumanMaterialContact";
import type { IHumanMaterialContactSnapshot } from "../site/IHumanMaterialContactSnapshot";
import { readHumanMaterialContactSnapshot } from "../site/readHumanMaterialContactSnapshot";
import { HUMAN_MATERIAL_CONTACT_NORMAL } from "./HUMAN_MATERIAL_CONTACT_NORMAL";
import { HUMAN_SEATED_MATERIAL_BONES } from "./HUMAN_SEATED_MATERIAL_BONES";
import type { IHumanMaterialContactFace } from "./IHumanMaterialContactFace";
import type { IHumanPreparedMaterialContactSite } from "../site/IHumanPreparedMaterialContactSite";
import type { ISeat as IPrepareSeatedMaterialSeat } from "./prepare-seated-material/ISeat";
import { refusal as prepareSeatedMaterialRefusal } from "./prepare-seated-material/refusal";
import { seatAffordance } from "./prepare-seated-material/seatAffordance";
import { prepareHumanMaterialContactRegions } from "./prepareHumanMaterialContactRegions";

/**
 * Bind an ordinary seat's actual receiving face and proximal body geometry.
 *
 * The face is the carrier's `point`, or the carrier's one `seat` affordance
 * when the seat names no point. A carrier with no seat affordance binds none;
 * one with several refuses until the seat names its point.
 */
export function prepareSeatedMaterial(
  context: Pick<IAutoMovieMotionHumanActionContext, "body" | "prop" | "offset" | "subject" | "handover">,
  seat: IAutoMovieMotionHumanSeated.ISeat,
): IAutoMovieResult<IPrepareSeatedMaterialSeat | undefined, IAutoMovieMotionError, null> {
  const carrier: string | undefined = seat.carrier;
  if (carrier === undefined) return { success: true, value: undefined };
  const bound: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, carrier);
  if (!bound.success) return bound;
  const reader: IAutoMovieMotionHumanPropReader = bound.value;
  const named: ReturnType<typeof seatAffordance> = seat.point === undefined
    ? seatAffordance(reader, context.offset)
    : { success: true, value: seat.point };
  if (!named.success) return withContactWarnings(named, bound);
  const point: string | undefined = named.value;
  if (point === undefined) return withContactWarnings({ ...named, value: undefined }, bound);
  const shared: IHumanMaterialContactSnapshot | undefined =
    seat.back === undefined || reader.snapshot === undefined
      ? undefined
      : readHumanMaterialContactSnapshot(reader, context.offset);
  const site: IHumanPreparedMaterialContactSite | undefined =
    prepareHumanMaterialContact(reader, point)(context.offset, shared);
  if (site === undefined) return withContactWarnings({ success: true, value: undefined }, bound, named);
  // The seat already reports the shared articulation. The backrest contributes
  // its own face findings while using that same pose and world transform.
  const backSample: IHumanMaterialContactSnapshot | undefined =
    shared?.diagnostics === undefined ? shared : {
      frame: shared.frame,
      posed: shared.posed,
      placed: shared.placed === undefined ? undefined : { ...shared.placed, diagnostics: undefined },
    };
  const back: IHumanPreparedMaterialContactSite | undefined =
    seat.back === undefined
      ? undefined
      : prepareHumanMaterialContact(
          reader,
          seat.backrest ?? "back",
        )(context.offset, backSample);
  const seatOpening: ReturnType<typeof site.opening> = site.opening();
  const backOpening: ReturnType<typeof site.opening> | undefined = back?.opening();
  if (!seatOpening.success || backOpening?.success === false)
    return withContactWarnings({
      success: false,
      value: null,
      errors: [
        ...(seatOpening.success ? [] : seatOpening.errors),
        ...(backOpening?.success === false ? backOpening.errors : []),
      ],
    }, bound, named, seatOpening, backOpening);
  const first: IHumanMaterialContactFace = seatOpening.value;
  const backFace: IHumanMaterialContactFace | undefined = backOpening?.value;
  const resolve: ReturnType<typeof prepareResolveHumanPosture> =
    prepareResolveHumanPosture(context.body);
  const placed: IHumanPoseBones = preparePoseBones(
    context.body,
    HUMAN_SEATED_MATERIAL_BONES,
  );
  const contact: ReturnType<typeof site.prepareContact> = site.prepareContact();
  const regions: ReturnType<typeof prepareHumanMaterialContactRegions> =
    prepareHumanMaterialContactRegions(context.body, contact);
  const backFit:
    | ReturnType<typeof prepareHumanMaterialContactPosture>
    | undefined =
    back === undefined
      ? undefined
      : prepareHumanMaterialContactPosture(context.body, back, [
          "spine",
          "chest",
        ]);
  if (!regions.success || backFit?.success === false)
    return withContactWarnings({
      success: false,
      value: null,
      errors: [
        ...(regions.success ? [] : regions.errors),
        ...(backFit?.success === false ? backFit.errors : []),
      ],
    }, bound, named, seatOpening, backOpening, regions, backFit);
  const pelvis: ReturnType<typeof regions.value> = regions.value(["hips"]);
  const left: ReturnType<typeof regions.value> = regions.value(["leftUpperLeg"]);
  const right: ReturnType<typeof regions.value> = regions.value(["rightUpperLeg"]);
  const vertical: number = AutoMovieEngineQuaternion.rotateVectorY(
    first.frame.rotation,
    HUMAN_MATERIAL_CONTACT_NORMAL,
  );
  if (vertical <= 0)
    return withContactWarnings(
      refuseHumanMotion(prepareSeatedMaterialRefusal("seat", point), context.offset, first.frame.position),
      bound, named, seatOpening, backOpening, regions, backFit,
    );
  const value: IPrepareSeatedMaterialSeat = {
    support: site.support,
    vertical,
    bearing: (
      posture: IAutoMovieMotionHumanPosture,
      t: number = context.offset,
    ): ReturnType<IPrepareSeatedMaterialSeat["bearing"]> => {
      const moving: ReturnType<typeof site.at> | undefined = t === context.offset ? undefined : site.at(t);
      if (moving?.success === false) return { ...moving, value: null };
      const face: IHumanMaterialContactFace = moving?.value ?? first;
      const bones: IAutoMovieResolvedBones = placed(resolve(posture).pose);
      const a: IAutoMovieMotionHumanContactWindow.IMaterial | undefined = left(
        bones,
        face.frame,
      );
      const b: IAutoMovieMotionHumanContactWindow.IMaterial | undefined = right(
        bones,
        face.frame,
      );
      if (a === undefined || b === undefined)
        return withContactWarnings({ success: true, value: undefined }, moving);
      const hip: IAutoMovieMotionHumanContactWindow.IMaterial | undefined =
        pelvis(bones, face.frame);
      const candidates: IAutoMovieMotionHumanContactWindow.IMaterial[] =
        hip === undefined ? [a, b] : [a, b, hip];
      const best: IAutoMovieMotionHumanContactWindow.IMaterial =
        candidates.reduce((a, b) => (b.clearance < a.clearance ? b : a));
      const patch: IAutoMovieVector3[] = candidates.flatMap(
        (candidate): readonly IAutoMovieVector3[] =>
          candidate.clearance - best.clearance > HUMAN_FOOT_BEARING
            ? []
            : (candidate.patch ?? [candidate.point]),
      );
      return withContactWarnings({ success: true, value: { ...best, patch } }, moving);
    },
    ...(back === undefined || backFit === undefined || backFace === undefined
      ? {}
      : {
          back: {
            support: back.support,
            bearing: (
              posture: IAutoMovieMotionHumanPosture,
            ): IAutoMovieMotionHumanContactWindow.IMaterial | undefined =>
              backFit.value(posture, backFace.frame),
          },
        }),
  };
  return withContactWarnings({ success: true, value }, bound, named, seatOpening, backOpening, regions, backFit);
}
