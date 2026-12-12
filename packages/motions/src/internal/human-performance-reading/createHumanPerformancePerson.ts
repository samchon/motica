import type {
  AutoMovieHumanLimb,
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanLayer,
  IAutoMovieMotionHumanPerformanceAim,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionHumanSkill,
  IAutoMovieMotionTarget,
  IAutoMovieResolvedBones,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { prepareInitialHoldingArm } from "../body-kinematics/prepareInitialHoldingArm";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { poseInitialHoldingArm } from "../human-contact-windows/poseInitialHoldingArm";
import type { IHeld as IPrepareInitialPropHoldsHeld } from "../human-contact-windows/prepare-initial-prop-holds/IHeld";
import {
  prepareHumanAimPerformer,
} from "../human-performance-aim/prepareHumanAimPerformer";
import {
  prepareHumanAimTarget,
} from "../human-performance-aim/prepareHumanAimTarget";
import { prepareOmitHumanLimbs } from "../limb-chain-placement/prepareOmitHumanLimbs";
import { prepareStandPosture } from "../locomotion/prepareStandPosture";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import { resolve as humanSkillResolve } from "../striking-timing/human-skill/resolve";
import { stream as humanSkillStream } from "../striking-timing/human-skill/stream";
import {
  prepareHumanPerformancePosture,
} from "./prepareHumanPerformancePosture";
import { resolveHumanDominance } from "./resolveHumanDominance";

/**
 * A performer's person as a performance starts resolving it
 * (`HumanPerformanceState`): standing where the performer is placed, holding
 * the props declared held by it from the film's start
 * (`prepareInitialPropHolds`), its skill resolved from the chain seed, no
 * action placed, its always-on layers in place
 * (a windowed layer waits until the schedule gives its instants), and the
 * reader its layers are written by.
 * Parameter self: The performance's state the person's layer reader reads.
 * Parameter performer: The performer.
 * Parameter seed: The performance seed.
 * Parameter held: This person's fitted initial holds in declaration order.
 * Returns: The person.
 */
export function createHumanPerformancePerson(
  self: IHumanPerformanceState,
  performer: IAutoMovieMotionHumanPerformer,
  seed: string,
  held: readonly IPrepareInitialPropHoldsHeld[],
  stand?: ReturnType<typeof prepareStandPosture>,
  resolveStanding?: ReturnType<typeof prepareResolveHumanPosture>,
): IAutoMovieMotionHumanSegment.IPerson {
  const standing: IAutoMovieMotionHumanPosture = (
    stand ?? prepareStandPosture(performer.body)
  )(performer.at, performer.yaw);
  // A holding arm starts in the carrying posture so the prop rides ahead of
  // the body instead of inside the thigh: the elbow is flexed by the
  // `carry.elbow` default and the forearm comes ahead, the upper arm abducted
  // from the stance's relaxed arm (`stand.relaxed`) as far as that forearm
  // and the hand need to stand clear of the body
  // (`prepareInitialHoldingArm`). The relaxed abduction alone clears a
  // hanging arm's digits, and laid the flexed forearm across the waist.
  // No occurrence overrides a default before the first action.
  const carry: IAutoMovieMotionHumanDefault.Value =
    AutoMovieMotionHumanDefaults.ENTRIES["carry.elbow"].value;
  const elbow: number = typeof carry === "number" ? carry : 0;
  const initial: IAutoMovieMotionHumanPosture =
    held.length === 0
      ? standing
      : {
          ...standing,
          joints: Object.assign(
            { ...standing.joints },
            ...held.map(
              (
                h: IPrepareInitialPropHoldsHeld,
              ): IAutoMovieMotionHumanPosture["joints"] => ({
                ...poseInitialHoldingArm(
                  h.side,
                  prepareInitialHoldingArm(
                    performer.body,
                    h.side,
                    elbow,
                    held.length === 2 ? h : undefined,
                  ),
                  elbow,
                ),
                ...h.fingers,
              }),
            ),
          ),
          // The holding arm is written by its joints, not by a goal.
          limbs: prepareOmitHumanLimbs(
            held.map(
              (h: IPrepareInitialPropHoldsHeld): AutoMovieHumanLimb =>
                h.side === "left" ? "leftArm" : "rightArm",
            ),
          )(standing.limbs),
        };
  const skill: IAutoMovieMotionHumanSkill = humanSkillResolve(
    performer.proficiency,
    seed,
  );
  const body = performer.body;
  // The aiming person: their bones are read on a posture of theirs, resolved
  // as the whole body.
  const aiming: IAutoMovieMotionHumanPerformanceAim.IOwn =
    prepareHumanAimPerformer(
      body,
      (
        requested?: readonly AutoMovieHumanoidBone[],
      ): ((posture: IAutoMovieMotionHumanPosture) => IAutoMovieResolvedBones) => {
        const bones: ReturnType<typeof preparePoseBones> = preparePoseBones(
          body,
          requested,
        );
        const resolve: ReturnType<typeof prepareResolveHumanPosture> =
          prepareResolveHumanPosture(body, requested);
        return (posture: IAutoMovieMotionHumanPosture): IAutoMovieResolvedBones =>
          bones(resolve(posture).pose);
      },
      performer.subject,
    );
  return {
    performer,
    skill,
    dominance: resolveHumanDominance(performer),
    segments: [],
    overlays: [],
    intended: [],
    initial,
    standing: (resolveStanding ?? prepareResolveHumanPosture(body))(initial)
      .pose,
    holds: held.map(
      (
        h: IPrepareInitialPropHoldsHeld,
      ): IAutoMovieMotionHumanSegment.IHeld => ({
        side: h.side,
        prop: h.prop,
        site: h.site,
        grip: h.grip,
        axialRoll: h.axialRoll,
        fingers: h.fingers,
        offset: h.offset,
        start: -Infinity,
        end: Infinity,
      }),
    ),
    layers: [],
    layer: {
      subject: performer.subject,
      body,
      skill,
      ...(performer.attributes === undefined
        ? {}
        : { attributes: performer.attributes }),
      actions: (): readonly IAutoMovieMotionHumanLayer.IAction[] => [],
      prepareAim: (target: IAutoMovieMotionTarget): ReturnType<IAutoMovieMotionHumanLayer.IContext["prepareAim"]> => {
        const read: ReturnType<typeof prepareHumanAimTarget> =
          prepareHumanAimTarget(self, target, aiming);
        // Only a self target, the aiming performer named as a person, or
        // a prop they may carry reads their bones, resolved from the
        // whole posture; every other target reads at most the root and
        // heading, so only the root channel is evaluated for it.
        const channels: readonly "root"[] | undefined =
          target.kind === "point" ||
          target.kind === "none" ||
          (target.kind === "person" && target.subject !== performer.subject)
            ? ["root"]
            : undefined;
        const postureOf: ReturnType<typeof prepareHumanPerformancePosture> =
          prepareHumanPerformancePosture(self, performer.subject);
        return (t: number): ReturnType<typeof read> => read(t, postureOf(t, channels));
      },
      random: (channel: string) =>
        humanSkillStream(skill, performer.subject, "layer", 0, channel),
    },
  };
}
