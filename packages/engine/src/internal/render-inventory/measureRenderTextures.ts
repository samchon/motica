import type {
  IAutoMovieLight,
  IAutoMovieMaterial,
  IAutoMovieModel,
  IAutoMovieRenderTextureCost,
} from "@automovie/interface";

import { measureRenderTextureClosure } from "../render-texture/measureRenderTextureClosure";
import { sumRenderTextureAllocations } from "../render-texture/sumRenderTextureAllocations";
import type { IMeasureRenderTexturesProps } from "./IMeasureRenderTexturesProps";
import type { IMeasureRenderTexturesResult } from "./IMeasureRenderTexturesResult";
import { sumTextureBytes } from "./sumTextureBytes";
import { textureDiagnosticName } from "./textureDiagnosticName";

/**
 * The render inventory's material and texture phase: complete the material table with every drawn model's part materials,
 * close the textures over it and attribute each texture's bytes and
 * allocations.
 *
 * It runs after the population and simulation phases have named every drawn
 * model and every material a simulated drawable cites, so `materials` already
 * holds those and this phase only adds the drawn parts' own. One `materials`
 * row per material id joins `add`; each texture closure row adds its bytes and
 * allocation count when known, as the owner's own cost for an asset and as a
 * runtime cost for a renderer-made texture. A texture whose bytes or the
 * combined bytes are unknown, and an uncertified allocation population, each
 * append a `not-run` gap rather than an invented number.
 * Return the texture closure rows and their summed bytes and allocations, each
 * `null` when not known.
 */
export function measureRenderTextures(
  props: IMeasureRenderTexturesProps,
): IMeasureRenderTexturesResult {
  const {
    subject,
    casters,
    materials,
    byId,
    drawnModels,
    add,
    gaps,
  }: IMeasureRenderTexturesProps = props;
  for (const id of drawnModels) {
    const definition: IAutoMovieModel = byId.get(id)!;
    for (const part of definition.parts) {
      if (part.material === null) continue;
      const material: IAutoMovieMaterial | undefined =
        definition.materials.find(
          (candidate: IAutoMovieMaterial): boolean =>
            candidate.id === part.material,
        );
      if (material !== undefined && !materials.has(material.id))
        materials.set(material.id, material);
    }
  }
  for (const material of materials.values())
    add(
      `material:${material.id}`,
      `models[].materials["${material.id}"]`,
      "materials",
      1,
    );
  const closure: ReturnType<typeof measureRenderTextureClosure> = measureRenderTextureClosure({
    materials: materials.values(),
    sources: subject.textures ?? [],
    environment: subject.scene.environment?.image ?? null,
    defaultPbr:
      props.defaultMaterials > (subject.effects ?? []).length ||
      [...drawnModels].some(
        (id: string): boolean => byId.get(id)!.parts.length !== 0,
      ),
    residency: subject.textureResidency,
    shadowCasters: casters,
    areaLights: subject.scene.lights.some(
      (light: IAutoMovieLight): boolean => light.type === "area",
    ),
  });
  const textures: IAutoMovieRenderTextureCost[] = closure.value;
  const missing: IAutoMovieRenderTextureCost[] = textures.filter(
    (texture: IAutoMovieRenderTextureCost): boolean => texture.bytes === null,
  );
  const textureBytes: number | null = closure.success ? sumTextureBytes(textures) : null;
  const textureAllocations: number | null =
    closure.success ? sumRenderTextureAllocations(textures) : null;
  for (const texture of textures) {
    const owner: string =
      texture.asset === null
        ? texture.runtime === "data-texture"
          ? `runtime-texture:${JSON.stringify(texture.runtimeOwners)}`
          : `renderer:${texture.runtime}`
        : `texture:${texture.asset}`;
    const path: string =
      texture.asset === null
        ? texture.runtime === "data-texture"
          ? `renderer.runtimeTextures[${JSON.stringify(texture.runtimeOwners)}]`
          : `renderer.${texture.runtime}`
        : `assets["${texture.asset}"]`;
    if (texture.bytes !== null)
      add(
        owner,
        path,
        "textureBytes",
        texture.bytes,
        texture.asset === null ? "runtime" : "own",
      );
    if (texture.allocations !== null)
      add(
        owner,
        path,
        "textures",
        texture.allocations,
        texture.asset === null ? "runtime" : "own",
      );
  }
  if (!closure.success)
    for (const metric of ["textureBytes", "textures"] as const)
      gaps.push({
        metric,
        status: "not-run",
        reason: "resident texture facts contradict one another",
        remedy: "Correct the texture records located in the inventory result.",
      });
  else if (missing.length !== 0)
    gaps.push({
      metric: "textureBytes",
      status: "not-run",
      reason: `${missing.length} resident texture representation(s) have no safe decoded upload bound, starting with "${textureDiagnosticName(missing[0]!)}"`,
      remedy:
        "pass every resident source's decoded dimensions, upload format, sampling/mipmap facts and retained context extents from the capture host",
    });
  else if (textureBytes === null)
    gaps.push({
      metric: "textureBytes",
      status: "not-run",
      reason:
        "the combined resident texture representations exceed safe integer storage",
      remedy:
        "reduce resident upload dimensions or representation count before measuring the budget",
    });
  if (closure.success && textureAllocations === null)
    gaps.push({
      metric: "textures",
      status: "not-run",
      reason: `the resident allocation population is uncertified or unsafe for ${textures.map(textureDiagnosticName).join(", ")}`,
      remedy:
        "supply actual host allocation authority and safe aggregate counts; current manual-mip properties cannot certify native sharing",
    });
  return { textures, textureBytes, textureAllocations, errors: closure.success ? [] : closure.errors };
}
