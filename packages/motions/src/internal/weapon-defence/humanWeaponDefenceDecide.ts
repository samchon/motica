import type {
  IAutoMovieMotionHumanDefenceOutcome,
  IAutoMovieRandom,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  humanWeaponDefenceAnticipation,
} from "./human-weapon-defence-decide/humanWeaponDefenceAnticipation";
import {
  humanWeaponDefenceBand,
} from "./human-weapon-defence-decide/humanWeaponDefenceBand";
import {
  humanWeaponDefenceReaction,
} from "./human-weapon-defence-decide/humanWeaponDefenceReaction";
import {
  humanWeaponDefenceReactions,
} from "./human-weapon-defence-decide/humanWeaponDefenceReactions";
import { humanWeaponDefenceClassify } from "./humanWeaponDefenceClassify";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Decide a defence: drawn from the defender's skill, or forced into a band.
 * Refuses with `parameter` on `attack.hit` for a contact not after the
 * launch, on `movement` for a time that is not positive, on
 * `attack.telegraph` outside [0, 1], on `attack.stretch` for a band without
 * 1, and on `outcome` when no plausible timing inside the attack's stretch
 * band meets the forced outcome, with the outcomes it does meet.
 */
export function humanWeaponDefenceDecide(
  input: IAutoMovieMotionHumanDefenceOutcome.IInput,
  random: IAutoMovieRandom,
  forced?: IAutoMovieMotionHumanDefenceOutcome.Outcome,
  performer: string = "",
): IAutoMovieResult<IAutoMovieMotionHumanDefenceOutcome.IDecision, IAutoMovieMotionError, null> {
  if (input.hit <= input.launch)
    return refuseHumanMotion({
      performer,
      kind: "parameter",
      axis: "attack.hit",
      value: input.hit,
      feasible: {
        kind: "range",
        minimum: input.launch,
        maximum: null,
        unit: "s",
        open: "minimum",
      },
      reason: "a strike makes contact after it launches",
      fix: "give a contact second after the launch",
    }, input.launch);
  if (input.movement <= 0)
    return refuseHumanMotion({
      performer,
      kind: "parameter",
      axis: "movement",
      value: input.movement,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: null,
        unit: "s",
        open: "minimum",
      },
      reason: "a defence takes a positive time",
      fix: "give the defence's movement time in seconds, above 0",
    }, input.launch);
  if (input.telegraph < 0 || input.telegraph > 1)
    return refuseHumanMotion({
      performer,
      kind: "parameter",
      axis: "attack.telegraph",
      value: input.telegraph,
      feasible: { kind: "range", minimum: 0, maximum: 1, unit: "" },
      reason: "a telegraph is the share of the attack its preparation shows",
      fix: "give a telegraph in [0, 1]",
    }, input.launch);
  const [sLow, sHigh] = input.stretch ?? [1, 1];
  if (sLow > 1 || sHigh < 1)
    return refuseHumanMotion({
      performer,
      kind: "parameter",
      axis: "attack.stretch",
      value: `${sLow} ${sHigh}`,
      reason: "an attack's stretch band contains its own duration, the factor 1",
      fix: "give a band low at or below 1 and high at or above 1",
    }, input.launch);
  const [rLow, rHigh] = humanWeaponDefenceReactions(input.skill);
  const [aLow, aHigh] = humanWeaponDefenceAnticipation(input.skill);
  // The movement starts no earlier than the defender is free: a start the
  // reaction and the lead put before then waits for it.
  const free: number = input.earliest ?? -Infinity;
  const moving = (start: number): number => Math.max(start, free);

  // Unforced: the reaction is the skill's draw, the lead a uniform draw in
  // its band, and the outcome is whatever the margin gives.
  if (forced === undefined) {
    const reacted: number = humanWeaponDefenceReaction(input.skill, random, 0);
    const lead: number = aLow + (aHigh - aLow) * random.float(3);
    const start: number = moving(input.launch + reacted - lead * input.telegraph);
    const margin: number = input.hit - (start + input.movement);
    return { success: true, value: {
      outcome: humanWeaponDefenceClassify(margin, input.movement),
      start,
      reaction: reacted,
      lead,
      margin,
      stretch: 1,
      hit: input.hit,
    } };
  }

  // The plausible margins: the earliest start reacts fastest with the most
  // lead, the latest reacts slowest with none, both no earlier than the
  // defender is free (offsets from the launch).
  const earliest: number = moving(input.launch + rLow - aHigh * input.telegraph) - input.launch;
  const latest: number = moving(input.launch + rHigh - aLow * input.telegraph) - input.launch;
  const wanted: readonly [number, number] = humanWeaponDefenceBand(
    forced,
    input.movement,
  );
  function plausible(factor: number): readonly [number, number] {
    const delivery: number = (input.hit - input.launch) * factor;
    return [
      delivery - latest - input.movement,
      delivery - earliest - input.movement,
    ];
  }

  // The stretch nearest 1 at which the forced band meets the plausible one:
  // the plausible band moves linearly with the factor, so the meeting factor
  // is solved in closed form, reaching 2 % of the defence time inside the
  // forced band so its edge is not met only to rounding.
  const delivery: number = input.hit - input.launch;
  const inside: number = 0.02 * input.movement;
  let factor: number = 1;
  const [p0, p1] = plausible(1);
  if (p1 < wanted[0])
    factor = Math.min(
      sHigh,
      (wanted[0] + inside + earliest + input.movement) / delivery,
    );
  else if (p0 > wanted[1])
    factor = Math.max(
      sLow,
      (wanted[1] - inside + latest + input.movement) / delivery,
    );
  const [q0, q1] = plausible(factor);
  const low: number = Math.max(q0, wanted[0]);
  const high: number = Math.min(q1, wanted[1]);

  // An outcome plausible timing cannot produce at any allowed stretch is
  // refused with the outcomes it can: the plausible margins over the whole
  // stretch band run from the shortest attack's latest start to the longest
  // attack's earliest.
  if (low > high) {
    const reach: readonly [number, number] = [
      plausible(sLow)[0],
      plausible(sHigh)[1],
    ];
    const reachable: IAutoMovieMotionHumanDefenceOutcome.Outcome[] = (
      ["inTime", "late", "fail"] as const
    ).filter(
      (outcome: IAutoMovieMotionHumanDefenceOutcome.Outcome): boolean => {
        const [b0, b1] = humanWeaponDefenceBand(outcome, input.movement);
        return Math.max(b0, reach[0]) <= Math.min(b1, reach[1]);
      },
    );
    return refuseHumanMotion({
      performer,
      kind: "parameter",
      axis: "outcome",
      value: forced,
      feasible: { kind: "alternatives", values: reachable },
      reason: `a ${forced} defence needs a margin in [${wanted[0].toFixed(3)}, ${wanted[1].toFixed(3)}] s, but plausible timing gives [${q0.toFixed(3)}, ${q1.toFixed(3)}] s even at attack stretch ${factor.toFixed(3)}`,
      fix: "force one of the outcomes listed, or change what sets the timing: the attack's telegraph or the defender's proficiency",
    }, input.launch);
  }

  // A strictly-inside draw: the late band's ends are exclusive.
  const margin: number = low + (high - low) * (0.02 + 0.96 * random.float(0));

  // Split the start into a reaction and a lead: the lead's share of its band
  // is drawn, the reaction follows, and if it leaves its band it is clamped
  // and the lead solved again (inside its band, because the margin lies
  // inside the plausible band).
  const hit: number = input.launch + delivery * factor;
  const start: number = hit - input.movement - margin;
  const offset: number = start - input.launch;
  let lead: number = aLow + (aHigh - aLow) * random.float(1);
  let reacted: number = offset + lead * input.telegraph;
  if (reacted < rLow || reacted > rHigh) {
    reacted = Math.min(rHigh, Math.max(rLow, reacted));
    lead =
      input.telegraph > 0
        ? Math.min(aHigh, Math.max(aLow, (reacted - offset) / input.telegraph))
        : aLow;
  }
  const realised: number = moving(input.launch + reacted - lead * input.telegraph);
  const realisedMargin: number = hit - (realised + input.movement);
  return { success: true, value: {
    outcome: humanWeaponDefenceClassify(realisedMargin, input.movement),
    start: realised,
    reaction: reacted,
    lead,
    margin: realisedMargin,
    stretch: factor,
    hit,
  } };
}

/*
 * Whether a defence is in time, late or fails against one strike, decided from
 * the two performers' timing before any geometry, and how a forced outcome is
 * realised with plausible human timing (`AutoMovieMotionHumanWeapon.defend`).
 *
 * The defender starts at `t_start = launch + RT - lead x telegraph`, where `RT`
 * is a simple reaction time from the defender's ex-Gaussian, `lead` the
 * anticipation the defender's skill buys and `telegraph` in [0, 1] how much of
 * the attack its preparation shows, or at `earliest`, the second the defender
 * is free to move, when that comes later. With the defence's own movement time
 * `T_def` and the attacker's contact second `t_hit`, the margin is `m = t_hit -
 * (t_start + T_def)`:
 *
 * - `m >= 0`: in time; the defending limb or head is in place at contact.
 * - `-T_def / 2 < m < 0`: late; the strike lands through the half-made guard.
 * - Otherwise: fail; the strike lands as if undefended.
 *
 * Forcing an outcome draws `m` from the forced band intersected with the
 * plausible band (every reaction time and lead inside its 1 to 99 % range),
 * solves `t_start`, and splits it into a reaction time and a lead, each in its
 * range. When the bands do not meet, the attacker's strike duration is
 * stretched or shortened within its own allowed factor first; if no factor
 * suffices, the forced outcome is refused with the outcomes plausible timing
 * does reach. An implausible reaction time is never used.
 */
