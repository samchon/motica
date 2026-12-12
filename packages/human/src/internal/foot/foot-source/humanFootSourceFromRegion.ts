import type { IAutoMovieHumanFootSource } from "@automovie/interface";

import { humanFootSourcePrepare } from "./humanFootSourcePrepare";

/**
 * Borrow a retained interval while keeping explicit full-parent demand
 * truthful.
 *
 * @evidence contracts/common.md#principled-implementation Regional reads use the identical generating authority; complete explicitly resolves and admits the actual final parent instead of returning the uncoupled base.
 * @evidence contracts/common.md#clear-and-simple-design Name/frame metadata and bounded station capability are separate from the explicit full-source method.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts A failed full resolver propagates and cannot select earlier geometry or a different source.
 * @evidence contracts/common.md#meaningful-documentation Regional availability is not complete-parent or proximal-contact success.
 * @evidence contracts/performance.md#efficient-algorithms Regional demand performs only its unchanged native reading; full admission occurs only on explicit full demand.
 * @evidence contracts/performance.md#reuse-equivalent-work A complete request prepares the actual resolved part once; all local reads share the independently prepared regional authority.
 * @evidence contracts/performance.md#bound-retention-and-release-resources The regional reader retains only the original regional authority and resolver. Each complete result belongs to its caller.
 */
export function humanFootSourceFromRegion(
  region: IAutoMovieHumanFootSource.IRegion,
  resolve: IAutoMovieHumanFootSource.FromRegionResolve,
): IAutoMovieHumanFootSource.IRegional {
  const owner: IAutoMovieHumanFootSource.IRegional = {
    name: region.name,
    axis: region.axis,
    region,
    part: { name: region.name, axis: region.axis },
    complete: () => {
      const original = resolve();
      return original.success
        ? { success: true, value: humanFootSourcePrepare(original.value) }
        : original;
    },
  };
  return owner;
}
