import { AutoMovieEngineSha256DigestPattern } from "@automovie/engine";
import type { IAutoMovieHumanPreparedSkin, IAutoMovieModelPart } from "@automovie/interface";

import type { IHumanSkinTensor } from "./IHumanSkinTensor";
import type { IHumanStoredSkin } from "./IHumanStoredSkin";
import { PREPARED_SKIN_VERSION } from "./PREPARED_SKIN_VERSION";
import { digestHumanSkinArchive } from "./digestHumanSkinArchive";
import { skinTensorType } from "./skinTensorType";

/**
 * The safetensors layout (safetensors/safetensors, README, Format), followed
 * by the raw SHA-256 of the entire file. The skin metadata refers to each
 * flat array by tensor name. Integers index in-memory mesh arrays and fit
 * signed 32 bits under the capture budget. A physical vertex of -1 is null.
 */
export function encodeHumanSkin(
  prepared: IAutoMovieHumanPreparedSkin,
  identity: string,
  maximumBytes: number,
): Uint8Array<ArrayBuffer> {
  if (!AutoMovieEngineSha256DigestPattern.test(identity))
    throw new Error("Invalid prepared skin identity");
  // Reject an impossible budget before visiting the skin. While collecting
  // fields the payload alone already gives a lower bound on archive size.
  const envelope: number = 8 + 32;
  if (!Number.isSafeInteger(maximumBytes) || maximumBytes < envelope)
    throw new Error("Prepared skin exceeds byte budget");
  const {
    coordinate: _coordinate,
    locate: _locate,
    instantiate: _instantiate,
    stages: _stages,
    model,
    ...data
  } = prepared;
  const { skeleton: _skeleton, parts, ...properties } = model;
  const stored: IHumanStoredSkin = {
    ...data,
    model: {
      ...properties,
      parts: parts.map(
        ({ geometry: _geometry, ...part }: IAutoMovieModelPart): Omit<IAutoMovieModelPart, "geometry"> => part,
      ),
    },
  };
  const tensors: Record<string, IHumanSkinTensor> = {};
  const fields: Array<ArrayLike<number | null>> = [];
  let size: number = 0;
  const skin: string = JSON.stringify(stored, (key: string, value: unknown): unknown => {
    if (Object.is(value, -0)) return { negativeZero: true };
    if (!(value instanceof Float64Array) && !Array.isArray(value)) return value;
    const dtype: IHumanSkinTensor["dtype"] | null = skinTensorType(key);
    if (dtype === null) return value;
    const name: string = `${key}.${fields.length}`;
    const begin: number = size;
    size += value.length * (dtype === "I32" ? 4 : 8);
    if (size + envelope > maximumBytes)
      throw new Error("Prepared skin exceeds byte budget");
    fields.push(value);
    tensors[name] = {
      dtype,
      shape: [value.length],
      data_offsets: [begin, size],
    };
    return { tensor: name };
  });
  const header: Uint8Array = new TextEncoder().encode(
    JSON.stringify({
      __metadata__: { version: String(PREPARED_SKIN_VERSION), identity, skin },
      ...tensors,
    }),
  );
  const length: number = 8 * Math.ceil(header.length / 8);
  const total: number = envelope + length + size;
  if (total > maximumBytes)
    throw new Error("Prepared skin exceeds byte budget");
  const bytes: Uint8Array<ArrayBuffer> = new Uint8Array(total);
  const view: DataView = new DataView(bytes.buffer);
  view.setBigUint64(0, BigInt(length), true);
  bytes.set(header, 8);
  bytes.fill(0x20, 8 + header.length, 8 + length);
  let offset: number = 8 + length;
  let index: number = 0;
  for (const tensor of Object.values(tensors)) {
    const field: ArrayLike<number | null> = fields[index++]!;
    if (tensor.dtype === "I32") {
      for (let i: number = 0; i < field.length; ++i, offset += 4)
        view.setInt32(offset, field[i] ?? -1, true);
    } else {
      for (let i: number = 0; i < field.length; ++i, offset += 8)
        view.setFloat64(offset, field[i]!, true);
    }
  }
  bytes.set(digestHumanSkinArchive(bytes.subarray(0, offset)), offset);
  return bytes;
}
