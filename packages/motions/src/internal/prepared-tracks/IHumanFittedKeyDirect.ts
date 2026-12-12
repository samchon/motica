import type { IHumanFittedKeyPath } from "./IHumanFittedKeyPath";

/** Place an already admitted key. */
export interface IHumanFittedKeyDirect<K> extends IHumanFittedKeyPath<K> {
  type: "direct";
  fit(time: number): K;
}
