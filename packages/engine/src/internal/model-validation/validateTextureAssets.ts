import type {
  IAutoMovieAssetProvenance,
  IAutoMovieAssetUse,
  IAutoMovieImage,
  IAutoMovieMaterial,
  IAutoMovieModel,
  IAutoMovieSceneEnvironmentUse,
  IAutoMovieSurfaceGraphicImageUse,
  IAutoMovieTextureClosureInput,
  IAutoMovieTextureImageFacts,
  IAutoMovieConstraintValidation,
  IAutoMovieViolationCollector,
} from "@automovie/interface";

import { compareCodeUnits } from "../text-order/compareCodeUnits";
import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";
import { ENVIRONMENT_MEDIA } from "./ENVIRONMENT_MEDIA";
import { MATERIAL_MEDIA } from "./MATERIAL_MEDIA";
import { checkAsset } from "./checkAsset";
import { environmentIntent } from "./environmentIntent";
import { materialTextureSlots } from "./materialTextureSlots";

/**
 * Cross-check every sampled material, environment and surface-graphic image
 * with manifest registration, production consumer authorization, media/edge
 * facts and consistent color intent. A binding or surface image that names an
 * image its model carries skips the ledger, which holds project files only,
 * and joins the colour-intent check under that model; a surface image that
 * resolves nowhere is refused as unregistered.
 */
export function validateTextureAssets(
  props: IAutoMovieTextureClosureInput,
): IAutoMovieConstraintValidation {
  const out: IAutoMovieViolationCollector =
    new AutoMovieEngineViolationCollector();
  const records: Map<string, IAutoMovieAssetProvenance> = new Map(
    props.assets.map(
      (
        asset: IAutoMovieAssetProvenance,
      ): [string, IAutoMovieAssetProvenance] => [asset.path, asset],
    ),
  );

  // What the compiled production actually samples, per consumer.
  const declared: Map<string, Set<string>> = new Map<string, Set<string>>();
  function claim(kind: string, id: string, asset: string): void {
    const key: string = `${kind}\0${id}`;
    const existing: Set<string> | undefined = declared.get(key);
    if (existing === undefined) declared.set(key, new Set([asset]));
    else existing.add(asset);
  }

  const intents: Map<string, Map<string, string>> = new Map<
    string,
    Map<string, string>
  >();
  // Keyed by the subject the diagnostic names: a project asset, or one model's
  // carried image, whose id is scoped to that model.
  function intend(subject: string, path: string, intent: string): void {
    const seen: Map<string, string> =
      intents.get(subject) ?? new Map<string, string>();
    seen.set(path, intent);
    intents.set(subject, seen);
  }
  props.models.forEach((model: IAutoMovieModel, modelIndex: number): void => {
    const carried: Set<string> = new Set(
      (model.images ?? []).map((image: IAutoMovieImage): string => image.id),
    );
    model.materials.forEach(
      (material: IAutoMovieMaterial, materialIndex: number): void => {
        const path: string = `$input.models[${modelIndex}].materials[${materialIndex}]`;
        for (const slot of materialTextureSlots(material)) {
          const asset: string = slot.reference.asset;
          const intent: string = slot.reference.colorSpace;
          // A carried image is resolved before project assets and has no
          // ledger row; its bytes still take one decoding.
          if (carried.has(asset)) {
            intend(
              `image "${asset}" of model "${model.id}"`,
              `${path}${slot.path}`,
              intent,
            );
            continue;
          }
          claim("material-texture", model.id, asset);
          intend(`texture asset "${asset}"`, `${path}${slot.path}`, intent);
          checkAsset({
            asset,
            path: `${path}${slot.path}`,
            consumer: { kind: "material-texture", id: model.id },
            media: MATERIAL_MEDIA,
            out,
            input: props,
            records,
          });
        }
      },
    );
  });

  props.scenes.forEach(
    (scene: IAutoMovieSceneEnvironmentUse, sceneIndex: number): void => {
      const image: string | null = scene.environment?.image ?? null;
      if (image === null) return;
      const path: string = `$input.scenes[${sceneIndex}].environment.image`;
      claim("scene-environment", scene.shot, image);
      checkAsset({
        asset: image,
        path,
        consumer: { kind: "scene-environment", id: scene.shot },
        media: ENVIRONMENT_MEDIA,
        out,
        input: props,
        records,
      });
      // An environment image declares no intent of its own, so the media its own
      // bytes prove decides one, and that intent joins the same contradiction
      // rule the material slots answer to. Bytes that read as no image at all are
      // already reported above; inventing a decoding for them would only add a
      // second complaint about the same file.
      const facts: IAutoMovieTextureImageFacts | undefined = props.facts(image);
      if (facts !== undefined)
        intend(`texture asset "${image}"`, path, environmentIntent(facts));
    },
  );

  // A surface graphic's image is a colour picture: a carried image of the
  // prop's model needs no ledger row, and any other id is a project file.
  const carriedBy: Map<string, Set<string>> = new Map(
    props.models.map((model: IAutoMovieModel): [string, Set<string>] => [
      model.id,
      new Set(
        (model.images ?? []).map((image: IAutoMovieImage): string => image.id),
      ),
    ]),
  );
  (props.surfaceImages ?? []).forEach(
    (use: IAutoMovieSurfaceGraphicImageUse, useIndex: number): void => {
      const path: string = `$input.surfaceImages[${useIndex}].asset`;
      if (carriedBy.get(use.model)?.has(use.asset) === true) {
        intend(`image "${use.asset}" of model "${use.model}"`, path, "srgb");
        return;
      }
      claim("surface-graphic", use.shot, use.asset);
      intend(`texture asset "${use.asset}"`, path, "srgb");
      checkAsset({
        asset: use.asset,
        path,
        consumer: { kind: "surface-graphic", id: use.shot },
        media: MATERIAL_MEDIA,
        out,
        input: props,
        records,
      });
    },
  );

  // The same bytes cannot be both a colour and a measurement.
  for (const [subject, slots] of intents) {
    const distinct: Set<string> = new Set(slots.values());
    if (distinct.size < 2) continue;
    for (const [path, intent] of slots)
      out.push(
        "type",
        path,
        `${subject} is bound with contradictory color-space intent (${[...distinct].sort(compareCodeUnits).join(" and ")}); register one image per decoding`,
        intent,
      );
  }

  // A ledger entry for a consumer that no longer samples it.
  props.assets.forEach(
    (asset: IAutoMovieAssetProvenance, assetIndex: number): void => {
      asset.uses.forEach((use: IAutoMovieAssetUse, useIndex: number): void => {
        if (use.production !== props.production) return;
        if (
          use.consumer.kind !== "material-texture" &&
          use.consumer.kind !== "scene-environment" &&
          use.consumer.kind !== "surface-graphic"
        )
          return;
        const key: string = `${use.consumer.kind}\0${use.consumer.id}`;
        if (declared.get(key)?.has(asset.path) === true) return;
        out.push(
          "type",
          `$input.assets[${assetIndex}].uses[${useIndex}]`,
          `asset "${asset.path}" is authorized as a ${use.consumer.kind} of "${use.consumer.id}", which no longer binds it; drop the stale use`,
          use.consumer,
        );
      });
    },
  );

  return out.toValidation();
}
