import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionClock,
  IAutoMovieMotionClockInstant,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBalance,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanKneel,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrimitive,
  IAutoMovieMotionManner,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { readPreparedHumanPlan } from "../../action-preparation/readPreparedHumanPlan";
import { AutoMovieMotionHumanDominance } from "../../../authoring/AutoMovieMotionHumanDominance";
import { declared as humanPhysicsDeclared } from "../../law/human-physics/declared";
import { prepare as humanPhysicsPrepare } from "../../law/human-physics/prepare";
import { prepareWeightAt } from "../../law/human-physics/prepareWeightAt";
import { prepareStand } from "../../locomotion/prepareStand";
import {
  composeMotionHumanAction,
} from "../../phase-clock/composeMotionHumanAction";
import { motionClock } from "../../phase-clock/motionClock";
import { motionClockSequence } from "../../phase-clock/motionClockSequence";
import { readMotionManner } from "../../phase-clock/readMotionManner";
import { locatePhaseFailure } from "../../phase-clock/locatePhaseFailure";
import { motionMannerTime } from "../../phase-clock/motionMannerTime";
import { EASE } from "./EASE";
import type { IKneelHands } from "./IKneelHands";
import type { IKneelKey } from "./IKneelKey";
import type { IKneelKeys } from "./IKneelKeys";
import type { IKneelLanding } from "./IKneelLanding";
import type { IKneelPhase } from "./IKneelPhase";
import type { IPlanDisplayResult } from "./IPlanDisplayResult";
import { KNEEL_BALANCE_LAW } from "./KNEEL_BALANCE_LAW";
import { KNEEL_FOOT_CLEARANCE } from "./KNEEL_FOOT_CLEARANCE";
import { KNEEL_LEG_REACH } from "./KNEEL_LEG_REACH";
import type { KneelFootTrajectory } from "./KneelFootTrajectory";
import type { KneelWriter } from "./KneelWriter";
import { kneelContacts } from "./kneelContacts";
import { kneelHands } from "./kneelHands";
import { kneelThighHands } from "./kneelThighHands";
import { kneelPhaseSequence } from "./kneelPhaseSequence";
import { prepareDryKneeSupport } from "./prepareDryKneeSupport";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { prepareKneelBalance } from "./prepareKneelBalance";
import { prepareKneelClock } from "./prepareKneelClock";
import { prepareKneelPhases } from "./prepareKneelPhases";
import { prepareKneelWrite } from "./prepareKneelWrite";
import { solveKneelKeys } from "./solveKneelKeys";
import { admitHumanNumericRange } from "../../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Plan a kneel.
 * Parameter context: The action's context.
 * Parameter hands: Whether to fit the palms on the thighs; a hand that holds
 * a prop at the entry keeps it either way.
 * Returns: The plan.
 * When the hold is negative.
 */
export function planKneel(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanKneel.IParams>,
  hands: "thigh" | "free" = "thigh",
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, IAutoMovieMotionHumanActionPlan | null> {
  const body: IAutoMovieMotionHumanBody = context.body;
  const m: IAutoMovieMotionHumanBody["measure"] = body.measure;
  const kind: IAutoMovieMotionHumanKneel.Kind = context.params.kind ?? "one";
  const k: AutoMovieHumanSide = AutoMovieMotionHumanDominance.foot(
    context,
    context.params.knee,
  );
  const hold: number = context.params.hold ?? 1.5;
  const rise: boolean = context.params.rise ?? true;
  const admitted: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(
    "hold", hold, { kind: "range", minimum: 0, maximum: null, unit: "s" },
  );
  if (!admitted.success) return admitted;
  const manner: ReturnType<typeof readMotionManner> = readMotionManner(
    context,
    context.params.manner,
  );
  if (!manner.success) return locatePhaseFailure(context, manner);
  const modifiers: IAutoMovieMotionManner.IModifiers = manner.value;
  const standAtDuration: ReturnType<typeof prepareStand> = prepareStand(
    { ...context, params: {} },
    k,
  );
  const opened: ReturnType<typeof standAtDuration> = standAtDuration(1);
  if (!opened.success) return withContactWarnings(opened, manner);
  const standing: IAutoMovieMotionHumanPosture =
    opened.value.posture(0);
  const yaw: number = standing.yaw;
  const target: ReturnType<ReturnType<typeof context.prepareAim>> | undefined =
    context.params.at === undefined ? undefined : context.prepareAim(context.params.at)(0);
  if (target?.success === false) return withContactWarnings(target, manner, opened);
  const placed: ReturnType<typeof solveKneelKeys> = solveKneelKeys(
    body,
    standing,
    kind,
    k,
    target?.value.point,
    context.offset,
  );
  if (!placed.success) return withContactWarnings(placed, manner, opened, target);
  const solved: IKneelKeys = placed.value;
  const keys: IKneelKey[] = solved.keys;
  const length: number = m.thigh + m.shank;
  const kneeling: number = AutoMovieEngineVector3.dot(
    AutoMovieEngineVector3.subtract(keys[2]!.root, standing.root),
    solved.forward,
  );
  const aside: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    { ...keys[2]!.root, y: standing.root.y },
    AutoMovieEngineVector3.add(
      standing.root,
      AutoMovieEngineVector3.scale(solved.forward, kneeling),
    ),
  );

  // Phases: down through the keys, a hold, and back up when rising.
  const marks: string[] =
    kind === "one"
      ? ["kneeContact"]
      : kind === "both"
        ? ["secondKnee"]
        : ["seatOnHeels"];
  const phases: IKneelPhase[] = kneelPhaseSequence(
    m,
    keys.length,
    kind,
    marks,
    hold,
    rise,
  );
  const sequence: ReturnType<typeof motionClockSequence> = motionClockSequence(
    phases.map(
      (p: IKneelPhase): IPlanDisplayResult => ({
        name: p.name,
        duration: p.duration,
      }),
    ),
    context.offset,
  );
  if (!sequence.success) return withContactWarnings(sequence, manner, opened, target, placed);
  const display: IAutoMovieMotionClock = motionMannerTime(
    sequence.value,
    modifiers,
    { holds: ["settled"] },
  );
  const window: IAutoMovieMotionHumanBalance.Window = humanPhysicsPrepare(
    context.params,
    KNEEL_BALANCE_LAW,
    context.offset,
    { end: display.end, events: display.events() },
    context.time,
    context.notice,
  );
  if (window !== null && window.by !== "hips")
    return withContactWarnings(refuseHumanMotion({
      kind: "parameter",
      axis: "balance.by",
      value: window.by,
      reason: "kneeling moves the hips along the supporting legs",
      fix: "give hips for balance.by",
    }, context.offset, context.entry.posture.root), manner, opened, target, placed, sequence);
  const settled: number = display.time("settled");
  const next: IKneelPhase | undefined =
    phases[
      phases.findIndex(
        (phase: IKneelPhase): boolean => phase.name === "settled",
      ) + 1
    ];
  const release: number =
    next === undefined ? display.end : display.time(next.name);
  const stationary: number = release - settled;
  const duration: number = display.end - stationary;
  function movingSecond(t: number): number {
    return Math.min(settled, t) + Math.max(0, t - release);
  }
  // Lay the changing body and arms only on the travel clock. The settled
  // interval has one geometry regardless of its duration after mannering.
  const clock: IAutoMovieMotionClock =
    stationary === 0
      ? display
      : motionClock(
          duration,
          phases.map(
            (
              phase: IKneelPhase,
            ): IAutoMovieMotionClockInstant => ({
              name: phase.name,
              time: movingSecond(display.time(phase.name)),
            }),
          ),
        );
  const at: ReturnType<typeof prepareKneelClock<IKneelPhase>> =
    prepareKneelClock(clock, phases);

  // A foot between two keys: pivoting on its toes' joint when that stays,
  // swinging on an arc when it moves.
  const geometry: ReturnType<typeof prepareKneelPhases> = prepareKneelPhases(
    body,
    keys,
    phases,
    KNEEL_FOOT_CLEARANCE * m.shank,
    solved.pivot,
    kind === "sitBack",
  );

  // The body at a second. While it stands on its feet (the step and the
  // lowering, and their way back) the hips run a trajectory along the heading
  // and ride as high as the less extended leg reaches its foot, down to the
  // kneeling height as the knee comes to the floor. `along` asks the hips'
  // place for the trajectory's solve.
  type Trajectory = KneelFootTrajectory;
  const windowWeight: ReturnType<typeof prepareWeightAt> =
    prepareWeightAt(window);
  function weightAt(t: number): number {
    return windowWeight(t > settled ? t + stationary : t);
  }
  // The body writer, made again as the landed heights and the hips'
  // trajectories become known.
  const writeFor: ReturnType<typeof prepareKneelWrite> = prepareKneelWrite({
    body,
    standing,
    yaw,
    keys,
    phases,
    solved,
    kneeling,
    aside,
    length,
    geometry,
    at,
    weightAt,
    REACH: KNEEL_LEG_REACH,
    EASE,
  });
  // The trajectories. Without the balance option the hips travel the step's own
  // key line, from where they stand to where the step key puts them, on
  // that share (`IAutoMovieMotionHumanBalance`: no centre of mass is read).
  // With it, the extrapolated centre of mass goes from where it stands to
  // the middle between the feet (`AutoMovieMotionHumanTrajectory`); the
  // landing height is read from the step's own trajectory first.
  const landing: number = clock.time(phases[1]!.name);
  const off: IKneelPhase | undefined = phases.find(
    (p: IKneelPhase): boolean => p.from === 2 && p.to === 1,
  );
  const stepped: number = AutoMovieEngineVector3.dot(
    AutoMovieEngineVector3.subtract(keys[1]!.root, standing.root),
    solved.forward,
  );
  // The step key's place from the moment the foot lands; the way down
  // to the knee and back up to standing blend from it (`write`).
  function keyed(t: number): number {
    const { phase, u }: ReturnType<typeof at> = at(t);
    return stepped * (phase.from === 0 && phase.to === 1 ? u : 1);
  }
  // The landing's height on the step's own trajectory is read from a body
  // that knows neither heights nor trajectories.
  const landedKey: number = writeFor(
    { key: undefined, balanced: undefined },
    [],
  )(standing, landing, keyed(landing)).root.y;
  // The hips ride the step's own key line down and, rising, up.
  const stepTrajectories: (Trajectory | undefined)[] = [
    keyed,
    off === undefined ? undefined : keyed,
  ];
  const stepWrite: KneelWriter = writeFor(
    { key: landedKey, balanced: undefined },
    stepTrajectories,
  );
  const downEnd: number = display.time(phases[2]!.name);
  const upStart: number = off === undefined ? Infinity : display.time(off.name);
  // The balance option bends them toward the balance trajectory by its
  // weight, and reads the landing's height on that trajectory too.
  function balancing(
    window: NonNullable<IAutoMovieMotionHumanBalance.Window>,
  ): KneelWriter {
    // The fixed centre and the soles' middle, once for both writers.
    const balance: ReturnType<typeof prepareKneelBalance> =
      prepareKneelBalance({
        body,
        standing,
        forward: solved.forward,
        feet: keys[1]!.feet,
        yaw,
        at,
      });
    const landedBalance: number | undefined =
      window.end > landing
        ? stepWrite(standing, landing, balance.landing(stepWrite, landing))
            .root.y
        : undefined;
    const landed: IKneelLanding = {
      key: landedKey,
      balanced: landedBalance,
    };
    const trajectory: ReturnType<
      ReturnType<typeof prepareKneelBalance>["trajectory"]
    > = balance.trajectory(writeFor(landed, stepTrajectories));
    const blend =
      (keyed: Trajectory, balanced: Trajectory): Trajectory =>
      (t: number): number => {
        const key: number = keyed(t);
        const weight: number = weightAt(t);
        return weight === 0 ? key : key + weight * (balanced(t) - key);
      };
    return writeFor(landed, [
      window.start < downEnd
        ? blend(
            keyed,
            trajectory(
              0,
              clock.time(phases[2]!.name),
              0,
              movingSecond(window.end),
            ),
          )
        : keyed,
      off !== undefined && window.end > upStart
        ? blend(
            keyed,
            trajectory(
              clock.time(off.name),
              duration,
              kneeling,
              movingSecond(window.end),
            ),
          )
        : off === undefined
          ? undefined
          : keyed,
    ]);
  }
  const write: KneelWriter =
    window !== null && (window.start < downEnd || window.end > upStart)
      ? balancing(window)
      : stepWrite;
  const kneelBody: IAutoMovieMotionHumanPrimitive = {
    channels: ["root", "trunk", "leftLeg", "rightLeg"],
    reads: ["root", "trunk", "leftLeg", "rightLeg"],
    start: 0,
    end: duration,
    write: (
      posture: IAutoMovieMotionHumanPosture,
      t: number,
      _before?: IAutoMovieMotionHumanPrimitive.Reader,
    ): IAutoMovieMotionHumanPosture => write(posture, t, undefined),
  };

  const handParts: IAutoMovieMotionHumanPrimitive[] = [];
  const sides: readonly AutoMovieHumanSide[] =
    hands === "thigh" ? kneelThighHands(context, kind, k) : [];
  if (sides.length !== 0) {
    const { hand, open }: IKneelHands = kneelHands({
      context,
      body,
      clock,
      phases,
      next,
      duration,
    });
    handParts.push(...sides.map(hand), ...sides.map(open));
  }
  const contacts: IAutoMovieMotionHumanContactWindow[] = kneelContacts(
    context,
    keys,
    phases,
    display,
    k,
  );
  const rested: ReturnType<typeof standAtDuration> = standAtDuration(duration);
  if (!rested.success) return withContactWarnings(rested, manner, opened, target, placed, sequence);
  const base: IAutoMovieMotionHumanActionPlan = rested.value;
  // A kneel that rises leaves the body standing; one that stays down
  // leaves it kneeling (a base transition declares the base it
  // ends in).
  const composed: ReturnType<typeof composeMotionHumanAction> = composeMotionHumanAction({
    base: { ...base, contacts },
    clock,
    contact: marks[0]!,
    primitives: [kneelBody, ...handParts],
  });
  if (!composed.success) return withContactWarnings(composed, manner, opened, target, placed, sequence, rested);
  const trajectory: IAutoMovieMotionHumanActionPlan = composed.value;
  const physics: ReturnType<typeof humanPhysicsDeclared> = humanPhysicsDeclared(context.params, window);
  const events: ReturnType<typeof display.events> = display.events();
  function withHold(source: IAutoMovieMotionHumanActionPlan): IAutoMovieMotionHumanActionPlan {
    const { prepare, preparePosture, ...plan }: IAutoMovieMotionHumanActionPlan = source;
    const held: IAutoMovieMotionHumanPosture = source.posture(settled);
    function retime(read: IAutoMovieMotionHumanActionPlan.Read): IAutoMovieMotionHumanActionPlan.Read {
      return (...[t, projection, evaluation]: Parameters<IAutoMovieMotionHumanActionPlan.Read>): ReturnType<IAutoMovieMotionHumanActionPlan.Read> =>
        settled <= t && t < release
          ? held
          : read(movingSecond(t), projection, evaluation);
    }
    return {
      ...plan,
      ...physics,
      end: display.end,
      events,
      posture: retime(source.posture),
      ...(preparePosture === undefined
        ? {}
        : { preparePosture: (channels: Parameters<typeof preparePosture>[0]): IAutoMovieMotionHumanActionPlan.Read => retime(preparePosture(channels)) }),
      ...(prepare === undefined ? {} : { prepare: (): ReturnType<typeof readPreparedHumanPlan> => prepareHold(source) }),
      base: { kind: rise ? "standing" : "kneeling" },
      yields: ["head", "leftHand", "rightHand", "leftArm", "rightArm"],
    };
  }
  function prepareHold(source: IAutoMovieMotionHumanActionPlan): ReturnType<typeof readPreparedHumanPlan> {
    const resolved: ReturnType<typeof readPreparedHumanPlan> = readPreparedHumanPlan(source);
    return resolved.success ? { ...resolved, value: withHold(resolved.value) } : resolved;
  }
  const held: ReturnType<typeof readPreparedHumanPlan> = context.settled === true
    ? prepareHold(trajectory)
    : { success: true, value: withHold(trajectory) };
  if (!held.success) return withContactWarnings(held, manner, opened, target, placed, sequence, rested, composed);
  return withContactWarnings(prepareDryKneeSupport(context, held.value),
    manner, opened, target, placed, sequence, rested, composed, held);
}
