import { object } from "../properties/object";
import { COMPONENT_BYTES } from "./COMPONENT_BYTES";
import type { IAccessorSource } from "./IAccessorSource";
import { accessorElementByteLength } from "./accessorElementByteLength";

/**
 * Borrows resident bytes for a checked dense accessor.
 *
 * Reads little-endian unsigned byte, unsigned short or FLOAT components. Caller
 * owns element and component bounds. Normalized integers are divided by their
 * unsigned maximum.
 */
export function accessorReader(
  source: IAccessorSource,
  accessorIndex: number,
  role: string,
): (element: number, component: number) => number {
  const accessor: Record<string, unknown> = object(
    source.accessors[accessorIndex],
    `accessors[${accessorIndex}]`,
  );
  if (accessor.sparse !== undefined)
    throw new Error(
      `${role} may not use sparse overrides at the production ingest boundary.`,
    );
  const viewIndex: number = accessor.bufferView as number;
  const bufferView: Record<string, unknown> = object(
    source.bufferViews[viewIndex],
    `bufferViews[${viewIndex}]`,
  );
  const type: number = accessor.componentType as number;
  if (type !== 5121 && type !== 5123 && type !== 5126)
    throw new Error(
      `${role} uses componentType ${type}, which this profile does not read.`,
    );
  const size: number = COMPONENT_BYTES.get(type)!;
  const stride: number =
    (bufferView.byteStride as number | undefined) ??
    accessorElementByteLength(type, accessor.type as string);
  const base: number =
    ((bufferView.byteOffset as number | undefined) ?? 0) +
    ((accessor.byteOffset as number | undefined) ?? 0);
  const bytes: Uint8Array = source.payloads[bufferView.buffer as number]!;
  const data: DataView = new DataView(
    bytes.buffer,
    bytes.byteOffset,
    bytes.byteLength,
  );
  const scale: number =
    accessor.normalized === true && type !== 5126
      ? type === 5121
        ? 1 / 255
        : 1 / 65535
      : 1;
  function offset(element: number, component: number): number {
    return base + element * stride + component * size;
  }
  if (type === 5126)
    return (element: number, component: number): number =>
      data.getFloat32(offset(element, component), true);
  if (type === 5121) {
    if (scale === 1)
      return (element: number, component: number): number =>
        data.getUint8(offset(element, component));
    return (element: number, component: number): number =>
      data.getUint8(offset(element, component)) * scale;
  }
  if (scale === 1)
    return (element: number, component: number): number =>
      data.getUint16(offset(element, component), true);
  return (element: number, component: number): number =>
    data.getUint16(offset(element, component), true) * scale;
}
