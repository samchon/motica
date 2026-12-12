import { AutoMovieEngineSha256DigestPattern } from "@automovie/engine";
import type {
  IAutoMovieHumanPreparedSkin,
  IAutoMovieHumanPreparedSkinEye,
  IAutoMovieHumanPreparedSkinMouthPart,
  IAutoMovieMesh,
  IAutoMovieModelPart,
} from "@automovie/interface";

import { restoreHumanSkin } from "../restoreHumanSkin";
import type { IHumanSkinHeader } from "./IHumanSkinHeader";
import type { IHumanSkinTensor } from "./IHumanSkinTensor";
import type { IHumanStoredSkin } from "./IHumanStoredSkin";
import { PREPARED_SKIN_VERSION } from "./PREPARED_SKIN_VERSION";
import { digestHumanSkinArchive } from "./digestHumanSkinArchive";
import { skinTensorType } from "./skinTensorType";

/**
 * Read a trusted local preparation, verifying its integrity and identity
 * before allocating the mesh arrays. Each referenced tensor must consume
 * the next span of data exactly once, including for an unaligned input view.
 */
export function decodeHumanSkin(
  bytes: Uint8Array,
  identity: string,
  maximumBytes: number,
): IAutoMovieHumanPreparedSkin {
  if (!Number.isSafeInteger(maximumBytes) || bytes.length > maximumBytes)
    throw new Error("Prepared skin exceeds byte budget");
  const end: number = bytes.length - 32;
  if (end < 8 || digestHumanSkinArchive(bytes.subarray(0, end)).some(
    (value: number, i: number): boolean => value !== bytes[end + i],
  )) throw new Error("Damaged prepared skin trailer");
  const view: DataView = new DataView(bytes.buffer, bytes.byteOffset, end);
  const start: number = 8 + Number(view.getBigUint64(0, true));
  if (start > end || start % 8 !== 0 || bytes[8] !== 0x7b)
    throw new Error("Invalid prepared skin header");
  const header: IHumanSkinHeader = JSON.parse(
    new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(8, start)),
  );
  const metadata: Record<string, string> = header.__metadata__;
  if (metadata?.version !== String(PREPARED_SKIN_VERSION))
    throw new Error("Unsupported prepared skin version");
  if (metadata.identity !== identity || !AutoMovieEngineSha256DigestPattern.test(identity))
    throw new Error("Incompatible prepared skin identity");

  let offset: number = start;
  let count: number = 0;
  const stored: IHumanStoredSkin = JSON.parse(metadata.skin!, (key: string, value: unknown): unknown => {
    if (value === null || typeof value !== "object") return value;
    const record: Record<string, unknown> = value as Record<string, unknown>;
    if (record.negativeZero === true) return -0;
    if (typeof record.tensor !== "string") return value;
    const name: `${string}.${number}` = `${key}.${count++}`;
    const tensor: IHumanSkinTensor | undefined = header[name];
    const dtype: IHumanSkinTensor["dtype"] | null = skinTensorType(key);
    if (record.tensor !== name || tensor === undefined ||
        dtype === null || tensor.dtype !== dtype)
      throw new Error("Invalid prepared skin tensor reference");
    const length: number = tensor.shape[0];
    const integer: boolean = tensor.dtype === "I32";
    const next: number = offset + length * (integer ? 4 : 8);
    if (tensor.shape.length !== 1 || !Number.isSafeInteger(length) || length < 0 ||
        tensor.data_offsets.length !== 2 ||
        tensor.data_offsets[0] !== offset - start ||
        tensor.data_offsets[1] !== next - start || next > end)
      throw new Error("Invalid prepared skin tensor bounds");
    if (integer) {
      const indices: (number | null)[] = new Array(length);
      for (let i: number = 0; i < length; ++i, offset += 4) {
        const index: number = view.getInt32(offset, true);
        indices[i] = key === "vertices" && index === -1 ? null : index;
      }
      return indices;
    }
    const field: Float64Array | number[] =
      key === "coordinates" ? new Float64Array(length) : new Array<number>(length);
    for (let i: number = 0; i < length; ++i, offset += 8)
      field[i] = view.getFloat64(offset, true);
    return field;
  });
  if (offset !== end || count !== Object.keys(header).length - 1)
    throw new Error("Unconsumed prepared skin data");
  const meshes: IAutoMovieMesh[] = [
    stored.bodyMesh,
    ...stored.eyeMeshes.map((eye: IAutoMovieHumanPreparedSkinEye): IAutoMovieMesh => eye.mesh),
    ...stored.mouthMeshes.map((part: IAutoMovieHumanPreparedSkinMouthPart): IAutoMovieMesh => part.mesh),
  ];
  if (meshes.length !== stored.model.parts.length)
    throw new Error("Prepared skin part count differs from mesh count");
  return restoreHumanSkin({
    ...stored,
    stages: [],
    model: {
      ...stored.model,
      skeleton: stored.skeleton,
      parts: stored.model.parts.map((part: Omit<IAutoMovieModelPart, "geometry">, i: number): IAutoMovieModelPart => ({
        ...part,
        geometry: { type: "mesh", mesh: meshes[i]! },
      })),
    },
  });
}
