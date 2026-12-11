import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanEnsemble,
  IAutoMovieMotionHumanFormation,
  IAutoMovieMotionHumanManoeuvre,
  IAutoMovieMotionHumanManoeuvreWheel,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_MANOEUVRES } from "../../ensemble/HUMAN_MANOEUVRES";
import type { IPrepared as IHumanFormationPrepared } from "../../ensemble/human-formation/IPrepared";
import { create as admitFormation } from "../../ensemble/human-formation/create";
import { count as formationCount } from "../../ensemble/human-formation/count";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { rear as humanFormationRear } from "../../ensemble/human-formation/rear";
import { manoeuvreCrossings } from "../../ensemble/manoeuvreCrossings";
import { manoeuvreSteered } from "../../ensemble/manoeuvreSteered";
import { manoeuvreWheel } from "../../ensemble/manoeuvreWheel";
import { ALONE } from "./ALONE";
import { INTERVAL as IHumanManoeuvreNTERVAL } from "./INTERVAL";
import type { IWalk as IHumanManoeuvreWalk } from "./IWalk";
import type { IWalked } from "./IWalked";
import type { PlanPartsArrive } from "./PlanPartsArrive";
import { flanked } from "./flanked";
import { travelSpeeds } from "./travelSpeeds";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/*
 * Manoeuvres planned as each member's own travel, and appended to the members'
 * chains.
 *
 * A plan decides, per member, which new slot it takes, when after the word it
 * steps off, the way it goes and how it stands on arrival; it writes no motion.
 * File order is kept by every drill rule; only `nearest` reassigns, because a
 * formed unit's men keep their files and a crowd does not. Before any member is
 * planned, the ways are checked in time: two members whose ways bring them
 * closer than their summed shoulder half breadths, and closer than they stand
 * in either formation, at any 1/24 s instant refuse the manoeuvre, unless its
 * rule leaves crossings to the crowd's steering or wheels the formation
 * rigidly, each member keeping its slot of the turning formation
 * (`manoeuvreWheel`). A unit keeps together: a straight or slanting way is
 * marched at the slowest member's pace, each member keeping its place on it as
 * a station, so the ways are checked, and walked, as those places move. A
 * member's step-off is the drill order's delay here plus its own response
 * latency, drawn when the sync places it.
 */

/**
 * Plan a manoeuvre: each member's part.
 * Parameter ensemble: The ensemble, member `i` standing in slot `i` of `from`.
 * Parameter manoeuvre: The manoeuvre.
 * Returns: The parts, by member index.
 * When the target holds too few slots, a deployment's
 * column has more blocks than its line, a wheel's target is not its
 * formation turned about the pivot, or two ways cross under a rule that
 * does not steer, naming both members, the instant and the distance.
 */
export function plan(
  ensemble: IAutoMovieMotionHumanEnsemble.IEnsemble,
  manoeuvre: IAutoMovieMotionHumanManoeuvre,
): IAutoMovieMotionHumanManoeuvre.IResult {
  const rule: IAutoMovieMotionHumanManoeuvre.IRule =
    typeof manoeuvre.rule === "string"
      ? HUMAN_MANOEUVRES[manoeuvre.rule]
      : manoeuvre.rule;
  const members: readonly IAutoMovieMotionHumanEnsemble.IMember[] =
    ensemble.members;
  const at: number = manoeuvre.time;
  if (
    (rule.path === "oblique" || rule.path === "flank") &&
    manoeuvre.from.blocks.length > manoeuvre.to.blocks.length
  )
    return refuseHumanMotion({
      kind: "parameter",
      axis: `${ensemble.input.id}.manoeuvre`,
      value: manoeuvre.from.blocks.length,
      feasible: {
        kind: "range",
        minimum: 1,
        maximum: manoeuvre.to.blocks.length,
        unit: "blocks",
      },
      reason: `a deployment takes column block k to line block k, and the column has ${manoeuvre.from.blocks.length} blocks for the line's ${manoeuvre.to.blocks.length}`,
      fix: "give the line a block for every block of the column",
    }, at);

  // Where each member stands, and the slot it takes.
  const source: ReturnType<typeof admitFormation> = admitFormation(manoeuvre.from);
  if (!source.success) return { ...source, value: null };
  const target: ReturnType<typeof admitFormation> = admitFormation(manoeuvre.to);
  if (!target.success) return withContactWarnings({ ...target, value: null }, source);
  const column: IHumanFormationPrepared = source.value;
  const line: IHumanFormationPrepared = target.value;
  const capacity: number = formationCount(column.formation);
  if (members.length > capacity)
    return withContactWarnings(refuseHumanMotion({
      kind: "parameter", axis: "from.blocks", value: capacity,
      reason: "The starting formation has too few member slots.",
      feasible: { kind: "range", minimum: members.length, maximum: null, unit: "" },
      fix: "Supply a starting slot for every member.",
    }, at), source, target);
  const warnings: IAutoMovieMotionError[] = [
    ...(source.warnings ?? []), ...(target.warnings ?? []),
  ];
  const origins: IAutoMovieMotionHumanFormation.ISlot[] = [];
  const starts: IAutoMovieVector3[] = [];
  for (const member of members) {
    const slot: ReturnType<typeof column.slot> = column.slot(member.index);
    if (!slot.success) return withContactWarnings(slot, { warnings });
    warnings.push(...(slot.warnings ?? []));
    const origin: IAutoMovieMotionHumanFormation.ISlot = slot.value(at);
    origins.push(origin);
    starts.push(origin.at);
  }
  const assigned: ReturnType<typeof line.assign> = line.assign(starts, rule.assign);
  if (!assigned.success) return withContactWarnings(assigned, { warnings });
  warnings.push(...(assigned.warnings ?? []));
  const slots: number[] = assigned.value(at);
  const ends: IAutoMovieMotionHumanFormation.ISlot[] = [];
  for (const index of slots) {
    const slot: ReturnType<typeof line.slot> = line.slot(index);
    if (!slot.success) return withContactWarnings(slot, { warnings });
    warnings.push(...(slot.warnings ?? []));
    ends.push(slot.value(at));
  }
  const speeds: number[] = travelSpeeds(members, manoeuvre);
  // One record per member: where it stands, the slot it takes and where that
  // lies, and its travel's speed.
  const walks: IHumanManoeuvreWalk[] = members.map(
    (member: IAutoMovieMotionHumanEnsemble.IMember, i: number): IHumanManoeuvreWalk => ({
      member,
      start: starts[i]!,
      slot: slots[i]!,
      end: ends[i]!,
      speed: speeds[i]!,
    }),
  );

  // Each way: a wheel's arcs with the stations that keep its line straight, steered, straight, or none.
  const wheeled: ReturnType<typeof manoeuvreWheel> | undefined =
    rule.path === "arc"
      ? manoeuvreWheel(ensemble, manoeuvre, walks, column, line)
      : undefined;
  if (wheeled?.success === false) return withContactWarnings(wheeled, { warnings });
  const wheel: IAutoMovieMotionHumanManoeuvreWheel.IWheel | null = wheeled?.value ?? null;
  const steered: ReturnType<typeof manoeuvreSteered> | undefined =
    rule.path === "steered" ? manoeuvreSteered(ensemble, manoeuvre, walks) : undefined;
  if (steered?.success === false) return withContactWarnings(steered, { warnings }, wheeled);
  const flankHeading: number | undefined =
    rule.path === "flank" ? line.frame(at).heading : undefined;
  const ways: IAutoMovieVector3[][] =
    wheel !== null
      ? wheel.ways
      : steered !== undefined
        ? steered.value
        : walks.map((walk: IHumanManoeuvreWalk): IAutoMovieVector3[] =>
            rule.path === "inPlace"
              ? [walk.start]
              : flankHeading !== undefined
                ? flanked(flankHeading, walk.start, walk.end.at)
                : [walk.start, walk.end.at],
          );

  // Who steps off when: by block for the deployments, by rank in turn, or together.
  const walked: IWalked[] = walks.map(
    (walk: IHumanManoeuvreWalk, i: number): IWalked => {
      const place: IAutoMovieMotionHumanFormation.ISlot = origins[i]!;
      return { ...walk, way: ways[i]!, block: place.block, rank: place.rank };
    },
  );
  function length(way: readonly IAutoMovieVector3[]): number {
    return way
      .slice(1)
      .reduce(
        (sum: number, p: IAutoMovieVector3, k: number): number =>
          sum + Math.hypot(p.x - way[k]!.x, p.z - way[k]!.z),
        0,
      );
  }
  // The longest way of each block, and the blocks in the order they step off.
  const blocks: number[] = walked.map((walk: IWalked): number => walk.block);
  const reach: number[] = [];
  for (const [i, b] of blocks.entries())
    reach[b] = Math.max(reach[b] ?? 0, length(walked[i]!.way));
  const turns: number[] = blocks
    .filter((b: number, i: number): boolean => blocks.indexOf(b) === i)
    .sort((a: number, b: number): number =>
      rule.order === "nearFirst"
        ? reach[a]! - reach[b]! || a - b
        : reach[b]! - reach[a]! || a - b,
    );

  // A unit keeps together: each member marches its straight way at the slowest member's pace, keeping its own place on it as a station, so the parallel ways of a block stay parallel whatever each body's own step.
  const pace: number = Math.min(...speeds);

  // What each member does on arrival, by its new rank.
  const parts: IAutoMovieMotionHumanManoeuvre.IPart[] = walked.map(
    (walk: IWalked, i: number): IAutoMovieMotionHumanManoeuvre.IPart => {
      const delay: number =
        rule.order === "together"
          ? 0
          : rule.order === "byRank"
            ? walk.rank * IHumanManoeuvreNTERVAL
            : turns.indexOf(walk.block) * IHumanManoeuvreNTERVAL;
      const station: IAutoMovieMotionHumanFormation.IStation | undefined =
        wheel !== null && wheel.stations !== null
          ? wheel.stations[i]!
          : (rule.path === "straight" ||
                rule.path === "oblique" ||
                rule.path === "flank") &&
              length(walk.way) > 1e-6
            ? {
                formation: {
                  blocks: [ALONE],
                  frame: {
                    kind: "path",
                    via: walk.way,
                    start: at + delay,
                    speed: pace,
                  },
                },
                slot: 0,
              }
            : undefined;
      const place: IAutoMovieMotionHumanFormation.ISlot = walk.end;
      const rear: boolean =
        place.rank === humanFormationRear(manoeuvre.to, place.block);
      const arrive: PlanPartsArrive =
        (place.rank === 0 ? rule.arrive?.front : undefined) ??
        (rear ? rule.arrive?.rear : undefined) ??
        rule.arrive?.all ??
        "stand";
      return {
        member: walk.member.index,
        slot: walk.slot,
        delay,
        via: walk.way,
        face: walk.end.heading,
        arrive,
        ...(station === undefined ? {} : { station }),
      };
    },
  );
  // A wheel's turn is rigid, so no two of its members come closer than they stand.
  const clearance: ReturnType<typeof manoeuvreCrossings> | undefined =
    rule.path !== "steered" && wheel === null ? manoeuvreCrossings(ensemble, parts, speeds, at) : undefined;
  if (clearance?.success === false) return withContactWarnings(clearance, { warnings }, wheeled, steered);
  warnings.push(
    ...(wheeled?.warnings ?? []), ...(steered?.warnings ?? []), ...(clearance?.warnings ?? []),
  );
  return { success: true, value: parts, ...(warnings.length === 0 ? {} : { warnings }) };
}
