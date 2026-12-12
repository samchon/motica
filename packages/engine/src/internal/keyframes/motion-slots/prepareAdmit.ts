import type { IAutoMovieMotionSlot } from "@automovie/interface";

import type { IIndexedSlotClaim } from "./IIndexedSlotClaim";
import { prepareSlotSweep } from "./prepareSlotSweep";

/**
 * Prepare the admission of claims on declared slots, in film seconds.
 *
 * @param slots The declared slots.
 * @returns The authored claim findings followed by each slot's sweep findings.
 */
export function prepareAdmit(
  slots: IAutoMovieMotionSlot.IAdmit["slots"],
): (
  claims: IAutoMovieMotionSlot.IAdmit["claims"],
) => IAutoMovieMotionSlot.IAdmission {
  const sweeps: ReturnType<typeof prepareSlotSweep>[] = slots.map(
    (owned: IAutoMovieMotionSlot.IOwned) => prepareSlotSweep(owned.slot),
  );
  const byEntity: Map<string, Map<string, number>> = new Map();
  for (const [index, { entity, slot }] of slots.entries()) {
    let sites: Map<string, number> | undefined = byEntity.get(entity);
    if (sites === undefined) {
      sites = new Map();
      byEntity.set(entity, sites);
    }
    if (!sites.has(slot.site)) sites.set(slot.site, index);
  }
  return (
    claims: IAutoMovieMotionSlot.IAdmit["claims"],
  ): IAutoMovieMotionSlot.IAdmission => {
    const errors: IAutoMovieMotionSlot.IError[] = [];
    const groups: IIndexedSlotClaim[][] = slots.map(
      (): IIndexedSlotClaim[] => [],
    );
    for (const [index, claim] of claims.entries()) {
      const slotIndex: number | undefined = byEntity.get(claim.entity)?.get(claim.site);
      const slot: IAutoMovieMotionSlot.ISlot | undefined = slotIndex === undefined
        ? undefined
        : slots[slotIndex]!.slot;
      const path: string = `$input.claims[${index}]`;
      const before: number = errors.length;
      if (slot === undefined || !slot.roles.includes(claim.role))
        errors.push({
          domain: "constraint",
          kind: "type",
          severity: "error",
          cause: "role",
          path: `${path}.${slot === undefined ? "site" : "role"}`,
          claim,
          value: slot === undefined ? claim.site : claim.role,
          expected: "A declared slot that admits the claim's role.",
          reason: slot === undefined
            ? `${claim.entity} has no slot at ${claim.site}.`
            : `${claim.site} admits ${slot.roles.join(", ")}.`,
          fix: "Choose a declared slot that supports the role of this claim.",
          location: { subject: claim.holder.entity, filmTime: claim.start },
        });
      if (claim.end <= claim.start)
        errors.push({
          domain: "constraint",
          kind: "temporal",
          severity: "error",
          cause: "window",
          path: `${path}.end`,
          claim,
          value: claim.end,
          expected: `A closing second after ${claim.start}.`,
          reason: "A claim must occupy the slot for positive duration.",
          fix: "Move the claim's end after its start.",
          location: { subject: claim.holder.entity, filmTime: claim.start },
        });
      if (slotIndex !== undefined && errors.length === before)
        groups[slotIndex]!.push({ claim, index });
    }
    for (let index: number = 0; index < slots.length; ++index)
      sweeps[index]!(groups[index]!, errors);
    return errors.length === 0
      ? { success: true, value: null }
      : { success: false, value: null, errors };
  };
}
