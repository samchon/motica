import type {
  IAutoMovieConstraintError,
  IAutoMovieMaterial,
  IAutoMovieMeasureRenderTextureClosure,
  IAutoMovieRenderTextureCost,
  IAutoMovieRenderTextureResident,
  IAutoMovieRenderTextureSource,
  IAutoMovieResult,
} from "@automovie/interface";

import { materialTextureSlots } from "../model-validation/materialTextureSlots";
import { readTextureFormatBytes } from "../render-inventory/readTextureFormatBytes";
import { requiredRenderTexturePurposes } from "../render-material/requiredRenderTexturePurposes";
import { compareCodeUnits } from "../text-order/compareCodeUnits";
import type { IMeasureRenderTextureClosureEntry } from "./IMeasureRenderTextureClosureEntry";
import type { IMeasureRenderTextureClosureEntryShape } from "./IMeasureRenderTextureClosureEntryShape";
import type { IMeasureRenderTextureClosureVariantsEntry } from "./IMeasureRenderTextureClosureVariantsEntry";
import { backgroundBytes } from "./backgroundBytes";
import { measureRenderTextureTarget } from "./measureRenderTextureTarget";
import { measureTextureStorage } from "./measureTextureStorage";
import { pmremBytes } from "./pmremBytes";
import { textureBindingStateKey } from "./textureBindingStateKey";

export function measureRenderTextureClosure(
  props: IAutoMovieMeasureRenderTextureClosure.IProps,
): IAutoMovieResult<IAutoMovieRenderTextureCost[], IAutoMovieConstraintError> {
  const candidates: IAutoMovieRenderTextureResident[] = [
    {
      owner: props.residency?.owner ?? "current",
      materials: [...props.materials],
      sources: props.sources,
      environment: props.environment,
      environmentTexture: props.residency?.environmentTexture,
      defaultPbr: props.defaultPbr,
      shadowCasters: props.shadowCasters ?? [],
      areaLights: props.areaLights ?? false,
    },
    ...(props.residency?.residents ?? []),
  ];
  const errors: IAutoMovieConstraintError[] = [];
  function conflict(path: string, value: unknown, reason: string, fix: string): void {
    errors.push({
      domain: "constraint", kind: "type", severity: "error", path, value,
      expected: "One consistent record per resident allocation", reason, fix,
    });
  }
  const scopePaths: Map<string, string> = new Map();
  const conflictedScopes: Set<string> = new Set();
  const conflictedTextureOwners: Set<string> = new Set();
  const conflictedVariants: Set<string> = new Set();
  const scopes: IAutoMovieRenderTextureResident[] = [];
  for (const [index, scope] of candidates.entries()) {
    const path: string = index === 0 ? "$input" : `$input.residency.residents[${index - 1}]`;
    if (scopePaths.has(scope.owner)) {
      conflict(`${path}.owner`, scope.owner, `Texture resident owner "${scope.owner}" must be unique.`,
        "Give each resident scope its own owner name.");
      conflictedScopes.add(scope.owner);
      continue;
    }
    scopePaths.set(scope.owner, path);
    scopes.push(scope);
  }
  const multi: boolean = scopes.length > 1;
  const variants: Map<string, IMeasureRenderTextureClosureVariantsEntry> =
    new Map<
      string,
      {
        assets: Set<string>;
        variant: string;
        materials: Set<string>;
        residents: Set<string>;
        bytes: number | null;
        allocations: number | null;
        runtimeOwners: Set<string>;
      }
    >();
  const derivatives: Map<string, IAutoMovieRenderTextureCost[]> = new Map<
    string,
    IAutoMovieRenderTextureCost[]
  >();
  const pbrMaterials: Set<string> = new Set<string>();
  const pbrOwners: Set<string> = new Set<string>();
  let dfg: boolean = props.residency?.dfgRetained ?? false;
  let blurBytes: number | null =
    props.residency?.pmremRetained === null ||
    props.residency?.pmremRetained === undefined
      ? 0
      : measureTextureStorage({
          ...props.residency.pmremRetained,
          bytesPerTexel: 8,
          mipmapped: false,
        });
  let blur: boolean =
    props.residency?.pmremRetained !== null &&
    props.residency?.pmremRetained !== undefined;
  const blurOwners: Set<string> = new Set<string>();
  for (const scope of scopes) {
    const path: string = scopePaths.get(scope.owner)!;
    const sources: Map<string, IAutoMovieRenderTextureSource> = new Map<
      string,
      IAutoMovieRenderTextureSource
    >();
    const sourcePaths: Map<string, string> = new Map();
    const repeatedSources: Set<string> = new Set();
    for (const [index, source] of scope.sources.entries()) {
      const previous: IAutoMovieRenderTextureSource | undefined = sources.get(
        source.asset,
      );
      const sourcePath: string = `${path}.sources[${index}]`;
      if (previous !== undefined && previous !== source) {
        conflict(`${sourcePath}.asset`, source.asset,
          `Texture resident "${scope.owner}" repeats source asset "${source.asset}".`,
          "Supply one decoded source fact record per asset in this resident.",
        );
        repeatedSources.add(source.asset);
        continue;
      }
      sources.set(source.asset, source);
      sourcePaths.set(source.asset, sourcePath);
    }
    function bind(
      asset: string,
      variant: string,
      source: IAutoMovieRenderTextureSource | undefined,
      sourcePath: string,
      material?: string,
      explicitSampler: boolean = false,
    ): void {
      const mipmapped: boolean =
        source?.generateMipmaps === undefined
          ? (source?.mipmapped ?? false)
          : source.explicitMipmaps === true || source.generateMipmaps;
      const allocationKnown: boolean =
        source !== undefined &&
        source.allocationStateKnown &&
        (source.samplerState !== null || explicitSampler) &&
        (!multi ||
          (source.sourceIdentity !== undefined &&
            source.uploadState !== undefined));
      const bytes: number | null =
        !allocationKnown || source === undefined
          ? null
          : measureTextureStorage({
              width: source.width,
              height: source.height,
              mipmapped,
              bytesPerTexel: readTextureFormatBytes(source.format),
            });
      const key: string = JSON.stringify([
        source?.sourceIdentity ?? [scope.owner, asset],
        variant,
        source?.uploadState ?? null,
        source?.format ?? null,
      ]);
      let entry: IMeasureRenderTextureClosureEntry | undefined =
        variants.get(key);
      if (entry === undefined) {
        entry = {
          assets: new Set(),
          variant,
          materials: new Set(),
          residents: new Set(),
          bytes,
          allocations: allocationKnown ? 1 : null,
          runtimeOwners: new Set(),
        };
        variants.set(key, entry);
      } else {
        if (entry.bytes !== null && bytes !== null && entry.bytes !== bytes) {
          conflict(sourcePath, { asset, firstBytes: entry.bytes, bytes },
            `Texture source "${asset}" has contradictory resident storage facts.`,
            "Use the same observed storage facts for readers of one source identity.",
          );
          entry.bytes = null;
          entry.allocations = null;
        }
        if (bytes === null) entry.bytes = null;
        if (!allocationKnown) entry.allocations = null;
      }
      entry.assets.add(asset);
      entry.residents.add(scope.owner);
      if (material !== undefined) entry.materials.add(material);
    }
    for (const material of scope.materials)
      for (const slot of materialTextureSlots(material)) {
        const asset: string = slot.reference.asset;
        const declared: IAutoMovieRenderTextureSource | undefined =
          sources.get(asset);
        const source: IAutoMovieRenderTextureSource | undefined =
          repeatedSources.has(asset) && declared !== undefined
            ? { ...declared, allocationStateKnown: false }
            : declared;
        bind(
          asset,
          textureBindingStateKey(
            slot.reference,
            slot.colorSpace,
            source?.sampler,
            source?.samplerState,
          ),
          source,
          sourcePaths.get(asset) ?? `${path}.sources`,
          material.id,
          slot.reference.sampler !== undefined,
        );
      }
    const pbr: boolean =
      scope.materials.length !== 0 || scope.defaultPbr === true;
    if (pbr) {
      dfg = true;
      pbrOwners.add(scope.owner);
      for (const material of scope.materials) pbrMaterials.add(material.id);
    }
    if (scope.environment === null) continue;
    const environmentPath: string = scope.environmentTexture === undefined
      ? (sourcePaths.get(scope.environment) ?? `${path}.sources`)
      : path === "$input" ? "$input.residency.environmentTexture" : `${path}.environmentTexture`;
    let source: IAutoMovieRenderTextureSource | undefined =
      scope.environmentTexture ?? sources.get(scope.environment);
    if (source !== undefined && source.asset !== scope.environment) {
      conflict(`${environmentPath}.asset`, source.asset,
        `Texture resident "${scope.owner}" has environment facts for a different asset.`,
        "Supply facts for the environment asset referenced by this resident.",
      );
      source = { ...source, allocationStateKnown: false };
    } else if (scope.environmentTexture === undefined && source !== undefined && repeatedSources.has(scope.environment))
      source = { ...source, allocationStateKnown: false };
    const environmentColorSpace: "srgb" | "linear-environment" =
      source?.environmentColorSpace ??
      (source?.format === "rgba8" ? "srgb" : "linear-environment");
    // The host reports its sharp-background factory's sampling by a sampler
    // or a native key. A null key leaves an inherited or mip-linear sampler
    // uncertified; a known non-mip-linear sampler needs no factory key.
    const factoryReported: boolean =
      source !== undefined &&
      (source.environmentSampler !== undefined ||
        source.environmentSamplerState !== null);
    const factoryRequired: boolean =
      source?.sampler === undefined ||
      source.sampler.minFilter === "linearMipmapLinear";
    const factoryKnown: boolean =
      source === undefined ||
      source.environmentSamplerState !== null ||
      !factoryRequired;
    const bounded: IAutoMovieRenderTextureSource | undefined =
      source === undefined || factoryKnown
        ? source
        : { ...source, allocationStateKnown: false };
    bind(
      scope.environment,
      textureBindingStateKey(
        scope.environment,
        environmentColorSpace,
        source?.sampler,
        source?.samplerState,
      ),
      bounded,
      environmentPath,
    );
    if (factoryReported)
      bind(
        scope.environment,
        textureBindingStateKey(
          scope.environment,
          environmentColorSpace,
          source?.environmentSampler,
          source?.environmentSamplerState,
        ),
        bounded,
        environmentPath,
      );
    const knownIdentity: boolean =
      !multi ||
      (scope.environmentTexture !== undefined &&
        source?.textureIdentity !== undefined);
    const derivativeKey: string =
      source?.textureIdentity !== undefined && knownIdentity
        ? source.textureIdentity
        : scope.owner;
    let rows: IAutoMovieRenderTextureCost[] | undefined =
      derivatives.get(derivativeKey);
    const allocated: boolean =
      knownIdentity && (source === undefined || source.allocationStateKnown);
    const atlasBytes: number | null = allocated ? pmremBytes(source) : null;
    const cubeBytes: number | null = allocated ? backgroundBytes(source) : null;
    if (rows === undefined) {
      rows = [
        {
          asset: scope.environment,
          variant: "environment-background-cube",
          materials: [],
          residents: [],
          bytes: cubeBytes,
          allocations: knownIdentity ? 1 : null,
        },
      ];
      derivatives.set(derivativeKey, rows);
    } else {
      if (
        rows[0]!.bytes !== null &&
        cubeBytes !== null &&
        rows[0]!.bytes !== cubeBytes
      ) {
        conflict(environmentPath, { asset: scope.environment, firstBytes: rows[0]!.bytes, bytes: cubeBytes },
          `Environment texture "${scope.environment}" has contradictory background extents.`,
          "Report the observed background dimensions of the shared environment texture.",
        );
        rows[0]!.bytes = null;
      }
      if (cubeBytes === null) rows[0]!.bytes = null;
      if (!knownIdentity) rows[0]!.allocations = null;
    }
    const background: IAutoMovieRenderTextureCost = rows[0]!;
    background.residents!.push(scope.owner);
    background.assets = [
      ...new Set([
        ...(background.assets ?? [background.asset!]),
        scope.environment,
      ]),
    ].sort(compareCodeUnits);
    background.asset = background.assets[0]!;
    if (pbr) {
      let output: IAutoMovieRenderTextureCost | undefined = rows.find(
        (row: IAutoMovieRenderTextureCost): boolean =>
          row.variant === "environment-cubeuv",
      );
      if (output === undefined) {
        output = {
          asset: scope.environment,
          assets: [],
          variant: "environment-cubeuv",
          materials: [],
          residents: [],
          bytes: atlasBytes,
          allocations: knownIdentity ? 1 : null,
        };
        rows.push(output);
      } else {
        if (
          output.bytes !== null &&
          atlasBytes !== null &&
          output.bytes !== atlasBytes
        ) {
          conflict(environmentPath, { asset: scope.environment, firstBytes: output.bytes, bytes: atlasBytes },
            `Environment texture "${scope.environment}" has contradictory PMREM extents.`,
            "Report the observed source dimensions for the shared PMREM texture.",
          );
          output.bytes = null;
          blurBytes = null;
        }
        if (atlasBytes === null) output.bytes = null;
        if (!knownIdentity) output.allocations = null;
      }
      output.residents!.push(scope.owner);
      output.assets = [...new Set([...output.assets!, scope.environment])].sort(
        compareCodeUnits,
      );
      output.asset = output.assets[0]!;
      blur = true;
      blurOwners.add(scope.owner);
      blurBytes =
        blurBytes === null || atlasBytes === null
          ? null
          : Math.max(blurBytes, atlasBytes);
    }
  }
  const runtimeOwners: Set<string> = new Set<string>();
  const builtinUses: Set<string> = new Set<string>();
  for (const [index, runtime] of (props.residency?.runtimeTextures ?? []).entries()) {
    const path: string = `$input.residency.runtimeTextures[${index}]`;
    if (runtimeOwners.has(runtime.owner)) {
      conflict(`${path}.owner`, runtime.owner,
        `Runtime texture owner "${runtime.owner}" must be unique.`,
        "Name each independently owned runtime texture once.",
      );
      conflictedTextureOwners.add(runtime.owner);
      continue;
    }
    runtimeOwners.add(runtime.owner);
    const source: Omit<IAutoMovieRenderTextureSource, "asset"> =
      runtime.texture;
    const variant: string =
      source.colorSpace === undefined
        ? JSON.stringify(["unknown-runtime", source.sampler ?? null])
        : textureBindingStateKey(
            runtime.owner,
            source.colorSpace,
            source.sampler,
            source.samplerState,
          );
    const key: string = JSON.stringify([
      source.sourceIdentity ?? ["runtime", runtime.owner],
      variant,
      source.uploadState ?? null,
      source.format ?? null,
    ]);
    const allocationKnown: boolean =
      source.allocationStateKnown &&
      source.samplerState !== null &&
      source.colorSpace !== undefined &&
      source.sourceIdentity !== undefined &&
      source.uploadState !== undefined;
    const bytes: number | null = !allocationKnown
      ? null
      : measureTextureStorage({
          width: source.width,
          height: source.height,
          bytesPerTexel: readTextureFormatBytes(source.format),
          mipmapped: source.mipmapped,
        });
    let entry: IMeasureRenderTextureClosureEntryShape | undefined =
      variants.get(key);
    if (entry === undefined) {
      entry = {
        assets: new Set(),
        variant,
        materials: new Set(),
        residents: new Set(),
        bytes,
        allocations: allocationKnown ? 1 : null,
        runtimeOwners: new Set(),
      };
      variants.set(key, entry);
    } else {
      if (entry.bytes !== null && bytes !== null && entry.bytes !== bytes) {
        conflict(`${path}.texture`, { owner: runtime.owner, firstBytes: entry.bytes, bytes },
          `Runtime texture "${runtime.owner}" has contradictory resident storage facts.`,
          "Report the same storage facts for every binding of this texture identity.",
        );
        entry.bytes = null;
        entry.allocations = null;
      }
      if (bytes === null) entry.bytes = null;
      if (!allocationKnown) entry.allocations = null;
    }
    entry.runtimeOwners.add(runtime.owner);
    for (const resident of runtime.residents ?? []) {
      entry.residents.add(resident);
      if (runtime.purpose !== undefined)
        builtinUses.add(JSON.stringify([resident, runtime.purpose]));
    }
  }
  const rows: IAutoMovieRenderTextureCost[] = [...variants.values()].map(
    (entry: {
      assets: Set<string>;
      variant: string;
      materials: Set<string>;
      residents: Set<string>;
      bytes: number | null;
      allocations: number | null;
      runtimeOwners: Set<string>;
    }): {
      runtimeOwners: string[];
      allocations: number | null;
      assets: string[];
      materials: string[];
      residents: string[];
      bytes: number | null;
      runtime?: "data-texture" | undefined;
      asset: string;
      variant: string;
    } => ({
      asset: [...entry.assets].sort(compareCodeUnits)[0] ?? null,
      variant: entry.variant,
      ...(entry.assets.size === 0 ? { runtime: "data-texture" as const } : {}),
      assets: [...entry.assets].sort(compareCodeUnits),
      materials: [...entry.materials].sort(compareCodeUnits),
      residents: [...entry.residents].sort(compareCodeUnits),
      bytes: entry.bytes,
      allocations: entry.allocations,
      runtimeOwners: [...entry.runtimeOwners].sort(compareCodeUnits),
    }),
  );
  const targetOwners: Set<string> = new Set<string>();
  const transmissionScopes: Set<string> = new Set<string>();
  const shadowRoles: Set<string> = new Set<string>();
  for (const [index, target] of (props.residency?.renderTargets ?? []).entries()) {
    if (targetOwners.has(target.owner)) {
      conflict(`$input.residency.renderTargets[${index}].owner`, target.owner,
        `Render target owner "${target.owner}" must be unique.`,
        "Name each independently owned render target once.");
      conflictedVariants.add(`render-target:${target.owner}`);
      continue;
    }
    targetOwners.add(target.owner);
    if (target.transmissionScope !== undefined)
      transmissionScopes.add(target.transmissionScope);
    if (target.shadow !== undefined)
      shadowRoles.add(
        JSON.stringify([
          target.shadow.scope,
          target.shadow.light,
          target.shadow.role,
        ]),
      );
    rows.push({
      asset: null,
      runtime:
        target.transmissionScope === undefined
          ? "render-target"
          : "transmission-target",
      variant: `render-target:${target.owner}`,
      allocations: target.formats.length + (target.depthTexture ? 1 : 0),
      materials: [],
      residents:
        target.transmissionScope === undefined
          ? target.shadow === undefined
            ? []
            : [target.shadow.scope]
          : [target.transmissionScope],
      runtimeOwners: [target.owner],
      bytes: measureRenderTextureTarget(target),
    });
  }
  for (const scope of scopes) {
    if (
      scope.areaLights === undefined &&
      (scope.materials.length !== 0 || scope.defaultPbr === true)
    )
      rows.push({
        asset: null,
        runtime: "data-texture",
        variant: `area-light-profile:${scope.owner}`,
        materials: [],
        residents: [scope.owner],
        bytes: null,
        allocations: null,
      });
    for (const purpose of requiredRenderTexturePurposes(
      {
        materials: scope.materials,
        defaultPbr: scope.defaultPbr === true,
        areaLights: scope.areaLights ?? false,
      },
    ))
      if (!builtinUses.has(JSON.stringify([scope.owner, purpose])))
        rows.push({
          asset: null,
          runtime: "data-texture",
          variant: `builtin-texture:${JSON.stringify([scope.owner, purpose])}`,
          runtimeOwners: [purpose],
          materials: [],
          residents: [scope.owner],
          bytes: null,
          allocations: null,
        });
    if (scope.shadowCasters === undefined) {
      rows.push({
        asset: null,
        runtime: "render-target",
        variant: `shadow-profile:${scope.owner}`,
        materials: [],
        residents: [scope.owner],
        bytes: null,
        allocations: null,
      });
      continue;
    }
    for (const caster of scope.shadowCasters)
      for (const role of caster.filterDraws === 0 ? ["map"] : ["map", "blur"])
        if (!shadowRoles.has(JSON.stringify([scope.owner, caster.light, role])))
          rows.push({
            asset: null,
            runtime: "render-target",
            variant: `shadow-target:${JSON.stringify([scope.owner, caster.light, role])}`,
            materials: [],
            residents: [scope.owner],
            bytes: null,
            allocations: null,
          });
  }
  for (const scope of scopes)
    if (
      scope.materials.some(
        (material: IAutoMovieMaterial): boolean =>
          (material.transmission ?? 0) > 0,
      ) &&
      !transmissionScopes.has(scope.owner)
    )
      rows.push({
        asset: null,
        runtime: "transmission-target",
        variant: `transmission-target:${scope.owner}`,
        materials: scope.materials
          .filter(
            (material: IAutoMovieMaterial): boolean =>
              (material.transmission ?? 0) > 0,
          )
          .map((material: IAutoMovieMaterial): string => material.id)
          .sort(compareCodeUnits),
        residents: [scope.owner],
        bytes: null,
        allocations: null,
      });
  rows.push(...[...derivatives.values()].flat());
  if (dfg)
    rows.push({
      asset: null,
      runtime: "dfg-lut",
      variant: "renderer-dfg-lut",
      materials: [...pbrMaterials].sort(compareCodeUnits),
      residents: [...pbrOwners].sort(compareCodeUnits),
      bytes: 16 * 16 * 2 * 2,
      allocations: 1,
    });
  if (blur)
    rows.push({
      asset: null,
      runtime: "pmrem-blur",
      variant: "renderer-pmrem-blur",
      materials: [],
      residents: [...blurOwners].sort(compareCodeUnits),
      bytes: blurBytes,
      allocations: 1,
    });
  const compositors: Set<string> = new Set<string>();
  for (const [index, compositor] of (props.residency?.displayCompositors ?? []).entries()) {
    if (compositors.has(compositor.owner)) {
      conflict(`$input.residency.displayCompositors[${index}].owner`, compositor.owner,
        `Display compositor owner "${compositor.owner}" must be unique.`,
        "Name each independently owned display compositor once.",
      );
      for (const role of ["incoming", "outgoing", "completed"])
        conflictedVariants.add(`display-compositor:${compositor.owner}:${role}`);
      continue;
    }
    compositors.add(compositor.owner);
    const copyBytes: number | null = measureTextureStorage({
      ...compositor,
      bytesPerTexel: 4,
      mipmapped: false,
    });
    for (const role of ["incoming", "outgoing", "completed"])
      rows.push({
        asset: null,
        runtime: "display-compositor",
        variant: `display-compositor:${compositor.owner}:${role}`,
        materials: [],
        residents: [],
        bytes: copyBytes,
        allocations: 1,
      });
  }
  for (const row of rows) {
    row.residents = [...new Set(row.residents)].sort(compareCodeUnits);
    if (row.residents.some((owner: string): boolean => conflictedScopes.has(owner)) ||
      row.runtimeOwners?.some((owner: string): boolean => row.runtime === "data-texture" && conflictedTextureOwners.has(owner)) ||
      ((row.runtime === "render-target" || row.runtime === "transmission-target" || row.runtime === "display-compositor") &&
        conflictedVariants.has(row.variant))) {
      row.bytes = null;
      row.allocations = null;
    }
  }
  rows.sort(
    (a: IAutoMovieRenderTextureCost, b: IAutoMovieRenderTextureCost): number =>
      compareCodeUnits(a.asset ?? "", b.asset ?? "") ||
      compareCodeUnits(a.variant, b.variant) ||
      compareCodeUnits(
        JSON.stringify(a.residents),
        JSON.stringify(b.residents),
      ) ||
      compareCodeUnits(
        JSON.stringify(a.runtimeOwners ?? []),
        JSON.stringify(b.runtimeOwners ?? []),
      ),
  );
  return errors.length === 0
    ? { success: true, value: rows }
    : { success: false, value: rows, errors };
}
