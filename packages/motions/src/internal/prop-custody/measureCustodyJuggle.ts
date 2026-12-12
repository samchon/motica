import { AutoMovieEngineGravity } from "@automovie/engine";
import type {
  IAutoMovieResult,
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanCustodyJuggled,
  IAutoMovieMotionHumanCustodyJuggledBeat,
} from "@automovie/interface";

import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import type { IHumanMotionAbortProps } from "../human-refusal-diagnostics/IHumanMotionAbortProps";

/**
 * Schedule vanilla siteswap by balancing its periodic landing slots.
 *
 * Adapted from neunato/siteswap.js at 02aacd4564eaf3ab7b2ecbb70f490761cee7061a,
 * src/validate.js, src/graph.js and src/schedulise.js, copyright 2017 Jan Ivica,
 * MIT (license in that revision). Retain each pending landing's prop index
 * as the schedule advances. Shannon's dwell identity fixes the beat from
 * the longest throw; the one-beat pass uses a dwell shorter than one beat.
 */
export function measureCustodyJuggle(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanCustody.IJugglePattern,
  lead: AutoMovieHumanSide = "right",
): IAutoMovieResult<IAutoMovieMotionHumanCustodyJuggled, IAutoMovieMotionError, null> {
  const { pattern, height, throws, dwell = 0.75 } = props;
  const findings: IHumanMotionAbortProps[] = [];
  const syntax = /^[0-9a-z]+$/i.test(pattern);
  const notation: number[] = syntax ? [...pattern].map((digit) => parseInt(digit, 36)) : [];
  const first: number = notation.findIndex((toss) => toss > 0);
  if (!syntax)
    findings.push(invalid("pattern", pattern, "use vanilla siteswap digits or letters"));
  else if (first < 0)
    findings.push(invalid("pattern", pattern, "give a pattern with at least one prop"));
  const digits: readonly number[] = [
    ...notation.slice(Math.max(0, first)),
    ...notation.slice(0, Math.max(0, first)),
  ];
  const cycle: readonly number[] = digits.length % 2 === 0
    ? digits
    : [...digits, ...digits];
  const size: number = cycle.length;
  const incoming: (number | undefined)[] = Array.from({ length: size });
  let count: number = 0;
  let longest: number = 0;
  for (const [slot, toss] of cycle.entries()) {
    if (toss === 0) continue;
    const landing: number = (slot + toss) % size;
    if (cycle[landing] === 0 || incoming[landing] !== undefined) {
      findings.push(invalid("pattern", pattern, "give each occupied slot exactly one incoming throw"));
      break;
    }
    incoming[landing] = toss;
    count += toss;
    longest = Math.max(longest, toss);
  }
  if (height <= 0)
    findings.push(invalid("height", height, "give a positive throw height"));
  if (!(0 < dwell && dwell < 1))
    findings.push(invalid("dwell", dwell, "give a dwell share strictly between zero and one"));
  const counted = Number.isInteger(throws) && throws >= 1;
  if (!counted)
    findings.push(invalid("throws", throws, "give a positive whole throw count"));
  for (const [index, drop] of (props.drops ?? []).entries())
    if (!Number.isInteger(drop) || drop < 1 || (counted && drop > throws))
      findings.push(invalid(`drops[${index}]`, drop, "name a throw by its one-based index"));
  if (findings.length !== 0)
    return humanValidationFailure(context, findings, 0, context.entry.posture.root);
  const drops: Set<number> = new Set(props.drops);

  const flight: number = Math.sqrt(
    8 * height / AutoMovieEngineGravity.STANDARD,
  );
  const beat: number = flight / air(longest, dwell);
  const previous: [number, number] = [-Infinity, -Infinity];
  let vacancy: number = Infinity;
  for (let slot: number = -size; slot < size; ++slot) {
    const step: number = (slot + size) % size;
    if (cycle[step] === 0) continue;
    const hand: 0 | 1 = step % 2 === 0 ? 0 : 1;
    const toss: number = incoming[step]!;
    const open: number = slot - Math.min(2, toss) * dwell - previous[hand];
    vacancy = Math.min(vacancy, open);
    previous[hand] = slot;
  }
  // The stock juggle's provisional minimum time to travel to the catch.
  const leastVacancy: number = 0.12;
  if (vacancy * beat < leastVacancy) {
    const leastFlight: number = leastVacancy * air(longest, dwell) / vacancy;
    const leastHeight: number = AutoMovieEngineGravity.STANDARD * leastFlight ** 2 / 8;
    return humanValidationFailure(context, [{
      ...invalid("height", height, "raise the highest throw to give each hand time to reach its next catch"),
      feasible: {
        kind: "range",
        minimum: leastHeight,
        maximum: null,
        unit: "m",
      },
    }], 0, context.entry.posture.root);
  }

  const pending: Map<number, number> = new Map();
  // A negative predecessor is an occupied slot at entry. Its prop is
  // staged in the hand that releases it, in first-release order.
  for (let slot: number = 0; slot < longest; ++slot) {
    const toss: number | undefined = incoming[slot % size];
    if (toss !== undefined && slot < toss) pending.set(slot, pending.size);
  }
  const beats: IAutoMovieMotionHumanCustodyJuggledBeat[] = [];
  const other: AutoMovieHumanSide = lead === "right" ? "left" : "right";
  let duration: number = 0;
  for (let slot: number = 0; pending.size > 0 && beats.length < throws; ++slot) {
    const prop: number | undefined = pending.get(slot);
    if (prop === undefined) continue;
    pending.delete(slot);
    const toss: number = cycle[slot % size]!;
    const landing: number = slot + toss;
    const release: number = slot * beat;
    const airTime: number = air(toss, dwell) * beat;
    const caught: number | undefined = drops.has(beats.length + 1)
      ? undefined
      : release + airTime;
    if (caught !== undefined) pending.set(landing, prop);
    duration = Math.max(duration, caught ?? release);
    beats.push({
      prop,
      from: slot % 2 === 0 ? lead : other,
      to: landing % 2 === 0 ? lead : other,
      release,
      ...(caught === undefined ? {} : { catch: caught }),
      height: height * (airTime / flight) ** 2,
    });
  }
  return { success: true, value: { props: count / size, beat, duration, beats } };
}

/** The flight's share of a beat after reserving time in the receiving hand. */
function air(toss: number, dwell: number): number {
  return toss - Math.min(2, toss) * dwell;
}

/** Return an input refusal before the schedule reads any prop or body. */
function invalid(
  axis: string,
  value: unknown,
  fix: string,
): IHumanMotionAbortProps {
  return {
    kind: "parameter",
    axis,
    value,
    feasible: null,
    reason: `the juggling schedule cannot use this ${axis}`,
    fix,
  };
}
