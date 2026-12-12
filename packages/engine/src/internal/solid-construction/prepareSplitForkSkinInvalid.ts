import { refuseGeometry } from "../geometry-result/refuseGeometry";

/** Name why the fork tangent chart cannot supply a sample. */
export function prepareSplitForkSkinInvalid(reason: string): ReturnType<typeof refuseGeometry> {
  return refuseGeometry("construction", `the split fork chart ${reason}`);
}
