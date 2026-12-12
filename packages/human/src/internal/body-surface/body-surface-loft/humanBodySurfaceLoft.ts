import {
  AutoMovieEngineLoftChain,
  AutoMovieEngineLoftStations,
} from "@automovie/engine";
import type {
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieHumanSurfaceBoundary,
  IAutoMovieHumanSurfaceContext,
  IAutoMovieLoftChain,
} from "@automovie/interface";

import type { AutoMovieHumanBodySurfacePoles } from "../../../generation/AutoMovieHumanBodySurfacePoles";
import { humanLoftMeshGroup } from "../../loft-sampling/loft-mesh/humanLoftMeshGroup";
import { humanBodyAperturesDetail } from "../../root-attachment/body-apertures/humanBodyAperturesDetail";
import { humanBodyAperturesRefine } from "../../root-attachment/body-apertures/humanBodyAperturesRefine";
import { humanBodySurfacePhasesInheritedPhases } from "../body-surface-phases/humanBodySurfacePhasesInheritedPhases";
import { humanBodySurfacePhasesOwnPhases } from "../body-surface-phases/humanBodySurfacePhasesOwnPhases";
import { humanBodySurfacePolePoint } from "../body-surface-poles/humanBodySurfacePolePoint";
import { humanBodySurfacePolesBoundary } from "../body-surface-poles/humanBodySurfacePolesBoundary";
import { humanBodySurfacePolesCells } from "../body-surface-poles/humanBodySurfacePolesCells";
import { humanBodySurfacePolesDomeBase } from "../body-surface-poles/humanBodySurfacePolesDomeBase";
import { humanBodySurfacePolesPole } from "../body-surface-poles/humanBodySurfacePolesPole";
import { humanBodySurfacePolesZipped } from "../body-surface-poles/humanBodySurfacePolesZipped";
import { humanBodySurfaceReadCapHeight } from "../body-surface-read/humanBodySurfaceReadCapHeight";
import { humanBodySurfaceReadEndHeight } from "../body-surface-read/humanBodySurfaceReadEndHeight";
import { humanBodySurfaceReadInterval } from "../body-surface-read/humanBodySurfaceReadInterval";
import { humanBodySurfaceWriteRing } from "../body-surface-read/humanBodySurfaceWriteRing";
import { humanBodySurfacePositiveEnd } from "./humanBodySurfacePositiveEnd";

/**
 * Loft one chain between its resolved bottom and top boundaries.
 *
 * Rings are generated at the interior bisection stations in the chain's own
 * phase set. An own boundary ring already has that phase set and joins by an
 * ordinary band; an inherited ring joins by a zipper; a missing boundary is
 * generated at the end height, or at the dome base of a rounded pole, and
 * closed at its pole.
 *
 * @evidence contracts/common.md#principled-implementation Retained pole source.station extends bisection through the public original Point0 domain. Only exact zero tips are omitted as rings; every positive principal section survives.
 * @evidence contracts/common.md#clear-and-simple-design Existing adaptive bands read both regular and retained cap values; the last tiny ring closes at its explicit pole point.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts Does not move an original curve, sample an unpublished source domain or invent a replacement cap law.
 * @evidence contracts/common.md#meaningful-documentation Distinguishes retained original caps, legacy calibrated domes and event-owned cut boundaries; Point0 does not promise physical2 at a zero tip.
 * @evidence contracts/performance.md#efficient-algorithms Extends the existing bounded bisection by at most two owned cap intervals, retaining its tolerance/depth and principal knots.
 * @evidence contracts/performance.md#reuse-equivalent-work Reads the same chain source owner as ring generation, without another body or curve preparation.
 * @evidence contracts/performance.md#bound-retention-and-release-resources Endpoint closures are local to this call; no source cache or mesh is retained globally here.
 */
export function humanBodySurfaceLoft(
  context: IAutoMovieHumanSurfaceContext,
  target: IAutoMovieLoftChain,
  domes: AutoMovieHumanBodySurfacePoles.DomeNormals,
  chosen: ReturnType<typeof humanBodySurfacePhasesOwnPhases> =
    humanBodySurfacePhasesOwnPhases(context, target),
): IAutoMovieResult<null, IAutoMovieGeometryError> {
  if (!chosen.success) return chosen;
  const phases: number[] = chosen.value;
  const warnings: IAutoMovieGeometryError[] = [...(chosen.warnings ?? [])];
  const bottom: IAutoMovieHumanSurfaceBoundary =
    humanBodySurfacePolesBoundary(context, target, "bottom");
  const top: IAutoMovieHumanSurfaceBoundary =
    humanBodySurfacePolesBoundary(context, target, "top");
  // Retained caps use the actual source domain. Event-owned boundaries do
  // not restore a cut-away end, and legacy calibrated domes stay separate.
  const bottomTip: number | null =
    bottom.kind === "pole"
      ? humanBodySurfaceReadCapHeight(target, "bottom")
      : null;
  const topTip: number | null =
    top.kind === "pole" ? humanBodySurfaceReadCapHeight(target, "top") : null;
  const low: ReturnType<typeof humanBodySurfacePolesDomeBase> | undefined =
    bottom.kind === "pole" && bottomTip === null
      ? humanBodySurfacePolesDomeBase(context, target, "bottom")
      : undefined;
  if (low?.warnings !== undefined) warnings.push(...low.warnings);
  if (low?.success === false) return { ...low, warnings };
  const bottomY: number = bottomTip ?? low?.value ?? humanBodySurfaceReadEndHeight(target, "bottom");
  const high: ReturnType<typeof humanBodySurfacePolesDomeBase> | undefined =
    top.kind === "pole" && topTip === null
      ? humanBodySurfacePolesDomeBase(context, target, "top")
      : undefined;
  if (high?.warnings !== undefined) warnings.push(...high.warnings);
  if (high?.success === false) return { ...high, warnings };
  const topY: number = topTip ?? high?.value ?? humanBodySurfaceReadEndHeight(target, "top");
  const stations: ReturnType<typeof AutoMovieEngineLoftStations.bisect> =
    AutoMovieEngineLoftStations.bisect(target, bottomY, topY, context.tolerance);
  if (stations.warnings !== undefined) warnings.push(...stations.warnings);
  if (!stations.success) return { ...stations, warnings };
  const refined: ReturnType<typeof humanBodyAperturesRefine> =
    humanBodyAperturesRefine(context.apertures, target, stations.value, phases);
  if (refined.warnings !== undefined) warnings.push(...refined.warnings);
  if (!refined.success) return { ...refined, warnings };
  const detailed: ReturnType<typeof humanBodyAperturesDetail> =
    humanBodyAperturesDetail(context.details, target, refined.value, phases);
  if (detailed.warnings !== undefined) warnings.push(...detailed.warnings);
  if (!detailed.success) return { ...detailed, warnings };

  // Omit zero tips, retaining every positive principal section.
  const heights: number[] = [];
  for (const [index, station] of detailed.value.entries()) {
    if (station === bottomTip || station === topTip) continue;
    if (index === 0 && bottom.kind === "pole" && bottomTip === null &&
        (target.pole?.end === "bottom" || target.opposite?.end === "bottom")) {
      const section: ReturnType<typeof humanBodySurfacePositiveEnd> = humanBodySurfacePositiveEnd(target, "bottom");
      if (section.warnings !== undefined) warnings.push(...section.warnings);
      if (!section.success) return { ...section, warnings };
      if (!section.value) continue;
    }
    if (index === detailed.value.length - 1 && top.kind === "pole" && topTip === null &&
        (target.pole?.end === "top" || target.opposite?.end === "top")) {
      const section: ReturnType<typeof humanBodySurfacePositiveEnd> = humanBodySurfacePositiveEnd(target, "top");
      if (section.warnings !== undefined) warnings.push(...section.warnings);
      if (!section.success) return { ...section, warnings };
      if (!section.value) continue;
    }
    heights.push(station);
  }

  // Resolve every ring before writing vertices. A refused station must not
  // leave unconnected coordinates or change the numbering of later chains.
  const ringPhases: (readonly number[])[] = [];
  const emit: (() => number[])[] = [];
  for (const [k, y] of heights.entries()) {
    const end: IAutoMovieHumanSurfaceBoundary | undefined =
      k === 0 ? bottom : k === heights.length - 1 ? top : undefined;
    if (end?.kind === "own" || end?.kind === "inherited") {
      if (end.kind === "inherited") {
        const inherited: ReturnType<typeof humanBodySurfacePhasesInheritedPhases> =
          humanBodySurfacePhasesInheritedPhases(context, target, y, end.ring);
        if (inherited.warnings !== undefined) warnings.push(...inherited.warnings);
        if (!inherited.success) return { ...inherited, warnings };
        ringPhases.push(inherited.value);
      } else ringPhases.push(phases);
      emit.push((): number[] => end.ring);
      continue;
    }
    const ring: ReturnType<typeof AutoMovieEngineLoftChain.ring> =
      AutoMovieEngineLoftChain.ring(target, y, phases);
    if (ring.warnings !== undefined) warnings.push(...ring.warnings);
    if (!ring.success) return { ...ring, warnings };
    ringPhases.push(phases);
    emit.push((): number[] => humanBodySurfaceWriteRing(context, target, y, phases, ring.value));
  }
  function wound(end: "bottom" | "top"): boolean {
    return (
      (target.pole?.end === end || target.opposite?.end === end) &&
      (context.roots.get(target.name) ?? []).some(
        (r: IAutoMovieHumanSurfaceContext.IRootsEntryItem): boolean => r.appendage?.winding !== undefined,
      )
    );
  }
  const base: ReturnType<typeof humanBodySurfacePolePoint> | undefined =
    bottom.kind === "pole" && !wound("bottom")
      ? humanBodySurfacePolePoint(context, target, "bottom")
      : undefined;
  if (base?.warnings !== undefined) warnings.push(...base.warnings);
  if (base?.success === false) return { ...base, warnings };
  const crown: ReturnType<typeof humanBodySurfacePolePoint> | undefined =
    top.kind === "pole" && !wound("top")
      ? humanBodySurfacePolePoint(context, target, "top")
      : undefined;
  if (crown?.warnings !== undefined) warnings.push(...crown.warnings);
  if (crown?.success === false) return { ...crown, warnings };
  const rings: number[][] = emit.map((write: () => number[]): number[] => write());

  // Bands between consecutive stations, grouped by principal interval.
  for (let k: number = 0; k + 1 < heights.length; k++) {
    humanLoftMeshGroup(
      context.mesh,
      humanBodySurfaceReadInterval(target, heights[k]!, heights[k + 1]!),
    );
    // Rings with one shared phase set join by a band, leaving out the
    // cells inside a root loop; inherited rings join by a zipper.
    if (ringPhases[k] === ringPhases[k + 1])
      humanBodySurfacePolesCells(
        context,
        target,
        rings[k]!,
        rings[k + 1]!,
        heights[k]!,
        heights[k + 1]!,
        ringPhases[k]!,
      );
    else
      humanBodySurfacePolesZipped(
        context,
        target,
        rings[k]!,
        ringPhases[k]!,
        rings[k + 1]!,
        ringPhases[k + 1]!,
        heights[k]!,
        heights[k + 1]!,
      );
  }

  // Poles close the ends that no event owns, but for a pole a root winds
  // round, whose cells the root left out; an appendage keeps its root
  // ring for its strip.
  if (base !== undefined)
    humanBodySurfacePolesPole(context, target, "bottom", rings[0]!, domes, base.value);
  if (crown !== undefined)
    humanBodySurfacePolesPole(
      context,
      target,
      "top",
      rings[rings.length - 1]!,
      domes,
      crown.value,
    );
  if (bottom.kind === "root")
    context.ends.set(target.name, {
      ring: rings[0]!,
      phases: ringPhases[0]!,
    });
  if (top.kind === "root")
    context.ends.set(target.name, {
      ring: rings[rings.length - 1]!,
      phases: ringPhases[ringPhases.length - 1]!,
    });
  return { success: true, value: null, warnings };
}
