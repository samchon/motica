import type {
  IAutoMovieConstraintError,
  IAutoMovieFluidDomain,
  IAutoMovieResult,
  IAutoMovieServiceNode,
} from "@automovie/interface";

import type { ICellOfResult } from "./ICellOfResult";

/** Locate the cell beneath a service node. */
export function cellOf(
  domain: Pick<IAutoMovieFluidDomain, "id" | "grid">,
  node: Pick<IAutoMovieServiceNode, "id" | "position">,
  zone: string,
  path: string,
): IAutoMovieResult<ICellOfResult, IAutoMovieConstraintError, null> {
  const column: number = Math.floor(
    (node.position.x - domain.grid.origin.x) / domain.grid.cellX,
  );
  const row: number = Math.floor(
    (node.position.z - domain.grid.origin.z) / domain.grid.cellZ,
  );
  if (
    column < 0 ||
    row < 0 ||
    column >= domain.grid.columns ||
    row >= domain.grid.rows
  )
    return {
      success: false,
      value: null,
      errors: [{
        domain: "constraint",
        kind: "range",
        severity: "error",
        path,
        value: node.position,
        expected: "A node whose plan position is inside the fluid lattice",
        reason: `Wet zone "${zone}" node "${node.id}" stands off the lattice of fluid domain "${domain.id}".`,
        fix: "Place the node inside the domain or extend the lattice to cover it.",
        location: { point: node.position },
      }],
    };
  return { success: true, value: { column, row } };
}
