import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionClock,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanStrikingHeld,
  IAutoMovieMotionHumanSword,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IStagedBladeLaw } from "../../weapon/IStagedBladeLaw";

import { withContactWarnings } from "../../partner-contact/withContactWarnings";

import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../../body-kinematics/prepareResolveHumanPosture";
import { prepareTurnedHandFrame } from "../../rider-placement/riding/prepareTurnedHandFrame";
import { planTracedStrikingBlade } from "../../striking-blade/planTracedStrikingBlade";
import { STRIKING_ROLL_LIMITS } from "../../striking-held/STRIKING_ROLL_LIMITS";
import { prepareReachableStrikingRoll } from "../../striking-held/prepareReachableStrikingRoll";
import { prepareStrikingHeldPoint } from "../../striking-held/prepareStrikingHeldPoint";
import { prepareStrikingReachMiss } from "../../striking-held/prepareStrikingReachMiss";
import { prepareStrikingRollHand } from "../../striking-held/prepareStrikingRollHand";
import { readStrikingHeldInterrupts } from "../../striking-held/readStrikingHeldInterrupts";
import { HUMAN_SWORD_CONE } from "./HUMAN_SWORD_CONE";
import { HUMAN_SWORD_FIX } from "./HUMAN_SWORD_FIX";
import { HUMAN_SWORD_REACH } from "./HUMAN_SWORD_REACH";
import { HUMAN_SWORD_SPEED } from "./HUMAN_SWORD_SPEED";
import { HUMAN_SWORD_THRUST_CHAMBER } from "./HUMAN_SWORD_THRUST_CHAMBER";
import { HUMAN_SWORD_THRUST_NEAR } from "./HUMAN_SWORD_THRUST_NEAR";
import { HumanSwordFollow } from "./HumanSwordFollow";
import type { IHumanSwordFollowFollower } from "./IHumanSwordFollowFollower";
import { humanSwordAim } from "./humanSwordAim";
import { humanSwordHeld } from "./humanSwordHeld";
import { humanSwordSetup } from "./humanSwordSetup";
import { humanSwordStopped } from "./humanSwordStopped";
import { humanSwordThrustRoll } from "./humanSwordThrustRoll";
import { humanSwordTimingSetting } from "./humanSwordTimingSetting";
import { humanSwordTimingTimed } from "./humanSwordTimingTimed";
import { humanSwordTimingTravel } from "./humanSwordTimingTravel";
import { humanSwordWeak } from "./humanSwordWeak";
import { isTakenSwordAttack } from "./isTakenSwordAttack";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Thrust: the point driven straight onto the target at the decisive instant
 * (`stroke`), with a step or a lunge when asked, then recovered. A target
 * beyond the arm with the chosen advance, or so near that the hand would land
 * within `NEAR` of the arm from the shoulder in a pose the arm cannot hold,
 * is refused on `target`.
 */
export const humanSwordThrustThrust: IStagedBladeLaw<IAutoMovieMotionHumanSword.IAttack> =
  {
    name: "swordThrust",
    interrupts: readStrikingHeldInterrupts("stroke"),
    plan: (
      context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSword.IAttack>,
    ): ReturnType<typeof humanSwordSetup> => humanSwordSetup(context, (
      s: IAutoMovieMotionHumanSword.ISetup,
    ): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, null> => {
      // A thrust lands the working point itself.
      const measured: ReturnType<typeof humanSwordAim> = humanSwordAim(context, s, 0);
      if (!measured.success) return measured;
      const a: IAutoMovieMotionHumanSword.IAim = measured.value;

      // A thrust states no edge, so the blade is turned about its own line
      // the way the arm holds it with the least strain.
      const least: IAutoMovieMotionHumanStrikingHeld.IHandFrame =
        prepareStrikingRollHand(
          context,
          s.tool,
          0,
          AutoMovieEngineVector3.subtract(a.target, a.reach),
          HUMAN_SWORD_CONE,
        )(a.target, a.posture);
      const checked: ReturnType<ReturnType<typeof prepareReachableStrikingRoll>> | undefined =
        context.params.target === undefined ? undefined : prepareReachableStrikingRoll(
            context,
            s.tool,
            0,
            HUMAN_SWORD_FIX,
          )(least, a.posture, context.offset);
      if (checked?.success === false) {
        // A pose the arm cannot hold with the hand folded in against the
        // shoulder fails for one cause: the target stands inside the
        // tool's own length, and no turn of the wrist makes room.
        // The room is what the tool leaves of the line from the shoulder
        // to the target: where the hand stands before the shoulder with
        // the tool on that line, behind it when negative.
        const room: number =
          AutoMovieEngineVector3.length(
            AutoMovieEngineVector3.subtract(a.target, a.reach),
          ) - s.tool.length;
        if (checked.errors.length !== 1 || room >= HUMAN_SWORD_THRUST_NEAR * s.arm)
          return withContactWarnings(checked, measured);
        return withContactWarnings(refuseHumanMotion({
          source: checked.errors[0]!,
          kind: "reach",
          axis: "target",
          value: room,
          feasible: {
            kind: "range",
            minimum: HUMAN_SWORD_THRUST_NEAR * s.arm,
            maximum: HUMAN_SWORD_REACH * s.arm,
            unit: "m",
          },
          reason: `the target is ${(room + s.tool.length).toFixed(3)} m from the ${s.tool.side} shoulder and the tool is ${s.tool.length.toFixed(2)} m long, so the hand would stand ${room.toFixed(3)} m before its shoulder (behind it when negative), and the arm cannot hold the tool there`,
          fix: "step back first (a retreat or a void), thrust from farther away, or answer with a cut",
        }, context.offset, checked.errors[0]!.location?.point), measured, checked);
      }

      // The chamber: the hilt drawn back by the side, the upper arm held
      // out from the trunk by `CHAMBER` so it never lies inside it, and the
      // forearm square to it toward the target, the point already on the
      // line to the target.
      const hilt: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        s.shoulder,
        s.world(
          {
            out:
              Math.sin((HUMAN_SWORD_THRUST_CHAMBER * Math.PI) / 180) *
              context.body.measure.upperArm,
            up:
              -Math.cos((HUMAN_SWORD_THRUST_CHAMBER * Math.PI) / 180) *
              context.body.measure.upperArm,
            forward: context.body.measure.forearm,
          },
          a.yaw,
        ),
      );

      // What the advance carries the shoulder by the decisive instant: the
      // displayed shoulder of the advanced body there against the entry's,
      // each read on the whole fitted posture, since the trunk-only read
      // leaves out the fit's own placement of the root.
      const upper: AutoMovieHumanoidBone =
        s.tool.side === "left" ? "leftUpperArm" : "rightUpperArm";
      const upperIndex: number =
        s.tool.side === "left"
          ? AutoMovieEngineBoneIndex.leftUpperArm
          : AutoMovieEngineBoneIndex.rightUpperArm;
      const readUpper = preparePoseBones(context.body, [upper]);
      const resolve: ReturnType<typeof prepareResolveHumanPosture> =
        prepareResolveHumanPosture(context.body);
      const shoulderOf = (
        posture: IAutoMovieMotionHumanPosture,
      ): IAutoMovieVector3 =>
        readUpper(resolve(posture).pose)[upperIndex]!.worldPosition;
      const travel: IAutoMovieVector3 =
        a.advance === "none"
          ? { x: 0, y: 0, z: 0 }
          : AutoMovieEngineVector3.subtract(
              shoulderOf(a.posture),
              shoulderOf(context.entry.posture),
            );
      const carried: number = AutoMovieEngineVector3.length(travel);

      // The chamber is the landing drawn back along the stroke's line
      // (`chamberDepth`), the
      // hand's attitude kept: the arm the landing chose, its elbow and its
      // forearm's turn, only less extended, so the attack is one basin of
      // the arm from the chamber to the landing. A chamber turned for
      // itself lay in the other basin of the elbow (out by the side, the
      // landing's ahead and up), and no arm joins them along the straight
      // hilt line: the fit let the hand go 0.30 m soft and jumped between
      // the basins within a frame. The hand draws back, from where it
      // lands as the entry's shoulder stands, as deep along the line as the
      // hilt's chamber by the side lies.
      const line: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
        AutoMovieEngineVector3.subtract(a.target, a.reach),
      );
      const miss: ReturnType<typeof prepareStrikingReachMiss> =
        prepareStrikingReachMiss(context, s.tool, 0);
      const turned: ReturnType<typeof prepareTurnedHandFrame> =
        prepareTurnedHandFrame(a.target, line);
      // The thrust laid from a landing: its chamber, timing and traced plan.
      function lay(
        landed: IAutoMovieMotionHumanStrikingHeld.IHandFrame,
      ): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, null> {
        const reached: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
          landed.point,
          travel,
        );
        // Drawn that deep, the hand must still hold the tool on its line as
        // the entry's body stands; the landing does (`prepareReachableStrikingRoll`
        // above), so the chamber is the deepest draw the arm holds within the
        // held-tool bound, found to that bound's own resolution by bisection
        // between the landing and the hilt's depth.
        function drawnAt(
          depth: number,
        ): IAutoMovieMotionHumanStrikingHeld.IHandFrame {
          return {
            point: AutoMovieEngineVector3.subtract(
              reached,
              AutoMovieEngineVector3.scale(line, depth),
            ),
            rotation: landed.rotation,
          };
        }
        function holds(depth: number): boolean {
          return (
            miss(drawnAt(depth), context.entry.posture) <= STRIKING_ROLL_LIMITS.MISS
          );
        }
        let deepest: number = chamberDepth(s.shoulder, hilt, reached, line);
        if (!holds(deepest)) {
          let held: number = 0;
          while (deepest - held > STRIKING_ROLL_LIMITS.MISS) {
            const middle: number = (held + deepest) / 2;
            if (holds(middle)) held = middle;
            else deepest = middle;
          }
          deepest = held;
        }
        const drawn: IAutoMovieMotionHumanStrikingHeld.IHandFrame =
          drawnAt(deepest);

        // The arm sets from its entry hold to the guard, the chamber, over
        // its own travel there, the hand's or the elbow's
        // (`HumanSwordTiming.setting`).
        const entered: IAutoMovieMotionHumanStrikingHeld.IHandFrame =
          humanSwordHeld(context, s.tool.side);
        const armTravel: number = humanSwordTimingSetting(
          context,
          s.tool,
          entered,
          drawn,
          landed,
          a.posture,
        );

        // A one-handed thrust recovers along its line to the guard
        // (`planTracedStrikingBlade`); a supported one back to the entry hold.
        const timed: ReturnType<typeof humanSwordTimingTimed> = humanSwordTimingTimed(
          context,
          AutoMovieEngineVector3.length(
            AutoMovieEngineVector3.subtract(
              a.target,
              prepareStrikingHeldPoint(s.tool)(drawn),
            ),
          ),
          s.skill(HUMAN_SWORD_SPEED.thrust),
          0,
          carried,
          armTravel,
          isTakenSwordAttack(context.params)
            ? 0
            : humanSwordTimingTravel(
                s.tool,
                landed,
                s.support === null ? drawn : entered,
              ),
        );
        if (!timed.success) return timed;
        const clock: IAutoMovieMotionClock = timed.value;

        // The landing follows a target that moves after the start.
        const followed: ReturnType<typeof HumanSwordFollow> = HumanSwordFollow(
          context,
          a.target,
          clock.time("stroke"),
        );
        if (!followed.success) return withContactWarnings(followed, timed);
        const follow: IHumanSwordFollowFollower = followed.value;
        const drawing: (ratio: number) => IAutoMovieVector3 =
          AutoMovieEngineVector3.prepareLerp(drawn.point, landed.point);
        const turning: (ratio: number) => IAutoMovieQuaternion =
          AutoMovieEngineQuaternion.prepareSlerp(
            drawn.rotation,
            landed.rotation,
          );
        const path = (
          ratio: number,
        ): IAutoMovieMotionHumanStrikingHeld.IHandFrame => ({
          point: drawing(ratio),
          rotation: turning(Math.min(1, ratio)),
        });
        const planned: IAutoMovieMotionHumanActionPlan = planTracedStrikingBlade(
          context,
          {
            tool: s.tool,
            clock,
            path,
            // A thrust states no edge, so any turn of the blade about the
            // stroke's line through the target is the same thrust: the
            // planner turns the whole path either way as far as half a
            // turn, the least-strained roll preferred (`roll`). A turn
            // about a line through the target keeps every frame's
            // distance to it, so the turned path keeps this one's timing.
            family: {
              key: `swordThrust:${s.tool.side}`,
              axes: [humanSwordThrustRoll(context.body)],
              path:
                (values: readonly number[]) =>
                (
                  ratio: number,
                ): IAutoMovieMotionHumanStrikingHeld.IHandFrame =>
                  turned(path(ratio), values[0]!),
            },
            back: 0,
            follow: follow.at,
            support: s.support,
            advance: a.advance,
            travel: a.travel,
            line: a.line,
            stay: isTakenSwordAttack(context.params),
            stop: humanSwordStopped(
              context,
              humanSwordWeak(s.tool, drawn),
              humanSwordWeak(s.tool, landed),
              a.target,
              a.line,
            ),
          },
          armTravel,
        );
        return withContactWarnings({ success: true, value: planned }, timed, followed);
      }

      // The arm lays the thrust from its chamber to its landing as one
      // trajectory, the blade's turn about the stroke's line the planner's to
      // choose (the stroke's `family`); where no turn's trajectory is admitted,
      // the least-strained roll's refusal stands.
      return withContactWarnings(lay(checked?.value ?? least), measured, checked);
    }),
  };

/**
 * How far the chamber draws the hand back from its landing along the stroke's
 * line, metres: as deep as the hilt's chamber by the side lies along the line,
 * but never nearer the shoulder than that chamber holds the hand.
 *
 * The chamber hilt stands where the forearm is square to the upper arm, so the
 * hand is the hypotenuse of the two segments from the shoulder; drawn deeper
 * along a line that passes before the trunk, the hand folds in against the
 * shoulder and the forearm lies inside the chest. The draw is therefore cut
 * where the line first meets the sphere of the chamber's reach about the
 * shoulder, the nearer root of |from ??line쨌d| = r (a quadratic in d); a line
 * that never comes that near keeps the whole draw, and a landing already inside
 * the sphere is not drawn nearer.
 * Parameter shoulder: The thrusting shoulder, world metres.
 * Parameter hilt: The chamber's hilt by the side, world metres.
 * Parameter reached: Where the hand lands, as the entry's shoulder stands, world
 * metres.
 * Parameter line: The stroke's unit direction.
 * Returns: The draw, metres, not negative.
 */
function chamberDepth(
  shoulder: IAutoMovieVector3,
  hilt: IAutoMovieVector3,
  reached: IAutoMovieVector3,
  line: IAutoMovieVector3,
): number {
  const depth: number = Math.max(
    0,
    AutoMovieEngineVector3.dot(
      AutoMovieEngineVector3.subtract(reached, hilt),
      line,
    ),
  );
  const radius: number = AutoMovieEngineVector3.distance(hilt, shoulder);
  const from: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    reached,
    shoulder,
  );
  const along: number = AutoMovieEngineVector3.dot(from, line);
  const beyond: number =
    AutoMovieEngineVector3.dot(from, from) - radius * radius;
  if (beyond <= 0) return 0;
  const discriminant: number = along * along - beyond;
  return discriminant < 0
    ? depth
    : Math.min(depth, Math.max(0, along - Math.sqrt(discriminant)));
}
