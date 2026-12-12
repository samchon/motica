import type {
  IAutoMovieServiceNetwork,
  IAutoMovieServiceNode,
  IAutoMovieServiceSystem,
} from "@automovie/interface";

import { portOwners } from "./portOwners";
import { push } from "./push";

/** Traverse a selected service system in network declaration order. */
export function walkServiceSystem(
  network: IAutoMovieServiceNetwork,
  system: IAutoMovieServiceSystem,
  closedValvesBlock: boolean,
  owners?: ReadonlyMap<string, IAutoMovieServiceNode>,
): string[] {
  const nodes: Map<string, IAutoMovieServiceNode> = new Map(
    network.nodes.map(
      (node: IAutoMovieServiceNode): [string, IAutoMovieServiceNode] => [
        node.id,
        node,
      ],
    ),
  );
  if (!nodes.has(system.root)) return [];

  const owner: ReadonlyMap<string, IAutoMovieServiceNode> = owners ?? portOwners(network);
  const forward: Map<string, string[]> = new Map<string, string[]>();
  const backward: Map<string, string[]> = new Map<string, string[]>();
  for (const segment of network.segments) {
    if (segment.system !== system.id) continue;
    const from: IAutoMovieServiceNode | undefined = owner.get(segment.from);
    const to: IAutoMovieServiceNode | undefined = owner.get(segment.to);
    if (from === undefined || to === undefined) continue;
    push(forward, from.id, to.id);
    push(backward, to.id, from.id);
  }

  const reached: Set<string> = new Set<string>([system.root]);
  const queue: string[] = [system.root];
  for (let index: number = 0; index < queue.length; ++index) {
    const current: string = queue[index]!;
    const node: IAutoMovieServiceNode = nodes.get(current)!;
    if (closedValvesBlock && node.state !== null && node.state.opening === 0) continue;
    const next: string[] =
      system.flow === "from-root"
        ? (forward.get(current) ?? [])
        : system.flow === "to-root"
          ? (backward.get(current) ?? [])
          : [...(forward.get(current) ?? []), ...(backward.get(current) ?? [])];
    for (const candidate of next)
      if (!reached.has(candidate)) {
        reached.add(candidate);
        queue.push(candidate);
      }
  }
  return network.nodes
    .filter((node: IAutoMovieServiceNode): boolean => reached.has(node.id))
    .map((node: IAutoMovieServiceNode): string => node.id);
}
