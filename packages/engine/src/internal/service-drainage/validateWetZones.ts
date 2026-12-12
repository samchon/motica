import type {
  AutoMovieWetGrade,
  IAutoMovieBuiltBoundary,
  IAutoMovieBuiltSpace,
  IAutoMovieServiceNode,
  IAutoMovieServiceSystem,
  IAutoMovieValidateWetZones,
  IAutoMovieConstraintValidation,
  IAutoMovieViolationCollector,
  IAutoMovieWetZone,
} from "@automovie/interface";

import {
  AutoMovieEngineViolationCollector,
} from "../../validation/AutoMovieEngineViolationCollector";
import { GRADE_ORDER } from "./GRADE_ORDER";
import { SERVICE_WASTE_MEDIUM } from "./SERVICE_WASTE_MEDIUM";
import { TANKED } from "./TANKED";
import { citedBoundaries } from "./citedBoundaries";
import { wastePortsOf } from "./wastePortsOf";

/** Collect drainage and enclosure findings for each declared wet zone. */
export function validateWetZones(
  props: IAutoMovieValidateWetZones.IProps,
): IAutoMovieConstraintValidation {
  const { network, environment }: typeof props = props;
  const out: IAutoMovieViolationCollector =
    new AutoMovieEngineViolationCollector();
  const root: string = "$input";

  const spaceIds: Set<string> = new Set(
    environment.spaces.map((space: IAutoMovieBuiltSpace): string => space.id),
  );
  const boundaries: Map<string, IAutoMovieBuiltBoundary> = new Map(
    environment.boundaries.map(
      (
        boundary: IAutoMovieBuiltBoundary,
      ): [string, IAutoMovieBuiltBoundary] => [boundary.id, boundary],
    ),
  );
  const nodes: Map<string, IAutoMovieServiceNode> = new Map(
    network.nodes.map(
      (node: IAutoMovieServiceNode): [string, IAutoMovieServiceNode] => [
        node.id,
        node,
      ],
    ),
  );
  const systems: Map<string, IAutoMovieServiceSystem> = new Map(
    network.systems.map(
      (
        system: IAutoMovieServiceSystem,
      ): readonly [string, IAutoMovieServiceSystem] =>
        [system.id, system] as const,
    ),
  );

  // One space, one grade. A second zone over the same room would make "is the
  // far side of this wall drier" have two answers, so the first declaration
  // wins here and the contradiction is reported on the space that carries it.
  const gradeOf: Map<string, AutoMovieWetGrade> = new Map<
    string,
    AutoMovieWetGrade
  >();
  const zoneOf: Map<string, string> = new Map<string, string>();
  for (const zone of network.zones)
    if (!zoneOf.has(zone.space)) {
      zoneOf.set(zone.space, zone.id);
      gradeOf.set(zone.space, zone.grade);
    }

  const seen: Set<string> = new Set<string>();
  network.zones.forEach((zone: IAutoMovieWetZone, index: number): void => {
    const path: string = `${root}.zones[${index}]`;
    if (seen.has(zone.id))
      out.push(
        "type",
        `${path}.id`,
        `wet zone id "${zone.id}" must be unique`,
        zone.id,
      );
    seen.add(zone.id);

    const order: number = GRADE_ORDER.get(zone.grade)!;
    if (zone.upturn < 0)
      out.push(
        "range",
        `${path}.upturn`,
        `membrane upturn must be >= 0, but was ${zone.upturn}`,
        zone.upturn,
      );
    if (zone.slope < 0)
      out.push(
        "range",
        `${path}.slope`,
        `floor slope must be >= 0, but was ${zone.slope}`,
        zone.slope,
      );

    if (!spaceIds.has(zone.space)) {
      out.push(
        "type",
        `${path}.space`,
        `wet zone space "${zone.space}" does not resolve in built environment "${environment.id}"`,
        zone.space,
      );
      return;
    }
    // Only after the space is known to exist: a room that is not there cannot
    // already be carrying anything, and reporting both would send an author
    // looking for a second mistake at the same address.
    if (zoneOf.get(zone.space) !== zone.id)
      out.push(
        "type",
        `${path}.space`,
        `logical space "${zone.space}" already carries wet zone "${zoneOf.get(zone.space)}"`,
        zone.space,
      );

    const bounding: IAutoMovieBuiltBoundary[] = environment.boundaries.filter(
      (boundary: IAutoMovieBuiltBoundary): boolean =>
        boundary.spaces.includes(zone.space),
    );
    const membrane: Set<string> = citedBoundaries({
      cited: zone.membrane,
      zoneSpace: zone.space,
      boundaries,
      path: `${path}.membrane`,
      label: "membrane boundary",
      out,
    });
    const thresholds: Set<string> = citedBoundaries({
      cited: zone.thresholds,
      zoneSpace: zone.space,
      boundaries,
      path: `${path}.thresholds`,
      label: "threshold boundary",
      out,
    });

    const tanked: boolean = TANKED.includes(zone.grade);
    if (tanked)
      for (const boundary of bounding)
        if (!membrane.has(boundary.id))
          out.push(
            "coverage",
            `${path}.membrane`,
            `a "${zone.grade}" zone must waterproof every boundary of space "${zone.space}", but "${boundary.id}" is uncovered`,
            boundary.id,
          );

    for (const boundary of bounding) {
      // A boundary enclosing one region hands over to nothing this record
      // names, so an external wall of a wet room is covered by the membrane
      // rule above and is not a threshold. Only a separation between two
      // regions can be one, and the far side is read off whichever of the two
      // is not this zone's own space.
      if (boundary.spaces.length !== 2) continue;
      for (const other of boundary.spaces.filter(
        (id: string): boolean => id !== zone.space,
      )) {
        const otherOrder: number = GRADE_ORDER.get(
          gradeOf.get(other) ?? "dry",
        )!;
        if (otherOrder >= order) continue;
        if (thresholds.has(boundary.id)) continue;
        out.push(
          "coverage",
          `${path}.thresholds`,
          `boundary "${boundary.id}" hands a "${zone.grade}" zone over to drier space "${other}" and must be declared a threshold`,
          boundary.id,
        );
      }
    }

    const drains: Set<string> = new Set<string>();
    zone.drains.forEach((id: string, at: number): void => {
      const drainPath: string = `${path}.drains[${at}]`;
      const node: IAutoMovieServiceNode | undefined = nodes.get(id);
      if (node === undefined) {
        out.push(
          "type",
          drainPath,
          `wet zone drain "${id}" does not resolve to a service node`,
          id,
        );
        return;
      }
      if (drains.has(id))
        out.push(
          "type",
          drainPath,
          `wet zone drain "${id}" is declared twice`,
          id,
        );
      drains.add(id);
      if (node.space !== zone.space)
        out.push(
          "type",
          drainPath,
          `wet zone drain "${id}" stands in space "${node.space}", not in "${zone.space}"`,
          node.space,
        );
      if (wastePortsOf(node, systems).length === 0)
        out.push(
          "type",
          drainPath,
          `wet zone drain "${id}" carries no outgoing ${SERVICE_WASTE_MEDIUM} port, so the floor falls to nothing`,
          id,
        );
    });

    if (!tanked) return;
    if (zone.drains.length === 0)
      out.push(
        "coverage",
        `${path}.drains`,
        `a "${zone.grade}" zone must fall to at least one drain`,
        zone.drains,
      );
    if (zone.slope === 0)
      out.push(
        "range",
        `${path}.slope`,
        `a "${zone.grade}" zone must fall toward its drains, but its slope was ${zone.slope}`,
        zone.slope,
      );
  });

  return out.toValidation();
}
