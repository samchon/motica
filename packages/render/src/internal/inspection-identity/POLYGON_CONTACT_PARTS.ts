import type { Mesh, Object3D } from "three";

/** The one displayed part carried directly by a Polygon Man joint. */
export const POLYGON_CONTACT_PARTS: WeakMap<Object3D, Mesh> = new WeakMap();
