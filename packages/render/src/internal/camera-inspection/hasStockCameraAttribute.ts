import type * as THREE from "three";

import type { ICameraThreeRuntime } from "./ICameraThreeRuntime";
import { STOCK_CAMERA_THREE } from "./STOCK_CAMERA_THREE";

/** The bounds and skin readers can sample these attributes without user hooks. */
export function hasStockCameraAttribute(
  attribute: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined,
  runtimes: readonly ICameraThreeRuntime[] = STOCK_CAMERA_THREE,
): boolean {
  return (
    attribute !== undefined &&
    runtimes.some(({ BufferAttribute }: ICameraThreeRuntime): boolean =>
      attribute.getX === BufferAttribute.prototype.getX &&
      attribute.getY === BufferAttribute.prototype.getY &&
      attribute.getZ === BufferAttribute.prototype.getZ &&
      attribute.getW === BufferAttribute.prototype.getW,
    ) &&
    Object.getOwnPropertyDescriptor(attribute, "array")?.get === undefined
  );
}
