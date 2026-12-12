/** A rank-one safetensors entry with offsets relative to the data start. */
export interface IHumanSkinTensor {
  dtype: "F64" | "I32";
  shape: [number];
  data_offsets: [number, number];
}
