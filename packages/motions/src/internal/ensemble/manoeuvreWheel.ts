import { AutoMovieEngineMath } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanEnsemble,
  IAutoMovieMotionHumanFormation,
  IAutoMovieMotionHumanManoeuvre,
  IAutoMovieMotionHumanManoeuvreWheel,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IWalk as IHumanManoeuvreWalk } from "../locomotion/human-manoeuvre/IWalk";
import { ACCELERATION as HUMAN_FORMATION_ACCELERATION } from "./human-formation/ACCELERATION";
import type { IPrepared as IHumanFormationPrepared } from "./human-formation/IPrepared";
import { SAMPLE as HUMAN_FORMATION_SAMPLE } from "./human-formation/SAMPLE";
import { FIT as MANOEUVRE_WHEEL_FIT } from "./manoeuvre-wheel/FIT";
import { LENGTHENED as MANOEUVRE_WHEEL_LENGTHENED } from "./manoeuvre-wheel/LENGTHENED";
import { prepareWheelTurn } from "./prepareWheelTurn";
import { wheelArc } from "./wheelArc";
import { wheelPivotOf } from "./wheelPivotOf";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * A wheel on a fixed pivot: the formation turned rigidly about its pivot flank,
 * so the line stays straight as it wheels. In the drill books one flank stands
 * fast while the rest moves round it; "the outward wheeling man always
 * lengthens his step to 33 inches" from the ordinary 30, and every other man
 * shortens his step "in proportion as he is nearer to the standing flank on
 * which the wheel is made" (Rules and Regulations for the Formations and
 * Movements of the Militia of Lower-Canada, c. 1814, after Dundas 1792).
 *
 * The wheeling frame is a trajectory standing on the pivot, the `from` formation's
 * blocks moved so each slot stands where it stood at the word, its heading
 * turning and sampled every `HumanFormation.SAMPLE` seconds: a frame that only
 * turns carries every slot round the pivot exactly between samples. Its angular
 * speed is the slowest member's travel speed lengthened by `LENGTHENED`, over
 * the outward radius, so the outward man takes the lengthened step and nobody a
 * longer one; it gathers and sheds that speed at `HumanFormation.ACCELERATION`
 * over the same radius. Each member keeps its own slot of the wheeling
 * formation as a station, so at a called cadence its steps shorten with its
 * radius (`walkStation.cadenced`) and the pivot turns on its own ground. Its
 * way on paper is the arc its slot draws, a point every `ARC` degrees.
 *
 * @param ensemble The ensemble, its member `i` standing in slot
 * `members[i].index` of `from`.
 * @param manoeuvre The wheel.
 * @param starts Where each stands at the word.
 * @param ends Each one's slot in `to`.
 * @param speeds Each one's travel speed, m/s.
 * @param column `from`, prepared (`HumanFormation.prepare`).
 * @param line `to`, prepared.
 * @returns Each member's way and station, or the member whose target
 *   slot misses the wheel about its pivot and the measured distance.
 */
export function manoeuvreWheel(
  ensemble: IAutoMovieMotionHumanEnsemble.IEnsemble,
  manoeuvre: IAutoMovieMotionHumanManoeuvre,
  walks: readonly IHumanManoeuvreWalk[],
  column: IHumanFormationPrepared,
  line: IHumanFormationPrepared,
): IAutoMovieResult<IAutoMovieMotionHumanManoeuvreWheel.IWheel, IAutoMovieMotionError, null> {
  const members: readonly IAutoMovieMotionHumanEnsemble.IMember[] =
    ensemble.members;
  const selected: ReturnType<typeof wheelPivotOf> = wheelPivotOf(manoeuvre, walks);
  if (!selected.success) return selected;
  const pivot: IAutoMovieVector3 = selected.value;
  const origin: IAutoMovieMotionHumanFormation.IFrameResult = column.frame(
    manoeuvre.time,
  );
  const target: number = line.frame(manoeuvre.time).heading;
  const sweep: number = AutoMovieEngineMath.wrapDegrees(
    target - origin.heading,
  );

  // `to` must be `from` turned about the pivot.
  const turned: ReturnType<typeof prepareWheelTurn> = prepareWheelTurn(
    pivot,
    sweep,
  );
  for (const walk of walks) {
    const at: IAutoMovieVector3 = turned(walk.start);
    const off: number = Math.hypot(at.x - walk.end.at.x, at.z - walk.end.at.z);
    if (off > MANOEUVRE_WHEEL_FIT)
      return refuseHumanMotion({
        kind: "participant",
        performer: walk.member.subject,
        axis: `${ensemble.input.id}.manoeuvre`,
        value: off,
        reason: `a wheel turns the formation about its pivot by ${sweep.toFixed(1)} degrees, and ${walk.member.subject}'s slot in the target lies ${off.toFixed(3)} m from where the turn takes it`,
        fix: "give the wheel the formation turned about its pivot, or use another drill for a change of shape",
      }, manoeuvre.time, walk.end.at);
  }
  const ways: IAutoMovieVector3[][] = walks.map(
    (walk: IHumanManoeuvreWalk): IAutoMovieVector3[] =>
      wheelArc(pivot, walk.start, walk.end.at),
  );
  const outward: number = Math.max(
    0,
    ...walks.map((walk: IHumanManoeuvreWalk): number =>
      Math.hypot(walk.start.x - pivot.x, walk.start.z - pivot.z),
    ),
  );
  const whole: number = (Math.abs(sweep) * Math.PI) / 180;
  if (outward < 1e-6 || whole < 1e-9 || walks.length === 0)
    return { success: true, value: { ways, stations: null } };

  // The angular profile: gathered and shed at the outward man's acceleration, cruising at his lengthened step.
  const fastest: number =
    (MANOEUVRE_WHEEL_LENGTHENED *
      Math.min(...walks.map((walk: IHumanManoeuvreWalk): number => walk.speed))) /
    outward;
  const gather: number = HUMAN_FORMATION_ACCELERATION / outward;
  const ramp: number = Math.min(fastest / gather, Math.sqrt(whole / gather));
  const peak: number = gather * ramp;
  const total: number = 2 * ramp + (whole - gather * ramp * ramp) / peak;
  function angle(t: number): number {
    return t <= 0
      ? 0
      : t >= total
        ? whole
        : t < ramp
          ? 0.5 * gather * t * t
          : t < total - ramp
            ? 0.5 * gather * ramp * ramp + peak * (t - ramp)
            : whole - 0.5 * gather * (total - t) ** 2;
  }

  // The frame's origin moved to the pivot, the blocks' offsets moved by as much, so the frame only turns: its heading read between samples turns every slot about the pivot exactly.
  const radians: number = (origin.heading * Math.PI) / 180;
  const ox: number = pivot.x - origin.at.x;
  const oz: number = pivot.z - origin.at.z;
  const lateral: number = -ox * Math.cos(radians) + oz * Math.sin(radians);
  const depth: number = -ox * Math.sin(radians) - oz * Math.cos(radians);
  const sign: number = Math.sign(sweep);
  const count: number = Math.max(
    1,
    Math.ceil(total / HUMAN_FORMATION_SAMPLE - 1e-9),
  );
  const samples: IAutoMovieMotionHumanFormation.ISample[] = [];
  for (let k: number = 0; k <= count; ++k) {
    const t: number = Math.min(total, k * HUMAN_FORMATION_SAMPLE);
    samples.push({
      time: manoeuvre.time + t,
      x: pivot.x,
      y: 0,
      z: pivot.z,
      heading: origin.heading + (sign * angle(t) * 180) / Math.PI,
    });
  }
  const formation: IAutoMovieMotionHumanFormation = {
    blocks: manoeuvre.from.blocks.map(
      (
        b: IAutoMovieMotionHumanFormation.IBlock,
      ): IAutoMovieMotionHumanFormation.IBlock => ({
        ...b,
        offset: {
          lateral: (b.offset?.lateral ?? 0) - lateral,
          depth: (b.offset?.depth ?? 0) - depth,
        },
      }),
    ),
    frame: { kind: "trajectory", samples },
  };
  return { success: true, value: {
    ways,
    stations: members.map(
      (
        m: IAutoMovieMotionHumanEnsemble.IMember,
      ): IAutoMovieMotionHumanFormation.IStation => ({
        formation,
        slot: m.index,
        end: manoeuvre.time + total,
      }),
    ),
  } };
}
