import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import { readPreparedHumanPlan } from "../../action-preparation/readPreparedHumanPlan";
import { readHumanPropBinding } from "../../human-performance-reading/readHumanPropBinding";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  AutoMovieHumanoidRegion,
  AutoMovieMotionHumanChannel,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanPoseBones } from "../../body-kinematics/IHumanPoseBones";
import { prepareCarryHumanPosture } from "../../body-kinematics/prepareCarryHumanPosture";
import { readSupportObservation } from "../../carrier-support/readSupportObservation";
import type { IHumanPreparedMaterialContactSite } from "../../material-contact/site/IHumanPreparedMaterialContactSite";
import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../../body-kinematics/prepareResolveHumanPosture";
import { HUMAN_FOOT_BEARING } from "../../foot-support/HUMAN_FOOT_BEARING";
import { HUMAN_MATERIAL_CONTACT_NORMAL } from "../../material-contact/geometry/HUMAN_MATERIAL_CONTACT_NORMAL";
import type { IHumanMaterialContactFace } from "../../material-contact/geometry/IHumanMaterialContactFace";
import type { IHumanMaterialContactSite } from "../../material-contact/geometry/IHumanMaterialContactSite";
import { prepareHumanMaterialContactBody } from "../../material-contact/geometry/prepareHumanMaterialContactBody";
import { prepareHumanMaterialContactFloorBones } from "../../material-contact/geometry/prepareHumanMaterialContactFloorBones";
import { prepareHumanMaterialContactWorld } from "../../material-contact/geometry/prepareHumanMaterialContactWorld";
import {
  prepareHumanMaterialContact,
} from "../../material-contact/site/prepareHumanMaterialContact";
import type { IHumanMaterialContactInterval } from "../../material-contact/timing/IHumanMaterialContactInterval";
import { prepareHumanMaterialContactIntervals } from "../../material-contact/timing/prepareHumanMaterialContactIntervals";
import { prepareHumanSampledTrajectory } from "../../posture-curves/sampling/prepareHumanSampledTrajectory";
import { CHANNELS } from "./prepare-dry-knee-support/CHANNELS";
import type { Context } from "./prepare-dry-knee-support/Context";
import type { IContact } from "./prepare-dry-knee-support/IContact";
import type { Measure } from "./prepare-dry-knee-support/Measure";
import { translate } from "./prepare-dry-knee-support/translate";

/**
 * Measure the held knee/shin exterior at the nominal landing, stance and
 * release of a kneel or crawl. Prepare a small pelvis correction where an
 * actual surface receives it, leaving toe and hand IK goals on their existing
 * targets. The selected surface follows its material frame.
 */
export function prepareDryKneeSupport(
  context: Context,
  plan: IAutoMovieMotionHumanActionPlan,
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, null> {
  const warnings: IAutoMovieMotionError[] = [];
  const errors: IAutoMovieMotionError[] = [];
  // Each declared window's prepared support, beside the window in the plan.
  const candidates: (IContact | undefined)[] = plan.contacts.map(
    (window: IAutoMovieMotionHumanContactWindow): IContact | undefined => {
      if (
        window.kind !== "bear" ||
        (window.part !== "leftLowerLeg" && window.part !== "rightLowerLeg")
      )
        return undefined;
      const side: AutoMovieHumanSide =
        window.part === "leftLowerLeg" ? "left" : "right";
      const bone: AutoMovieHumanoidBone = `${side}LowerLeg`;
      const names: readonly AutoMovieHumanoidBone[] = [bone];
      const start: number = window.start * plan.end;
      const end: number = window.end * plan.end;
      const support: IAutoMovieMotionHumanContactWindow.ISupport =
        window.support;
      if (support.kind === "ground") {
        const height: number = support.height ?? 0;
        const sample: ReturnType<typeof prepareHumanMaterialContactFloorBones> =
          prepareHumanMaterialContactFloorBones(context.body, names);
        return {
          window,
          side,
          start,
          end,
          up: 1,
          bones: preparePoseBones(context.body, names),
          sample: (bones: IAutoMovieResolvedBones): Measure | undefined =>
            sample(bones, height),
          world: (point: IAutoMovieVector3): IAutoMovieVector3 => ({
            ...point,
            y: height,
          }),
        };
      }
      if (support.kind !== "prop" || support.point === undefined)
        return undefined;
      const bound: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, support.subject, start);
      if (!bound.success) {
        errors.push(...bound.errors);
        return undefined;
      }
      const site: IHumanPreparedMaterialContactSite | undefined =
        prepareHumanMaterialContact(
          bound.value,
          support.point,
        )(context.offset);
      if (site === undefined) return undefined;
      const opened: ReturnType<typeof site.opening> = site.opening();
      warnings.push(...(opened.warnings ?? []));
      if (!opened.success) {
        errors.push(...opened.errors);
        return undefined;
      }
      const face: IHumanMaterialContactFace = opened.value;
      const up: number = AutoMovieEngineQuaternion.rotateVectorY(
        face.frame.rotation,
        HUMAN_MATERIAL_CONTACT_NORMAL,
      );
      if (up <= 0) return undefined;
      const sample: ReturnType<typeof prepareHumanMaterialContactBody> =
        prepareHumanMaterialContactBody(
          context.body,
          names,
          site.prepareContact(),
        );
      warnings.push(...(sample.warnings ?? []));
      if (!sample.success) {
        errors.push(...sample.errors);
        return undefined;
      }
      return {
        window,
        side,
        start,
        end,
        up,
        site,
        origin: face.frame,
        bones: preparePoseBones(context.body, names),
        sample: (bones: IAutoMovieResolvedBones): Measure | undefined =>
          sample.value(bones, face.frame),
        world: prepareHumanMaterialContactWorld(face),
      };
    },
  );
  const notices: Pick<ReturnType<typeof prepareDryKneeSupport>, "warnings"> =
    warnings.length === 0 ? {} : { warnings };
  if (errors.length !== 0) return { success: false, value: null, errors, ...notices };
  return { success: true, value: correctKnees(context, plan, candidates), ...notices };
}

/** Reuse admitted faces when the source plan binds its final posture. */
function correctKnees(
  context: Context,
  plan: IAutoMovieMotionHumanActionPlan,
  candidates: readonly (IContact | undefined)[],
): IAutoMovieMotionHumanActionPlan {
  const contacts: IContact[] = candidates.filter(
    (contact: IContact | undefined): contact is IContact =>
      contact !== undefined,
  );
  if (contacts.length === 0) return plan;

  const first: number = Math.min(
    ...contacts.map((contact: IContact): number => contact.start),
  );
  const last: number = Math.max(
    ...contacts.map((contact: IContact): number => contact.end),
  );
  const approach: number = Math.min(0.1, first);
  const release: number = Math.min(0.1, plan.end - last);
  const ending: readonly IContact[] = contacts.filter(
    (contact: IContact): boolean => contact.end === last,
  );
  const knees: IAutoMovieMotionHumanActionPlan.Read =
    plan.preparePosture?.(CHANNELS) ?? plan.posture;
  const resolve = prepareResolveHumanPosture(context.body);
  // Windows that overlap in time inspect one posed skeleton for both shins.
  // Bind that demand once here, only when such an overlap exists, and reuse
  // its parent frames as ozz LocalToModelJob (744eb9d9) does.
  const overlapping: boolean = contacts.some(
    (contact: IContact, index: number): boolean =>
      contacts
        .slice(index + 1)
        .some(
          (other: IContact): boolean =>
            other.start < contact.end && contact.start < other.end,
        ),
  );
  const pair: IHumanPoseBones | undefined = overlapping
    ? preparePoseBones(context.body, ["leftLowerLeg", "rightLowerLeg"])
    : undefined;
  // The classifier reads only each bearing side's knee and ankle (#4680).
  const bearingFrames: ReadonlyMap<AutoMovieHumanSide, IHumanPoseBones> =
    new Map(
      [...new Set(contacts.map((contact: IContact) => contact.side))].map(
        (side: AutoMovieHumanSide): [AutoMovieHumanSide, IHumanPoseBones] => [
          side,
          preparePoseBones(context.body, [`${side}LowerLeg`, `${side}Foot`]),
        ],
      ),
    );
  const ease = AutoMovieEngineMotionSampling.prepareMinimumJerk().share;
  const height: (t: number) => number[] = prepareHumanSampledTrajectory({
    start: first - approach,
    end: last + release,
    marks: contacts.flatMap((contact: IContact): number[] => [
      contact.start,
      contact.end,
    ]),
    sample: (t: number): readonly number[] => {
      const clamped: number = Math.min(last, Math.max(first, t));
      // After the last window, fade from its closing correction.
      const active: readonly IContact[] = clamped === last
        ? ending
        : contacts.filter(
            (contact: IContact): boolean =>
              contact.start <= clamped && clamped < contact.end,
          );
      const raw: IAutoMovieMotionHumanPosture = knees(clamped);
      let offset: number = 0;
      for (let i: number = 0; i < 3; ++i) {
        if (active.length === 0) break;
        const moved: IAutoMovieMotionHumanPosture = translate(raw, offset);
        const place: IHumanPoseBones =
          active.length === 1 || pair === undefined ? active[0]!.bones : pair;
        const bones: IAutoMovieResolvedBones = place(resolve(moved).pose);
        const clearances: number[] = active.flatMap(
          (contact: IContact): number[] => {
            const result: Measure | undefined = contact.sample(bones);
            return result === undefined ? [] : [result.clearance / contact.up];
          },
        );
        if (clearances.length === 0) break;
        const delta: number = Math.min(...clearances);
        if (Math.abs(delta) < HUMAN_FOOT_BEARING / 4) break;
        offset -= delta;
        if (Math.abs(offset) > context.body.measure.shankRadius) return [0];
      }
      const fade: number =
        approach === 0
          ? 1
          : ease((t - first + approach) / approach);
      const end: number =
        release === 0
          ? 1
          : 1 - ease((t - last) / release);
      return [offset * fade * end];
    },
    tolerance: { kind: "absolute", absolute: HUMAN_FOOT_BEARING / 4 },
    step: 1 / 60,
  });
  function posed(t: number): IAutoMovieMotionHumanPosture {
    return translate(knees(t), height(t)[0]!);
  }
  const windows: IAutoMovieMotionHumanContactWindow[] = plan.contacts.flatMap(
    (
      window: IAutoMovieMotionHumanContactWindow,
      index: number,
    ): IAutoMovieMotionHumanContactWindow[] => {
      const contact: IContact | undefined = candidates[index];
      if (contact === undefined) return [window];
      return prepareHumanMaterialContactIntervals(
        contact.start,
        contact.end,
      )(
        (t: number): number => {
          const bones: IAutoMovieResolvedBones = contact.bones(
            resolve(posed(t)).pose,
          );
          const candidate: Measure | undefined = contact.sample(bones);
          return candidate === undefined
            ? 1
            : Math.abs(candidate.clearance) - HUMAN_FOOT_BEARING;
        },
      ).map(
        ({
          start,
          end,
        }: IHumanMaterialContactInterval): IAutoMovieMotionHumanContactWindow => {
          const kneeBone: AutoMovieHumanoidBone = `${contact.side}LowerLeg`;
          const ankleBone: AutoMovieHumanoidBone = `${contact.side}Foot`;
          const place: IHumanPoseBones = bearingFrames.get(contact.side)!;
          const posture: IAutoMovieMotionHumanPosture = posed((start + end) / 2);
          const bones: IAutoMovieResolvedBones = place(resolve(posture).pose);
          const bearing: Measure = contact.sample(bones)!;
          const knee: IAutoMovieVector3 =
            bones[AutoMovieEngineBoneIndex[kneeBone]]!.worldPosition;
          const ankle: IAutoMovieVector3 =
            bones[AutoMovieEngineBoneIndex[ankleBone]]!.worldPosition;
          const point: IAutoMovieVector3 = contact.world(bearing.point);
          const onShin: boolean =
            AutoMovieEngineVector3.dot(
              AutoMovieEngineVector3.subtract(point, knee),
              AutoMovieEngineVector3.normalize(
                AutoMovieEngineVector3.subtract(ankle, knee),
              ),
            ) > context.body.measure.shankRadius;
          const region: AutoMovieHumanoidRegion =
            contact.side === "left"
              ? onShin
                ? "shinLeft"
                : "kneeLeft"
              : onShin
                ? "shinRight"
                : "kneeRight";
          return {
            ...window,
            start: start / plan.end,
            end: end / plan.end,
            region,
            material: bearing,
          };
        },
      );
    },
  );
  const carrier: IHumanMaterialContactSite | undefined = contacts[0]?.site;
  const origin: IAutoMovieRigidTransform | undefined = contacts[0]?.origin;
  const carry: ReturnType<typeof prepareCarryHumanPosture> | undefined = origin === undefined
    ? undefined
    : prepareCarryHumanPosture(origin);
  function prepareCorrected(
    read: IAutoMovieMotionHumanActionPlan.Read,
  ): IAutoMovieMotionHumanActionPlan.Read {
    return (t, projection, evaluation): IAutoMovieMotionHumanPosture => {
      const posture: IAutoMovieMotionHumanPosture = translate(
        read(t, projection, evaluation),
        height(t)[0]!,
      );
      if (carrier === undefined || carry === undefined) return posture;
      const frame: IAutoMovieRigidTransform | undefined = t === 0 ? origin :
        readSupportObservation(context, carrier.at(context.offset + t))?.frame;
      return frame === undefined ? posture : carry(posture)(frame);
    };
  }
  return {
    ...plan,
    contacts: windows,
    ...(plan.prepare === undefined ? {} : {
      prepare: (): ReturnType<typeof readPreparedHumanPlan> => {
        const settled: ReturnType<typeof readPreparedHumanPlan> = readPreparedHumanPlan(plan);
        return settled.success
          ? { ...settled, value: correctKnees(context, settled.value, candidates) }
          : settled;
      },
    }),
    posture: prepareCorrected(plan.posture),
    ...(plan.preparePosture === undefined
      ? {}
      : {
          preparePosture: (channels: readonly AutoMovieMotionHumanChannel[]) =>
            prepareCorrected(plan.preparePosture!(channels)),
        }),
  };
}
