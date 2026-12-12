import type {
  IAutoMovieConstraintError,
  IAutoMovieResult,
  IAutoMovieServiceNetwork,
  IAutoMovieServiceSystem,
} from "@automovie/interface";

/**
 * A network's system by its identity, refusing one the network lacks.
 */
export function findServiceSystem(
  network: IAutoMovieServiceNetwork,
  id: string,
): IAutoMovieResult<IAutoMovieServiceSystem, IAutoMovieConstraintError, null> {
  const system: IAutoMovieServiceSystem | undefined = network.systems.find(
    (candidate: IAutoMovieServiceSystem): boolean => candidate.id === id,
  );
  if (system === undefined)
    return {
      success: false,
      value: null,
      errors: [{
        domain: "constraint",
        kind: "type",
        severity: "error",
        path: "$service.system",
        value: id,
        expected: "A system declared in the supplied service network.",
        reason: `service network "${network.id}" has no system "${id}"`,
        fix: "Select a declared system id or add the system to the service network.",
      }],
    };
  return { success: true, value: system };
}
