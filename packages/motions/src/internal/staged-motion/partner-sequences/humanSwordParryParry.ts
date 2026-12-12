import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionClock,
  IAutoMovieMotionEvent,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanStrikingHeld,
  IAutoMovieMotionHumanSword,
  IAutoMovieMotionHumanSwordParry,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_FREEDOM_CHOICE_EXACT } from "../../contact-freedom/HUMAN_FREEDOM_CHOICE_EXACT";
import { prepareOffset as humanHandPrepareOffset } from "../../hand-placement/human-hand/prepareOffset";
import { humanContactSeconds } from "../../human-contact-windows/humanContactSeconds";
import { prepareMotionIntervalProgress } from "../../phase-clock/prepareMotionIntervalProgress";
import { planStrikingBlade } from "../../striking-blade/planStrikingBlade";
import { STRIKING_ROLL_LIMITS } from "../../striking-held/STRIKING_ROLL_LIMITS";
import { prepareReachableStrikingRoll } from "../../striking-held/prepareReachableStrikingRoll";
import { prepareStrikingHeldPoint } from "../../striking-held/prepareStrikingHeldPoint";
import { prepareStrikingReachMiss } from "../../striking-held/prepareStrikingReachMiss";
import { prepareStrikingRollHand } from "../../striking-held/prepareStrikingRollHand";
import { readStrikingHeldInterrupts } from "../../striking-held/readStrikingHeldInterrupts";
import { readStrikingRecoveryFactor } from "../../striking-timing/readStrikingRecoveryFactor";
import { HUMAN_SWORD_GAP } from "./HUMAN_SWORD_GAP";
import { HUMAN_SWORD_LANDS } from "./HUMAN_SWORD_LANDS";
import { HUMAN_SWORD_PARRY_LEAN } from "./HUMAN_SWORD_PARRY_LEAN";
import { HUMAN_SWORD_PARRY_SLIDE } from "./HUMAN_SWORD_PARRY_SLIDE";
import { HUMAN_SWORD_PARRY_WEAK } from "./HUMAN_SWORD_PARRY_WEAK";
import { HUMAN_SWORD_REACH } from "./HUMAN_SWORD_REACH";
import { HUMAN_SWORD_SPEED } from "./HUMAN_SWORD_SPEED";
import { HUMAN_SWORD_THIRDS } from "./HUMAN_SWORD_THIRDS";
import { HUMAN_SWORD_TIMING_UNIT } from "./HUMAN_SWORD_TIMING_UNIT";
import { humanSwordHeld } from "./humanSwordHeld";
import { readHumanPropBinding } from "../../human-performance-reading/readHumanPropBinding";
import { humanSwordSetup } from "./humanSwordSetup";
import { humanSwordTimingTravel } from "./humanSwordTimingTravel";
import { isTakenSwordAttack } from "./isTakenSwordAttack";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { prepareStagedPhrase } from "./prepareStagedPhrase";
import { prepareHumanSwordParryAside } from "./prepareHumanSwordParryAside";
import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";
import type { IStagedBladeLaw } from "../../weapon/IStagedBladeLaw";

/**
 * Parry: the strong of the blade brought across an incoming blade where its
 * attack is stopped, meeting it at `stroke`, or to a line as a drill. A
 * meeting beyond the arm is refused on `target`; an attack without a blade on
 * `against`.
 */
export const humanSwordParryParry: IStagedBladeLaw<IAutoMovieMotionHumanSwordParry.IParry> =
  {
    name: "swordParry",
    interrupts: readStrikingHeldInterrupts("stroke"),
    plan: (
      context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSwordParry.IParry>,
    ): ReturnType<typeof humanSwordSetup> => humanSwordSetup(context, (
      s: IAutoMovieMotionHumanSword.ISetup,
    ): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, null> => {
      const held: IAutoMovieMotionHumanStrikingHeld.IHandFrame =
        humanSwordHeld(context, s.tool.side);

      // The parry receives as near its hilt as the arm allows: on the
      // forte's middle first, then the middle's and the foible's while the
      // wrist is out of reach.
      const grip: IAutoMovieVector3 = humanHandPrepareOffset(
        context.body,
        s.tool.side,
        "grip",
      )().point;
      const receive: (meeting: IHumanSwordParryMeet, ratio: number) =>
        IAutoMovieMotionHumanStrikingHeld.IHandFrame = (
        meeting: IHumanSwordParryMeet,
        ratio: number,
      ): IAutoMovieMotionHumanStrikingHeld.IHandFrame =>
        prepareStrikingRollHand(
          context,
          s.tool,
          (1 - ratio) * s.tool.length,
          meeting.point,
          HUMAN_SWORD_PARRY_LEAN,
        )(meeting.at, context.entry.posture);
      function received(meeting: IHumanSwordParryMeet): IParryFound {
        for (const share of HUMAN_SWORD_THIRDS) {
          const frame: IAutoMovieMotionHumanStrikingHeld.IHandFrame = receive(
            meeting,
            share,
          );
          if (
            AutoMovieEngineVector3.length(
              AutoMovieEngineVector3.subtract(
                AutoMovieEngineVector3.subtract(
                  frame.point,
                  AutoMovieEngineQuaternion.rotateVector(
                    frame.rotation,
                    grip,
                  ),
                ),
                s.shoulder,
              ),
            ) <=
            HUMAN_SWORD_REACH * s.arm
          )
            return { share, frame };
        }
        return {
          share: HUMAN_SWORD_LANDS.parry,
          frame: receive(meeting, HUMAN_SWORD_LANDS.parry),
        };
      }

      // It meets the attacking blade on its weak, and slides the meeting
      // back along that blade (`SLIDE`) while the arm cannot hold its own
      // blade across it there: the first meeting the fitted hand holds within
      // `STRIKING_ROLL_LIMITS.MISS`, else the one it holds best.
      let m: IHumanSwordParryMeet | undefined;
      let chosen: IParryFound | undefined;
      let least: number = Infinity;
      const meetingReader: ReturnType<typeof prepareHumanSwordParryMeet> =
        prepareHumanSwordParryMeet(context, s, held.point);
      if (!meetingReader.success) return meetingReader;
      const meet: typeof meetingReader.value = meetingReader.value;
      for (const weak of context.params.against === undefined
        ? [HUMAN_SWORD_PARRY_WEAK]
        : HUMAN_SWORD_PARRY_SLIDE) {
        const meeting: IHumanSwordParryMeet = meet(weak);
        const found: IParryFound = received(meeting);
        const missed: number = prepareStrikingReachMiss(
          context,
          s.tool,
          (1 - found.share) * s.tool.length,
        )(found.frame, context.entry.posture);
        if (
          chosen === undefined ||
          missed < least - HUMAN_FREEDOM_CHOICE_EXACT
        ) {
          least = missed;
          m = meeting;
          chosen = found;
        }
        if (least <= STRIKING_ROLL_LIMITS.MISS) break;
      }
      const share: number = chosen!.share;
      const back: number = (1 - share) * s.tool.length;
      const closed: IAutoMovieMotionHumanStrikingHeld.IHandFrame =
        chosen!.frame;
      const met: IHumanSwordParryMeet = m!;
      const checked: ReturnType<ReturnType<typeof prepareReachableStrikingRoll>> = prepareReachableStrikingRoll(
        context,
        s.tool,
        back,
        `stand closer to the blade to parry, which is met at ${met.at.x.toFixed(2)}, ${met.at.y.toFixed(2)}, ${met.at.z.toFixed(2)} m, or have the attack aim nearer`,
      )(closed, context.entry.posture, context.offset);
      if (!checked.success) return withContactWarnings(checked, meetingReader);

      // The parry's own time, then as much waiting in the entry hold as puts
      // its meeting on the attack's decisive instant: one minimum-jerk unit
      // of the travel at the lunge's peak point speed
      // (`HumanSwordTiming.UNIT`); a parry entered too late keeps that time
      // and meets late. It holds the meeting while the stopped attack stays
      // there, and returns as one unit of the way back, slowed by the
      // recovery skill's factor as an attack's return is.
      const speed: number = s.skill(HUMAN_SWORD_SPEED.thrust);
      const natural: number =
        (HUMAN_SWORD_TIMING_UNIT *
          AutoMovieEngineVector3.length(
            AutoMovieEngineVector3.subtract(
              met.at,
              prepareStrikingHeldPoint(s.tool, back)(held),
            ),
          )) /
        speed;
      const lead: number = met.lead ?? natural;
      const recovery: number = readStrikingRecoveryFactor(context.skill);
      const phrase: ReturnType<typeof prepareStagedPhrase> = prepareStagedPhrase(context, {
        prepare: Math.max(0, lead - natural),
        attack: natural,
        hold: context.params.hold ?? met.stays,
        retract:
          (recovery *
            HUMAN_SWORD_TIMING_UNIT *
            humanSwordTimingTravel(s.tool, closed, held)) /
          speed,
      });
      if (!phrase.success) return withContactWarnings(phrase, meetingReader, checked);
      const clock: IAutoMovieMotionClock = phrase.value;

      // A taken blade is carried aside by one minimum-jerk unit from the
      // end of the attack's follow-through to this parry's relax, and the
      // parry keeps it there until it turns back.
      const relax: number = clock.time("relax");
      const sweep: number = Math.min(met.sweep, relax);
      const carried: (t: number) => number = prepareMotionIntervalProgress(
        sweep,
        relax,
      );
      const closing: (ratio: number) => IAutoMovieVector3 =
        AutoMovieEngineVector3.prepareLerp(held.point, closed.point);
      const turning: (ratio: number) => IAutoMovieQuaternion =
        AutoMovieEngineQuaternion.prepareSlerp(
          held.rotation,
          closed.rotation,
        );
      const planned: ReturnType<typeof planStrikingBlade> = planStrikingBlade(context, {
        tool: s.tool,
        clock,
        ...(AutoMovieEngineVector3.length(met.aside) === 0
          ? {}
          : {
              follow: (t: number): IAutoMovieVector3 =>
                AutoMovieEngineVector3.scale(met.aside, carried(t)),
            }),
        path: (
          ratio: number,
        ): IAutoMovieMotionHumanStrikingHeld.IHandFrame => {
          const reached: number = Math.min(1, ratio);
          return {
            point: closing(reached),
            rotation: turning(reached),
          };
        },
        back,
        support: s.support,
        advance: "none",
        line: s.world({ out: 0, up: 0, forward: 1 }),
        stay: false,
        stop: 1,
      });
      return withContactWarnings(planned, meetingReader, checked, phrase);
    }),
  };

/**
 * Where the parry meets: the drill's line, or the attacker's stopped blade
 * read through the attack's anchor, `weak` of its length back from its point;
 * `hand` is the parrying hand's grip in its entry hold, which divides the
 * high lines from the low.
 */
function prepareHumanSwordParryMeet(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSwordParry.IParry>,
  s: IAutoMovieMotionHumanSword.ISetup,
  hand: IAutoMovieVector3,
): IAutoMovieResult<(weak: number) => IHumanSwordParryMeet, IAutoMovieMotionError, null> {
  const p: IAutoMovieMotionHumanSwordParry.IParry = context.params;
  const forward: IAutoMovieVector3 = s.world({ out: 0, up: 0, forward: 1 });
  if (p.against === undefined) {
    // A drilled parry closes its line as the fencing masters teach it: the
    // lines are the target's quarters about the sword hand in guard (the
    // upper arm hanging, the forearm square to it toward the opponent), so
    // the hand keeps the guard's height and distance and carries the blade
    // sideways to the edge of the trunk on the line's side, point up for a
    // high line and down for a low one, meeting the attacking blade on its
    // forte.
    const line: IAutoMovieMotionHumanSwordParry.Opening =
      p.line ?? "highOutside";
    const high: boolean = line.startsWith("high");
    const outside: number = line.endsWith("Outside") ? 1 : -1;
    const m: IAutoMovieMotionHumanActionContext["body"]["measure"] =
      context.body.measure;
    const point: IAutoMovieVector3 = { x: 0, y: high ? 1 : -1, z: 0 };
    const edge: number = (outside * m.chestBreadth) / 2 - m.shoulderHalfWidth;
    const value: () => IHumanSwordParryMeet = (): IHumanSwordParryMeet => ({
      at: AutoMovieEngineVector3.add(
        AutoMovieEngineVector3.add(
          s.shoulder,
          s.world({ out: edge, up: -m.upperArm, forward: m.forearm }),
        ),
        AutoMovieEngineVector3.scale(
          point,
          HUMAN_SWORD_LANDS.parry * s.tool.length,
        ),
      ),
      point,
      edge: s.world({ out: outside, up: 0, forward: 0 }),
      lead: null,
      stays: 0,
      aside: { x: 0, y: 0, z: 0 },
      sweep: 0,
    });
    return { success: true, value };
  }

  // The attacker's blade where the attack is stopped, at its decisive instant.
  const placed: ReturnType<typeof context.action> = context.action(p.against);
  if (!placed.success) return placed;
  const attack: typeof placed.value = placed.value;
  const theirs: string | undefined = attack.motion.wields?.prop;
  if (theirs === undefined)
    return withContactWarnings({ success: false, value: null, errors: [toHumanMotionError({
      kind: "participant",
      axis: "against",
      value: p.against,
      reason: `${p.against} wields no blade for a parry to meet`,
      fix: "parry the anchor of a cut or a thrust made with a blade, or leave `against` out to drill the parry",
    }, context.offset)] }, placed);
  const decisive: number =
    humanContactSeconds({
      contact: attack.motion.decisive,
      events: attack.motion.events,
    }) ?? attack.motion.end;
  const film: number = attack.offset + decisive;

  // The stopped attack stays where it was met until it turns back.
  const relax: number | undefined = attack.motion.events.find(
    (e: IAutoMovieMotionEvent): boolean => e.name === "relax",
  )?.time;
  const stays: number =
    relax === undefined ? 0 : Math.max(0, relax - decisive);
  const binding: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, theirs);
  if (!binding.success) return withContactWarnings(binding, placed);
  const held: IAutoMovieMotionHumanPropReader = binding.value;
  const tip: IAutoMovieMotionHumanProp["points"][string] | undefined =
    held.prop.points.point;
  if (tip === undefined)
    return withContactWarnings({ success: false, value: null, errors: [toHumanMotionError({
      kind: "affordance",
      axis: "against",
      value: `${theirs}.point`,
      feasible: {
        kind: "alternatives",
        values: Object.keys(held.prop.points),
      },
      reason: `${theirs} declares no point, so its blade's line is unknown`,
      fix: "parry an attack made with a prop that declares its point",
    }, film)] }, placed, binding);
  const frame: IAutoMovieRigidTransform = held.frame(film);
  const along: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    frame.rotation,
    tip.normal,
  );
  const length: number = AutoMovieEngineVector3.dot(tip.point, tip.normal);
  const end: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    frame.position,
    AutoMovieEngineQuaternion.rotateVector(frame.rotation, tip.point),
  );

  // A taken blade is carried aside from the end of the attack's
  // follow-through, where it stops waiting on the parry.
  const taken: boolean = isTakenSwordAttack(
    attack.params as IAutoMovieMotionHumanSword.IAttack,
  );
  const through: number | undefined = attack.motion.events.find(
    (e: IAutoMovieMotionEvent): boolean => e.name === "strokeEnd",
  )?.time;
  const lead: number = film - context.offset;
  const sweep: number =
    attack.offset +
    (through === undefined ? decisive : through) -
    context.offset;
  const aside: ReturnType<typeof prepareHumanSwordParryAside> = taken
    ? prepareHumanSwordParryAside(context, s, [
        end,
        AutoMovieEngineVector3.subtract(
          end,
          AutoMovieEngineVector3.scale(along, length),
        ),
      ])
    : (): IAutoMovieVector3 => ({ x: 0, y: 0, z: 0 });

  // The parrying blade crosses the attacker's, point up for a high line
  // and down for a low one, and sits on the defender's side of it; the
  // high lines are those above the sword hand, as fencing divides them.
  // Of the lines square to the attacker's blade it takes the most upright,
  // so the hand stays under a high parry and over a low one; an attacking
  // blade within the parry's own `LEAN` of upright is crossed level,
  // across the defender's front.
  const lifted: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    { x: 0, y: 1, z: 0 },
    AutoMovieEngineVector3.scale(along, along.y),
  );
  const upright: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
    AutoMovieEngineVector3.length(lifted) < Math.sin((HUMAN_SWORD_PARRY_LEAN * Math.PI) / 180)
      ? AutoMovieEngineVector3.cross(along, forward)
      : lifted,
  );
  const value: (weak: number) => IHumanSwordParryMeet = (weak: number): IHumanSwordParryMeet => {
    const middle: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      end,
      AutoMovieEngineVector3.scale(along, weak * length),
    );
    const high: boolean = middle.y >= hand.y;
    const point: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
      upright,
      upright.y >= 0 === high ? 1 : -1,
    );
    const normal: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      AutoMovieEngineVector3.cross(along, point),
    );
    const mine: number =
      AutoMovieEngineVector3.dot(
        normal,
        AutoMovieEngineVector3.subtract(s.shoulder, middle),
      ) >= 0
        ? 1
        : -1;
    return {
      at: AutoMovieEngineVector3.add(
        middle,
        AutoMovieEngineVector3.scale(normal, mine * HUMAN_SWORD_GAP),
      ),
      point,
      edge: AutoMovieEngineVector3.scale(normal, -mine),
      lead,
      stays,
      aside: aside(middle),
      sweep,
    };
  };
  return withContactWarnings({ success: true, value }, placed, binding);
}

/**
 * Where a parry's blade goes: the point its strong meets, the way it points,
 * the way its edge faces, the seconds from the start to the attack's decisive
 * instant, the seconds the stopped attack stays there before it turns back
 * (null and 0 for a drill), how far a taken blade is carried aside (none when
 * the blade is not taken) and the second since the start the carrying
 * begins.
 */
interface IHumanSwordParryMeet {
  at: IAutoMovieVector3;
  point: IAutoMovieVector3;
  edge: IAutoMovieVector3;
  lead: number | null;
  stays: number;
  aside: IAutoMovieVector3;
  sweep: number;
}

/**
 * The record of `IParryFound`'s site.
 */
type IParryFound = {
  share: number;
  frame: IAutoMovieMotionHumanStrikingHeld.IHandFrame;
};
