import type { IAutoMovieSemanticMaskError } from "@automovie/interface";

import { SEMANTIC_MASK_KINDS } from "./SEMANTIC_MASK_KINDS";
import { exactSemanticMaskKeys } from "./exactSemanticMaskKeys";
import { invalidSemanticMask } from "./invalidSemanticMask";

/** Check the structure before canonical projection can discard unknown fields. */
export function verifySemanticMaskSchema(
  mask: unknown,
): IAutoMovieSemanticMaskError | null {
  if (
    !exactSemanticMaskKeys(mask, [
      "version",
      "protocol",
      "background",
      "entries",
      "unaddressed",
      "digest",
    ])
  )
    return invalidSemanticMask(
      "$input",
      mask,
      "A record with version, protocol, background, entries, unaddressed and digest.",
    );
  if (mask.background !== "#000000")
    return invalidSemanticMask("$input.background", mask.background, "#000000");
  if (typeof mask.digest !== "string")
    return invalidSemanticMask("$input.digest", mask.digest, "A digest string.");
  if (!Array.isArray(mask.entries))
    return invalidSemanticMask("$input.entries", mask.entries, "An entry array.");
  if (!Array.isArray(mask.unaddressed))
    return invalidSemanticMask(
      "$input.unaddressed",
      mask.unaddressed,
      "A gap array.",
    );

  const entries: unknown[] = mask.entries;
  for (const [index, entry] of entries.entries()) {
    const path: string = `$input.entries[${index}]`;
    if (
      !exactSemanticMaskKeys(entry, [
        "id",
        "kind",
        "label",
        "color",
        "owner",
        "nodes",
        "slot",
      ]) ||
      typeof entry.id !== "string" ||
      typeof entry.kind !== "string" ||
      !Object.hasOwn(SEMANTIC_MASK_KINDS, entry.kind) ||
      (entry.label !== null && typeof entry.label !== "string") ||
      typeof entry.color !== "string" ||
      (entry.owner !== null && typeof entry.owner !== "string")
    )
      return invalidSemanticMask(
        path,
        entry,
        "An entry with a recognized kind, id, label, color, owner, nodes and slot.",
      );
    if (!Array.isArray(entry.nodes))
      return invalidSemanticMask(
        `${path}.nodes`,
        entry.nodes,
        "A node id array.",
      );
    const nodes: unknown[] = entry.nodes;
    for (const [nodeIndex, node] of nodes.entries())
      if (typeof node !== "string")
        return invalidSemanticMask(
          `${path}.nodes[${nodeIndex}]`,
          node,
          "A node id string.",
        );
    if (
      entry.slot !== null &&
      (!exactSemanticMaskKeys(entry.slot, ["instanceSet", "index"]) ||
        typeof entry.slot.instanceSet !== "string" ||
        typeof entry.slot.index !== "number")
    )
      return invalidSemanticMask(
        `${path}.slot`,
        entry.slot,
        "Null or a slot with a string instanceSet and numeric index.",
      );
  }

  const gaps: unknown[] = mask.unaddressed;
  for (const [index, gap] of gaps.entries())
    if (
      !exactSemanticMaskKeys(gap, ["instanceSet", "slots", "reason", "remedy"]) ||
      typeof gap.instanceSet !== "string" ||
      typeof gap.slots !== "number" ||
      typeof gap.reason !== "string" ||
      typeof gap.remedy !== "string"
    )
      return invalidSemanticMask(
        `$input.unaddressed[${index}]`,
        gap,
        "A gap with a string instanceSet, numeric slots and string reason and remedy.",
      );
  return null;
}
