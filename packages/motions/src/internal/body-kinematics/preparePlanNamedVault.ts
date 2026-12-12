import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanCrossing,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanStepVault,
  IAutoMovieMotionHumanSupport,
  IAutoMovieMotionTarget,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { mapPreparedHumanPlan } from "../action-preparation/mapPreparedHumanPlan";
import { prepareHumanFootPoint } from "../dance-choreography/prepareHumanFootPoint";
import { prepareStandPosture } from "../locomotion/prepareStandPosture";
import type { IHumanFramePrepared } from "../stair-contact/IHumanFramePrepared";
import type {
  ISupportTrajectoryTrajectory,
} from "../support-contacts/ISupportTrajectoryTrajectory";
import { planSupport } from "../support-contacts/planSupport";
import type { IExtent as ICrossingSurfaceExtent } from "../terrain/crossing-surface/IExtent";
import { prepareRead as crossingSurfacePrepareRead } from "../terrain/crossing-surface/prepareRead";
import { FOOT_DEPTH as PLAN_NAMED_VAULT_DATA_FOOT_DEPTH } from "../terrain/plan-named-vault-data/FOOT_DEPTH";
import { PALM_DEPTH as PLAN_NAMED_VAULT_DATA_PALM_DEPTH } from "../terrain/plan-named-vault-data/PALM_DEPTH";
import { PALM_PEEL as PLAN_NAMED_VAULT_DATA_PALM_PEEL } from "../terrain/plan-named-vault-data/PALM_PEEL";
import { SWING_BUFFER as PLAN_NAMED_VAULT_DATA_SWING_BUFFER } from "../terrain/plan-named-vault-data/SWING_BUFFER";
import { SWING_RISE as PLAN_NAMED_VAULT_DATA_SWING_RISE } from "../terrain/plan-named-vault-data/SWING_RISE";
import { prepareCrossingClearance } from "../terrain/prepareCrossingClearance";
import { stepVaultSupport } from "../terrain/stepVaultSupport";
import { admitTop as planNamedVaultAdmitTop } from "./plan-named-vault/admitTop";
import { prepareBears } from "./prepare-plan-named-vault/prepareBears";
import {
  prepareVaultLayer,
} from "./prepare-plan-named-vault/prepareVaultLayer";

/**
 * Cross a raised fixed top with one palm and the opposite foot bearing on it:
 * the step vault (`stepVaultSupport`) staged on the named surface. The stepping
 * foot passes waypoints above the near and far edges, the top holds the
 * stepping foot level, a posture layer eases the palm onto its point, holds it
 * flat through its window, peels it off after and lifts the free hand clear of
 * the top, and the clearance of the whole displayed body against the prop's
 * shapes is checked (`crossingClearance`).
 * Parameter context: The action's context.
 * Parameter frame: The crossing frame at the entry.
 * Returns: The planner of the vault, exiting standing beyond the far edge, from
 * the top surface and the bearing hand.
 * If the top is out of the hand-and-foot range, a key
 * misses its contact or the body enters the prop.
 */
export function preparePlanNamedVault(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCrossing.IParams>,
  frame: IHumanFramePrepared,
): (
  ref: IAutoMovieMotionHumanCrossing.ISurface,
  hand: AutoMovieHumanSide,
) => ReturnType<typeof planSupport> {
  const body: IAutoMovieMotionHumanBody = context.body;
  const measure: IAutoMovieMotionHumanBody["measure"] = body.measure;
  const surface: ReturnType<typeof crossingSurfacePrepareRead> = crossingSurfacePrepareRead(context, frame);
  const stand = prepareStandPosture(body);
  return (
    ref: IAutoMovieMotionHumanCrossing.ISurface,
    hand: AutoMovieHumanSide,
  ): ReturnType<typeof planSupport> => {
    const measured: ReturnType<typeof surface> = surface(ref);
    if (!measured.success) return measured;
    const deck: ICrossingSurfaceExtent = measured.value;

    // The top must start ahead, within a leg length, and stay below the hip by
    // half its height, the range a step vault's stepping foot reaches.
    const admitted: ReturnType<typeof planNamedVaultAdmitTop> = planNamedVaultAdmitTop(context, deck, measure.hipHeight, ref.point);
    if (!admitted.success) return admitted;
    const yaw: number = context.entry.posture.yaw;
    const bones: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
      context.entry.pose,
    );
    const exit: IAutoMovieMotionHumanPosture = stand(
      frame.point({ x: 0, y: 0, z: deck.far + 1.2 * measure.footLength }),
      yaw,
    );
    function exitToe(side: AutoMovieHumanSide): IAutoMovieVector3 {
      const leg: IAutoMovieHumanLimbGoal = (
        side === "left" ? exit.limbs.leftLeg : exit.limbs.rightLeg
      )!;
      return prepareHumanFootPoint(body, side, "mtp")()({
        ankle: leg.point,
        rotation: leg.rotation!,
      });
    }
    function fixed(
      at: IAutoMovieVector3,
    ): IAutoMovieMotionHumanStepVault.ITarget {
      return {
        kind: "point",
        at,
        frame: "world",
        normal: { x: 0, y: 1, z: 0 },
      };
    }

    // Palm and foot share the top's width about its middle, no wider than
    // the chest, the hand on its own side.
    const half: number = Math.min(
      0.35 * (deck.right - deck.left),
      0.42 * measure.chestBreadth,
    );
    const sign: number = hand === "left" ? 1 : -1;
    const middle: number = (deck.left + deck.right) / 2;
    const palm: IAutoMovieVector3 = frame.point({
      x: middle + sign * half,
      y: deck.height,
      z: deck.near + PLAN_NAMED_VAULT_DATA_PALM_DEPTH * (deck.far - deck.near),
    });
    const opposite: AutoMovieHumanSide = hand === "left" ? "right" : "left";
    const step: IAutoMovieVector3 = frame.point({
      x: middle - sign * half,
      y: deck.height + exitToe(opposite).y,
      z: deck.near + PLAN_NAMED_VAULT_DATA_FOOT_DEPTH * (deck.far - deck.near),
    });
    const palmId: string = ref.point + ":palm";
    const footId: string = ref.point + ":foot";
    function onTop(contact: IAutoMovieMotionHumanSupport.IContact): boolean {
      return (
        contact.target !== undefined &&
        contact.target !== "on" &&
        contact.target.kind === "prop" &&
        contact.target.subject === ref.prop
      );
    }
    function read(
      target: IAutoMovieMotionHumanSupport.IContact["target"],
    ): IAutoMovieVector3 | undefined {
      return target === undefined || target === "on"
        ? undefined
        : target.kind === "point"
          ? target.at
          : target.kind === "prop"
            ? step
            : undefined;
    }
    const lift: number =
      deck.height + PLAN_NAMED_VAULT_DATA_SWING_RISE * measure.footLength;
    const buffer: number = PLAN_NAMED_VAULT_DATA_SWING_BUFFER * measure.footLength;
    const nearest: number = deck.near - buffer;
    const farthest: number = deck.far + buffer;
    const up: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
    const trajectory: ISupportTrajectoryTrajectory = {
      // A stepping foot rises over the near edge and comes down beyond the
      // far edge, its toe joint above the top by SWING_RISE.
      via: (
        previous: IAutoMovieMotionHumanSupport.IContact,
        next: IAutoMovieMotionHumanSupport.IContact,
      ): readonly IAutoMovieVector3[] | undefined => {
        if (!next.part.endsWith("Foot")) return undefined;
        const p0: IAutoMovieVector3 | undefined = read(previous.target);
        const p1: IAutoMovieVector3 | undefined = read(next.target);
        if (p0 === undefined || p1 === undefined) return undefined;
        const from: IAutoMovieVector3 = frame.local(p0);
        const to: IAutoMovieVector3 = frame.local(p1);
        return [
          frame.point({ x: from.x, y: lift, z: Math.max(from.z, nearest) }),
          frame.point({ x: to.x, y: lift, z: Math.min(to.z, farthest) }),
        ];
      },
      level: onTop,
    };
    const support: ReturnType<typeof planSupport> = planSupport(
      {
        ...context,
        params: stepVaultSupport({
          hand,
          entry: {
            left: fixed(
              bones[AutoMovieEngineBoneIndex.leftToes]!.worldPosition,
            ),
            right: fixed(
              bones[AutoMovieEngineBoneIndex.rightToes]!.worldPosition,
            ),
          },
          palm: { kind: "prop", subject: ref.prop, point: palmId },
          step: { kind: "prop", subject: ref.prop, point: footId },
          exit: {
            left: fixed(exitToe("left")),
            right: fixed(exitToe("right")),
          },
        }),
        prepareAim: (target: IAutoMovieMotionTarget): ReturnType<typeof context.prepareAim> =>
          target.kind === "prop" && target.subject === ref.prop
            ? (): ReturnType<ReturnType<typeof context.prepareAim>> => ({
                success: true,
                value: { point: target.point === palmId ? palm : step, normal: up },
              })
            : context.prepareAim(target),
      },
      trajectory,
    );
    if (!support.success) return support;
    const supported: typeof support.value = support.value;
    // The palm already touches the top as it settles before its support
    // window and still touches it while it peels off after, so its published
    // contact spans both.
    const peel: number = PLAN_NAMED_VAULT_DATA_PALM_PEEL / supported.end;
    const bears = prepareBears(hand, ref.prop);
    const layer = prepareVaultLayer(body, frame, yaw, deck, hand, palm, bears);
    // The layer reads the support plan as placed, which its `prepare` places.
    function prepareVault(
      source: IAutoMovieMotionHumanActionPlan,
    ): IAutoMovieMotionHumanActionPlan {
      const contacts: IAutoMovieMotionHumanContactWindow[] =
        source.contacts.map(
          (
            window: IAutoMovieMotionHumanContactWindow,
          ): IAutoMovieMotionHumanContactWindow =>
            bears(window)
              ? {
                  ...window,
                  start: Math.max(0, window.start - peel),
                  end: Math.min(1, window.end + peel),
                }
              : window,
        );
      const { prepare: _prepare, ...prepared } = source;
      return {
        ...prepared,
        contacts,
        ...layer(source),
        base: { kind: "standing" },
      };
    }
    const plan: IAutoMovieMotionHumanActionPlan = {
      ...prepareVault(supported),
      prepare: (): ReturnType<typeof mapPreparedHumanPlan> =>
        mapPreparedHumanPlan(supported, prepareVault),
    };
    const clearance: ReturnType<typeof prepareCrossingClearance> = prepareCrossingClearance(context, [ref.prop]);
    const checked: ReturnType<NonNullable<typeof clearance.value>> = clearance.success ? clearance.value(plan) : clearance;
    const verified: IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, null> = checked.success
      ? { ...checked, value: plan }
      : checked;
    return support.warnings === undefined
      ? verified
      : { ...verified, warnings: [...support.warnings, ...(verified.warnings ?? [])] };
  };
}
