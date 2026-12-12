import type {
  AutoMovieServiceNodeKind,
  IAutoMovieServiceNetworkSchematic,
  IAutoMovieServiceNode,
  IAutoMovieServicePort,
  IAutoMovieServiceSchematic,
  IAutoMovieServiceSegment,
  IAutoMovieVector3,
} from "@automovie/interface";

import { routeLength } from "../service-geometry/routeLength";
import { portOwners } from "../service-network/portOwners";
import { findServiceSystem } from "../service-network/findServiceSystem";
import { serviceSystemLoad } from "../service-network/serviceSystemLoad";
import { walkServiceSystem } from "../service-network/walkServiceSystem";
import type {
  IServiceNetworkSchematicEdge,
} from "./IServiceNetworkSchematicEdge";

/** Project a service network into plan space with lengths and reach. */
export function serviceNetworkSchematic(
  props: IAutoMovieServiceNetworkSchematic.IProps,
): IAutoMovieServiceNetworkSchematic.IResult {
  const selected = findServiceSystem(props.network, props.system);
  if (!selected.success) return selected;
  const system = selected.value;
  const owner: Map<string, IAutoMovieServiceNode> = portOwners(props.network);
  const nodes: IAutoMovieServiceNode[] = props.network.nodes.filter(
    (node: IAutoMovieServiceNode): boolean =>
      node.ports.some(
        (port: IAutoMovieServicePort): boolean => port.system === system.id,
      ),
  );
  const edges: IServiceNetworkSchematicEdge[] = props.network.segments
    .filter(
      (segment: IAutoMovieServiceSegment): boolean =>
        segment.system === system.id,
    )
    .map(
      (
        segment: IAutoMovieServiceSegment,
      ): {
        id: string;
        from: string;
        to: string;
        points: { x: number; y: number }[];
        length: number;
      } => ({
        id: segment.id,
        from: owner.get(segment.from)?.id ?? segment.from,
        to: owner.get(segment.to)?.id ?? segment.to,
        points: segment.route.map(
          (point: IAutoMovieVector3): { x: number; y: number } => ({
            x: point.x,
            y: point.z,
          }),
        ),
        length: routeLength(segment),
      }),
    );
  const reached: Set<string> = new Set(
    walkServiceSystem(props.network, system, false, owner),
  );
  const value: IAutoMovieServiceSchematic = {
    system: system.id,
    discipline: system.discipline,
    medium: system.medium,
    unit: system.unit,
    root: system.root,
    nodes: nodes.map(
      (
        node: IAutoMovieServiceNode,
      ): {
        id: string;
        kind: AutoMovieServiceNodeKind;
        x: number;
        y: number;
      } => ({
        id: node.id,
        kind: node.kind,
        x: node.position.x,
        y: node.position.z,
      }),
    ),
    edges,
    totalLength: edges.reduce(
      (
        sum: number,
        edge: {
          id: string;
          from: string;
          to: string;
          points: { x: number; y: number }[];
          length: number;
        },
      ): number => sum + edge.length,
      0,
    ),
    totalDemand: serviceSystemLoad({ network: props.network, system }),
    unreachable: nodes
      .filter((node: IAutoMovieServiceNode): boolean => !reached.has(node.id))
      .map((node: IAutoMovieServiceNode): string => node.id),
  };
  return { success: true, value };
}
