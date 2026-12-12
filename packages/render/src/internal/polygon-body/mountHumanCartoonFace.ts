import type * as THREE from "three";

import type { AutoMovieRenderHumanPolygon } from "../../scene/AutoMovieRenderHumanPolygon";
import { isMesh } from "../three-kinds/isMesh";
import { mountHumanCartoonMark } from "./mountHumanCartoonMark";

/** Bake and mount all face marks on the polygon front. */
export function mountHumanCartoonFace(
  object: THREE.Group,
  head: Pick<AutoMovieRenderHumanPolygon.IDrawing["head"], "min" | "max" | "frontAt">,
): void {
  for (const child of object.children) {
    if (!isMesh(child)) throw new Error("A cartoon face part must be a mesh");
    mountHumanCartoonMark(child, head);
  }
}
