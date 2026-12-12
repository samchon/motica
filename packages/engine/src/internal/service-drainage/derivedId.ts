import type {
  IAutoMovieConstraintError,
  IAutoMovieFluidDomain,
  IAutoMovieFluidDrain,
  IAutoMovieFluidSource,
  IAutoMovieResult,
} from "@automovie/interface";

/** Name a derived inflow or outflow without shadowing an authored entry. */
export function derivedId(
  zone: string,
  port: string,
  domain: Pick<IAutoMovieFluidDomain, "id" | "sources" | "drains">,
  kind: "source" | "drain",
): IAutoMovieResult<string, IAutoMovieConstraintError, null> {
  const id: string = `${zone}/${port}`;
  const collection: "sources" | "drains" = kind === "source" ? "sources" : "drains";
  const conflict: number = domain[collection].findIndex(
    (entry: IAutoMovieFluidSource | IAutoMovieFluidDrain): boolean => entry.id === id,
  );
  if (conflict !== -1)
    return {
      success: false,
      value: null,
      errors: [{
        domain: "constraint",
        kind: "type",
        severity: "error",
        path: `$input.domain.${collection}[${conflict}].id`,
        value: id,
        expected: `An id distinct from the derived ${kind} id`,
        reason: `Fluid domain "${domain.id}" already declares a ${kind} named "${id}".`,
        fix: `Give the authored ${kind} a different id.`,
      }],
    };
  return { success: true, value: id };
}
