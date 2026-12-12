import type { IAutoMovieAcousticRequest, IAutoMovieConstraintError } from "@automovie/interface";

import { AutoMovieEngineAnalysisMaxSamples } from "../../analysis/AutoMovieEngineAnalysisMaxSamples";
import { collectAnalysisTargetFindings } from "../analysis-run/collectAnalysisTargetFindings";

/** Locate invalid study fields before evaluating any acoustic measurements. */
export function validateAcousticRequest(
  request: IAutoMovieAcousticRequest,
): IAutoMovieConstraintError[] {
  const errors: IAutoMovieConstraintError[] = [];
  function record(
    kind: "type" | "range",
    field: string,
    value: unknown,
    expected: string,
    reason: string,
    fix: string,
  ): void {
    errors.push({ domain: "constraint", kind, severity: "error",
      path: `$input.request.${field}`, value, expected, reason, fix });
  }
  for (const [field, label] of [
    ["subject", "subject"],
    ["inputRevision", "input revision"],
  ] as const)
    if (request[field].trim().length === 0)
      record("type", field, request[field], `A nonblank ${label}`,
        `an acoustic study must state a non-blank ${label}`,
        `Supply the ${label} of the analyzed room.`);
  if (request.volume <= 0)
    record("range", "volume", request.volume, "A positive room volume in cubic metres",
      `a room volume must be above zero, but was ${request.volume}`,
      "Use the volume enclosed by the room boundaries.");
  if (request.surfaces.length === 0)
    record("type", "surfaces", request.surfaces, "At least one enclosing surface",
      "an acoustic study needs at least one absorbing surface",
      "Declare the room surfaces and their absorption fractions.");
  for (const [list, label] of [
    ["surfaces", "surface"],
    ["partitions", "partition"],
    ["sources", "source"],
    ["receivers", "receiver"],
  ] as const) {
    const seen: Set<string> = new Set();
    for (const [index, member] of request[list].entries()) {
      if (seen.has(member.id))
        record("type", `${list}[${index}].id`, member.id, `A unique ${label} id`,
          `acoustic ${label} "${member.id}" is declared twice`,
          `Keep one declaration for each ${label} id.`);
      seen.add(member.id);
    }
  }
  for (const [index, surface] of request.surfaces.entries()) {
    if (surface.area <= 0)
      record("range", `surfaces[${index}].area`, surface.area, "A positive area in square metres",
        `acoustic surface "${surface.id}" area must be above zero, but was ${surface.area}`,
        "Supply the area of the exposed surface.");
    if (surface.absorption < 0 || surface.absorption > 1)
      record("range", `surfaces[${index}].absorption`, surface.absorption, "An absorption fraction within [0, 1]",
        `acoustic surface "${surface.id}" absorption must be a fraction within [0, 1], but was ${surface.absorption}`,
        "Supply the fraction of incident energy the surface absorbs.");
  }
  for (const [index, partition] of request.partitions.entries()) {
    if (partition.area <= 0)
      record("range", `partitions[${index}].area`, partition.area, "A positive area in square metres",
        `acoustic partition "${partition.id}" area must be above zero, but was ${partition.area}`,
        "Supply the area of the enclosing partition.");
    if (partition.transmissionLoss < 0)
      record("range", `partitions[${index}].transmissionLoss`, partition.transmissionLoss, "A nonnegative loss in decibels",
        `acoustic partition "${partition.id}" transmission loss must be at or above zero, but was ${partition.transmissionLoss}`,
        "Use the loss of a partition that transmits no more energy than reaches it.");
  }
  for (const [index, source] of request.sources.entries())
    if (source.directivity <= 0)
      record("range", `sources[${index}].directivity`, source.directivity, "A positive directivity factor",
        `acoustic source "${source.id}" directivity must be above zero, but was ${source.directivity}`,
        "Supply the positive directivity factor of the emitter.");
  if (request.receivers.length > AutoMovieEngineAnalysisMaxSamples)
    record("range", "receivers", request.receivers.length, `At most ${AutoMovieEngineAnalysisMaxSamples} receivers`,
      `an acoustic study carries one sample per receiver and may not exceed ${AutoMovieEngineAnalysisMaxSamples}, but had ${request.receivers.length}`,
      "Use fewer receivers or split the request into spatial studies.");
  errors.push(...collectAnalysisTargetFindings(request.targets, "$input.request.targets"));
  return errors;
}
