import {
  AutoMovieEngineGravity,
  AutoMovieEngineKinematics,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanForce,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanSustainedForce,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_ARM_TRAJECTORY_TOLERANCE } from "../body-kinematics/HUMAN_ARM_TRAJECTORY_TOLERANCE";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { prepareHumanTrunkPoseAbout } from "../trunk-pose/prepareHumanTrunkPoseAbout";
import type { IHumanForceExchangeAnswer } from "./IHumanForceExchangeAnswer";
import type { IHumanForceExchangeStance } from "./IHumanForceExchangeStance";
import { prepareAt as humanForcePrepareAt } from "./human-force/prepareAt";
import { isHumanForceExchangeSustained as sustained } from "./isHumanForceExchangeSustained";
import { prepareHumanForceExchangeDrawn } from "./prepareHumanForceExchangeDrawn";
import { prepareHumanForceExchangeEdge } from "./prepareHumanForceExchangeEdge";
import { prepareHumanForceExchangeSite } from "./prepareHumanForceExchangeSite";
import { prepareHumanForceExchangeStance } from "./prepareHumanForceExchangeStance";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * The pulled body's answer from `start` seconds since the action's start.
 *
 * Refuses with `parameter` on `outcome` when no sustained pull acts on the
 * body from `start` on, when a stated resist passes the base behind (with
 * the force range that can be resisted), or when a stated drawn pull ends
 * before the base breaks (with the force that breaks it in time).
 */
export function prepareHumanForceExchangeAnswer(
  context: IAutoMovieMotionHumanActionContext,
  start: number,
  stated?: IAutoMovieMotionHumanForce.Outcome,
): IAutoMovieResult<IHumanForceExchangeAnswer, IAutoMovieMotionError, null> {
  const body: IAutoMovieMotionHumanBody = context.body;

  // The pull: the sustained forces open at the start, or the first to open
  // after it, answered from its onset.
  const begins: number = context.offset + start;
  let at: number = begins;
  let open: IAutoMovieMotionHumanSustainedForce[] = (
    context.forces?.(start, start) ?? []
  ).filter(sustained);
  if (open.length === 0) {
    const later: IAutoMovieMotionHumanSustainedForce[] = (
      context.forces?.(start, Infinity) ?? []
    ).filter(sustained);
    at = later.reduce(
      (first: number, f: IAutoMovieMotionHumanSustainedForce): number =>
        f.start < f.end ? Math.min(first, Math.max(begins, f.start)) : first,
      Infinity,
    );
    open = later.filter(
      (f: IAutoMovieMotionHumanSustainedForce): boolean =>
        f.start <= at && at < f.end,
    );
  }
  const opened: number = at - begins;
  const sum: IAutoMovieVector3 = open.reduce(
    (s: IAutoMovieVector3, f: IAutoMovieMotionHumanSustainedForce) =>
      AutoMovieEngineVector3.add(s, humanForcePrepareAt(f)(at)),
    { x: 0, y: 0, z: 0 },
  );
  const force: number = Math.hypot(sum.x, sum.z);
  if (open.length === 0 || force <= 0)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "outcome",
      value: stated ?? null,
      feasible: null,
      reason: `an answer to a pull needs a sustained force on ${context.subject}, and none acts from ${start.toFixed(3)} s on`,
      fix: "give the pull as a sustained force on the performer (`AutoMovieMotionHumanForce.pull` on the partner's act, or the scene's forces)",
    }], start);
  const direction: IAutoMovieVector3 = {
    x: sum.x / force,
    y: 0,
    z: sum.z / force,
  };
  const span: number =
    Math.min(
      ...open.map((f: IAutoMovieMotionHumanSustainedForce): number => f.end),
    ) - at;

  // The centre, the planted base and the pivot at the ankles, on the entry.
  const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
  const read: ReturnType<typeof preparePoseBones> = preparePoseBones(body);
  const bones: IAutoMovieResolvedBones = read(context.entry.pose);
  const stance: IHumanForceExchangeStance = prepareHumanForceExchangeStance(
    body,
  )(bones);
  const feet = context.entry.feet;
  const pivot: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    AutoMovieEngineVector3.add(feet.left.ankle, feet.right.ankle),
    0.5,
  );
  const w: number = stance.frequency;
  const mass: number = stance.model.mass;
  const height: number = stance.centre.y - pivot.y;
  const forward: IAutoMovieVector3 = {
    x: Math.sin((entry.yaw * Math.PI) / 180),
    y: 0,
    z: Math.cos((entry.yaw * Math.PI) / 180),
  };
  // The body's right: +X is its left when it faces +Z.
  const right: IAutoMovieVector3 = { x: -forward.z, y: 0, z: forward.x };

  // The grips' mean height, where the pull acts.
  const grip: number =
    open
      .map(
        (f: IAutoMovieMotionHumanSustainedForce): number =>
          prepareHumanForceExchangeSite(body, f.at)(bones).y,
      )
      .reduce((s: number, y: number): number => s + y, 0) / open.length;

  // The centre's shift across the facing per shift of the root, read on the
  // entry posture with its legs solved; the centre is read through an
  // iterative leg fit whose error is its place tolerance, so the forward
  // difference takes a step of sqrt(tolerance / height) of the centre's
  // height (Nocedal and Wright, Numerical Optimization, 2nd ed., 8.1).
  function acrossShare(): number {
    const resolve: ReturnType<typeof prepareResolveHumanPosture> =
      prepareResolveHumanPosture(body);
    const place: ReturnType<
      typeof AutoMovieEngineKinematics.prepareResolveAutoMovieCenterOfMassPlace
    > = AutoMovieEngineKinematics.prepareResolveAutoMovieCenterOfMassPlace(
      stance.model,
    );
    function shown(root: IAutoMovieVector3): IAutoMovieVector3 {
      return place(read(resolve({ ...entry, root }).pose));
    }
    const h: number = Math.sqrt(
      (HUMAN_ARM_TRAJECTORY_TOLERANCE / 1000) * height,
    );
    return (
      AutoMovieEngineVector3.dot(
        AutoMovieEngineVector3.subtract(
          shown(
            AutoMovieEngineVector3.add(
              entry.root,
              AutoMovieEngineVector3.scale(right, h),
            ),
          ),
          shown(entry.root),
        ),
        right,
      ) / h
    );
  }

  // The whole body moved by an offset of its centre along a direction: the
  // part along the facing tips it about the ankles, the part across moves
  // its root (`prepareHumanTrunkPoseAbout`). Only a direction with a part
  // across, whose offset moves, reads the root's share.
  function prepareShifted(
    along: IAutoMovieVector3,
    moves: boolean,
  ): (
    posture: IAutoMovieMotionHumanPosture,
    offset: number,
  ) => IAutoMovieMotionHumanPosture {
    const about: ReturnType<typeof prepareHumanTrunkPoseAbout> =
      prepareHumanTrunkPoseAbout();
    const alongForward: number = AutoMovieEngineVector3.dot(along, forward);
    const alongRight: number = AutoMovieEngineVector3.dot(along, right);
    function tipped(
      posture: IAutoMovieMotionHumanPosture,
      offset: number,
    ): IAutoMovieMotionHumanPosture {
      return about(posture, pivot, {
        pitch:
          (Math.asin(
            Math.max(-1, Math.min(1, (offset * alongForward) / height)),
          ) *
            180) /
          Math.PI,
        roll: 0,
      });
    }
    if (alongRight === 0 || !moves) return tipped;
    const across: number = acrossShare();
    return (posture, offset) => {
      const tip: IAutoMovieMotionHumanPosture = tipped(posture, offset);
      if (offset === 0) return tip;
      return {
        ...tip,
        root: AutoMovieEngineVector3.add(
          tip.root,
          AutoMovieEngineVector3.scale(right, (offset * alongRight) / across),
        ),
      };
    };
  }

  // Resisted while the counter-lean's shift stays inside the base behind.
  const back: IAutoMovieVector3 = AutoMovieEngineVector3.scale(direction, -1);
  const edge: (direction: IAutoMovieVector3) => number =
    prepareHumanForceExchangeEdge(stance.centre, stance.base);
  const behind: number = edge(back);
  const shift: number =
    (force * grip) / (mass * AutoMovieEngineGravity.STANDARD);
  const resists: boolean = shift <= behind;
  const outcome: IAutoMovieMotionHumanForce.Outcome =
    stated ?? (resists ? "resist" : "drawn");
  if (outcome === "resist") {
    if (!resists)
      return humanValidationFailure(context, [{
        kind: "parameter",
        axis: "outcome",
        value: outcome,
        feasible: {
          kind: "range",
          minimum: 0,
          maximum: (mass * AutoMovieEngineGravity.STANDARD * behind) / grip,
          unit: "N",
        },
        reason: `a pull of ${force.toFixed(0)} N at ${grip.toFixed(2)} m moves the centre of pressure ${shift.toFixed(3)} m, past the base ${behind.toFixed(3)} m behind`,
        fix: "pull with less force, or let the body be drawn",
      }], start);
    const lean: (
      posture: IAutoMovieMotionHumanPosture,
      offset: number,
    ) => IAutoMovieMotionHumanPosture = prepareShifted(back, shift !== 0);
    const { share }: ReturnType<
      typeof AutoMovieEngineMotionSampling.prepareMinimumJerk
    > = AutoMovieEngineMotionSampling.prepareMinimumJerk();
    return { success: true, value: {
      outcome,
      onset: opened,
      braced: opened + 1 / w,
      broken: Number.POSITIVE_INFINITY,
      force,
      direction,
      grip,
      span,
      stance,
      speed: 0,
      move: (posture, t) =>
        lean(
          posture,
          shift * share(Math.min(1, Math.max(0, (t - opened) * w))),
        ),
    } };
  }

  // Drawn: the base breaks where the extrapolated centre leaves it.
  const ahead: number = edge(direction);
  const broken: number = Math.log1p((ahead * mass * w * w) / force) / w;
  if (!(broken <= span))
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "outcome",
      value: outcome,
      feasible: {
        kind: "range",
        minimum:
          span > 0 && ahead > 0
            ? (ahead * mass * w * w) / Math.expm1(w * span)
            : null,
        maximum: null,
        unit: "N",
      },
      reason: `a pull of ${force.toFixed(0)} N for ${span.toFixed(3)} s breaks the base only after ${broken.toFixed(3)} s`,
      fix: "pull harder or for longer, or let the body resist",
    }], start);
  const drawn: ReturnType<typeof prepareHumanForceExchangeDrawn> =
    prepareHumanForceExchangeDrawn({ mass, frequency: w, force });
  // The farthest state: the pull's at the break, where the read stops.
  const last: IAutoMovieMotionHumanForce.IDrawnResult = drawn(broken);
  const draw: (
    posture: IAutoMovieMotionHumanPosture,
    offset: number,
  ) => IAutoMovieMotionHumanPosture = prepareShifted(
    direction,
    last.offset !== 0,
  );
  return { success: true, value: {
    outcome,
    onset: opened,
    braced: opened + 1 / w,
    broken: opened + broken,
    force,
    direction,
    grip,
    span,
    stance,
    speed: last.speed,
    move: (posture, t) =>
      draw(posture, drawn(Math.min(broken, t - opened)).offset),
  } };
}
