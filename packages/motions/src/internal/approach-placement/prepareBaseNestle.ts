import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineKinematics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import { readHumanPerformerBinding } from "../human-performance-reading/readHumanPerformerBinding";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionFrameTargetLink,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieSkeletonPoseResolution,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { prepareHumanRootTrack } from "../prepared-tracks/prepareHumanRootTrack";
import { UP } from "../reference-frames/UP";
import { prepareExternalHumanFrame } from "../reference-frames/prepareExternalHumanFrame";
import { PREPARE_BASE_NESTLE_INPUT as INPUT } from "./PREPARE_BASE_NESTLE_INPUT";
import { PREPARE_BASE_NESTLE_PARTS as PARTS } from "./PREPARE_BASE_NESTLE_PARTS";

/**
 * Translate the displayed entry across its support and attach at contact.
 *
 * The translation retains the support-plane height as in
 * floor/internal/lieTogetherShifted.ts. The settled root keeps its transform
 * relative to the receiving bone, as in three.js 55ac1a2,
 * src/core/Object3D.js (Object3D.attach, MIT).
 */
export function prepareBaseNestle<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.INestle<Instant>,
  entered: IAutoMovieMotionHumanPreparedPart,
): IAutoMovieResult<
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPreparedPart | null
> {
  const { phases, region, partner, partnerRegion }: IAutoMovieMotionHumanBase.INestle<Instant> = props;
  const start: number = phases.time(props.start);
  const end: number = phases.time(props.end);
  if (!(0 <= start && start < end && end <= phases.end))
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "end",
      value: end,
      reason: "the slide needs a positive window within the action",
      fix: "place the end after the start within the phases",
    }]);
  if (partner === context.subject)
    return humanValidationFailure(context, [{
      kind: "participant",
      axis: "partner",
      value: partner,
      reason: "the receiving region must belong to another performer",
      fix: "name the partner carrying the receiving region",
    }]);
  const gap: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(
    "gap", props.gap ?? 0, { kind: "range", minimum: 0, maximum: null, unit: "m" },
  );
  if (!gap.success) return humanValidationFailure(context, gap.errors);
  const { body, entry }: IAutoMovieMotionHumanActionContext = context;
  const surface: IAutoMovieMotionHumanBody["surfaces"]["regions"][typeof region] =
    body.surfaces.regions[region];
  const bone: AutoMovieHumanoidBone = surface.bone;
  const posed: IAutoMovieSkeletonPoseResolution.IBoneDemand = body.poseResolution.prepareBones(
    [bone],
  );
  const own: IAutoMovieVector3 =
    AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(surface)(
      posed.map(entry.pose)[AutoMovieEngineBoneIndex[bone]]!,
    );
  const site: IAutoMovieMotionFrameTargetSite =
    { type: "site", entity: partner, site: partnerRegion };
  const receiving: ReturnType<ReturnType<typeof prepareExternalHumanFrame>["at"]> =
    prepareExternalHumanFrame(context, site).at(end);
  if (!receiving.success) return { ...receiving, value: entered };
  const normal: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    receiving.value.rotation,
    UP,
  );
  const wanted: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
    receiving.value.position,
    normal,
    gap.value,
  );
  const slide: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(wanted, own);
  if (Math.abs(slide.y) > AutoMovieEngineFilmTolerance.SITE)
    return {
      ...humanValidationFailure(context, [{
        kind: "reach",
        axis: "region",
        value: slide.y,
        reason: "the contact would lift the body off its support or drive it into it",
        fix: "stage the two regions at the same bearing height",
      }], end, receiving.value.position),
      value: entered,
      ...(receiving.warnings === undefined ? {} : { warnings: receiving.warnings }),
    };
  const bound: ReturnType<typeof readHumanPerformerBinding> = readHumanPerformerBinding(context, partner, end);
  if (!bound.success) return {
    ...bound,
    value: entered,
    ...(receiving.warnings === undefined ? {} : { warnings: receiving.warnings }),
  };
  const partnerBone: AutoMovieHumanoidBone =
    bound.value.body.surfaces.regions[partnerRegion].bone;
  const target: IAutoMovieMotionFrameTargetLink =
    { type: "link", entity: partner, link: partnerBone };
  const carrier: ReturnType<ReturnType<typeof prepareExternalHumanFrame>["at"]> =
    prepareExternalHumanFrame(context, target).at(end);
  const warnings: IAutoMovieMotionError[] = [...(receiving.warnings ?? []), ...(carrier.warnings ?? [])];
  const notices: Pick<typeof carrier, "warnings"> = warnings.length === 0 ? {} : { warnings };
  if (!carrier.success) return { ...carrier, ...notices, value: entered };
  const opening: IAutoMovieVector3 = entry.pose.root?.translation ?? entry.posture.root;
  const rotation: IAutoMovieQuaternion = entry.pose.root?.rotation ?? humanPostureHeading(entry.posture);
  const closed: IAutoMovieVector3 = AutoMovieEngineVector3.add(opening, {
    ...slide,
    y: 0,
  });
  const settled: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareRelative(carrier.value)(
    {
      position: closed,
      rotation,
    },
  );
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    ...entered,
    inputs: [...entered.inputs, { name: INPUT, target }],
    tracks: [
      ...entered.tracks,
      prepareHumanRootTrack({
        start,
        end,
        position: [
          { type: "stop", time: start, value: opening },
          { type: "stop", time: end, value: closed },
        ],
        rotation: [{ type: "stop", time: start, value: rotation }],
      }),
      prepareHumanRootTrack({
        start: end,
        end: phases.end,
        input: INPUT,
        position: [{ type: "stop", time: end, value: settled.position }],
        rotation: [{ type: "stop", time: end, value: settled.rotation }],
      }),
    ],
    contacts: [
      ...entered.contacts,
      {
        part: PARTS[bone] ?? (bone.startsWith("left") ? "leftHand" : "rightHand"),
        kind: "bear",
        region,
        start: end / phases.end,
        end: 1,
        support: {
          kind: "person",
          type: "region",
          subject: partner,
          region: partnerRegion,
        },
        load: 0,
      },
    ],
  });
  return { success: true, value, ...notices };
}
