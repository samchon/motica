import type { IDrawInspection } from "./IDrawInspection";
import type { IStoredDrawInspection } from "./IStoredDrawInspection";
import { observePlacedInspection } from "./observePlacedInspection";

/** Keep one packet across adjacent completed calls on a single draw page. */
export function createDrawInspection(): {
  begin(): IDrawInspection;
  clear(): void;
} {
  let last: IStoredDrawInspection | undefined;
  function clear(): void {
    last = undefined;
  }
  return {
    clear,
    begin: (): IDrawInspection => {
      const previous: IStoredDrawInspection | undefined = last;
      clear();
      let next: IStoredDrawInspection | undefined;
      return {
        observe: (subject, seconds, mode, raster, byShot, placed, beforeRestore, witnessWindow) =>
          observePlacedInspection(subject, seconds, mode, raster, byShot, {
            previous,
            placed,
            beforeRestore,
            remember: (packet: IStoredDrawInspection): void => {
              next = packet;
            },
          }, witnessWindow),
        complete: (): void => {
          last = next;
        },
      };
    },
  };
}
