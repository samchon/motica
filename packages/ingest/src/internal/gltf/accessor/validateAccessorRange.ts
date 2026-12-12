import { formatCount } from "../../text/formatCount";
import { object } from "../properties/object";
import { accessorElementByteLength } from "./accessorElementByteLength";

/**
 * Admits one glTF accessor's dense byte range.
 *
 * Stride must span one padded element and the final element must fit the view.
 * Missing dense storage requires a sparse declaration.
 */
export function validateAccessorRange(
  accessor: Record<string, unknown>,
  index: number,
  bufferViews: unknown[],
): void {
  if (accessor.bufferView === undefined) {
    if (accessor.sparse === undefined)
      throw new Error(
        `accessors[${index}] needs a bufferView or a complete sparse payload.`,
      );
    return;
  }
  const view: Record<string, unknown> = object(
    bufferViews[accessor.bufferView as number],
    `bufferViews[${accessor.bufferView as number}]`,
  );
  const element: number = accessorElementByteLength(
    accessor.componentType as number,
    accessor.type as string,
  );
  const stride: number = (view.byteStride as number | undefined) ?? element;
  if (stride < element)
    throw new Error(
      `accessors[${index}] element size ${element} exceeds bufferView byteStride ${stride}.`,
    );
  const offset: number = (accessor.byteOffset as number | undefined) ?? 0;
  const count: number = accessor.count as number;
  const end: number = offset + (count - 1) * stride + element;
  if (end > (view.byteLength as number))
    throw new Error(
      `accessors[${index}] requires ${formatCount(end, "byte")} inside a bufferView of ${formatCount(view.byteLength as number, "byte")}.`,
    );
}
