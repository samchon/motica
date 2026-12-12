import type {
  IAutoMovieAdmitBicubicAtlas,
  IAutoMovieBicubicAtlasGeometry,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { overflowsMillimetres } from "./overflowsMillimetres";

export function admitBicubicAtlas(
  input: IAutoMovieBicubicAtlasGeometry,
): IAutoMovieResult<
  IAutoMovieAdmitBicubicAtlas.IResult,
  IAutoMovieGeometryError,
  IAutoMovieAdmitBicubicAtlas.IResult | null
> {
  if (
    !input.topologyDomain.trim() ||
    input.tolerance <= 0 ||
    // Detects overflow of this code's metre-to-millimetre conversion, not an
    // invalid input.
    overflowsMillimetres(input.tolerance) ||
    input.maxCells < 1 ||
    input.maxVertices < 3
  )
    return refuseGeometry(
      "surface",
      "A named bicubic atlas needs a positive tolerance representable in millimetres and cell and vertex budgets",
      { value: { domain: input.topologyDomain, tolerance: input.tolerance, cells: input.maxCells, vertices: input.maxVertices } },
    );
  const invalid: Set<number> = new Set(),
    diagnostics: string[] = [],
    patches: number[] = [],
    used: Set<number> = new Set();
  const errors: IAutoMovieGeometryError[] = [];
  const warnings: IAutoMovieGeometryError[] = [];
  function record(severity: IAutoMovieGeometryError["severity"], reason: string, path: string, value: unknown): void {
    const finding = refuseGeometry("surface", reason, { path, value }).errors[0]!;
    diagnostics.push(reason);
    if (severity === "warning") warnings.push({ ...finding, severity });
    else errors.push(finding);
  }
  if (!input.patches.length)
    record("error",
      "No declared bicubic patches; empty generated geometry is incomplete and has no source fallback",
      "$input.patches", input.patches,
    );
  if (input.sourceFit !== undefined) {
    const fit: NonNullable<IAutoMovieBicubicAtlasGeometry["sourceFit"]> =
      input.sourceFit;
    if (fit.maximumResidual !== null && fit.maximumResidual < 0)
      record("warning",
        "Malformed source-fit qualification metadata; structural geometry remains displayable",
        "$input.sourceFit.maximumResidual", fit.maximumResidual,
      );
    else {
      for (const [index, message] of fit.diagnostics.entries())
        record("warning", `source-fit: ${message}`, `$input.sourceFit.diagnostics[${index}]`, message);
      if (!fit.qualified)
        record("warning",
          `source-fit unqualified; ${fit.unqualifiedPatches.length} affected patches remain display candidates`,
          "$input.sourceFit.unqualifiedPatches", fit.unqualifiedPatches,
        );
    }
  }
  for (let i: number = 0; i < input.controls.length; i++) {
    const point: IAutoMovieBicubicAtlasGeometry["controls"][number] =
      input.controls[i]!;
    // Detects overflow of this code's metre-to-millimetre conversion, not an
    // invalid input.
    if (
      overflowsMillimetres(point.x) ||
      overflowsMillimetres(point.y) ||
      overflowsMillimetres(point.z)
    ) {
      invalid.add(i);
      record("error",
        `Unrepresentable model-metre coefficient at controls[${i}]`,
        `$input.controls[${i}]`, point,
      );
    }
  }
  const names: Set<string> = new Set();
  for (let i: number = 0; i < input.patches.length; i++) {
    const patch: IAutoMovieBicubicAtlasGeometry["patches"][number] =
      input.patches[i]!;
    if (
      !patch.id.trim() ||
      names.has(patch.id) ||
      patch.controlIds.length !== 16 ||
      Array.from(
        { length: 16 },
        (_: unknown, k: number): number => patch.controlIds[k]!,
      ).some(
        (id: number): boolean =>
          id < 0 || id >= input.controls.length || invalid.has(id),
      )
    ) {
      record("error", `Omitted structurally invalid patch at patches[${i}]`, `$input.patches[${i}]`, patch);
      continue;
    }
    names.add(patch.id);
    patches.push(i);
  }
  const authorities: Map<
      string,
      NonNullable<IAutoMovieBicubicAtlasGeometry["boundaryAuthorities"]>[number]
    > = new Map(),
    invalidAuthorities: Set<string> = new Set();
  for (const [index, authority] of (input.boundaryAuthorities ?? []).entries()) {
    if (
      !authority.id.trim() ||
      authorities.has(authority.id) ||
      Array.from(
        { length: 4 },
        (_: unknown, k: number): number => authority.controlIds[k]!,
      ).some(
        (id: number): boolean =>
          id < 0 || id >= input.controls.length || invalid.has(id),
      )
    ) {
      record("error",
        "Omitted structurally invalid canonical boundary authority",
        `$input.boundaryAuthorities[${index}]`, authority,
      );
      invalidAuthorities.add(authority.id);
      continue;
    }
    authorities.set(authority.id, authority);
  }
  for (const id of invalidAuthorities) authorities.delete(id);
  const bindings: Set<string> = new Set(),
    omitted: Set<string> = new Set();
  const admittedBindings: NonNullable<
    IAutoMovieBicubicAtlasGeometry["boundaryBindings"]
  > = [];
  for (const [index, binding] of (input.boundaryBindings ?? []).entries()) {
    const key: string = `${binding.patch}:${binding.side}`;
    if (
      !names.has(binding.patch) ||
      !authorities.has(binding.authority) ||
      !binding.normalFan.trim() ||
      bindings.has(key) ||
      binding.start < 0 ||
      binding.start > 1 ||
      binding.end < 0 ||
      binding.end > 1 ||
      binding.start === binding.end
    ) {
      record("error",
        `Omitted incident patch for invalid canonical boundary binding ${key}`,
        `$input.boundaryBindings[${index}]`, binding,
      );
      if (names.has(binding.patch)) omitted.add(binding.patch);
      continue;
    }
    bindings.add(key);
    admittedBindings.push(binding);
  }
  const retained: number[] = patches.filter(
    (id: number): boolean => !omitted.has(input.patches[id]!.id),
  );
  const retainedNames: Set<string> = new Set(
    retained.map((id: number): string => input.patches[id]!.id),
  );
  const boundaryBindings: NonNullable<
    IAutoMovieBicubicAtlasGeometry["boundaryBindings"]
  > = admittedBindings.filter(
    (
      binding: NonNullable<
        IAutoMovieBicubicAtlasGeometry["boundaryBindings"]
      >[number],
    ): boolean => retainedNames.has(binding.patch),
  );
  const usedAuthorities: Set<string> = new Set(
    boundaryBindings.map(
      (
        binding: NonNullable<
          IAutoMovieBicubicAtlasGeometry["boundaryBindings"]
        >[number],
      ): string => binding.authority,
    ),
  );
  const boundaryAuthorities: NonNullable<
    IAutoMovieBicubicAtlasGeometry["boundaryAuthorities"]
  > = [...authorities.values()].filter(
    (
      authority: NonNullable<
        IAutoMovieBicubicAtlasGeometry["boundaryAuthorities"]
      >[number],
    ): boolean => usedAuthorities.has(authority.id),
  );
  for (const id of retained)
    for (const control of input.patches[id]!.controlIds) used.add(control);
  for (const authority of boundaryAuthorities)
    for (const id of authority.controlIds) used.add(id);
  const value: IAutoMovieAdmitBicubicAtlas.IResult = {
    patches: retained,
    controls: [...used].sort((a: number, b: number): number => a - b),
    diagnostics,
    boundaryAuthorities,
    boundaryBindings,
  };
  if (errors.length !== 0)
    return { success: false, value: retained.length === 0 ? null : value, errors, warnings };
  return { success: true, value, warnings };
}
