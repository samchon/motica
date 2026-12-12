import type { IBoundGeometry } from "./IBoundGeometry";
import type { ICollisionTopology } from "./ICollisionTopology";
import type { IPreparedTopology } from "./IPreparedTopology";
import type { ITopologyInput } from "./ITopologyInput";
import { TOPOLOGY } from "./TOPOLOGY";
import { extract } from "./extract";
import { matchesTopologyInput } from "./matchesTopologyInput";
import { readTopologyInput } from "./readTopologyInput";

/**
 * Attach a stock geometry's reader without extracting triangles until used.
 *
 * The reader compares its latest reading with the geometry in place, so an
 * unchanged geometry read every frame builds nothing.
 */
export function bindCollisionGeometry(geometry: IBoundGeometry): void {
  if (geometry[TOPOLOGY] !== undefined || !Object.isExtensible(geometry))
    return;
  let current: IPreparedTopology | undefined;
  function read(): ICollisionTopology | null {
    if (current === undefined || !matchesTopologyInput(current.input, geometry)) {
      const input: ITopologyInput | null = readTopologyInput(geometry);
      current = { input, topology: input === null ? null : extract(input) };
    }
    return current.topology;
  }
  Object.defineProperty(geometry, TOPOLOGY, { value: read });
}
