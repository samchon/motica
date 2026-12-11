import { humanCalibratedValue } from "../../result/humanCalibratedValue";
import {
  AutoMovieEngineLoftSection,
  AutoMovieEngineLoftStations,
} from "@automovie/engine";
import type {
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
import { humanBodySurfacePolesBoundary } from "../body-surface-poles/humanBodySurfacePolesBoundary";
import { humanBodySurfacePolesCells } from "../body-surface-poles/humanBodySurfacePolesCells";
import { humanBodySurfacePolesDomeBase } from "../body-surface-poles/humanBodySurfacePolesDomeBase";
import { humanBodySurfacePolesPole } from "../body-surface-poles/humanBodySurfacePolesPole";
import { humanBodySurfacePolesZipped } from "../body-surface-poles/humanBodySurfacePolesZipped";
import { humanBodySurfaceReadCapHeight } from "../body-surface-read/humanBodySurfaceReadCapHeight";
import { humanBodySurfaceReadEndHeight } from "../body-surface-read/humanBodySurfaceReadEndHeight";
import { humanBodySurfaceReadInterval } from "../body-surface-read/humanBodySurfaceReadInterval";
import { humanBodySurfaceReadRingVertices } from "../body-surface-read/humanBodySurfaceReadRingVertices";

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
): void {
  const phases: number[] = humanBodySurfacePhasesOwnPhases(context, target);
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
  const bottomY: number =
    bottomTip ??
    (bottom.kind === "pole"
      ? humanBodySurfacePolesDomeBase(context, target, "bottom")
      : null) ??
    humanBodySurfaceReadEndHeight(target, "bottom");
  const topY: number =
    topTip ??
    (top.kind === "pole"
      ? humanBodySurfacePolesDomeBase(context, target, "top")
      : null) ??
    humanBodySurfaceReadEndHeight(target, "top");
  // Bisection stations, refined where the rings pass near an opening. A
  // A legacy zero end can be omitted. A source-owned positive principal
  // section is already inside its true pole and must remain in the loft.
  const bisected: number[] = humanBodyAperturesDetail(
    context.details,
    target,
    humanBodyAperturesRefine(
      context.apertures,
      target,
      humanCalibratedValue(AutoMovieEngineLoftStations.bisect(
        target,
        bottomY,
        topY,
        context.tolerance,
      )),
      phases,
    ),
    phases,
  );
  const heights: number[] = bisected.filter(
    (station: number, index: number): boolean => {
      if (station === bottomTip || station === topTip) return false;
      if (
        index === 0 &&
        bottom.kind === "pole" &&
        bottomTip === null &&
        (target.pole?.end === "bottom" ||
          target.opposite?.end === "bottom") &&
        !positiveEnd(target, "bottom")
      )
        return false;
      if (
        index === bisected.length - 1 &&
        top.kind === "pole" &&
        topTip === null &&
        (target.pole?.end === "top" || target.opposite?.end === "top") &&
        !positiveEnd(target, "top")
      )
        return false;
      return true;
    },
  );

  // Ring and phase set at each station. Ends come from their boundaries
  // when inherited or owned, and are generated here when the end is a
  // pole.
  const ringPhases: (readonly number[])[] = [];
  const rings: number[][] = heights.map((y: number, k: number): number[] => {
    const end: IAutoMovieHumanSurfaceBoundary | undefined =
      k === 0 ? bottom : k === heights.length - 1 ? top : undefined;
    if (
      end !== undefined &&
      (end.kind === "own" || end.kind === "inherited")
    ) {
      ringPhases.push(
        end.kind === "inherited"
          ? humanBodySurfacePhasesInheritedPhases(
              context,
              target,
              y,
              end.ring,
            )
          : phases,
      );
      return end.ring;
    }

    ringPhases.push(phases);
    return humanBodySurfaceReadRingVertices(
      context,
      target,
      y,
      phases,
    );
  });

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
  function wound(end: "bottom" | "top"): boolean {
    return (
      (target.pole?.end === end || target.opposite?.end === end) &&
      (context.roots.get(target.name) ?? []).some(
        (r): boolean => r.appendage?.winding !== undefined,
      )
    );
  }
  if (bottom.kind === "pole" && !wound("bottom"))
    humanBodySurfacePolesPole(context, target, "bottom", rings[0]!, domes);
  if (top.kind === "pole" && !wound("top"))
    humanBodySurfacePolesPole(
      context,
      target,
      "top",
      rings[rings.length - 1]!,
      domes,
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
}

/**
 * Read the actual explicit regular section, independently of physical station
 * jets. Native conic principal sections have distinct cardinal values.
 * Genuine legacy absence keeps its previous endpoint policy; no retained
 * source domain is bypassed to replay an unavailable cap.
 */
function positiveEnd(
  target: IAutoMovieLoftChain,
  end: "bottom" | "top",
): boolean {
  const prepared: ReturnType<typeof AutoMovieEngineLoftSection.phase> =
    AutoMovieEngineLoftSection.phase(
      target,
      humanBodySurfaceReadEndHeight(target, end),
    );
  const source: (typeof prepared)["value"] = humanCalibratedValue(prepared);
  if (source === null) return false;
  const first: readonly number[] = humanCalibratedValue(source(0)).p;
  return [Math.PI / 2, Math.PI, (3 * Math.PI) / 2].some(
    (phase: number): boolean =>
      humanCalibratedValue(source(phase)).p.some(
        (value: number, axis: number): boolean => value !== first[axis],
      ),
  );
}
