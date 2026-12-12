import type {
  AutoMovieHumanLimb,
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanComposed,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanSegment,
  IAutoMovieSwivelSeed,
} from "@automovie/interface";

import { humanCarriedGoal } from "../../assisted-transitions/humanCarriedGoal";
import type { IPreparedPostureClosed } from "../../prepared-track-sampling/IPreparedPostureClosed";
import { SIDES } from "../../reference-frames/SIDES";
import { ARM } from "./ARM";
import type { Build } from "./Build";
import type { Evaluate } from "./Evaluate";
import type { IBuilt } from "./IBuilt";
import type { IDisplay } from "./IDisplay";
import type { IDisplayOverlay } from "./IDisplayOverlay";
import type { IOverlayPath } from "./IOverlayPath";
import { continued } from "./continued";
import { joinedMotion } from "./joinedMotion";
import { placedAt } from "./placedAt";
import { prepareEvaluation } from "./prepareEvaluation";
import { writeOverlays } from "./writeOverlays";
import { written } from "./written";

/**
 * The pose under every overlay: the motion with the overlays used written over
 * it, and the hands none of them drives on what they carry. Both arms are
 * placed beside a later stage's fit.
 *
 * The goals of a carrying hand are its pose in a moving link's frame, as MoveIt
 * states a pose constraint in a robot link's frame (moveit/moveit@fdb79acafb24,
 * BSD-3-Clause, moveit_core/kinematic_constraints/src/kinematic_constraint.cpp).
 */
export function prepareLeaf(
  props: IDisplay,
  used: readonly IDisplayOverlay[],
): Build {
  const {
    source,
    body,
    base,
    layers,
    end,
    single,
    admitCarry,
    posed,
    beneath,
  }: IDisplay = props;
  let evaluate: Evaluate = props.evaluate;
  const free: Record<AutoMovieHumanSide, boolean> = { left: true, right: true };
  if (used.length !== 0) {
    const parts: IAutoMovieMotionHumanPreparedPart[] = [base];
    for (const { part, drives } of used) {
      parts.push(part);
      free.left &&= !drives.left;
      free.right &&= !drives.right;
    }
    for (const layer of layers) parts.push(layer);
    evaluate = prepareEvaluation(
      source,
      body,
      joinedMotion(parts, end),
      beneath,
    );
  }
  return (
    t: number,
    carried: readonly IAutoMovieMotionHumanSegment.IHeld[],
    near: IAutoMovieMotionHumanComposed.INear | undefined,
    _entering: number | undefined,
    anchors: IAutoMovieMotionHumanComposed.IAnchors | undefined,
    path?: IOverlayPath,
  ): IBuilt => {
    const evaluated: ReturnType<Evaluate> = evaluate(t, undefined, near);
    const laid: IAutoMovieMotionHumanPosture = writeOverlays(
      path,
      t,
      evaluated.posture,
    );
    const closedCount: number = evaluated.closed.length;
    const leaf: (IAutoMovieMotionHumanComposed.Seeds | undefined)[] = [];
    for (let i: number = 0; i < closedCount; ++i) {
      const closed: IPreparedPostureClosed = evaluated.closed[i]!;
      leaf[closed.slot] = closed.seeds;
    }
    if (carried.length === 0)
      return {
        posture: laid,
        closed: evaluated.closed,
        contacts: {},
        fits: {
          leaf,
          carried: {},
        },
      };
    const own: IAutoMovieMotionHumanSegment.IHeld[] = [];
    for (let i: number = 0; i < carried.length; ++i) {
      const held: IAutoMovieMotionHumanSegment.IHeld = carried[i]!;
      if (free[held.side]) own.push(held);
    }
    if (own.length === 0)
      return {
        posture: laid,
        closed: evaluated.closed,
        contacts: {},
        fits: {
          leaf,
          carried: {},
        },
      };
    const joints: IAutoMovieMotionHumanPosture["joints"] = { ...laid.joints };
    for (let i: number = 0; i < own.length; ++i) {
      const { fingers, carry }: IAutoMovieMotionHumanSegment.IHeld = own[i]!;
      Object.assign(joints, fingers);
      if (carry?.digits !== undefined) Object.assign(joints, carry.digits);
    }
    let posture: IAutoMovieMotionHumanPosture = {
      ...laid,
      // A carrying hand keeps the grasp it took hold with.
      joints,
    };
    const errors: IAutoMovieMotionError[] = [];
    const warnings: IAutoMovieMotionError[] = [];
    const seeds: Partial<
      Record<AutoMovieHumanLimb, IAutoMovieSwivelSeed | null>
    > = {};
    for (let i: number = 0; i < own.length; ++i) {
      const { side, carry }: IAutoMovieMotionHumanSegment.IHeld = own[i]!;
      if (carry === undefined) continue;
      const limb: AutoMovieHumanLimb = ARM[side];
      const fitted: ReturnType<typeof single[typeof limb]> = single[limb](
        posed(posture),
        humanCarriedGoal(carry),
        SIDES,
        undefined,
        near === undefined
          ? anchors?.carried[limb]
          : near.placed === limb
            ? placedAt(near.fits.carried, limb)
            : continued(near.fits.carried, near.tolerance)[limb],
        undefined,
        undefined,
        t,
      );
      if (fitted.warnings !== undefined) warnings.push(...fitted.warnings);
      if (!fitted.success) {
        errors.push(...fitted.errors);
        continue;
      }
      seeds[limb] = fitted.value.seed;
      const checked: ReturnType<typeof admitCarry> = admitCarry(side, carry, fitted.value.pose, t);
      if (!checked.success) errors.push(...checked.errors);
      if (checked.warnings !== undefined) warnings.push(...checked.warnings);
      posture = written(posture, fitted.value.pose);
    }
    const admission: IAutoMovieMotionHumanComposed.IFits["admission"] =
      errors.length > 0
        ? { success: false, value: null, errors, ...(warnings.length === 0 ? {} : { warnings }) }
        : warnings.length > 0 ? { success: true, value: null, warnings } : undefined;
    return {
      posture,
      closed: evaluated.closed,
      contacts: {},
      fits: {
        leaf,
        carried: seeds,
        ...(admission === undefined ? {} : { admission }),
      },
    };
  };
}
