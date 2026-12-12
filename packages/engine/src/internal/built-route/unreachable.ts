import type {
  IAutoMovieBuiltBoundary,
  IAutoMovieBuiltConnector,
  IAutoMovieBuiltEnvironment,
  IAutoMovieBuiltRoute,
  IAutoMovieBuiltRouteUnreachable,
  IAutoMovieBuiltSpace,
  IAutoMovieConnectorSectionAt,
} from "@automovie/interface";

import { connectorStops } from "../built-connector/connectorStops";
import { compareCodeUnits } from "../text-order/compareCodeUnits";
import type { IRouteNode } from "./IRouteNode";
import type { IStopFault } from "./IStopFault";
import { blockerKey } from "./blockerKey";
import { leastSection } from "./leastSection";
import { metres } from "./metres";
import { open } from "./open";
import { openingBlocker } from "./openingBlocker";
import { permits } from "./permits";
import { remedy } from "./remedy";

/**
 * Why no route exists: the spaces reached and what stops the route on their
 * frontier.
 */
export function unreachable(
  environment: IAutoMovieBuiltEnvironment,
  props: IAutoMovieBuiltRoute.IProps,
  connectors: readonly IAutoMovieBuiltConnector[],
  nodes: readonly IRouteNode[],
  settled: readonly boolean[],
  goal: IRouteNode,
  faults: readonly IStopFault[],
): IAutoMovieBuiltRouteUnreachable {
  const radius: number = props.radius;
  const reachedSpace: boolean[] = environment.spaces.map((): boolean => false);
  const spaceAt = (space: string): number =>
    environment.spaces.findIndex(
      (candidate: IAutoMovieBuiltSpace): boolean => candidate.id === space,
    );
  for (const node of nodes)
    if (settled[node.place]) reachedSpace[spaceAt(node.floor.space)] = true;
  const reached = (space: string): boolean => reachedSpace[spaceAt(space)] === true;
  /**
   * Does the connector lead from a reached space to an unreached one?
   */
  function frontier(connector: IAutoMovieBuiltConnector): boolean {
    const stops: string[] = connectorStops(connector);
    return (
      stops.some((space: string): boolean => reached(space)) &&
      stops.some((space: string): boolean => !reached(space))
    );
  }
  /**
   * May the run be travelled from some reached stop to some unreached one?
   */
  function leadsOut(connector: IAutoMovieBuiltConnector): boolean {
    const stops: string[] = connectorStops(connector);
    return stops.some(
      (here: string, from: number): boolean =>
        reached(here) &&
        stops.some(
          (there: string, to: number): boolean =>
            !reached(there) && permits(connector, from, to),
        ),
    );
  }
  const blockers: IAutoMovieBuiltRoute.IBlocker[] = [];
  for (const connector of connectors) {
    if (!frontier(connector)) continue;
    const least: IAutoMovieConnectorSectionAt = leastSection(connector, 0, 1);
    if (least.width < 2 * radius)
      blockers.push({
        type: "narrow-connector",
        connector: connector.id,
        width: least.width,
      });
    if (least.clearHeight < props.height)
      blockers.push({
        type: "low-connector",
        connector: connector.id,
        clearHeight: least.clearHeight,
      });
    if (!open(connector, props.at))
      blockers.push({
        type: "closed-connector",
        connector: connector.id,
        availableFrom: connector.availableFrom!,
      });
    if (!leadsOut(connector))
      blockers.push({ type: "one-way-connector", connector: connector.id });
  }
  for (const fault of faults)
    if (frontier(fault.connector)) blockers.push(fault.blocker);
  for (const node of nodes)
    if (
      !settled[node.place] &&
      reached(node.floor.space) &&
      (node === goal || (node.stop !== null && frontier(node.stop.connector)))
    )
      blockers.push({ type: "floor-split", space: node.floor.space });
  for (const opening of environment.openings) {
    const boundary: IAutoMovieBuiltBoundary | undefined =
      environment.boundaries.find(
        (candidate: IAutoMovieBuiltBoundary): boolean =>
          candidate.id === opening.boundary,
      );
    if (boundary === undefined || boundary.spaces.length !== 2) continue;
    const a: string = boundary.spaces[0]!;
    const b: string = boundary.spaces[1]!;
    if (reached(a) === reached(b)) continue;
    if (
      connectors.some((connector: IAutoMovieBuiltConnector): boolean => {
        const stops: string[] = connectorStops(connector);
        return stops.includes(a) && stops.includes(b);
      })
    )
      continue;
    blockers.push(
      reached(a)
        ? openingBlocker(opening, a, b)
        : openingBlocker(opening, b, a),
    );
  }
  const keyed: { key: string; blocker: IAutoMovieBuiltRoute.IBlocker }[] =
    blockers
      .map(
        (
          blocker: IAutoMovieBuiltRoute.IBlocker,
        ): { key: string; blocker: IAutoMovieBuiltRoute.IBlocker } => ({
          key: blockerKey(blocker),
          blocker,
        }),
      )
      .sort((a, b): number => compareCodeUnits(a.key, b.key));
  // Of blockers sharing a key, the last listed stands.
  const sorted: IAutoMovieBuiltRoute.IBlocker[] = keyed
    .filter(
      (entry, index: number): boolean =>
        index === keyed.length - 1 || keyed[index + 1]!.key !== entry.key,
    )
    .map((entry): IAutoMovieBuiltRoute.IBlocker => entry.blocker);
  const spaces: string[] = environment.spaces
    .filter((_, place: number): boolean => reachedSpace[place]!)
    .map((space: IAutoMovieBuiltSpace): string => space.id)
    .sort(compareCodeUnits);
  const remedies: string[] = sorted.map(
    (blocker: IAutoMovieBuiltRoute.IBlocker): string => remedy(blocker, props),
  );
  return {
    domain: "route",
    kind: "unreachable",
    severity: "error",
    path: "$input.to",
    value: props.to,
    expected: `A clear walking connection to "${props.to.space}" at second ${props.at}`,
    location: { point: props.to.point },
    reached: spaces,
    blockers: sorted,
    reason: `no route keeps a ${metres(radius)} m radius clear at second ${props.at} from space "${props.from.space}" to space "${props.to.space}"; it reaches only ${spaces.map((space: string): string => `"${space}"`).join(", ")}`,
    fix:
      remedies.length === 0
        ? `declare a connector from one of the reached spaces toward space "${props.to.space}"`
        : remedies.join("; "),
  };
}
