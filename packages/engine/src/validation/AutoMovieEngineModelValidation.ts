import type {
  IAutoMovieMaterial,
  IAutoMovieMaterialTextureSlotsMaterialTextureSlot,
  IAutoMovieTextureClosureInput,
  IAutoMovieTextureImageFacts,
  IAutoMovieValidateModel,
  IAutoMovieValidateProfileCapabilities,
  IAutoMovieValidateTextureScale,
  IAutoMovieConstraintValidation,
} from "@automovie/interface";

import { isMaterialExtension } from "../internal/model-validation/isMaterialExtension";
import { materialTextureSlots as materialTextureSlotsImplementation } from "../internal/model-validation/materialTextureSlots";
import { readImageFacts } from "../internal/model-validation/readImageFacts";
import { validateModel as validateModelImplementation } from "../internal/model-validation/validateModel";
import { validateProfileCapabilities as validateProfileCapabilitiesImplementation } from "../internal/model-validation/validateProfileCapabilities";
import { validateTextureAssets as validateTextureAssetsImplementation } from "../internal/model-validation/validateTextureAssets";
import { validateTextureScale as validateTextureScaleImplementation } from "../internal/model-validation/validateTextureScale";

/** Validate models, their materials, textures and profile capabilities. */
export namespace AutoMovieEngineModelValidation {
  /**
   * Assemble id/reference, primitive/mesh, skeleton (with declared joint axes),
   * gaze, transform, body/profile/affordance and material checks in stable
   * order.
   */
  export function validateModel(
    props: IAutoMovieValidateModel.IProps,
  ): IAutoMovieConstraintValidation {
    return validateModelImplementation(props);
  }

  /**
   * Measure mesh UV bounding spans, reject normalized spans over1+1e-9 and warn
   * when repeating surface-metre tile size exceeds the span.
   */
  export function validateTextureScale(
    props: IAutoMovieValidateTextureScale.IProps,
  ): IAutoMovieConstraintValidation {
    return validateTextureScaleImplementation(props);
  }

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
    return validateTextureAssetsImplementation(props);
  }

  /**
   * Split an extension name on underscores and recognize
   * material/materials/texture/textures segments case-insensitively.
   */
  export function isAutoMovieMaterialExtension(name: string): boolean {
    return isMaterialExtension(name);
  }

  /**
   * Enumerate present baseColor, metalRough, normal, detailNormal, occlusion,
   * emissive and thickness bindings, the anisotropy direction binding, then
   * overlay color/normal bindings, carrying exact suffixes and decoding
   * intent.
   */
  export function materialTextureSlots(
    material: IAutoMovieMaterial,
  ): IAutoMovieMaterialTextureSlotsMaterialTextureSlot[] {
    return materialTextureSlotsImplementation(material);
  }

  /**
   * Probe PNG, JPEG, WebP and Radiance dimension headers in order, returning
   * media/edge facts or null.
   */
  export function readAutoMovieImageFacts(
    bytes: Uint8Array | null | undefined,
  ): IAutoMovieTextureImageFacts | null {
    return readImageFacts(bytes);
  }

  /**
   * Admit profile id/name uniqueness and mountable/destructible trait fields:
   * seats/payload, durability and impact-body coefficients.
   */
  export function validateProfileCapabilities(
    props: IAutoMovieValidateProfileCapabilities.IProps,
  ): IAutoMovieConstraintValidation {
    return validateProfileCapabilitiesImplementation(props);
  }
}
