import type { IHumanFaceUnits } from "./IHumanFaceUnits";
import type { IHumanFaceUnitsSource } from "./IHumanFaceUnitsSource";

/**
 * Decode the converter's base64 arrays of HM08's face targets into typed
 * arrays, little-endian as the converter wrote them.
 *
 * @param source The encoded module.
 * @returns The decoded targets and region.
 */
export function decodeHumanFaceUnits(
  source: IHumanFaceUnitsSource,
): IHumanFaceUnits {
  const bytes = (text: string): ArrayBuffer => {
    const binary: string = atob(text);
    const out: Uint8Array<ArrayBuffer> = new Uint8Array(binary.length);
    for (let i: number = 0; i < binary.length; ++i)
      out[i] = binary.charCodeAt(i);
    return out.buffer;
  };
  return {
    vertexCount: source.vertexCount,
    teethStart: source.teethStart,
    positions: new Float32Array(bytes(source.positions)),
    polygons: new Uint16Array(bytes(source.polygons)),
    polygonStarts: new Uint32Array(bytes(source.polygonStarts)),
    flags: new Uint8Array(bytes(source.flags)),
    head: new Float32Array(bytes(source.head)),
    jaw: new Float32Array(bytes(source.jaw)),
    upperLid: new Float32Array(bytes(source.upperLid)),
    lowerLid: new Float32Array(bytes(source.lowerLid)),
    landmarks: new Map(
      source.landmarks.map((l): [string, readonly number[]] => [
        l.name,
        l.point,
      ]),
    ),
    targets: source.targets.map((t) => ({
      name: t.name,
      pack: t.pack,
      indices: new Uint16Array(bytes(t.indices)),
      deltas: new Float32Array(bytes(t.deltas)),
    })),
  };
}
