import assert from "node:assert/strict";
import { type AutoMovieHumanoidBone, type AutoMovieViolationKind, type IAutoMovieAffordance, IAutoMovieAssetProvenance, IAutoMovieAssetUse, type IAutoMovieBody, type IAutoMovieBone, type IAutoMovieColor, type IAutoMovieConstraintViolation, type IAutoMovieImage, IAutoMovieMaterial, IAutoMovieMaterialOverlay, type IAutoMovieMaterialWear, type IAutoMovieMesh, IAutoMovieModel, IAutoMovieModelPart, type IAutoMovieProceduralSurface, type IAutoMovieProfile, IAutoMovieSceneEnvironment, type IAutoMovieSkeleton, type IAutoMovieTextureImageFacts, IAutoMovieTextureReference, type IAutoMovieTransform, IAutoMovieConstraintValidation } from "@automovie/interface";
import { describe, test } from "vitest";
import { hasViolation } from "../internal/test/archetypes/hasViolation";
import { namedFacts } from "../internal/test/archetypes/namedFacts";
import { validationHasWarning } from "../internal/test/archetypes/validationHasWarning";
import { validationHasWarningCount } from "../internal/test/archetypes/validationHasWarningCount";
import { violationCount } from "../internal/test/archetypes/violationCount";
import { boxModel } from "../internal/test/engine/boxModel";
import { createBicubicPlaneRecipe } from "../internal/test/engine/createBicubicPlaneRecipe";
import { createModel } from "../internal/test/engine/createModel";
import { IDENTITY_TRANSFORM } from "../internal/test/engine/IDENTITY_TRANSFORM";
import { encodeTestPng } from "../internal/test/validation/encodeTestPng";
import type { ITextureAssetClosureOverrides } from "../internal/test/validation/ITextureAssetClosureOverrides";
import { unsupportedMaterialExtensions } from "../internal/validation-shared/unsupportedMaterialExtensions";
import { AutoMovieEngineText } from "../text/AutoMovieEngineText";
import { AutoMovieEngineModelValidation } from "./AutoMovieEngineModelValidation";
import { AutoMovieEngineSupportedMaterialExtensions } from "./AutoMovieEngineSupportedMaterialExtensions";

describe("AutoMovieEngineModelValidation", (): void => {
  test("image container headers are read from bytes, never from a file name", (): void => {
    function bytes(...values: number[]): Uint8Array {
      return Uint8Array.from(values);
    }

    function beU32(value: number): number[] {
      return [
        (value >>> 24) & 0xff,
        (value >>> 16) & 0xff,
        (value >>> 8) & 0xff,
        value & 0xff,
      ];
    }

    function beU16(value: number): number[] {
      return [(value >>> 8) & 0xff, value & 0xff];
    }

    function leU16(value: number): number[] {
      return [value & 0xff, (value >>> 8) & 0xff];
    }

    function leU24(value: number): number[] {
      return [value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff];
    }

    function chars(text: string): number[] {
      return [...text].map((character: string): number => character.charCodeAt(0));
    }

    const PNG_SIGNATURE: number[] = [
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ];

    /** A minimal PNG: signature, IHDR length, IHDR tag, then the two edges. */
    function png(width: number, height: number): Uint8Array {
      return bytes(
        ...PNG_SIGNATURE,
        ...beU32(13),
        ...chars("IHDR"),
        ...beU32(width),
        ...beU32(height),
      );
    }

    /**
     * A JPEG carrying one preceding segment before its frame header, so the reader
     * must actually walk the segment chain rather than read a fixed offset.
     */
    function jpeg(props: {
      width: number;
      height: number;
      marker?: number;
      lead?: number[];
    }): Uint8Array {
      return bytes(
        0xff,
        0xd8,
        ...(props.lead ?? [0xff, 0xe0, ...beU16(4), 0x00, 0x00]),
        0xff,
        props.marker ?? 0xc0,
        ...beU16(11),
        0x08,
        ...beU16(props.height),
        ...beU16(props.width),
        0x01,
        0x11,
        0x00,
      );
    }

    function webpLossy(width: number, height: number): Uint8Array {
      return bytes(
        ...chars("RIFF"),
        ...beU32(0),
        ...chars("WEBP"),
        ...chars("VP8 "),
        ...beU32(0),
        0x00,
        0x00,
        0x00,
        0x9d,
        0x01,
        0x2a,
        ...leU16(width),
        ...leU16(height),
      );
    }

    function webpLossless(width: number, height: number): Uint8Array {
      const packed: number = (width - 1) | ((height - 1) << 14);
      return bytes(
        ...chars("RIFF"),
        ...beU32(0),
        ...chars("WEBP"),
        ...chars("VP8L"),
        ...beU32(0),
        0x2f,
        packed & 0xff,
        (packed >>> 8) & 0xff,
        (packed >>> 16) & 0xff,
        (packed >>> 24) & 0xff,
        ...new Array<number>(5).fill(0),
      );
    }

    function webpExtended(width: number, height: number): Uint8Array {
      return bytes(
        ...chars("RIFF"),
        ...beU32(0),
        ...chars("WEBP"),
        ...chars("VP8X"),
        ...beU32(10),
        0x10,
        0x00,
        0x00,
        0x00,
        ...leU24(width - 1),
        ...leU24(height - 1),
      );
    }

    function hdr(props: {
      signature?: string;
      header?: string;
      resolution?: string;
    }): Uint8Array {
      return bytes(
        ...chars(
          `${props.signature ?? "#?RADIANCE"}\n${props.header ?? "FORMAT=32-bit_rle_rgbe"}\n\n${props.resolution ?? "-Y 512 +X 1024"}\n`,
        ),
      );
    }

    assert.deepEqual(
      [
        AutoMovieEngineModelValidation.readAutoMovieImageFacts(png(1024, 512)),
        AutoMovieEngineModelValidation.readAutoMovieImageFacts(
          jpeg({ width: 640, height: 480 }),
        ),
        AutoMovieEngineModelValidation.readAutoMovieImageFacts(
          webpLossy(300, 200),
        ),
        AutoMovieEngineModelValidation.readAutoMovieImageFacts(
          webpLossless(300, 200),
        ),
        AutoMovieEngineModelValidation.readAutoMovieImageFacts(
          webpExtended(4000, 3000),
        ),
        AutoMovieEngineModelValidation.readAutoMovieImageFacts(hdr({})),
        AutoMovieEngineModelValidation.readAutoMovieImageFacts(
          hdr({ signature: "#?RGBE", resolution: "-Y 16 +X 32" }),
        ),
      ],
      [
        { mediaType: "image/png", width: 1024, height: 512 },
        { mediaType: "image/jpeg", width: 640, height: 480 },
        { mediaType: "image/webp", width: 300, height: 200 },
        { mediaType: "image/webp", width: 300, height: 200 },
        { mediaType: "image/webp", width: 4000, height: 3000 },
        { mediaType: "image/vnd.radiance", width: 1024, height: 512 },
        { mediaType: "image/vnd.radiance", width: 32, height: 16 },
      ],
      "every accepted container reports its own media type and size",
    );

    assert.deepEqual(
      [
        AutoMovieEngineModelValidation.readAutoMovieImageFacts(
          jpeg({ width: 8, height: 4, lead: [0xff, 0xff, 0x01] }),
        ),
        AutoMovieEngineModelValidation.readAutoMovieImageFacts(
          jpeg({
            width: 8,
            height: 4,
            lead: [0xff, 0xdd, 0x00, 0x04, 0x00, 0x01, 0xff, 0xd0],
          }),
        ),
        AutoMovieEngineModelValidation.readAutoMovieImageFacts(
          jpeg({ width: 8, height: 4, lead: [0xff, 0xd8] }),
        ),
        AutoMovieEngineModelValidation.readAutoMovieImageFacts(
          jpeg({ width: 8, height: 4, marker: 0xc2 }),
        ),
        AutoMovieEngineModelValidation.readAutoMovieImageFacts(
          jpeg({ width: 8, height: 4, marker: 0xcf }),
        ),
      ],
      new Array(5).fill({ mediaType: "image/jpeg", width: 8, height: 4 }),
      "a JPEG frame header is found through fill bytes and declared standalone markers",
    );

    assert.deepEqual(
      namedFacts([
        [
          "nullBytes",
          (): boolean =>
            AutoMovieEngineModelValidation.readAutoMovieImageFacts(null) === null,
        ],
        [
          "undefinedBytes",
          (): boolean =>
            AutoMovieEngineModelValidation.readAutoMovieImageFacts(undefined) === null,
        ],
        [
          "empty",
          (): boolean =>
            AutoMovieEngineModelValidation.readAutoMovieImageFacts(bytes()) === null,
        ],
        [
          "pngShort",
          (): boolean =>
            AutoMovieEngineModelValidation.readAutoMovieImageFacts(
              png(4, 4).subarray(0, 23),
            ) === null,
        ],
        [
          "pngSignature",
          (): boolean => {
            const broken: Uint8Array = png(4, 4);
            broken[1] = 0x00;
            return (
              AutoMovieEngineModelValidation.readAutoMovieImageFacts(broken) === null
            );
          },
        ],
        [
          "pngChunk",
          (): boolean => {
            const broken: Uint8Array = png(4, 4);
            broken[12] = 0x49 + 1;
            return (
              AutoMovieEngineModelValidation.readAutoMovieImageFacts(broken) === null
            );
          },
        ],
        [
          "jpegSoiOnly",
          (): boolean =>
            AutoMovieEngineModelValidation.readAutoMovieImageFacts(
              bytes(0xff, 0xd8, 0x00, 0x00),
            ) === null,
        ],
        [
          "jpegUnterminatedFill",
          (): boolean =>
            AutoMovieEngineModelValidation.readAutoMovieImageFacts(
              bytes(0xff, 0xd8, 0xff, 0xff),
            ) === null,
        ],
        [
          "jpegNoLengthWord",
          (): boolean =>
            AutoMovieEngineModelValidation.readAutoMovieImageFacts(
              bytes(0xff, 0xd8, 0xff, 0xe0),
            ) === null,
        ],
        [
          "jpegShortLength",
          (): boolean =>
            AutoMovieEngineModelValidation.readAutoMovieImageFacts(
              bytes(0xff, 0xd8, 0xff, 0xe0, 0x00, 0x01),
            ) === null,
        ],
        [
          "jpegTruncatedFrame",
          (): boolean =>
            AutoMovieEngineModelValidation.readAutoMovieImageFacts(
              bytes(0xff, 0xd8, 0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00),
            ) === null,
        ],
        [
          "jpegHuffmanIsNotAFrame",
          (): boolean =>
            AutoMovieEngineModelValidation.readAutoMovieImageFacts(
              bytes(0xff, 0xd8, 0xff, 0xc4, 0x00, 0x04, 0x00, 0x00),
            ) === null,
        ],
        [
          "jpegRestartWithoutDri",
          (): boolean =>
            AutoMovieEngineModelValidation.readAutoMovieImageFacts(
              jpeg({ width: 8, height: 4, lead: [0xff, 0xd0] }),
            ) === null,
        ],
        [
          "jpegRestartWithZeroDri",
          (): boolean =>
            AutoMovieEngineModelValidation.readAutoMovieImageFacts(
              jpeg({
                width: 8,
                height: 4,
                lead: [0xff, 0xdd, 0x00, 0x04, 0x00, 0x00, 0xff, 0xd0],
              }),
            ) === null,
        ],
        [
          "jpegMalformedDri",
          (): boolean =>
            AutoMovieEngineModelValidation.readAutoMovieImageFacts(
              jpeg({
                width: 8,
                height: 4,
                lead: [0xff, 0xdd, 0x00, 0x03, 0x01],
              }),
            ) === null,
        ],
        [
          "jpegEndOfImage",
          (): boolean =>
            AutoMovieEngineModelValidation.readAutoMovieImageFacts(
              bytes(0xff, 0xd8, 0xff, 0xd9),
            ) === null,
        ],
        [
          "webpShort",
          (): boolean =>
            AutoMovieEngineModelValidation.readAutoMovieImageFacts(
              webpLossy(4, 4).subarray(0, 29),
            ) === null,
        ],
        [
          "webpRiff",
          (): boolean => {
            const broken: Uint8Array = webpLossy(4, 4);
            broken[0] = 0x00;
            return (
              AutoMovieEngineModelValidation.readAutoMovieImageFacts(broken) === null
            );
          },
        ],
        [
          "webpForm",
          (): boolean => {
            const broken: Uint8Array = webpLossy(4, 4);
            broken[8] = 0x00;
            return (
              AutoMovieEngineModelValidation.readAutoMovieImageFacts(broken) === null
            );
          },
        ],
        [
          "webpChunk",
          (): boolean => {
            const broken: Uint8Array = webpLossy(4, 4);
            broken[12] = chars("X")[0]!;
            return (
              AutoMovieEngineModelValidation.readAutoMovieImageFacts(broken) === null
            );
          },
        ],
        [
          "webpStartCode",
          (): boolean => {
            const broken: Uint8Array = webpLossy(4, 4);
            broken[23] = 0x00;
            return (
              AutoMovieEngineModelValidation.readAutoMovieImageFacts(broken) === null
            );
          },
        ],
        [
          "webpLosslessSignature",
          (): boolean => {
            const broken: Uint8Array = webpLossless(4, 4);
            broken[20] = 0x00;
            return (
              AutoMovieEngineModelValidation.readAutoMovieImageFacts(broken) === null
            );
          },
        ],
        [
          "hdrSignature",
          (): boolean =>
            AutoMovieEngineModelValidation.readAutoMovieImageFacts(
              hdr({ signature: "#?HDR" }),
            ) === null,
        ],
        [
          "hdrNoBlankLine",
          (): boolean =>
            AutoMovieEngineModelValidation.readAutoMovieImageFacts(
              bytes(...chars("#?RADIANCE\nFORMAT=32-bit_rle_rgbe")),
            ) === null,
        ],
        [
          "hdrTruncatedAtBlankLine",
          (): boolean =>
            AutoMovieEngineModelValidation.readAutoMovieImageFacts(
              bytes(...chars("#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n")),
            ) === null,
        ],
        [
          "hdrEmptyResolutionLine",
          (): boolean =>
            AutoMovieEngineModelValidation.readAutoMovieImageFacts(
              bytes(...chars("#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n")),
            ) === null,
        ],
        [
          "hdrFlippedScanlines",
          (): boolean =>
            AutoMovieEngineModelValidation.readAutoMovieImageFacts(
              hdr({ resolution: "+Y 512 +X 1024" }),
            ) === null,
        ],
      ]),
      {
        nullBytes: true,
        undefinedBytes: true,
        empty: true,
        pngShort: true,
        pngSignature: true,
        pngChunk: true,
        jpegSoiOnly: true,
        jpegUnterminatedFill: true,
        jpegNoLengthWord: true,
        jpegShortLength: true,
        jpegTruncatedFrame: true,
        jpegHuffmanIsNotAFrame: true,
        jpegRestartWithoutDri: true,
        jpegRestartWithZeroDri: true,
        jpegMalformedDri: true,
        jpegEndOfImage: true,
        webpShort: true,
        webpRiff: true,
        webpForm: true,
        webpChunk: true,
        webpStartCode: true,
        webpLosslessSignature: true,
        hdrSignature: true,
        hdrNoBlankLine: true,
        hdrTruncatedAtBlankLine: true,
        hdrEmptyResolutionLine: true,
        hdrFlippedScanlines: true,
      },
      "malformed and non-image bytes are reported rather than guessed",
    );
  });

  test("materialTextureSlots lists every texture a material binds with the color space it is read in", (): void => {
    const material: IAutoMovieMaterial = {
      id: "oak",
      name: null,
      baseColor: { r: 1, g: 1, b: 1, a: null, hex: null },
      metallic: 0,
      roughness: 1,
      emissive: null,
      opacity: 1,
      baseColorTexture: "oak-albedo",
      normalTexture: "oak-normal",
      emissiveTexture: "oak-glow",
      occlusionTexture: null,
      overlays: [
        {
          baseColorTexture: "grime",
          blend: "multiply",
          normalTexture: null,
          strength: 0.5,
        },
      ],
    };
    assert.deepEqual(
      AutoMovieEngineModelValidation.materialTextureSlots(material),
      [
        {
          path: ".baseColorTexture",
          reference: { asset: "oak-albedo", texCoord: 0, colorSpace: "srgb" },
          colorSpace: "srgb",
        },
        {
          path: ".normalTexture",
          reference: { asset: "oak-normal", texCoord: 0, colorSpace: "linear" },
          colorSpace: "linear",
        },
        {
          path: ".emissiveTexture",
          reference: { asset: "oak-glow", texCoord: 0, colorSpace: "srgb" },
          colorSpace: "srgb",
        },
        {
          path: ".overlays[0].baseColorTexture",
          reference: { asset: "grime", texCoord: 0, colorSpace: "srgb" },
          colorSpace: "srgb",
        },
      ],
      "every bound slot and its color space",
    );
  });
});

describe("AutoMovieEngineModelValidation material extensions", (): void => {
  /**
   * An imported glTF material extension is claimed as parity only where
   * `IAutoMovieMaterial` can say the same thing.
   *
   * Scenarios:
   *
   * 1. `AutoMovieEngineSupportedMaterialExtensions` is exactly the clearcoat, ior,
   *    transmission and texture-transform extensions.
   * 2. `unsupportedMaterialExtensions` of none, or of those four beside
   *    geometry, compression, lighting and container extensions, is empty.
   * 3. Every other material or texture extension is reported once, sorted, with
   *    repeats folded.
   * 4. `isMaterialExtension` reads the identity's own segments: material,
   *    materials, texture and textures (case-folded) are material extensions;
   *    draco, lights and a mere substring (`immaterialism`) are not.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers the supported extension list, filtering and stable deduplication by extension name segments.
   * @evidence contracts/development/testing.md#behavioral-verification Calls the material extension classifier and unsupported-extension collector on typed names, with repeated, unrelated and mixed-case examples.
   * @evidence contracts/development/testing.md#independent-expectations The authored supported list contains four specified capabilities. Case-folded material and texture segments identify the domain, while a substring in another word does not. Repeats must yield one sorted entry.
   */
  test("an imported glTF material extension is claimed as parity only where IAutoMovieMaterial can say the same thing", (): void => {
    // 1.
    assert.deepEqual([...AutoMovieEngineSupportedMaterialExtensions].sort(
        AutoMovieEngineText.compareCodeUnits,
      ), [
        "KHR_materials_clearcoat",
        "KHR_materials_ior",
        "KHR_materials_transmission",
        "KHR_texture_transform",
      ], "supported");

    // 2.
    assert.deepEqual([
        unsupportedMaterialExtensions([]),
        unsupportedMaterialExtensions([
          "KHR_texture_transform",
          "KHR_materials_ior",
          "KHR_materials_transmission",
          "KHR_materials_clearcoat",
          "KHR_draco_mesh_compression",
          "KHR_mesh_quantization",
          "KHR_lights_punctual",
          "VRMC_vrm",
          "KHR_animation_pointer",
        ]),
      ], [[], []], "parity only");

    // 3.
    assert.deepEqual(unsupportedMaterialExtensions([
        "VRMC_materials_mtoon",
        "KHR_materials_sheen",
        "KHR_materials_volume",
        "KHR_materials_ior",
        "KHR_materials_sheen",
        "EXT_texture_webp",
        "KHR_materials_pbrSpecularGlossiness",
        "KHR_texture_basisu",
        "KHR_materials_emissive_strength",
      ]), [
        "EXT_texture_webp",
        "KHR_materials_emissive_strength",
        "KHR_materials_pbrSpecularGlossiness",
        "KHR_materials_sheen",
        "KHR_materials_volume",
        "KHR_texture_basisu",
        "VRMC_materials_mtoon",
      ], "reported once, sorted");

    // 4.
    assert.deepEqual([
        "KHR_materials_sheen",
        "ADOBE_material_thin_glass",
        "KHR_texture_transform",
        "EXT_textures_webp",
        "VENDOR_Materials_future",
        "KHR_draco_mesh_compression",
        "KHR_lights_punctual",
        "KHR_immaterialism",
      ].map(AutoMovieEngineModelValidation.isAutoMovieMaterialExtension), [true, true, true, true, true, false, false, false], "segments");
  });
});

describe("AutoMovieEngineModelValidation overlay textures", (): void => {
  const PRODUCTION: string = "atrium";

  const VEINS: string = "public/textures/veins.png";

  function facts(asset: string): IAutoMovieTextureImageFacts | undefined {
    return asset === VEINS
      ? { mediaType: "image/png", width: 2048, height: 2048 }
      : undefined;
  }

  function record(path: string): IAutoMovieAssetProvenance {
    return {
      path,
      digest: `sha256:${"0".repeat(64)}`,
      original: {
        url: "https://example.com/source",
        digest: `sha256:${"0".repeat(64)}`,
      },
      license: { identifier: "CC0-1.0", url: "https://example.com/licence" },
      processing: [],
      uses: [
        {
          production: PRODUCTION,
          consumer: { kind: "material-texture", id: "arm" },
          reason: "surface overlay",
        },
      ],
    };
  }

  function skin(
    coordinateSource: "normalized" | "source-uv",
  ): IAutoMovieMaterial {
    return {
      ...createModel().materials[0]!,
      id: "skin",
      overlays: [
        {
          baseColorTexture: {
            asset: VEINS,
            texCoord: 0,
            colorSpace: "srgb",
            coordinateSource,
          },
          blend: "multiply",
          strength: 1,
        },
      ],
    };
  }

  const part: IAutoMovieModelPart = {
    id: "forearm",
    name: null,
    geometry: {
      type: "mesh",
      mesh: {
        positions: [],
        normals: null,
        uvs: [0, 0, 9, 0, 9, 4, 0, 4],
        indices: null,
        skin: null,
      },
    },
    material: "skin",
    attachedBone: null,
    transform: null,
  };

  function model(material: IAutoMovieMaterial): IAutoMovieModel {
    return {
      ...createModel(),
      id: "arm",
      parts: [part],
      materials: [material],
    };
  }

  /**
   * Exercise overlay image closure, UV-coordinate scale meaning and overlay
   * factor ranges through the owning validators.
   *
   * Scenarios:
   *
   * 1. A registered overlay image closes and an unregistered one reports its exact
   *    color slot.
   * 2. A normalized nine-by-four UV span is refused while source-uv coordinates
   *    remain exempt.
   * 3. A negative colorFactor channel is refused at its path.
   * 4. A finite nonnegative RGB factor, including zero and a value above one,
   *    remains admitted by the factor contract.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers overlay image closure, normalized versus source-coordinate scale and color factor admission.
   * @evidence contracts/development/testing.md#behavioral-verification Calls validateTextureAssets, validateTextureScale and validateModel on the same typed overlay fixture with separately exchanged image, UV intent or factor.
   * @evidence contracts/development/testing.md#independent-expectations The registered id is available and the alternate id is absent. A nine-by-four measured normalized span exceeds one; source UV makes no such claim. The factor range includes finite zero and values above one but excludes negatives.
   */
  test("exercise overlay image closure, UV-coordinate scale meaning and overlay factor ranges through the owning validators", (): void => {
    function closure(assets: IAutoMovieAssetProvenance[]): IAutoMovieConstraintValidation {
      return AutoMovieEngineModelValidation.validateTextureAssets({
        production: PRODUCTION,
        models: [model(skin("source-uv"))],
        scenes: [{ shot: "opening" }],
        assets,
        facts,
      });
    }
    assert.deepEqual(closure([record(VEINS)]).success, true, "a registered overlay image closes");
    assert.ok(hasViolation(
        closure([]),
        "type",
        "materials[0].overlays[0].baseColorTexture",
      ), "an unregistered overlay image is located at its slot");

    const measured: IAutoMovieConstraintValidation =
      AutoMovieEngineModelValidation.validateTextureScale({
        models: [model(skin("normalized"))],
      });
    assert.ok(hasViolation(
        measured,
        "type",
        "parts[0].material.overlays[0].baseColorTexture.u",
      ) &&
        measured.success === false &&
        measured.errors[0]!.expected.includes(
          "on overlays[0].baseColorTexture;",
        ), "a normalized overlay over a larger set is refused at its slot");
    assert.deepEqual(AutoMovieEngineModelValidation.validateTextureScale({
        models: [model(skin("source-uv"))],
      }).success, true, "a source-uv overlay makes no claim to measure");

    function structural(
      overlays: IAutoMovieMaterialOverlay[],
    ): IAutoMovieConstraintValidation {
      const base: IAutoMovieModel = createModel();
      return AutoMovieEngineModelValidation.validateModel({
        model: {
          ...base,
          materials: [{ ...base.materials[0]!, overlays }],
        },
      });
    }
    const validOverlay: IAutoMovieMaterialOverlay = {
      baseColorTexture: VEINS,
      blend: "multiply",
      strength: 1,
    };
    assert.ok(hasViolation(
        structural([{ ...validOverlay, colorFactor: { r: -1, g: 0, b: 0 } }]),
        "range",
        "$input.materials[0].overlays[0].colorFactor.r",
      ), "a negative overlay color factor is refused");
    assert.deepEqual(structural([{ ...validOverlay, colorFactor: { r: 0, g: 1, b: 2 } }])
        .success, true, "a finite nonnegative overlay color factor remains admitted");
  });
});

describe("AutoMovieEngineModelValidation model images", (): void => {
  const GRID: string = "grid";

  function image(patch?: Partial<IAutoMovieImage>): IAutoMovieImage {
    return {
      id: GRID,
      mimeType: "image/png",
      data: encodeTestPng({
        width: 2,
        height: 1,
        colourType: 6,
        samples: [255, 0, 0, 255, 0, 0, 255, 128],
      }),
      ...patch,
    };
  }

  function carrying(
    images: IAutoMovieImage[] | undefined,
    material?: Partial<IAutoMovieMaterial>,
  ): IAutoMovieModel {
    const model: IAutoMovieModel = createModel();
    return {
      ...model,
      ...(images === undefined ? {} : { images }),
      materials: [
        { ...model.materials[0]!, baseColorTexture: GRID, ...material },
      ],
    };
  }

  function refusedAt(images: IAutoMovieImage[], path: string): boolean {
    return (
      hasViolation(
        AutoMovieEngineModelValidation.validateModel({ model: carrying(images) }),
        "type",
        path,
      ) ||
      hasViolation(
        AutoMovieEngineModelValidation.validateModel({ model: carrying(images) }),
        "range",
        path,
      )
    );
  }

  /**
   * Model admission of carried images and their place in the texture closure: the
   * PNG header subset the viewer decodes is required, and a binding that names a
   * carried image needs no ledger record.
   *
   * Scenarios:
   *
   * 1. A model carrying one RGBA PNG bound by its base colour validates, and the
   *    texture closure with an empty ledger reports nothing for it, while a
   *    second model binding the same id without carrying it is reported
   *    unregistered.
   * 2. One carried image bound as sRGB colour and as a linear normal map is reported
   *    as contradictory under that model's image, not as a project asset.
   * 3. A repeated id, a data-URI prefix, non-PNG bytes, a 16-bit depth, a palette,
   *    interlacing, a zero edge and an edge one past 8192 are each refused at the
   *    image's path, while greyscale, greyscale-alpha and RGB images and an
   *    8192-pixel edge are admitted.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers carried PNG admission, ledger closure, decoder bounds and conflicting reading spaces.
   * @evidence contracts/development/testing.md#behavioral-verification Calls validateModel and validateTextureAssets on models with authored carried image bytes, bound slots and missing or conflicting declarations.
   * @evidence contracts/development/testing.md#independent-expectations The carried id supplies its binding without the external ledger. One image cannot serve incompatible color and normal decoding. Header literals fix known valid color types, bit depth and the inclusive 8192 edge boundary.
   */
  test("model admission of carried images and their place in the texture closure: the PNG header subset the viewer decodes is required, and a binding that names a carried image needs no ledger record", (): void => {
    /** Greyscale, RGB and greyscale-alpha: the PNG colour types besides RGBA. */
    const ADMITTED_COLOUR_TYPES: ReadonlyArray<0 | 2 | 4> = [0, 2, 4];
    function facts(): IAutoMovieTextureImageFacts | undefined {
      return undefined;
    }
    function closure(models: IAutoMovieModel[]): IAutoMovieConstraintValidation {
      return AutoMovieEngineModelValidation.validateTextureAssets({
        production: "studio",
        models,
        scenes: [],
        assets: [],
        facts,
      });
    }
    const plain: IAutoMovieModel = { ...carrying(undefined), id: "plain" };
    const contradictory: IAutoMovieConstraintValidation = closure([
      carrying([image()], { normalTexture: GRID }),
    ]);
    assert.deepEqual(namedFacts([
        [
          "admitted",
          (): boolean =>
            AutoMovieEngineModelValidation.validateModel({
              model: carrying([image()]),
            }).success,
        ],
        ["noLedger", (): boolean => closure([carrying([image()])]).success],
        [
          "uncarriedReported",
          (): boolean =>
            hasViolation(
              closure([carrying([image()]), plain]),
              "type",
              "$input.models[1].materials[0].baseColorTexture",
            ) &&
            !hasViolation(
              closure([carrying([image()]), plain]),
              "type",
              "$input.models[0].materials[0].baseColorTexture",
            ),
        ],
        [
          "contradiction",
          (): boolean =>
            contradictory.success === false &&
            contradictory.errors.some(
              (violation: IAutoMovieConstraintViolation): boolean =>
                violation.path.endsWith(".normalTexture") &&
                violation.expected.startsWith('image "grid" of model "model-1"'),
            ),
        ],
      ]), {
        admitted: true,
        noLedger: true,
        uncarriedReported: true,
        contradiction: true,
      }, "a carried image resolves without the ledger and keeps one decoding");

    function header(
      patch: NonNullable<Parameters<typeof encodeTestPng>[0]["header"]>,
    ): IAutoMovieImage {
      return image({
        data: encodeTestPng({
          width: 1,
          height: 1,
          colourType: 0,
          samples: [9],
          header: patch,
        }),
      });
    }
    function edge(width: number): IAutoMovieImage {
      return image({
        data: encodeTestPng({
          width,
          height: 1,
          colourType: 0,
          samples: new Array<number>(width).fill(7),
        }),
      });
    }
    function admitted(images: IAutoMovieImage[]): boolean {
      return AutoMovieEngineModelValidation.validateModel({
        model: carrying(images),
      })
        .success;
    }
    assert.deepEqual(namedFacts([
        [
          "repeatedId",
          (): boolean =>
            refusedAt([image(), image()], "$input.images[1].id") &&
            !refusedAt([image(), image()], "$input.images[0].id"),
        ],

        [
          "dataUri",
          (): boolean =>
            refusedAt(
              [image({ data: `data:image/png;base64,${image().data}` })],
              "$input.images[0].data",
            ),
        ],
        [
          "notPng",
          (): boolean =>
            refusedAt(
              [image({ data: Buffer.from("GIF89a....").toString("base64") })],
              "$input.images[0].data",
            ),
        ],
        [
          "sixteenBit",
          (): boolean =>
            refusedAt([header({ depth: 16 })], "$input.images[0].data"),
        ],
        [
          "palette",
          (): boolean =>
            refusedAt([header({ colourType: 3 })], "$input.images[0].data"),
        ],
        [
          "interlaced",
          (): boolean =>
            refusedAt([header({ interlace: 1 })], "$input.images[0].data"),
        ],
        [
          "zeroEdge",
          (): boolean => refusedAt([edge(0)], "$input.images[0].data"),
        ],
        [
          "overEdge",
          (): boolean => refusedAt([edge(8193)], "$input.images[0].data"),
        ],
        ["atEdge", (): boolean => admitted([edge(8192)])],
        [
          "colourTypes",
          (): boolean =>
            ADMITTED_COLOUR_TYPES.every((colourType: 0 | 2 | 4): boolean =>
              admitted([
                image({
                  data: encodeTestPng({
                    width: 1,
                    height: 1,
                    colourType,
                    samples: [1, 2, 3].slice(0, { 0: 1, 2: 3, 4: 2 }[colourType]),
                  }),
                }),
              ]),
            ),
        ],
      ]), {
        repeatedId: true,
        dataUri: true,
        notPng: true,
        sixteenBit: true,
        palette: true,
        interlaced: true,
        zeroEdge: true,
        overEdge: true,
        atEdge: true,
        colourTypes: true,
      }, "only the decoded PNG subset is admitted");
  });
});

describe("AutoMovieEngineModelValidation.validateProfileCapabilities", (): void => {
  function profile(): IAutoMovieProfile {
    return {
      id: "carriage",
      name: "Carriage",
      drivers: [],
      limits: [],
      traits: [
        {
          kind: "destructible",
          durability: 10,
          impactBody: {
            mass: 80,
            restitution: 0.1,
            hardness: 1,
            penetrability: 1,
          },
        },
      ],
    };
  }

  function violations(
    value: IAutoMovieConstraintValidation,
  ): IAutoMovieConstraintViolation[] {
    return value.success ? [] : [...value.errors];
  }

  function failsAt(
    profiles: readonly IAutoMovieProfile[],
    fragment: string,
  ): boolean {
    return violations(
      AutoMovieEngineModelValidation.validateProfileCapabilities({ profiles }),
    ).some((violation: IAutoMovieConstraintViolation): boolean =>
      violation.path.includes(fragment),
    );
  }

  /**
   * Typed capability data is one engine contract for direct and production
   * consumers.
   *
   * Scenarios:
   *
   * 1. A complete destructible profile passes both the focused validator and
   *    validateModel.
   * 2. Profile names are non-blank, identities are unique, and trait kinds are
   *    unique.
   * 3. Each destructible scalar is independently rejected at its exact path.
   * 4. Impact hardness and penetrability above one are rejected. Profile admission
   *    uses (0,1], a stricter lower bound than resolveImpact's [0,1] physical
   *    coefficient domain.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers profile admission from the direct and model gates, identity and trait uniqueness, and the destructible scalar ranges.
   * @evidence contracts/development/testing.md#behavioral-verification Calls validateProfileCapabilities and validateModel on the authored profile and mutates the specific names, kinds or numeric parameters being checked.
   * @evidence contracts/development/testing.md#independent-expectations The fixture sets known destructible limits with valid values. Blank or repeated identities violate uniqueness independently. Hardness and penetrability above one exceed the profile domain irrespective of other impact fields.
   */
  test("typed capability data is one engine contract for direct and production consumers", (): void => {
    const valid: IAutoMovieProfile = profile();
    assert.deepEqual(namedFacts([
        [
          "validateProfileCapabilitiesProfilesValid",
          (): boolean =>
            AutoMovieEngineModelValidation.validateProfileCapabilities({
              profiles: [valid],
            }).success,
        ],
        [
          "validateModelModelCreateModel",
          (): boolean =>
            AutoMovieEngineModelValidation.validateModel({
              model: { ...createModel(), profiles: [valid] },
            }).success,
        ],
      ]), {
        validateProfileCapabilitiesProfilesValid: true,
        validateModelModelCreateModel: true,
      }, "complete capability profile passes focused and model validation");

    assert.deepEqual(namedFacts([
        [
          "failsAtProfileId",
          (): boolean => failsAt([{ ...profile(), name: "" }], ".name"),
        ],
        [
          "failsAtProfileProfile",
          (): boolean => failsAt([profile(), profile()], "profiles[1].id"),
        ],
      ]), { failsAtProfileId: true, failsAtProfileProfile: true }, "profile name is non-blank and identity unique");
    assert.ok(failsAt(
        [
          {
            ...profile(),
            traits: [profile().traits![0]!, profile().traits![0]!],
          },
        ],
        "traits[1].kind",
      ), "trait kinds are unique");
    assert.ok([
        "durability",
        "impactBody.mass",
        "impactBody.restitution",
        "impactBody.hardness",
        "impactBody.penetrability",
      ].every((fragment: string, index: number): boolean => {
        const invalid: IAutoMovieProfile = structuredClone(profile());
        const trait: NonNullable<IAutoMovieProfile["traits"]>[number] =
          invalid.traits![0]!;
        if (index === 0) trait.durability = 0;
        else if (index === 1) trait.impactBody.mass = 0;
        else if (index === 2) trait.impactBody.restitution = 2;
        else if (index === 3) trait.impactBody.hardness = 0;
        else trait.impactBody.penetrability = 0;
        return failsAt([invalid], fragment);
      }), "destructible durability and every impact scalar are bounded");
    assert.ok(["impactBody.hardness", "impactBody.penetrability"].every(
        (fragment: string, index: number): boolean => {
          const invalid: IAutoMovieProfile = structuredClone(profile());
          const trait: NonNullable<IAutoMovieProfile["traits"]>[number] =
            invalid.traits![0]!;
          if (index === 0) trait.impactBody.hardness = 1.5;
          else trait.impactBody.penetrability = 1.5;
          return failsAt([invalid], fragment);
        },
      ), "impact hardness and penetrability stay within one");
  });
});

describe("AutoMovieEngineModelValidation.validateTextureAssets", (): void => {
  const PRODUCTION: string = "atrium";

  const FACTS: Record<string, IAutoMovieTextureImageFacts> = {
    "public/textures/tile-base.png": {
      mediaType: "image/png",
      width: 1024,
      height: 1024,
    },
    "public/textures/tile-normal.png": {
      mediaType: "image/png",
      width: 1024,
      height: 1024,
    },
    "public/textures/studio.hdr": {
      mediaType: "image/vnd.radiance",
      width: 2048,
      height: 1024,
    },
  };

  function facts(asset: string): IAutoMovieTextureImageFacts | undefined {
    return FACTS[asset];
  }

  function use(
    kind: "material-texture" | "scene-environment" | "audio-cue",
    id: string,
    production: string = PRODUCTION,
  ): IAutoMovieAssetUse {
    return {
      production,
      consumer: { kind, id },
      reason: "built environment finish",
    };
  }

  function record(
    path: string,
    uses: IAutoMovieAssetUse[],
  ): IAutoMovieAssetProvenance {
    return {
      path,
      digest: `sha256:${"0".repeat(64)}`,
      original: {
        url: "https://example.com/source",
        digest: `sha256:${"0".repeat(64)}`,
      },
      license: { identifier: "CC0-1.0", url: "https://example.com/licence" },
      processing: [],
      uses,
    };
  }

  function material(patch: Partial<IAutoMovieMaterial>): IAutoMovieMaterial {
    return {
      ...createModel().materials[0]!,
      ...patch,
    };
  }

  function model(id: string, materials: IAutoMovieMaterial[]): IAutoMovieModel {
    return { ...createModel(), id, materials };
  }

  const TILED_FLOOR: IAutoMovieModel = model("floor", [
    material({
      id: "tile",
      baseColorTexture: {
        asset: "public/textures/tile-base.png",
        texCoord: 0,
        colorSpace: "srgb",
      },
      normalTexture: {
        asset: "public/textures/tile-normal.png",
        texCoord: 0,
        colorSpace: "linear",
      },
    }),
  ]);

  const ENVIRONMENT: IAutoMovieSceneEnvironment = {
    image: "public/textures/studio.hdr",
    background: null,
    intensity: 1,
    rotationDeg: 0,
    exposure: 1,
    toneMapping: "acesFilmic",
    shadows: { enabled: true, type: "pcf" },
  };

  const CLEAN_ASSETS: IAutoMovieAssetProvenance[] = [
    record("public/textures/tile-base.png", [use("material-texture", "floor")]),
    record("public/textures/tile-normal.png", [use("material-texture", "floor")]),
    record("public/textures/studio.hdr", [use("scene-environment", "opening")]),
  ];

  function closure(
    props: ITextureAssetClosureOverrides,
  ): ReturnType<typeof AutoMovieEngineModelValidation.validateTextureAssets> {
    return AutoMovieEngineModelValidation.validateTextureAssets({
      production: PRODUCTION,
      models: props.models ?? [TILED_FLOOR],
      scenes: props.scenes ?? [{ shot: "opening", environment: ENVIRONMENT }],
      assets: props.assets ?? CLEAN_ASSETS,
      facts: props.facts ?? facts,
    });
  }

  /**
   * A compiled production may sample only images its asset ledger authorizes.
   *
   * Scenarios:
   *
   * 1. A tiled floor binding two registered images and a shot lighting itself from a
   *    registered HDR closes cleanly, and a production that binds no image at all
   *    stays clean whether its scene declares no environment, a null one, or one
   *    with no image.
   * 2. Each failure mode is located at the authored path: an unregistered image, a
   *    registered one with no typed use, a use whose production or consumer id
   *    does not match, and a ledger entry for a consumer that no longer binds
   *    it.
   * 3. Supplied image facts decide media and size: unavailable facts, HDR base
   *    color, a zero, fractional or over-budget edge are all refused, while the
   *    exact portable limit and a PNG environment are accepted.
   * 4. One image bound as both a colour and a measurement is refused at every
   *    contradicting slot, including through legacy bare-id bindings whose intent
   *    comes from the slot itself.
   * 5. A scene environment joins that rule with intent from its supplied media
   *    facts: a PNG sky and a linear material map over the same asset are refused
   *    at both consumers, the same sky beside a base-color binding of that asset
   *    is clean, and a Radiance sky beside a separate normal-map asset is
   *    accepted.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers production texture authorization, path-located ledger and media findings, reading-space conflicts and the no-image case.
   * @evidence contracts/development/testing.md#behavioral-verification Calls validateTextureAssets with authored models, scenes, declared uses and explicit image facts, then varies the missing, conflicting or compatible consumer.
   * @evidence contracts/development/testing.md#independent-expectations The ledger ids and typed uses independently establish which consumer is authorized. The portable edge limit is an exact boundary. PNG sky and color slots agree in sRGB, while using that same asset for a linear map contradicts the reading intent.
   */
  test("A compiled production may sample only images its asset ledger authorizes", (): void => {
    assert.deepEqual(closure({}).success, true, "an authorized floor and environment close cleanly");
    assert.deepEqual(namedFacts([
        [
          "noEnvironmentKey",
          (): boolean =>
            closure({
              models: [model("bare", [material({})])],
              scenes: [{ shot: "opening" }],
              assets: [],
            }).success,
        ],
        [
          "nullEnvironment",
          (): boolean =>
            closure({
              models: [],
              scenes: [{ shot: "opening", environment: null }],
              assets: [],
            }).success,
        ],
        [
          "imagelessEnvironment",
          (): boolean =>
            closure({
              models: [],
              scenes: [
                {
                  shot: "opening",
                  environment: {
                    ...ENVIRONMENT,
                    image: null,
                    background: { r: 0, g: 0, b: 0, a: null, hex: null },
                  },
                },
              ],
              assets: [],
            }).success,
        ],
        [
          "otherProductionLedgerIgnored",
          (): boolean =>
            closure({
              models: [],
              scenes: [{ shot: "opening" }],
              assets: [
                record("public/textures/tile-base.png", [
                  use("material-texture", "floor", "other-production"),
                ]),
              ],
            }).success,
        ],
        [
          "nonTextureConsumerIgnored",
          (): boolean =>
            closure({
              models: [],
              scenes: [{ shot: "opening" }],
              assets: [
                record("public/audio/stem.wav", [use("audio-cue", "theme")]),
              ],
            }).success,
        ],
      ]), {
        noEnvironmentKey: true,
        nullEnvironment: true,
        imagelessEnvironment: true,
        otherProductionLedgerIgnored: true,
        nonTextureConsumerIgnored: true,
      }, "a production binding no image needs no texture ledger");

    assert.deepEqual(namedFacts([
        [
          "unregisteredTexture",
          (): boolean =>
            hasViolation(
              closure({ assets: CLEAN_ASSETS.slice(1) }),
              "type",
              "$input.models[0].materials[0].baseColorTexture",
            ),
        ],
        [
          "unregisteredEnvironment",
          (): boolean =>
            hasViolation(
              closure({ assets: CLEAN_ASSETS.slice(0, 2) }),
              "type",
              "$input.scenes[0].environment.image",
            ),
        ],
        [
          "noTypedUse",
          (): boolean =>
            hasViolation(
              closure({
                assets: [
                  record("public/textures/tile-base.png", []),
                  ...CLEAN_ASSETS.slice(1),
                ],
              }),
              "type",
              "$input.models[0].materials[0].baseColorTexture",
            ),
        ],
        [
          "wrongConsumerId",
          (): boolean =>
            hasViolation(
              closure({
                assets: [
                  record("public/textures/tile-base.png", [
                    use("material-texture", "ceiling"),
                  ]),
                  ...CLEAN_ASSETS.slice(1),
                ],
              }),
              "type",
              "$input.models[0].materials[0].baseColorTexture",
            ),
        ],
        [
          "wrongConsumerKind",
          (): boolean =>
            hasViolation(
              closure({
                assets: [
                  ...CLEAN_ASSETS.slice(0, 2),
                  record("public/textures/studio.hdr", [
                    use("material-texture", "opening"),
                  ]),
                ],
              }),
              "type",
              "$input.scenes[0].environment.image",
            ),
        ],
        [
          "wrongProduction",
          (): boolean =>
            hasViolation(
              closure({
                assets: [
                  record("public/textures/tile-base.png", [
                    use("material-texture", "floor", "other-production"),
                  ]),
                  ...CLEAN_ASSETS.slice(1),
                ],
              }),
              "type",
              "$input.models[0].materials[0].baseColorTexture",
            ),
        ],
        [
          "staleMaterialUse",
          (): boolean =>
            hasViolation(
              closure({
                models: [model("floor", [material({})])],
                scenes: [{ shot: "opening" }],
                assets: [CLEAN_ASSETS[0]!],
              }),
              "type",
              "$input.assets[0].uses[0]",
            ),
        ],
        [
          "staleEnvironmentUse",
          (): boolean =>
            hasViolation(
              closure({
                models: [],
                scenes: [{ shot: "opening" }],
                assets: [CLEAN_ASSETS[2]!],
              }),
              "type",
              "$input.assets[0].uses[0]",
            ),
        ],
      ]), {
        unregisteredTexture: true,
        unregisteredEnvironment: true,
        noTypedUse: true,
        wrongConsumerId: true,
        wrongConsumerKind: true,
        wrongProduction: true,
        staleMaterialUse: true,
        staleEnvironmentUse: true,
      }, "every closure failure is located at its authored path");

    {
        assert.deepEqual(namedFacts([
            [
              "unreadable",
              (): boolean =>
                hasViolation(
                  closure({ facts: (): undefined => undefined }),
                  "type",
                  "$input.models[0].materials[0].baseColorTexture",
                ),
            ],
            [
              "hdrAsBaseColor",
              (): boolean =>
                hasViolation(
                  closure({
                    facts: (
                      asset: string,
                    ): IAutoMovieTextureImageFacts | undefined =>
                      asset === "public/textures/tile-base.png"
                        ? { mediaType: "image/vnd.radiance", width: 8, height: 8 }
                        : facts(asset),
                  }),
                  "type",
                  "$input.models[0].materials[0].baseColorTexture",
                ),
            ],
            [
              "pngEnvironmentAccepted",
              (): boolean =>
                closure({
                  facts: (asset: string): IAutoMovieTextureImageFacts | undefined =>
                    asset === "public/textures/studio.hdr"
                      ? { mediaType: "image/png", width: 64, height: 32 }
                      : facts(asset),
                }).success,
            ],
            [
              "zeroEdge",
              (): boolean =>
                hasViolation(
                  closure({
                    facts: (
                      asset: string,
                    ): IAutoMovieTextureImageFacts | undefined =>
                      asset === "public/textures/tile-base.png"
                        ? { mediaType: "image/png", width: 0, height: 16 }
                        : facts(asset),
                  }),
                  "range",
                  ".baseColorTexture.width",
                ),
            ],
            [
              "overBudget",
              (): boolean =>
                hasViolation(
                  closure({
                    facts: (
                      asset: string,
                    ): IAutoMovieTextureImageFacts | undefined =>
                      asset === "public/textures/tile-base.png"
                        ? { mediaType: "image/png", width: 8193, height: 16 }
                        : facts(asset),
                  }),
                  "range",
                  ".baseColorTexture.width",
                ),
            ],
            [
              "exactBudgetAccepted",
              (): boolean =>
                closure({
                  facts: (asset: string): IAutoMovieTextureImageFacts | undefined =>
                    asset === "public/textures/tile-base.png"
                      ? { mediaType: "image/png", width: 8192, height: 8192 }
                      : facts(asset),
                }).success,
            ],
          ]), {
            unreadable: true,
            hdrAsBaseColor: true,
            pngEnvironmentAccepted: true,
            zeroEdge: true,
            overBudget: true,
            exactBudgetAccepted: true,
          }, "supplied media and dimensions govern closure admission");
    }
    const contradiction: ReturnType<typeof closure> = closure({
      models: [
        model("floor", [
          material({
            baseColorTexture: {
              asset: "public/textures/tile-base.png",
              texCoord: 0,
              colorSpace: "srgb",
            },
            normalTexture: {
              asset: "public/textures/tile-base.png",
              texCoord: 0,
              colorSpace: "linear",
            },
          }),
        ]),
      ],
      scenes: [{ shot: "opening" }],
      assets: [CLEAN_ASSETS[0]!],
    });
    assert.deepEqual([
        hasViolation(contradiction, "type", ".baseColorTexture"),
        hasViolation(contradiction, "type", ".normalTexture"),
        violationCount(contradiction),
      ], [true, true, 2], "one image cannot be both a colour and a measurement");

    const legacyContradiction: ReturnType<typeof closure> = closure({
      models: [
        model("floor", [
          material({
            baseColorTexture: "public/textures/tile-base.png",
            emissiveTexture: "public/textures/tile-base.png",
            occlusionTexture: "public/textures/tile-base.png",
          }),
        ]),
      ],
      scenes: [{ shot: "opening" }],
      assets: [CLEAN_ASSETS[0]!],
    });
    assert.deepEqual(violationCount(legacyContradiction), 3, "a legacy bare-id binding takes its intent from the slot it fills");

    assert.deepEqual(closure({
        models: [
          model("floor", [
            material({
              metallicRoughnessTexture: "public/textures/tile-normal.png",
              occlusionTexture: "public/textures/tile-normal.png",
            }),
          ]),
        ],
        scenes: [{ shot: "opening" }],
        assets: [CLEAN_ASSETS[1]!],
      }).success, true, "one image serving two agreeing slots of one model stays clean");

    // The supplied PNG media role gives the environment sRGB intent; this unit does not inspect image bit depth or decode bytes.
    function litByLdr(
      patch: Partial<IAutoMovieMaterial>,
    ): ReturnType<typeof closure> {
      return closure({
        models: [model("floor", [material(patch)])],
        scenes: [
          {
            shot: "opening",
            environment: {
              ...ENVIRONMENT,
              image: "public/textures/tile-base.png",
            },
          },
        ],
        assets: [
          record("public/textures/tile-base.png", [
            use("material-texture", "floor"),
            use("scene-environment", "opening"),
          ]),
        ],
      });
    }
    const skyAsMeasurement: ReturnType<typeof closure> = litByLdr({
      normalTexture: {
        asset: "public/textures/tile-base.png",
        texCoord: 0,
        colorSpace: "linear",
      },
    });
    assert.deepEqual([
        hasViolation(
          skyAsMeasurement,
          "type",
          "$input.scenes[0].environment.image",
        ),
        hasViolation(skyAsMeasurement, "type", ".normalTexture"),
        violationCount(skyAsMeasurement),
      ], [true, true, 2], "a PNG sky and a linear map over the same asset are both refused");
    assert.deepEqual(litByLdr({
        baseColorTexture: {
          asset: "public/textures/tile-base.png",
          texCoord: 0,
          colorSpace: "srgb",
        },
      }).success, true, "the same sky beside a base-color binding of that asset agrees");
    assert.deepEqual(closure({
        models: [
          model("floor", [
            material({ normalTexture: "public/textures/tile-normal.png" }),
          ]),
        ],
        assets: [CLEAN_ASSETS[1]!, CLEAN_ASSETS[2]!],
      }).success, true, "a Radiance sky and a separate normal-map asset remain accepted");
  });
});

describe("AutoMovieEngineModelValidation.validateTextureScale", (): void => {
  /** A structured base-colour binding with only the fields a case cares about. */
  function texture(
    extra: Partial<IAutoMovieTextureReference> = {},
  ): IAutoMovieTextureReference {
    return {
      asset: "public/textures/oak.png",
      texCoord: 0,
      colorSpace: "srgb",
      ...extra,
    };
  }

  /** Turns of the image per coordinate unit, same on both axes unless split. */
  function uv(
    x: number,
    y: number = x,
  ): NonNullable<IAutoMovieTextureReference["transform"]> {
    return {
      offset: { x: 0, y: 0 },
      scale: { x, y },
      rotationDeg: 0,
    };
  }

  function material(
    id: string,
    base: IAutoMovieMaterial["baseColorTexture"],
    extra: Partial<IAutoMovieMaterial> = {},
  ): IAutoMovieMaterial {
    return {
      id,
      name: null,
      baseColor: { r: 1, g: 1, b: 1, a: null, hex: null },
      metallic: 0,
      roughness: 1,
      emissive: null,
      opacity: 1,
      baseColorTexture: base,
      ...extra,
    };
  }

  /** One mesh part whose UV rectangle spans exactly `spanU` by `spanV`. */
  function meshPart(
    id: string,
    materialId: string | null,
    uvs: number[] | null,
  ): IAutoMovieModelPart {
    return {
      id,
      name: null,
      geometry: {
        type: "mesh",
        mesh: { positions: [], normals: null, uvs, indices: null, skin: null },
      },
      material: materialId,
      attachedBone: null,
      transform: null,
    };
  }

  function rect(spanU: number, spanV: number): number[] {
    return [0, 0, spanU, 0, spanU, spanV, 0, spanV];
  }

  function model(
    parts: IAutoMovieModelPart[],
    materials: IAutoMovieMaterial[],
  ): IAutoMovieModel {
    return {
      id: "residence",
      name: null,
      origin: "generated",
      parts,
      skeleton: null,
      body: null,
      materials,
      asset: null,
    };
  }

  function run(
    parts: IAutoMovieModelPart[],
    materials: IAutoMovieMaterial[],
  ): IAutoMovieConstraintValidation {
    return AutoMovieEngineModelValidation.validateTextureScale({
      models: [model(parts, materials)],
    });
  }

  /**
   * A surface and the material bound to it are measured against each other.
   *
   * `transform.scale` states turns per coordinate unit, while `coordinateSource`
   * and the bound surface define that unit's physical meaning.
   *
   * Scenarios:
   *
   * 1. A `"normalized"` binding on a set that spans more than once is refused on
   *    each offending axis; a span of exactly one, and a span under one, are
   *    not.
   * 2. A `"surface-metres"` binding whose implied tile is larger than the surface's
   *    own span warns without failing: the bed-post case from the `#1902`
   *    production, where a 1 m image was bound to a 0.1 m post. A tile exactly
   *    equal to the span passes, and a smaller one passes.
   * 3. Everything that makes no measurable claim is left silent: a legacy bare-id
   *    binding, an omitted `coordinateSource`, a `"source-uv"` set, a clamped
   *    axis, a missing or unusable transform scale, a primitive part, a mesh with
   *    no or degenerate texture coordinates, an unbound part, and a part naming a
   *    material the model does not define.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers normalized UV span, measured tile size, axis sign and texture bindings with no measurable claim.
   * @evidence contracts/development/testing.md#behavioral-verification Calls validateTextureScale on typed material and mesh variations with measured normalized or surface-metre coordinates and multiple texture bindings.
   * @evidence contracts/development/testing.md#independent-expectations A normalized span of exactly one is the boundary. A one-metre tile is larger than a 0.1-metre post, while equal or smaller tiles fit. Tile magnitude ignores axis sign, and unmeasurable geometry supplies no size oracle.
   */
  test("A surface and the material bound to it are measured against each other", (): void => {
    //----
    // Normalized coordinates must match the declared domain.
    //----
    const metreUvs: IAutoMovieConstraintValidation = run(
      [meshPart("floor", "oak", rect(9, 4))],
      [material("oak", texture({ coordinateSource: "normalized" }))],
    );
    assert.ok(hasViolation(metreUvs, "type", "parts[0].material.baseColorTexture.u"), "a normalized declaration over a nine-metre set is refused on u");
    assert.ok(hasViolation(metreUvs, "type", "parts[0].material.baseColorTexture.v"), "the same set is refused on its v axis too");
    assert.deepEqual(violationCount(metreUvs), 2, "each offending axis is reported exactly once");

    assert.ok(validationHasWarningCount(
        "normalized exact span",
        run(
          [meshPart("panel", "oak", rect(1, 1))],
          [material("oak", texture({ coordinateSource: "normalized" }))],
        ),
        0,
      ), "a set spanning exactly one is the boundary and passes");
    assert.ok(validationHasWarningCount(
        "normalized partial span",
        run(
          [meshPart("island", "oak", rect(0.5, 0.25))],
          [material("oak", texture({ coordinateSource: "normalized" }))],
        ),
        0,
      ), "a normalized set occupying part of its range is left alone");

    //----
    // Metre coordinates expose whether the tile fits its bound surface.
    //----
    const bedPost: IAutoMovieConstraintValidation = run(
      [meshPart("bed-post", "oak", rect(0.1, 0.1))],
      [
        material(
          "oak",
          texture({ coordinateSource: "surface-metres", transform: uv(1) }),
        ),
      ],
    );
    assert.ok(validationHasWarning(
        "bed post u",
        bedPost,
        "range",
        "parts[0].material.baseColorTexture.u",
      ), "a one-metre tile on a ten-centimetre post warns on u");
    assert.ok(validationHasWarningCount("bed post total", bedPost, 2), "and on v, without failing the validation");

    assert.ok(validationHasWarningCount(
        "exact-fit boundary",
        run(
          [meshPart("panel", "oak", rect(4, 4))],
          [
            material(
              "oak",
              texture({
                coordinateSource: "surface-metres",
                transform: uv(0.25),
              }),
            ),
          ],
        ),
        0,
      ), "a tile exactly the size of the surface is the boundary and warns about nothing");
    assert.ok(validationHasWarningCount(
        "many turns",
        run(
          [meshPart("floor", "oak", rect(9, 4))],
          [
            material(
              "oak",
              texture({ coordinateSource: "surface-metres", transform: uv(2) }),
            ),
          ],
        ),
        0,
      ), "a tile that fits many times over reports nothing at all");
    assert.ok(validationHasWarning(
        "negative scale",
        run(
          [meshPart("post", "oak", rect(0.1, 0.1))],
          [
            material(
              "oak",
              texture({ coordinateSource: "surface-metres", transform: uv(-1) }),
            ),
          ],
        ),
        "range",
        "parts[0].material.baseColorTexture.u",
      ), "a mirrored axis is measured by the tile it implies, not its sign");
    assert.ok(validationHasWarningCount(
        "split axes",
        run(
          [meshPart("plank", "oak", rect(0.5, 4))],
          [
            material(
              "oak",
              texture({
                coordinateSource: "surface-metres",
                transform: uv(1, 0.25),
              }),
            ),
          ],
        ),
        1,
      ), "only the axis that does not fit is named");
    assert.ok(validationHasWarningCount(
        "all slots",
        run(
          [meshPart("post", "oak", rect(0.1, 0.1))],
          [
            material(
              "oak",
              texture({ coordinateSource: "surface-metres", transform: uv(1) }),
              {
                metallicRoughnessTexture: texture({
                  coordinateSource: "surface-metres",
                  transform: uv(1),
                }),
                normalTexture: texture({
                  coordinateSource: "surface-metres",
                  transform: uv(1),
                }),
                occlusionTexture: texture({
                  coordinateSource: "surface-metres",
                  transform: uv(1),
                }),
                emissiveTexture: texture({
                  coordinateSource: "surface-metres",
                  transform: uv(1),
                }),
              },
            ),
          ],
        ),
        10,
      ), "every image slot the material binds is measured");

    //----
    // Bindings without a measurable claim produce no scale advice.
    //----
    function post(
      base: IAutoMovieMaterial["baseColorTexture"],
    ): IAutoMovieConstraintValidation {
      return run(
        [meshPart("post", "oak", rect(0.1, 0.1))],
        [material("oak", base)],
      );
    }
    const silent: readonly string[] = [
      "a legacy bare-id binding claims no coordinate unit",
      "an omitted coordinateSource makes no claim to check",
      "a source-uv set has no general physical-scale formula",
      "a clamped axis has already declared a deliberate fit",
      "a binding with no transform states no scale",
      "an infinite scale is not a tile size",
      "a zero scale implies no finite tile",
      "a material with no image slots binds nothing",
    ];
    assert.deepEqual([
        post("public/textures/oak.png"),
        post(texture({ transform: uv(1) })),
        post(texture({ coordinateSource: "source-uv", transform: uv(1) })),
        post(
          texture({
            coordinateSource: "surface-metres",
            transform: uv(1),
            sampler: {
              wrapS: "clamp",
              wrapT: "clamp",
              minFilter: "linear",
              magFilter: "linear",
            },
          }),
        ),
        post(texture({ coordinateSource: "surface-metres" })),
        post(
          texture({
            coordinateSource: "surface-metres",
            transform: uv(Number.POSITIVE_INFINITY),
          }),
        ),
        post(texture({ coordinateSource: "surface-metres", transform: uv(0) })),
        post(null),
      ].map(
        (validation: IAutoMovieConstraintValidation, index: number): [string, boolean] => [
          silent[index]!,
          validationHasWarningCount(silent[index]!, validation, 0),
        ],
      ), silent.map((title: string): [string, boolean] => [title, true]), "nothing measurable was claimed, so nothing is reported");

    //----
    // Unmeasurable surfaces remain the responsibility of their admission owners.
    //----
    const bound: IAutoMovieMaterial = material(
      "oak",
      texture({ coordinateSource: "normalized", transform: uv(1) }),
    );
    const primitive: IAutoMovieModelPart = {
      ...meshPart("torso", "oak", null),
      geometry: {
        type: "primitive",
        shape: { type: "box", width: 9, height: 9, depth: 9 },
      },
    };
    const unmeasurable: readonly string[] = [
      "a primitive's coordinates are produced downstream, not carried",
      "an imported mesh may carry no texture coordinates at all",
      "an empty coordinate array is nothing to measure",
      "a zero u span supplies no measurable tile domain",
      "a zero v span is likewise unmeasurable",
      "a part bound to no material has no pair to measure",
      "a part naming an undefined material is model validation's finding",
      "no models is a clean pass rather than an empty claim",
    ];
    assert.deepEqual([
        run([primitive], [bound]),
        run([meshPart("imported", "oak", null)], [bound]),
        run([meshPart("empty", "oak", [])], [bound]),
        run([meshPart("seam", "oak", rect(0, 9))], [bound]),
        run([meshPart("edge", "oak", rect(9, 0))], [bound]),
        run([meshPart("unbound", null, rect(9, 9))], [bound]),
        run([meshPart("missing", "walnut", rect(9, 9))], [bound]),
        AutoMovieEngineModelValidation.validateTextureScale({ models: [] }),
      ].map(
        (validation: IAutoMovieConstraintValidation, index: number): [string, boolean] => [
          unmeasurable[index]!,
          validationHasWarningCount(unmeasurable[index]!, validation, 0),
        ],
      ), unmeasurable.map((title: string): [string, boolean] => [title, true]), "an unmeasurable surface is silence, not a guess");
  });
});

describe("AutoMovieEngineModelValidation.validateModel", (): void => {
  /**
   * `validateModel` admits the base model and locates the faults introduced by
   * the fixture mutations.
   *
   * Fixture: the standard one-part generated model (a 0.4 x 0.6 x 0.2 box in
   * material mat-1, on the standard skeleton), one rule broken at a time; a
   * one-triangle mesh for the mesh rules.
   *
   * Scenarios:
   *
   * 1. Admitted: the model; without a skeleton; a body of mass 2.5 with a centre of
   *    mass; a body at friction 0 and restitution 1; the triangle mesh with and
   *    without normals, UVs and indices; a two-joint skin; the bicubic plane
   *    recipe; a stack-top and a handle.
   * 2. Identity and graph: repeated material, part and bone ids; no parts; a bone
   *    whose parent `neck` is absent; a part's unknown material and bone.
   * 3. Geometry: a box of width 0 and a sphere radius 0; mesh normals of the wrong
   *    length and index -1; a repeated skin joint; a two-scalar colour buffer; a
   *    bicubic patch of 15 controls (an admission warning, not a failure); a
   *    dual-quaternion skin on a part scaled (1, 2, 1).
   * 4. Transforms, joints and gaze: a part rotation with w = 2 and scale y = 0; a
   *    bone rest with the same; an inverted twist range; parallel flexion and
   *    abduction axes; a bone gaze on a rig without eyes.
   * 5. Body and capabilities: mass 0, friction 2, restitution -0.1, kinetic friction
   *    0.7 above friction 0.5, kinetic friction without friction; a profile with
   *    a blank name.
   * 6. Affordances and images: a repeated affordance id; a stack-top without an
   *    extent; a handle binding a part; an empty image; a repeated image id.
   *
   * The material rules are `test_engine_validation_validate_model_material`.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers model admission, identity and graph, representative geometry and transforms, body fields, affordances and carried images.
   * @evidence contracts/development/testing.md#behavioral-verification Calls validateModel on a conventional one-part base and individually mutated models. It compares each listed result's status and finding path.
   * @evidence contracts/development/testing.md#independent-expectations Literal id, parent and part catalogs establish membership and duplicates. The primitive and buffer dimensions fix their own valid ranges. Each malformed fixture changes a known field or relation with a predetermined outcome.
   */
  test("validateModel admits the base model and locates the faults introduced by the fixture mutations", (): void => {
    const base: IAutoMovieModel = createModel();
    const skeleton: IAutoMovieSkeleton = base.skeleton!;
    function validate(model: IAutoMovieModel): IAutoMovieConstraintValidation {
      return AutoMovieEngineModelValidation.validateModel({ model });
    }
    // Every rule is read before one verdict, so one run names every miss.
    const misses: string[] = [];
    function refused(
      label: string,
      model: IAutoMovieModel,
      kinds: AutoMovieViolationKind[],
      path: string,
    ): void {
      const result: IAutoMovieConstraintValidation = validate(model);
      if (
        !kinds.some((kind: AutoMovieViolationKind): boolean =>
          hasViolation(result, kind, path),
        )
      )
        misses.push(
          `${label} at ${path}: ${JSON.stringify(result.success ? (result.warnings ?? []) : result.errors.map((v) => [v.kind, v.path]))}`,
        );
    }
    const both: AutoMovieViolationKind[] = ["type", "range"];
    function part(patch: Partial<IAutoMovieModelPart>): IAutoMovieModel {
      return {
        ...base,
        parts: [{ ...base.parts[0]!, ...patch }],
      };
    }
    function bone(patch: Partial<IAutoMovieBone>): IAutoMovieModel {
      return {
        ...base,
        skeleton: {
          ...skeleton,
          bones: skeleton.bones.map(
            (b: IAutoMovieBone, i: number): IAutoMovieBone =>
              i === 0 ? { ...b, ...patch } : b,
          ),
        },
      };
    }
    function body(b: Partial<IAutoMovieBody>): IAutoMovieModel {
      return {
        ...base,
        body: {
          mass: 1,
          centerOfMass: null,
          friction: 0.5,
          restitution: 0.5,
          ...b,
        },
      };
    }
    const triangle: IAutoMovieMesh = {
      positions: [0, 0, 0, 1, 0, 0, 0, 1, 0],
      normals: [0, 0, 1, 0, 0, 1, 0, 0, 1],
      uvs: [0, 0, 1, 0, 0, 1],
      indices: [0, 1, 2],
      skin: null,
    };
    const skin: NonNullable<IAutoMovieMesh["skin"]> = {
      joints: ["leftUpperArm", "leftLowerArm"],
      boneIndices: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
      weights: [0.7, 0.3, 0, 0, 0.5, 0.5, 0, 0, 1, 0, 0, 0],
    };
    function meshed(mesh: IAutoMovieMesh): IAutoMovieModel {
      return part({ geometry: { type: "mesh", mesh } });
    }
    function transform(patch: Partial<IAutoMovieTransform>): IAutoMovieTransform {
      return {
        ...IDENTITY_TRANSFORM,
        ...patch,
      };
    }
    const top: IAutoMovieAffordance = {
      id: "top",
      kind: "stack-top",
      frame: transform({ translation: { x: 0, y: 0.5, z: 0 } }),
      extent: [
        { x: -0.5, y: 0, z: -0.5 },
        { x: 0.5, y: 0, z: -0.5 },
        { x: 0.5, y: 0, z: 0.5 },
        { x: -0.5, y: 0, z: 0.5 },
      ],
    };
    const handle: IAutoMovieAffordance = {
      id: "grip",
      kind: "handle",
      frame: transform({ translation: { x: 0.3, y: 0.2, z: 0 } }),
      extent: null,
    };
    const plane = createBicubicPlaneRecipe();

    // 1.
    for (const [label, model] of [
      ["standard", base],
      ["object", { ...base, skeleton: null }],
      [
        "body",
        body({
          mass: 2.5,
          centerOfMass: { x: 0, y: 0.3, z: 0 },
          friction: 0.6,
          restitution: 0.2,
        }),
      ],
      ["boundary body", body({ friction: 0, restitution: 1 })],
      ["mesh", meshed(triangle)],
      [
        "minimal mesh",
        meshed({ ...triangle, normals: null, uvs: null, indices: null }),
      ],
      [
        "skin",
        meshed({ ...triangle, normals: null, uvs: null, indices: null, skin }),
      ],
      ["bicubic plane", part({ geometry: plane })],
      ["affordances", { ...base, affordances: [top, handle] }],
    ] satisfies [string, IAutoMovieModel][]) {
      const result: IAutoMovieConstraintValidation = validate(model);
      if (!result.success)
        misses.push(
          `${label} refused: ${JSON.stringify(result.errors.map((v) => [v.kind, v.path]))}`,
        );
    }

    // 2.
    const duplicate: IAutoMovieConstraintValidation = validate({
      ...base,
      materials: [base.materials[0]!, { ...base.materials[0]!, name: "again" }],
      parts: [base.parts[0]!, { ...base.parts[0]!, name: "again" }],
      skeleton: {
        ...skeleton,
        bones: [
          skeleton.bones[0]!,
          { ...skeleton.bones[1]!, bone: skeleton.bones[0]!.bone },
        ],
      },
    });
    for (const path of [
      "$input.materials[1].id",
      "$input.parts[1].id",
      "$input.skeleton.bones[1].bone",
    ])
      if (!hasViolation(duplicate, "type", path))
        misses.push(`duplicate at ${path}`);
    refused("no parts", { ...base, parts: [] }, ["type"], ".parts");
    function orphan(
      name: AutoMovieHumanoidBone,
      parent: AutoMovieHumanoidBone | null,
    ): IAutoMovieBone {
      return {
        bone: name,
        parent,
        rest: IDENTITY_TRANSFORM,
        constraint: null,
      };
    }
    refused(
      "missing parent",
      {
        ...base,
        skeleton: {
          ...skeleton,
          bones: [orphan("hips", null), orphan("spine", "neck")],
        },
      },
      ["type"],
      "$input.skeleton.bones[1].parent",
    );
    refused(
      "dangling material",
      part({ material: "does-not-exist" }),
      ["type"],
      ".material",
    );
    refused(
      "undeclared bone",
      part({ attachedBone: "jaw" }),
      ["type"],
      ".attachedBone",
    );

    // 3.
    refused(
      "zero width",
      part({
        geometry: {
          type: "primitive",
          shape: { type: "box", width: 0, height: 0.6, depth: 0.2 },
        },
      }),
      ["range"],
      ".width",
    );
    refused(
      "zero radius",
      part({
        geometry: { type: "primitive", shape: { type: "sphere", radius: 0 } },
      }),
      ["range"],
      ".radius",
    );
    const broken: IAutoMovieModel = meshed({
      ...triangle,
      normals: [0, 0, 1],
      indices: [0, -1, 2],
    });
    refused("normals length", broken, ["type"], ".mesh.normals");
    refused("index -1", broken, ["range"], ".mesh.indices[1]");
    refused(
      "repeated skin joint",
      meshed({
        ...triangle,
        normals: null,
        uvs: null,
        indices: null,
        skin: { ...skin, joints: ["leftUpperArm", "leftUpperArm"] },
      }),
      ["type"],
      ".skin.joints[1]",
    );
    refused(
      "colour buffer",
      meshed({ ...triangle, colors: [1, 0] }),
      ["type"],
      ".mesh.colors",
    );
    // A structurally invalid patch is an admission diagnostic: a warning.
    const omitted: IAutoMovieConstraintValidation = validate(
      part({
        geometry: {
          ...plane,
          patches: [
            {
              ...plane.patches[0]!,
              controlIds: plane.patches[0]!.controlIds.slice(1),
            },
          ],
        },
      }),
    );
    if (
      !omitted.success ||
      !(omitted.warnings ?? []).some(
        (v: IAutoMovieConstraintViolation): boolean =>
          v.kind === "type" && v.path === "$input.parts[0].geometry",
      )
    )
      misses.push("bicubic patch of 15 controls: no geometry warning");
    refused(
      "dual-quaternion scale",
      {
        ...meshed({
          ...triangle,
          normals: null,
          uvs: null,
          indices: null,
          skin: { ...skin, method: "dual-quaternion" },
        }),
        parts: [
          {
            ...base.parts[0]!,
            geometry: {
              type: "mesh",
              mesh: {
                ...triangle,
                normals: null,
                uvs: null,
                indices: null,
                skin: { ...skin, method: "dual-quaternion" },
              },
            },
            transform: transform({ scale: { x: 1, y: 2, z: 1 } }),
          },
        ],
      },
      ["range"],
      "parts[0].transform.scale",
    );

    // 4.
    const unit = IDENTITY_TRANSFORM.rotation;
    refused(
      "part rotation",
      part({ transform: transform({ rotation: { ...unit, w: 2 } }) }),
      both,
      "$input.parts[0].transform.rotation",
    );
    refused(
      "part scale",
      part({ transform: transform({ scale: { x: 1, y: 0, z: 1 } }) }),
      ["range"],
      "$input.parts[0].transform.scale.y",
    );
    refused(
      "rest rotation",
      bone({ rest: transform({ rotation: { ...unit, w: 2 } }) }),
      both,
      "$input.skeleton.bones[0].rest.rotation",
    );
    refused(
      "rest scale",
      bone({ rest: transform({ scale: { x: 1, y: 0, z: 1 } }) }),
      ["range"],
      "$input.skeleton.bones[0].rest.scale.y",
    );
    refused(
      "inverted twist",
      bone({
        constraint: {
          flexion: { min: -10, max: 10 },
          abduction: null,
          twist: { min: 15, max: -15 },
          swingDeg: 30,
        },
      }),
      both,
      "$input.skeleton.bones[0].constraint.twist",
    );
    refused(
      "parallel axes",
      bone({
        axes: {
          flexion: { x: 1, y: 0, z: 0 },
          abduction: { x: 1, y: 0, z: 0 },
          twist: { x: 0, y: 0, z: 1 },
        },
      }),
      ["range"],
      "$input.skeleton.bones[0].axes",
    );
    refused(
      "gaze without eyes",
      {
        ...base,
        lookAt: {
          type: "bone",
          horizontalInner: 45,
          horizontalOuter: 45,
          verticalDown: 30,
          verticalUp: 30,
        },
      },
      ["type"],
      "$input.lookAt.type",
    );

    // 5.
    refused("mass 0", body({ mass: 0 }), ["range"], ".body.mass");
    refused("friction 2", body({ friction: 2 }), ["range"], ".body.friction");
    refused(
      "restitution -0.1",
      body({ restitution: -0.1 }),
      ["range"],
      ".body.restitution",
    );
    refused(
      "kinetic above static",
      body({ friction: 0.5, kineticFriction: 0.7 }),
      ["range"],
      ".body.kineticFriction",
    );
    refused(
      "kinetic without static",
      {
        ...base,
        body: {
          mass: 1,
          centerOfMass: null,
          restitution: 0.5,
          kineticFriction: 0.3,
        },
      },
      ["type"],
      ".body.friction",
    );
    refused(
      "blank profile name",
      { ...base, profiles: [{ id: "p", name: " ", drivers: [], limits: [] }] },
      both,
      "$input.profiles[0].name",
    );

    // 6.
    refused(
      "affordance id",
      { ...base, affordances: [top, { ...handle, id: "top" }] },
      ["type"],
      ".affordances[1].id",
    );
    refused(
      "stack-top extent",
      { ...base, affordances: [{ ...top, extent: null }] },
      ["type"],
      ".affordances[0].extent",
    );
    refused(
      "handle parts",
      { ...base, affordances: [{ ...handle, parts: ["part-1"] }] },
      ["type"],
      ".affordances[0].parts",
    );
    refused(
      "empty image",
      { ...base, images: [{ id: "a", mimeType: "image/png", data: "" }] },
      ["type"],
      ".images[0].data",
    );
    refused(
      "image id",
      {
        ...base,
        images: [
          { id: "a", mimeType: "image/png", data: "" },
          { id: "a", mimeType: "image/png", data: "" },
        ],
      },
      ["type"],
      ".images[1].id",
    );

    assert.deepEqual(misses, [], "every rule decided");
  });
});

describe("AutoMovieEngineModelValidation.validateModel materials", (): void => {
  /**
   * Selected `validateModel` material branches: texture bindings, scalar ranges,
   * alpha and transmission coverage, colours, lobes, overlays, procedural
   * surfaces and wear.
   *
   * Fixture: the standard one-part generated model, its material mat-1 changed
   * one field at a time; a one-triangle mesh with UVs for the lobes.
   *
   * Scenarios:
   *
   * 1. Anisotropy, sheen, specular and thickness lobes on the UV mesh are admitted.
   * 2. Texture coordinate set 1; detail normal scale -1; metallic, roughness,
   *    opacity, occlusion, transmission and clearcoat 2; ior 0.5; thickness -1;
   *    subsurface radius r -1; alpha cutoff 2 under mask: range findings.
   * 3. Alpha cutoff 0.5 without mask, an opaque material of opacity 0.5 and a
   *    transmissive blended material: type findings.
   * 4. Base colour r 2 and emissive g 2 (range), and a hex that does not encode the
   *    channels.
   * 5. Anisotropy strength 2 (range); the lobes on the UV-less box (type at the
   *    part's geometry); an overlay of strength 2; a procedural seed -1 (range);
   *    wear with neither layer (type).
   *
   * @evidence contracts/development/common.md#meaningful-documentation Covers selected texture, scalar, alpha, color, lobe, overlay, procedural and wear admission branches.
   * @evidence contracts/development/testing.md#behavioral-verification Calls validateModel on a part carrying one varied material and a UV-bearing mesh control for the material lobes.
   * @evidence contracts/development/testing.md#independent-expectations The authored bounded values and incompatible alpha combinations define the expected kinds. The UV-bearing mesh supplies a coordinate domain that the box lacks. Empty wear and contradictory swatches each have their own path.
   */
  test("selected validateModel material branches: texture bindings, scalar ranges, alpha and transmission coverage, colours, lobes, overlays, procedural surfaces and wear", (): void => {
    const base: IAutoMovieModel = createModel();
    const misses: string[] = [];
    function material(
      patch: Partial<IAutoMovieMaterial>,
      parts: IAutoMovieModelPart[] = base.parts,
    ): IAutoMovieModel {
      return {
        ...base,
        parts,
        materials: [{ ...base.materials[0]!, ...patch }],
      };
    }
    function refused(
      label: string,
      model: IAutoMovieModel,
      kinds: AutoMovieViolationKind[],
      path: string,
    ): void {
      const result: IAutoMovieConstraintValidation =
        AutoMovieEngineModelValidation.validateModel({ model });
      if (
        !kinds.some((kind: AutoMovieViolationKind): boolean =>
          hasViolation(result, kind, path),
        )
      )
        misses.push(
          `${label} at ${path}: ${JSON.stringify(result.success ? [] : result.errors.map((v) => [v.kind, v.path]))}`,
        );
    }
    function color(patch: Partial<IAutoMovieColor>): IAutoMovieColor {
      return {
        ...base.materials[0]!.baseColor,
        ...patch,
      };
    }
    const lobes: Partial<IAutoMovieMaterial> = {
      anisotropy: { strength: 1, rotationDeg: -720, texture: "flow.png" },
      sheen: { color: { r: 0, g: 1, b: 0.5, a: null, hex: null }, roughness: 0 },
      specularIntensity: 0,
      thicknessTexture: { asset: "depth.png", texCoord: 0, colorSpace: "linear" },
    };
    const sheet: IAutoMovieModelPart[] = [
      {
        ...base.parts[0]!,
        geometry: {
          type: "mesh",
          mesh: {
            positions: [0, 0, 0, 1, 0, 0, 0, 1, 0],
            normals: null,
            uvs: [0, 0, 1, 0, 0, 1],
            indices: null,
            skin: null,
          },
        },
      },
    ];

    // 1.
    assert.deepEqual(AutoMovieEngineModelValidation.validateModel({ model: material(lobes, sheet) })
        .success, true, "lobes");

    // 2.
    refused(
      "texture coordinate set",
      material({
        baseColorTexture: { asset: "a.png", texCoord: 1, colorSpace: "srgb" },
      }),
      ["range"],
      ".baseColorTexture.texCoord",
    );
    refused(
      "detail normal scale",
      material({ detailNormalScale: -1 }),
      ["range"],
      ".detailNormalScale",
    );
    for (const field of [
      "metallic",
      "roughness",
      "opacity",
      "occlusionStrength",
      "transmission",
      "clearcoat",
    ] as const)
      refused(
        field,
        material({ [field]: 2 }),
        ["range"],
        `.materials[0].${field}`,
      );
    refused("ior 0.5", material({ ior: 0.5 }), ["range"], ".ior");
    refused("thickness -1", material({ thickness: -1 }), ["range"], ".thickness");
    refused(
      "subsurface",
      material({ subsurfaceRadius: { r: -1, g: 1, b: 1 } }),
      ["range"],
      ".subsurfaceRadius.r",
    );
    refused(
      "alpha cutoff 2",
      material({ alphaMode: "mask", alphaCutoff: 2 }),
      ["range"],
      ".alphaCutoff",
    );

    // 3.
    refused(
      "cutoff without mask",
      material({ alphaCutoff: 0.5 }),
      ["type"],
      ".alphaCutoff",
    );
    refused(
      "opaque opacity",
      material({ alphaMode: "opaque", opacity: 0.5 }),
      ["type"],
      ".materials[0].opacity",
    );
    refused(
      "transmissive blend",
      material({ opacity: 0.5, transmission: 0.5 }),
      ["type"],
      ".transmission",
    );

    // 4.
    refused(
      "base colour r",
      material({ baseColor: color({ r: 2 }) }),
      ["range"],
      ".baseColor.r",
    );
    refused(
      "emissive g",
      material({ emissive: color({ g: 2 }) }),
      ["range"],
      ".emissive.g",
    );
    refused(
      "hex mismatch",
      material({ baseColor: color({ hex: "#000000" }) }),
      ["type", "range"],
      ".baseColor.hex",
    );

    // 5.
    refused(
      "anisotropy strength",
      material(
        {
          ...lobes,
          anisotropy: { strength: 2, rotationDeg: 0, texture: "flow.png" },
        },
        sheet,
      ),
      ["range"],
      ".anisotropy.strength",
    );
    refused(
      "lobes without UVs",
      material(lobes),
      ["type"],
      "$input.parts[0].geometry",
    );
    refused(
      "overlay strength",
      material({
        overlays: [
          { baseColorTexture: "veins.png", blend: "multiply", strength: 2 },
        ],
      }),
      ["range"],
      ".overlays[0].strength",
    );
    refused(
      "procedural seed",
      material({
        procedural: {
          kind: "stone",
          seed: -1,
          scale: 1,
          colors: [color({}), color({})],
          roughness: { atZero: 0.5, atOne: 0.5 },
          relief: 0,
        },
      }),
      ["range"],
      ".procedural.seed",
    );
    refused(
      "wear without layers",
      material({ wear: { seed: 1 } }),
      ["type"],
      ".materials[0].wear",
    );
    assert.deepEqual(misses, [], "every material rule decided");
  });
});

describe("AutoMovieEngineModelValidation procedural material admission", (): void => {
  /** A plain material without a surface. */
  function material(): IAutoMovieMaterial {
    return {
      id: "finish",
      name: null,
      baseColor: color(0.5),
      metallic: 0,
      roughness: 0.5,
      emissive: null,
      opacity: 1,
      baseColorTexture: null,
    };
  }

  /** An admissible stone surface. */
  function stone(): IAutoMovieProceduralSurface {
    return {
      kind: "stone",
      seed: 1,
      scale: 0.1,
      colors: [color(0.2), color(0.6)],
      roughness: { atZero: 0.6, atOne: 0.9 },
      relief: 0.002,
    };
  }

  /** A grey linear colour. */
  function color(value: number): IAutoMovieColor {
    return { r: value, g: value, b: value, a: 1, hex: null };
  }

  /**
   * Model admission accepts a well-formed procedural surface and refuses each
   * malformed field at its own path, so a production learns which field to fix
   * before anything is drawn.
   *
   * Scenarios:
   *
   * 1. A stone surface and a wood surface with an axis are admitted.
   * 2. A surface on a material that also binds `baseColorTexture` is refused at
   *    `procedural`.
   * 3. An axis on stone and a missing axis on wood are refused at `procedural.axis`.
   * 4. A negative seed, a seed above 2³² − 1, a zero scale, a roughness of 1.5 and a
   *    negative relief are each refused at their field.
   * 5. A pattern piece whose tile has a zero length is refused at
   *    `procedural.piece.tile.u`, and a piece material cited by a box primitive,
   *    which has no UV0, is refused at that part's geometry.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Runs `validateModel` on boxes citing each material; an admission that let a field through or reported it at another path fails. Each refused model changes one admitted field. The box supplies the missing UV0 case.
   * @evidence contracts/development/testing.md#independent-expectations Every expected refusal is a range or rule the issue and the contract state; the accepted cases satisfy all of them.
   * @evidence contracts/development/common.md#meaningful-documentation Lists the 5 numbered scenarios it runs, each naming the input and the behavior it pins.
   */
  test("model admission accepts a well-formed procedural surface and refuses each malformed field at its own path, so a production learns which field to fix before anything is drawn", (): void => {
    function check(
      procedural: unknown,
      extra: Partial<IAutoMovieMaterial> = {},
    ): IAutoMovieConstraintValidation {
      return AutoMovieEngineModelValidation.validateModel({
        model: boxModel({
          id: "card",
          materials: [
            {
              ...material(),
              ...extra,
              procedural: procedural as IAutoMovieProceduralSurface,
            },
          ],
        }),
      });
    }

    // 1. Admitted.
    assert.ok(check(stone()).success, "stone is admitted");
    assert.ok(check({ ...stone(), kind: "wood", axis: { x: 0, y: 1, z: 0 } }).success, "wood with an axis is admitted");

    // 2. A texture stating the same channels.
    assert.ok(hasViolation(
        check(stone(), {
          baseColorTexture: {
            asset: "wood.png",
            texCoord: 0,
            colorSpace: "srgb",
          },
        }),
        "type",
        ".procedural",
      ), "a base colour texture beside a procedural surface is refused at procedural");

    // 3. The axis rule.
    assert.ok(hasViolation(
        check({ ...stone(), axis: { x: 0, y: 1, z: 0 } }),
        "type",
        ".procedural.axis",
      ), "an axis on stone is refused");
    assert.ok(hasViolation(
        check({ ...stone(), kind: "wood" }),
        "type",
        ".procedural.axis",
      ), "wood without an axis is refused");

    // 4. Ranges.
    for (const [field, value] of [
      ["seed", -1],
      ["seed", 4294967296],
      ["scale", 0],
      ["relief", -0.001],
    ] as const)
      assert.ok(hasViolation(
          check({ ...stone(), [field]: value }),
          "range",
          `.procedural.${field}`,
        ), `${field} ${value} is refused`);
    assert.ok(hasViolation(
        check({ ...stone(), roughness: { atZero: 0.2, atOne: 1.5 } }),
        "range",
        ".procedural.roughness.atOne",
      ), "a roughness of 1.5 is refused");

    // 5. Pattern pieces.
    const piece: IAutoMovieProceduralSurface.IPiece = {
      sheet: "face",
      tile: { u: 1, v: 1 },
      transform: {
        id: "field/t-0-0",
        offset: { x: 0, y: 0 },
        scale: { x: 1, y: 1 },
        rotationDeg: 0,
      },
    };
    assert.ok(hasViolation(
        check({ ...stone(), piece: { ...piece, tile: { u: 0, v: 1 } } }),
        "range",
        ".procedural.piece.tile.u",
      ), "a zero tile length is refused");
    const model: IAutoMovieModel = boxModel({
      id: "board",
      materials: [{ ...material(), procedural: { ...stone(), piece } }],
    });
    assert.ok(hasViolation(
        AutoMovieEngineModelValidation.validateModel({ model }),
        "type",
        "$input.parts[0].geometry",
      ), "a piece material on a primitive without UV0 is refused at the part");
  });
});

describe("AutoMovieEngineModelValidation wear admission", (): void => {
  /** An admissible layer. */
  function layer(): IAutoMovieMaterialWear.ILayer {
    return { color: color(0.3), roughness: 0.7, width: 0.01, amount: 0.6 };
  }

  /** A plain material. */
  function material(): IAutoMovieMaterial {
    return {
      id: "paint",
      name: null,
      baseColor: color(0.5),
      metallic: 0,
      roughness: 0.4,
      emissive: null,
      opacity: 1,
      baseColorTexture: null,
    };
  }

  /** A grey linear colour. */
  function color(value: number): IAutoMovieColor {
    return { r: value, g: value, b: value, a: 1, hex: null };
  }

  /**
   * Model admission accepts a wear record with either layer and refuses an empty
   * record and each out-of-range layer field at its own path.
   *
   * Scenarios:
   *
   * 1. Wear with an edge layer, with a grime layer and with both is admitted,
   *    including `amount: 1`.
   * 2. Wear with neither layer is refused at `wear`.
   * 3. `amount: 1.5`, `amount: 0`, `width: 0` and `roughness: 1.2` are refused at
   *    their fields, and a seed of 2³² is refused at `wear.seed`.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Runs `validateModel` on boxes citing worn materials; a field let through or reported elsewhere fails. The amount cases admit one and refuse zero and 1.5. Each other refusal isolates its changed field.
   * @evidence contracts/development/testing.md#independent-expectations Every refusal is a range the issue and the contract state: amount in (0, 1], positive width, roughness in [0, 1], at least one layer.
   * @evidence contracts/development/common.md#meaningful-documentation Lists the 3 numbered scenarios it runs, each naming the input and the behavior it pins.
   */
  test("model admission accepts a wear record with either layer and refuses an empty record and each out-of-range layer field at its own path", (): void => {
    function check(wear: unknown): IAutoMovieConstraintValidation {
      return AutoMovieEngineModelValidation.validateModel({
        model: boxModel({
          id: "chair",
          materials: [{ ...material(), wear: wear as IAutoMovieMaterialWear }],
        }),
      });
    }

    // 1. Admitted.
    assert.ok(check({ seed: 1, edge: layer() }).success, "an edge layer");
    assert.ok(check({ seed: 1, grime: layer() }).success, "a grime layer");
    assert.ok(check({ seed: 1, edge: layer(), grime: { ...layer(), amount: 1 } }).success, "both layers with amount one");

    // 2. No layer.
    assert.ok(hasViolation(check({ seed: 1 }), "type", ".wear"), "wear without a layer is refused");

    // 3. Ranges.
    for (const [field, value] of [
      ["amount", 1.5],
      ["amount", 0],
      ["width", 0],
      ["roughness", 1.2],
    ] as const)
      assert.ok(hasViolation(
          check({ seed: 1, edge: { ...layer(), [field]: value } }),
          "range",
          `.wear.edge.${field}`,
        ), `${field} ${value} is refused`);
    assert.ok(hasViolation(
        check({ seed: 4294967296, edge: layer() }),
        "range",
        ".wear.seed",
      ), "a seed of 2^32 is refused");
  });
});
