import type { IAutoMovieShotDefinition } from "./IAutoMovieShotDefinition";

/**
 * One source-level shot registration, as `defineShot` returns it.
 *
 * Id, staged scene, measurable contract and builder travel together, so the
 * source boundary can bind module path, export name and artifact identity.
 * compileDefinedShot judges none of them before it invokes the builder: it
 * gives the id to the compiled shot and its contract as written, and refuses
 * with `contract-mismatch` a returned program whose scene id or beat differs
 * from the registration's.
 */
export interface IAutoMovieDefinedShot<
  Context = undefined,
> extends IAutoMovieShotDefinition<Context> {
  /**
   * Non-blank stable shot id; the compiled shot and its contract receive this
   * exact identity.
   */
  id: string;
}
