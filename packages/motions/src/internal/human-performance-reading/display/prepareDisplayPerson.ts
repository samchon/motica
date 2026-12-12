import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineBoneNames,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanPerformer,
  IAutoMoviePose,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
} from "@automovie/interface";

import type { IHumanPoseBones } from "../../body-kinematics/IHumanPoseBones";
import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { prepareReadHumanBones } from "../../frame-composition/prepareReadHumanBones";
import { prepareReadHumanFrame } from "../../frame-composition/prepareReadHumanFrame";
import { prepareReadSettledHumanPose } from "../../frame-composition/prepareReadSettledHumanPose";
import { prepareFrameRead } from "../../hand-placement/human-hand/prepareFrameRead";
import type { HumanPerformanceFrameReader } from "../HumanPerformanceFrameReader";
import type { IHumanFrame } from "../IHumanFrame";
import type { IPersonDemand } from "./IPersonDemand";
import type { IPersonSample } from "./IPersonSample";
import type { Show } from "./Show";
import type { DisplayedFrame } from "./prepare-display-person/DisplayedFrame";
import type { IDisplayPersonReader } from "./prepare-display-person/IDisplayPersonReader";
import { canonicalBoneSlots } from "./prepare-display-person/canonicalBoneSlots";
import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";
import type { Hand } from "../Hand";

/** Bind a person's requested pose, bones and hand geometry to their displayed frame. */
export function prepareDisplayPerson(
  demand: IPersonDemand,
  show: (subject: string) => Show | undefined,
): IAutoMovieResult<IDisplayPersonReader, IAutoMovieMotionError> {
  const errors: IAutoMovieMotionError[] = [];
  const { body, subject }: IAutoMovieMotionHumanPerformer =
    demand.person.performer;
  const required: AutoMovieHumanoidBone[] = [...(demand.bones ?? [])];
  const hands:
    | readonly ReturnType<typeof prepareFrameRead>[]
    | undefined = demand.hands?.flatMap(({ side, surface }: Hand): ReturnType<typeof prepareFrameRead>[] => {
    try {
      const hand: ReturnType<typeof prepareFrameRead> = prepareFrameRead(body, side, surface, "relaxed");
      const bones: readonly AutoMovieHumanoidBone[] = hand.requiredBones();
      if (
        bones.some(
          (bone: AutoMovieHumanoidBone): boolean => body.rest[AutoMovieEngineBoneIndex[bone]] === undefined,
        )
      )
        throw new TypeError("A required hand bone is unreachable");
      required.push(...bones);
      return [hand];
    } catch (error) {
      if (!(error instanceof TypeError)) throw error;
      errors.push(toHumanMotionError({
        kind: "affordance",
        axis: "handSurface",
        value: { side, surface },
        reason: `${subject} cannot display its ${side} ${surface}: ${error.message}`,
        fix: "choose a surface supplied by this performer's body",
      }));
      return [];
    }
  });
  const requested: number[] | undefined =
    demand.bones === undefined ? undefined : canonicalBoneSlots(demand.bones);
  const baseSlots: number[] = canonicalBoneSlots(required);
  const contactSlots: number[] = canonicalBoneSlots([
    ...required,
    ...demand.world,
  ]);
  const bones: IHumanPoseBones | undefined = demand.all
    ? preparePoseBones(body)
    : baseSlots.length === 0
      ? undefined
      : preparePoseBones(
          body,
          baseSlots.map((index) => AutoMovieEngineBoneNames[index]!),
        );
  const contactBones: IHumanPoseBones | undefined =
    demand.all || contactSlots.length === baseSlots.length
      ? bones
      : preparePoseBones(
          body,
          contactSlots.map((index) => AutoMovieEngineBoneNames[index]!),
        );
  const carrierBones: IHumanPoseBones[] = [];
  for (const bone of demand.carrierBones ?? [])
    carrierBones[AutoMovieEngineBoneIndex[bone]] = preparePoseBones(body, [bone]);
  const apply: Show | undefined =
    demand.pose || contactBones !== undefined ? show(subject) : undefined;
  const demandOnly: boolean =
    apply === undefined && !demand.pose && !demand.posture && carrierBones.length === 0;
  const direct = !demandOnly || bones === undefined
    ? undefined
    : prepareReadHumanBones(
        demand.person,
        demand.all
          ? undefined
          : baseSlots.map((index) => AutoMovieEngineBoneNames[index]!),
        bones,
      );
  const directContacts = contactBones === bones
    ? direct
    : !demandOnly || contactBones === undefined
      ? undefined
      : prepareReadHumanBones(
          demand.person,
          contactSlots.map((index) => AutoMovieEngineBoneNames[index]!),
          contactBones,
        );
  const poseOnly: boolean =
    !demand.posture && carrierBones.length === 0;
  const settledPose: ((t: number) => IAutoMoviePose) | undefined =
    direct === undefined && directContacts === undefined && poseOnly
      ? prepareReadSettledHumanPose(demand.person)
      : undefined;
  const frame: HumanPerformanceFrameReader | undefined =
    (direct !== undefined && (contactBones === undefined || directContacts !== undefined)) ||
    settledPose !== undefined
      ? undefined
      : prepareReadHumanFrame(demand.person);
  const value: IDisplayPersonReader = {
    sample(time: number, contacts: boolean): IPersonSample {
      const resolve: IHumanPoseBones | undefined = contacts
        ? contactBones
        : bones;
      if (!demand.pose && !demand.posture && resolve === undefined) return {};
      const read = contacts ? directContacts : direct;
      if (read !== undefined) return { bones: read(time) };
      if (settledPose !== undefined) {
        const raw: IAutoMoviePose = settledPose(time);
        const pose: IAutoMoviePose = apply?.(time, raw) ?? raw;
        return {
          pose,
          ...(resolve === undefined ? {} : { bones: resolve(pose) }),
        };
      }
      const sampled: IHumanFrame = frame!(time);
      if (!demand.pose && resolve === undefined) return { frame: sampled };
      const pose: IAutoMoviePose = apply?.(time, sampled.pose) ?? sampled.pose;
      return {
        frame: sampled,
        pose,
        ...(resolve === undefined ? {} : { bones: resolve(pose) }),
      };
    },
    carrier(time, bone, sample): IAutoMovieResolvedBones | undefined {
      const resolve: IHumanPoseBones | undefined = carrierBones[bone];
      if (resolve === undefined) return undefined;
      // Props follow the authored pose even while the person displays a bake.
      const authored: IAutoMoviePose = (sample.frame ??= frame!(time)).pose;
      if (authored === sample.pose && sample.bones?.[bone] !== undefined)
        return sample.bones;
      const resolved: IAutoMovieResolvedBones[] = (sample.carrierBones ??= []);
      return (resolved[bone] ??= resolve(authored));
    },
    project(time, sampled, active, events): DisplayedFrame {
      let selected: IAutoMovieResolvedBones | undefined;
      if (demand.all) selected = sampled.bones;
      else if (requested !== undefined) {
        const sparse: (IAutoMovieResolvedBone | undefined)[] = [];
        for (const slot of requested) sparse[slot] = sampled.bones?.[slot];
        selected = sparse;
      }
      return {
        subject,
        time,
        ...(demand.pose ? { pose: sampled.pose! } : {}),
        ...(demand.posture ? { posture: sampled.frame!.posture } : {}),
        ...(selected === undefined ? {} : { bones: selected }),
        ...(hands === undefined
          ? {}
          : {
              handSurfaces: hands.map((hand) => hand.read(sampled.bones!)),
            }),
        ...(demand.contacts ? { contacts: { active, events } } : {}),
      };
    },
  };
  return errors.length === 0 ? { success: true, value } : { success: false, value, errors };
}
