import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanBallSport,
  IAutoMovieMotionHumanEffectorGoal,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanReach,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
} from "../../authoring/AutoMovieMotionHumanAuthoring";
import {
  AutoMovieMotionHumanBase,
} from "../../authoring/AutoMovieMotionHumanBase";
import {
  AutoMovieMotionHumanCustody,
} from "../../authoring/AutoMovieMotionHumanCustody";
import { AutoMovieMotionHumanDominance } from "../../authoring/AutoMovieMotionHumanDominance";
import {
  AutoMovieMotionHumanFrame,
} from "../../authoring/AutoMovieMotionHumanFrame";
import {
  AutoMovieMotionHumanLook,
} from "../../authoring/AutoMovieMotionHumanLook";
import {
  AutoMovieMotionHumanReach,
} from "../../authoring/AutoMovieMotionHumanReach";
import {
  AutoMovieMotionHumanTrunk,
} from "../../authoring/AutoMovieMotionHumanTrunk";
import { BALL_SPORT_INTERRUPTS } from "../ball-sport/BALL_SPORT_INTERRUPTS";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { IDENTITY } from "../reference-frames/IDENTITY";
import type { BallCourtInstant } from "./BallCourtInstant";
import type { IBallCourtHandTarget } from "./IBallCourtHandTarget";
import type { IBallCourtSphere } from "./IBallCourtSphere";
import type { Kind } from "./ball-court/Kind";
import { PHRASES } from "./ball-court/PHRASES";
import { aim } from "./ball-court/aim";
import { facingUp } from "./ball-court/facingUp";
import { headingTurn } from "./ball-court/headingTurn";
import { ballCourtClock } from "./ballCourtClock";
import { ballCourtSphere } from "./ballCourtSphere";
import { prepareBallCourtHand } from "./prepareBallCourtHand";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Plan a planted basketball or handball phrase on the same clock as its
 * release. Basketball's return from the floor and the handball throw keep the
 * actual ball as a single performance prop. Wagner et al. (2011), J Sports Sci Med
 * 10:73–80, distinguishes grounded and airborne handball delivery. This first
 * grounded version uses a planted base and a separate arm cocking and delivery
 * phase. Phase durations and limb targets are provisional staging values.
 *
 * The phrase is data on the public commands: the body stays where it entered
 * (`AutoMovieMotionHumanBase.entered`) and sinks into the phrase's crouch
 * (`AutoMovieMotionHumanTrunk.crouch`); each hand goes through the phrase's
 * keys (`prepareBallCourtHand`) as one planned arm (`AutoMovieMotionHumanReach.arm`):
 * the ball held at the chamber at `ready` and at the release at `stroke`, the
 * open palm at the follow-through at `strokeEnd`, back to the entry by `end`.
 * The keys stand in the body's own frame, from the shoulders' midpoint along
 * the heading, and travel with the chest the crouch moves. The ball leaves at
 * `stroke` (`AutoMovieMotionHumanCustody.launch`) and the head follows the aim
 * point (`AutoMovieMotionHumanLook.at`). The arm planner keeps the arm and the
 * ball it holds clear of the trunk, the neck and the head.
 *
 * Pace and skill. The release falls on the `stroke` instant that a staged
 * catch and the aimed flight read, so skill never retimes it and never
 * scatters the release (the launch's tolerance is 0), which would turn an
 * authored score or pass into a miss: an intended miss is authored through
 * `at`. Pace reaches the phrase through `manner` and the performance's tempo,
 * which move the release with the phrase as one clock.
 * @param context The occurrence's actor and prop readers.
 * @param kind The selected court phrase.
 * @returns Planted motion with named beats and, for a release, a grip window
 * and the one prop launch.
 */
export function ballCourt(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanBallSport.IParams>,
  kind: Kind,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const result: ReturnType<typeof readHumanValidation<ReturnType<typeof prepare>>> = readHumanValidation(context, () => prepare(context, kind));
  return result.success ? result.value : result;
}

function prepare(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanBallSport.IParams>,
  kind: Kind,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { body, params }: typeof context = context;
  const row: (typeof PHRASES)[Kind] = PHRASES[kind];
  const dribble: boolean = kind === "dribbleRelease";
  const one: boolean = dribble || kind === "handballThrow";
  const hands: readonly AutoMovieHumanSide[] = one
    ? [AutoMovieMotionHumanDominance.hand(context, params.hand)]
    : ["left", "right"];
  const clock: ReturnType<typeof ballCourtClock> = ballCourtClock(context, row);
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<BallCourtInstant> = clock.value;
  const target: IAutoMovieVector3 | undefined = params.at;
  const prop: string | undefined = params.prop;
  if (prop === undefined)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "prop",
      value: prop,
      reason: `${kind} releases a real prop`,
      fix: "name the ball the performer is holding",
    }, context.entry.time);
  if (!dribble && target === undefined)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "at",
      value: target,
      reason: `${kind} needs an aim point`,
      fix: "give a world point for the flight or its first floor contact",
    }, context.entry.time);
  const admitted: ReturnType<typeof ballCourtSphere> = ballCourtSphere(context, prop, hands);
  if (!admitted.success) return withContactWarnings(admitted, clock);
  const ball: IBallCourtSphere = admitted.value;
  const radius: number = ball.sphere.radius;
  const arm: number = body.measure.upperArm + body.measure.forearm;

  // The body's own frame at the entry: the shoulders' midpoint, held from
  // the chest the crouch carries, and the heading turned about the vertical.
  const chest: IAutoMovieMotionFrameTarget = { type: "link", link: "chest" };
  const left: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> =
    AutoMovieMotionHumanFrame.prepareAt(context, { target: { type: "place", name: "shoulder", side: "left" } })(0);
  if (!left.success) return withContactWarnings(left, clock, admitted);
  const right: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> =
    AutoMovieMotionHumanFrame.prepareAt(context, { target: { type: "place", name: "shoulder", side: "right" } })(0);
  if (!right.success) return withContactWarnings(right, clock, admitted, left);
  const origin: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> =
    AutoMovieMotionHumanFrame.prepareAt(context, { target: chest })(0);
  if (!origin.success) return withContactWarnings(origin, clock, admitted, left, right);
  const shoulders: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    AutoMovieEngineVector3.prepareLerp(left.value.position, right.value.position)(0.5),
    origin.value.position,
  );
  const heading: IAutoMovieQuaternion = headingTurn(context.entry.posture.yaw);
  // A key in the body's frame (+X left, +Y up, +Z ahead, from the shoulders'
  // midpoint), carried with the chest.
  function key(
    local: IAutoMovieVector3,
    rotation: IAutoMovieQuaternion = IDENTITY,
  ): IAutoMovieMotionFrameTarget {
    return {
      type: "offset",
      of: chest,
      axes: "world",
      transform: {
        position: AutoMovieEngineVector3.add(
          shoulders,
          AutoMovieEngineQuaternion.rotateVector(heading, local),
        ),
        rotation,
      },
    };
  }
  // The ball's centre at a key: on the midline between two palms, or one
  // radius off a lone palm along its facing.
  const reach: Readonly<
    Record<AutoMovieHumanSide, ReturnType<typeof prepareBallCourtHand>>
  > = {
    left: prepareBallCourtHand(
      kind,
      "left",
      body.measure.shoulderHalfWidth,
      arm,
      radius,
    ),
    right: prepareBallCourtHand(
      kind,
      "right",
      body.measure.shoulderHalfWidth,
      arm,
      radius,
    ),
  };
  function centre(u: number, follow: number): IAutoMovieVector3 {
    const { offset, facing }: IBallCourtHandTarget = reach[hands[0]!](
      u,
      follow,
    );
    return one
      ? AutoMovieEngineVector3.add(
          offset,
          AutoMovieEngineVector3.scale(
            AutoMovieEngineVector3.normalize(facing),
            radius,
          ),
        )
      : { x: 0, y: offset.y, z: offset.z };
  }
  // The open palm at a key, facing the phrase's way.
  function palm(
    side: AutoMovieHumanSide,
    u: number,
    follow: number,
  ): IAutoMovieMotionHumanEffectorGoal {
    const { offset, facing }: IBallCourtHandTarget = reach[side](u, follow);
    return {
      effector: { type: "hand", side },
      target: key(
        offset,
        AutoMovieEngineQuaternion.multiply(
          heading,
          facingUp(AutoMovieEngineVector3.normalize(facing)),
        ),
      ),
      track: "live",
    };
  }
  function held(u: number, follow: number): IAutoMovieMotionHumanEffectorGoal {
    return {
      effector: { type: "held", prop: prop! },
      // The ball is placed, held as the hands took it, and the hands turn as
      // the arms need: its own turn is no part of the phrase.
      tolerance: { rotation: { type: "angle", degrees: 180 } },
      target: key(centre(u, follow)),
      track: "live",
    };
  }
  // A hand that holds the ball carries it to the chamber and the release. A
  // free hand lays its open palm on the ball's side there.
  const stages = (
    side: AutoMovieHumanSide,
  ): IAutoMovieMotionHumanReach.IStage<BallCourtInstant>[] =>
    !holding(side)
      ? [
          { type: "goal", goal: palm(side, 0, 0), start: "ready" },
          { type: "goal", goal: palm(side, 1, 0), start: "stroke" },
          {
            type: "goal",
            goal: palm(side, 1, 1),
            start: "strokeEnd",
            end: "relax",
          },
        ]
      : [
          { type: "goal", goal: held(0, 0), start: "ready" },
          { type: "goal", goal: held(1, 0), start: "stroke" },
          {
            type: "goal",
            goal: palm(side, 1, 1),
            start: "strokeEnd",
            end: "relax",
          },
        ];

  // The hands that hold the ball as the phrase enters carry it; a hand that
  // does not takes the ball's grip site by the chamber and opens on it at the
  // release, so a ball picked up in one hand is passed with two.
  const holding = (side: AutoMovieHumanSide): boolean =>
    context.entry.holds[side] === prop;
  const carriers: readonly AutoMovieHumanSide[] = hands.filter(holding);
  const extend: boolean = kind === "setShot" || kind === "handballThrow";
  const arms: IAutoMovieMotionHumanAuthoring.IPartOutcome[] = hands.map(
    (side: AutoMovieHumanSide): IAutoMovieMotionHumanAuthoring.IPartOutcome => {
      const arm: ReturnType<typeof AutoMovieMotionHumanReach.prepareArm> = AutoMovieMotionHumanReach.prepareArm(context, {
        phases,
        side,
        stages: stages(side),
        back: "end",
        shape: "flat",
        recourse: [],
      });
      return arm.success ? { ...arm, value: arm.value.part } : arm;
    },
  );
  const parts: IAutoMovieMotionHumanAuthoring.IPartOutcome[] = [
    // The knees give over the preparation and rise at the throw or return.
    AutoMovieMotionHumanTrunk.crouch(context, {
      phases,
      start: "start",
      end: extend ? "stroke" : "end",
      rise: phases.time("ready"),
      fall: extend
        ? phases.time("stroke") - phases.time("strokeStart")
        : phases.end - phases.time("relax"),
      depth: row.depth * body.measure.stature,
      pitch: row.lean,
    }),
    ...arms,
  ];
  if (target !== undefined)
    parts.push(
      AutoMovieMotionHumanLook.at(context, {
        phases,
        start: "start",
        end: "end",
        target: { type: "world", transform: { position: target, rotation: IDENTITY } },
        recruit: "head",
        track: "frozen",
      }),
    );
  if (parts.every((part): boolean => !("success" in part) || part.success)) parts.push(
    AutoMovieMotionHumanCustody.prepareLaunch(context, {
      phases,
      prop,
      sides: carriers,
      time: "stroke",
      aim: aim(context, ball, kind, row, target),
    }),
  );
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts,
    decisive: "stroke",
    interrupts: BALL_SPORT_INTERRUPTS,
  });
  return withContactWarnings(prepared, clock, admitted, left, right, origin);
}
