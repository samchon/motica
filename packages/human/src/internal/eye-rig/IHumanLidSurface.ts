import type { IHumanLidSample } from "./IHumanLidSample";
import type { IHumanLidShift } from "./IHumanLidShift";

/** Material support of a triangulated eyelid and the constraint it carries. */
export interface IHumanLidSurface {
  /** All vertices read by the projection, including canthi beyond the globe band. */
  vertices: ReadonlySet<number>;

  /** Place both margins and the adjoining surfaces on a turned globe. */
  project(
    samples: ReadonlyMap<number, IHumanLidSample>,
    radius: (x: number, y: number, z: number) => number,
    closure: number,
    pitch: number,
    carried: ReadonlyMap<number, IHumanLidShift>,
  ): void;
}
