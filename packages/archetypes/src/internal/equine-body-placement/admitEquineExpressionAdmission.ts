import type { AutoMovieArchetypeEquineExpressionCue } from "../../animals/AutoMovieArchetypeEquineExpressionCue";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import type { EquineExpressionAdmissionChannel } from "./EquineExpressionAdmissionChannel";
import type { EquineExpressionAdmissionHeld } from "./EquineExpressionAdmissionHeld";

/**
 * Admit the cues: ordered windows, one cue at a time per channel, and
 * clearances that agree with their acts.
 * @param archetype The animal's producer name, for a refusal.
 * @param cues The cues.
 * @returns The held cues or a finding for their windows or clearances.
 */
export function admitEquineExpressionAdmission(
  archetype: string,
  cues: readonly AutoMovieArchetypeEquineExpressionCue.Cue[],
): AutoMovieArchetype.IAdmission<readonly EquineExpressionAdmissionHeld[]> {
  function refuse(axis: string, value: unknown, reason: string, time: number): ReturnType<typeof refuseArchetypeOperation> {
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype,
      axis,
      value,
      feasible: null,
      reason,
      fix: "Give each cue a window longer than twice its ease, one cue at a time per channel, and a clearance its act allows.",
      location: { filmTime: time },
    });
  }
  const held: EquineExpressionAdmissionHeld[] = [];
  for (const cue of cues) {
    if (cue.kind === "vocalize" || cue.kind === "twitch") {
      continue;
    }
    if (cue.ease <= 0 || 2 * cue.ease > cue.to - cue.from)
      return refuse("ease", cue.ease, `a ${cue.kind} cue needs from + 2 ease <= to`, cue.from);
    if (cue.kind === "reach") {
      // Acts whose muzzle touches its target.
      const touching: boolean =
        cue.act === "greet" ||
        cue.act === "graze" ||
        cue.act === "hay" ||
        cue.act === "drink" ||
        cue.act === "rub" ||
        cue.act === "groom" ||
        cue.act === "bite" ||
        cue.act === "suckle";
      if (touching ? cue.gap !== 0 : cue.gap <= 0)
        return refuse(
          "gap",
          cue.gap,
          touching
            ? `a ${cue.act} touches its target, so its clearance is zero`
            : "a sniff keeps a positive clearance",
          cue.from,
        );
    }
    held.push(cue);
  }
  function channel(cue: EquineExpressionAdmissionHeld): EquineExpressionAdmissionChannel {
    return cue.kind === "attend" ||
      cue.kind === "reach" ||
      cue.kind === "carriage"
      ? "head"
      : cue.kind === "ear"
        ? `${cue.side}Ear`
        : cue.kind;
  }
  const ordered: EquineExpressionAdmissionHeld[] = [...held].sort(
    (p: EquineExpressionAdmissionHeld, q: EquineExpressionAdmissionHeld): number => p.from - q.from,
  );
  for (const [index, cue] of ordered.entries()) {
    // The latest earlier cue on the same channel.
    let before: EquineExpressionAdmissionHeld | undefined;
    for (let k: number = index - 1; k >= 0 && before === undefined; --k)
      if (channel(ordered[k]!) === channel(cue)) before = ordered[k];
    if (before !== undefined && cue.from < before.to)
      return refuse(
        "cues",
        channel(cue),
        `two cues overlap on the ${channel(cue)} channel at ${cue.from} s`,
        cue.from,
      );
  }
  return { success: true, value: held };
}
