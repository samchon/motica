import type { IHumanFittedKeyChecked } from "./IHumanFittedKeyChecked";
import type { IHumanFittedKeyDirect } from "./IHumanFittedKeyDirect";

/** A path with either total or checked key placement. */
export type IHumanFittedKeyPlacement<K> =
  | IHumanFittedKeyDirect<K>
  | IHumanFittedKeyChecked<K>;
