import { object } from "../properties/object";
import type { IAccessorSource } from "./IAccessorSource";
import { SHAPE_COMPONENTS } from "./SHAPE_COMPONENTS";
import { accessorReader } from "./accessorReader";

/**
 * Copies admitted non-sparse FLOAT values in element order.
 *
 * The accessor must have a buffer view and match the requested motion shape.
 */
export function readMotionAccessor(
  source: IAccessorSource,
  accessorIndex: number,
  expectedType: "SCALAR" | "VEC3" | "VEC4",
  path: string,
): number[] {
  const accessor: Record<string, unknown> = object(
    source.accessors[accessorIndex],
    `accessors[${accessorIndex}]`,
  );
  if (
    accessor.componentType !== 5126 ||
    accessor.type !== expectedType ||
    accessor.bufferView === undefined ||
    accessor.sparse !== undefined
  )
    throw new Error(
      `${path} must resolve to a non-sparse FLOAT ${expectedType} accessor.`,
    );
  const width: number = SHAPE_COMPONENTS[expectedType]!;
  const count: number = accessor.count as number;
  const read: ReturnType<typeof accessorReader> = accessorReader(
    source,
    accessorIndex,
    `Motion accessor ${accessorIndex}`,
  );
  const values: number[] = new Array<number>(count * width);
  for (let element: number = 0; element < count; ++element)
    for (let component: number = 0; component < width; ++component) {
      values[element * width + component] = read(element, component);
    }
  return values;
}
