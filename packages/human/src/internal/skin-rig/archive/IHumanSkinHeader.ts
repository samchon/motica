import type { IHumanSkinTensor } from "./IHumanSkinTensor";

/** The safetensors metadata and one named entry per stored array. */
export interface IHumanSkinHeader {
  __metadata__: Record<string, string>;
  [name: `${string}.${number}`]: IHumanSkinTensor;
}
