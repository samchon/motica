import type {
  IAutoMovieConstraintError,
  IAutoMovieResult,
  IAutoMovieWorldHeightfield,
  IAutoMovieWorldSurface,
} from "@automovie/interface";

import { worldHeightfieldFinding } from "./worldHeightfieldFinding";
import { writeWorldHeightfieldAxis } from "./writeWorldHeightfieldAxis";

/** Bake row-major samples after both lattice axes can be represented. */
export function prepareWorldHeightfield(
  input: IAutoMovieWorldHeightfield.IInput,
): IAutoMovieResult<IAutoMovieWorldSurface, IAutoMovieConstraintError, null> {
  const { id, columns, rows, origin, spacing }: IAutoMovieWorldHeightfield.IInput = input;
  const errors: IAutoMovieConstraintError[] = [];
  for (const axis of ["x", "z"] as const)
    if (spacing[axis] <= 0)
      errors.push(worldHeightfieldFinding(
        `$input.spacing.${axis}`, spacing[axis], "Positive spacing in metres",
        `World heightfield "${id}" requires an origin and positive spacing.`,
        "Set the spacing to the positive distance between adjacent samples.",
      ));
  for (const dimension of ["columns", "rows"] as const)
    if (input[dimension] < 2)
      errors.push(worldHeightfieldFinding(
        `$input.${dimension}`, input[dimension], "At least two lattice samples",
        `World heightfield "${id}" requires at least two sample columns and rows.`,
        "Set both lattice dimensions to integers of at least two.",
      ));
  if (errors.length !== 0) return { success: false, value: null, errors };

  let x: number[];
  let z: number[];
  let samples: number[];
  try {
    x = new Array<number>(columns);
    z = new Array<number>(rows);
    samples = new Array<number>(columns * rows);
  } catch (cause) {
    if (!(cause instanceof RangeError)) throw cause;
    return {
      success: false,
      value: null,
      errors: [worldHeightfieldFinding(
        "$input", { columns, rows }, "Integer dimensions with a representable sample count",
        `World heightfield "${id}" requires at least two sample columns and rows that fit its rectangular lattice.`,
        "Reduce the lattice dimensions or split the terrain into smaller fields.",
      )],
    };
  }
  const xError: IAutoMovieConstraintError | undefined = writeWorldHeightfieldAxis(x, origin.x, spacing.x, "x", id);
  const zError: IAutoMovieConstraintError | undefined = writeWorldHeightfieldAxis(z, origin.z, spacing.z, "z", id);
  if (xError !== undefined) errors.push(xError);
  if (zError !== undefined) errors.push(zError);
  if (errors.length !== 0) return { success: false, value: null, errors };

  for (let row: number = 0; row < rows; ++row)
    for (let column: number = 0; column < columns; ++column) {
      const height: number = input.height({ x: x[column]!, z: z[row]! });
      if (Math.abs(height) >= Infinity)
        return {
          success: false,
          value: null,
          errors: [worldHeightfieldFinding(
            `$input.height[${row}][${column}]`,
            { x: x[column]!, z: z[row]!, height },
            "A representable elevation in metres",
            `World heightfield "${id}" sampled an overflowed height at column ${column}, row ${row}.`,
            "Keep the terrain elevation representable at the sampled world position.",
          )],
        };
      samples[row * columns + column] = height;
    }

  return {
    success: true,
    value: {
      id,
      polygon: structuredClone(input.polygon),
      height: {
        kind: "heightfield",
        originX: origin.x,
        originZ: origin.z,
        spacingX: spacing.x,
        spacingZ: spacing.z,
        columns,
        rows,
        samples,
      },
      walkable: input.walkable,
    },
  };
}
