import type {
  IAutoMovieConstraintError,
  IAutoMovieFluidDrain,
  IAutoMovieFluidSource,
  IAutoMovieLowerWetZoneDrainage,
  IAutoMovieServiceNode,
  IAutoMovieServiceSystem,
  IAutoMovieWetZone,
} from "@automovie/interface";

import type { ICellOfResult } from "./ICellOfResult";
import { cellOf } from "./cellOf";
import { derivedId } from "./derivedId";
import { wastePortsOf } from "./wastePortsOf";

/** Append drains and sources to the declared wet-zone fluid domain. */
export function lowerWetZoneDrainage(
  props: IAutoMovieLowerWetZoneDrainage.IProps,
): IAutoMovieLowerWetZoneDrainage.IResult {
  const { network, domain }: typeof props = props;
  const zoneIndex: number = network.zones.findIndex(
    (candidate: IAutoMovieWetZone): boolean => candidate.id === props.zone,
  );
  if (zoneIndex === -1)
    return {
      success: false,
      value: null,
      errors: [{
        domain: "constraint",
        kind: "type",
        severity: "error",
        path: "$input.zone",
        value: props.zone,
        expected: "An id of a wet zone declared by the network",
        reason: `Service network "${network.id}" has no wet zone "${props.zone}".`,
        fix: "Select a declared wet-zone id.",
      }],
    };
  const zone: IAutoMovieWetZone = network.zones[zoneIndex]!;
  const systems: Map<string, IAutoMovieServiceSystem> = new Map(
    network.systems.map(
      (
        system: IAutoMovieServiceSystem,
      ): readonly [string, IAutoMovieServiceSystem] =>
        [system.id, system] as const,
    ),
  );

  const errors: IAutoMovieConstraintError[] = [];
  const cells: Map<number, ICellOfResult | null> = new Map();
  function readCell(nodeIndex: number, node: IAutoMovieServiceNode): ICellOfResult | null {
    const cached: ICellOfResult | null | undefined = cells.get(nodeIndex);
    if (cached !== undefined) return cached;
    const located: ReturnType<typeof cellOf> = cellOf(
      domain,
      node,
      zone.id,
      `$input.network.nodes[${nodeIndex}].position`,
    );
    cells.set(nodeIndex, located.value);
    if (located.success === false) errors.push(...located.errors);
    return located.value;
  }

  const sources: IAutoMovieFluidSource[] = [];
  for (const [nodeIndex, node] of network.nodes.entries()) {
    if (node.space !== zone.space) continue;
    for (const [portIndex, port] of node.ports.entries()) {
      if (port.direction !== "in") continue;
      const system: IAutoMovieServiceSystem | undefined = systems.get(
        port.system,
      );
      if (system === undefined || system.discipline !== "plumbing") continue;
      const invalidSystemUnit: boolean = system.unit !== "cubic-meter-per-second";
      const invalidPortUnit: boolean = port.unit !== "cubic-meter-per-second";
      if (invalidSystemUnit || invalidPortUnit) {
        const finding: Omit<IAutoMovieConstraintError, "path" | "value"> = {
          domain: "constraint",
          kind: "type",
          severity: "error",
          expected: "Volumetric demand on both the system and its inlet",
          reason: `Wet zone "${zone.id}" inlet "${port.id}" requires cubic-meter-per-second demand.`,
          fix: "Specify cubic-meter-per-second on the inlet and its system.",
          location: { point: node.position },
        };
        if (invalidSystemUnit)
          errors.push({
            ...finding,
            path: `$input.network.systems[${network.systems.indexOf(system)}].unit`,
            value: system.unit,
          });
        if (invalidPortUnit)
          errors.push({
            ...finding,
            path: `$input.network.nodes[${nodeIndex}].ports[${portIndex}].unit`,
            value: port.unit,
          });
        continue;
      }
      const cell: ICellOfResult | null = readCell(nodeIndex, node);
      const id: ReturnType<typeof derivedId> = derivedId(zone.id, port.id, domain, "source");
      if (id.success === false) errors.push(...id.errors);
      if (cell === null || id.success === false) continue;
      sources.push({
        id: id.value,
        column: cell.column,
        row: cell.row,
        flowRate: port.demand,
        start: 0,
        end: null,
      });
    }
  }

  const drains: IAutoMovieFluidDrain[] = [];
  for (const [drainIndex, id] of zone.drains.entries()) {
    const nodeIndex: number = network.nodes.findIndex(
      (candidate: IAutoMovieServiceNode): boolean => candidate.id === id,
    );
    if (nodeIndex === -1) {
      errors.push({
        domain: "constraint",
        kind: "type",
        severity: "error",
        path: `$input.network.zones[${zoneIndex}].drains[${drainIndex}]`,
        value: id,
        expected: "An id of a drain node declared by the network",
        reason: `Wet zone "${zone.id}" cites drain node "${id}", which the network does not declare.`,
        fix: "Name a declared drain node in the wet zone.",
      });
      continue;
    }
    const node: IAutoMovieServiceNode = network.nodes[nodeIndex]!;
    const cell: ICellOfResult | null = readCell(nodeIndex, node);
    for (const port of wastePortsOf(node, systems)) {
      const drainId: ReturnType<typeof derivedId> = derivedId(zone.id, port.id, domain, "drain");
      if (drainId.success === false) errors.push(...drainId.errors);
      if (cell === null || drainId.success === false) continue;
      drains.push({
        id: drainId.value,
        column: cell.column,
        row: cell.row,
        flowRate: port.demand,
        sillLevel: domain.bed[cell.row * domain.grid.columns + cell.column]!,
        start: 0,
        end: null,
      });
    }
  }

  if (errors.length !== 0) return { success: false, value: null, errors };
  return {
    success: true,
    value: {
      ...domain,
      sources: [...domain.sources, ...sources],
      drains: [...domain.drains, ...drains],
    },
  };
}
