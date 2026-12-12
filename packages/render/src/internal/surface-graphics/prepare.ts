import {
  AutoMovieEngineAffordanceArticulation,
  AutoMovieEnginePractical,
  AutoMovieEngineRenderNode,
  AutoMovieEngineRenderTexture,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieConstraintError,
  IAutoMovieFilmOptics,
  IAutoMovieFont,
  IAutoMovieGeometryError,
  IAutoMovieModel,
  IAutoMovieModelPart,
  IAutoMovieResult,
  IAutoMovieSurfaceGraphicLayerFeed,
  IAutoMovieSurfaceGraphicLayerImage,
  IAutoMovieSurfaceGraphicTrack,
} from "@automovie/interface";
import * as THREE from "three";

import type { IAutoMovieRenderFilmResponseRenderer } from "../../scene/IAutoMovieRenderFilmResponseRenderer";
import type { IAutoMovieRenderModelObject } from "../../scene/IAutoMovieRenderModelObject";
import type { IAutoMovieRenderPrepareSurfaceGraphicsProps } from "../../scene/IAutoMovieRenderPrepareSurfaceGraphicsProps";
import type { IAutoMovieRenderSurfaceGraphicsObject } from "../../scene/IAutoMovieRenderSurfaceGraphicsObject";
import { createFilmResponseStage } from "../film-compositing/createFilmResponseStage";
import { disposeFilmResponseStage } from "../film-compositing/disposeFilmResponseStage";
import { drawFilmResponseStage } from "../film-compositing/drawFilmResponseStage";
import { decodeFontSources } from "../font-decoding/decodeFontSources";
import { addRenderShaderPatch } from "../material-textures/addRenderShaderPatch";
import { isPerspectiveCamera } from "../three-kinds/isPerspectiveCamera";
import type { ISurfaceGraphicFeed } from "./ISurfaceGraphicFeed";
import type { ISurfaceGraphicResource } from "./ISurfaceGraphicResource";
import { SURFACE_GRAPHIC_KEY } from "./SURFACE_GRAPHIC_KEY";
import { SURFACE_GRAPHIC_LIFT } from "./SURFACE_GRAPHIC_LIFT";
import { bindSurfaceGraphicReadingFrame } from "./bindSurfaceGraphicReadingFrame";
import { buildSurfaceGraphicKey } from "./buildSurfaceGraphicKey";
import { createSurfaceGraphicMaterial } from "./createSurfaceGraphicMaterial";
import { decodeSurfaceFeedPatch } from "./decodeSurfaceFeedPatch";
import { loadSurfaceGraphicImage } from "./loadSurfaceGraphicImage";
import { surfaceGraphicImageKey } from "./surfaceGraphicImageKey";

/**
 * Mount the graphics of one shot and prepare their key playback.
 *
 * Each track mounts a named group half a millimetre above its surface. A
 * fixed surface rides the mounted model root. An articulated surface rides
 * its built rigid part, keeping the authored model-rest reading frame even
 * when that part is already posed.
 *
 * Each root holds one group per key, clipped to a declared outline. Use the
 * returned `apply` to select the key at a shot-local second. Each placed prop
 * keeps its own key state.
 *
 * Listed fonts decode before graphics are built. Text with no font uses the
 * system UI font. Images carried by the model decode from their PNG bytes.
 * Other images use the supplied loader. Textures use sRGB and start with the
 * image's top row at the face's top.
 *
 * @param props The shot, scene, model registry and mounted model lookup.
 * @returns A shot-owned graphics handle. Dispose it when the shot retires.
 * A refusal keeps independently mounted tracks. Missing host bindings and
 * unsupported image resources can throw and release the acquired resources.
 */
export async function prepare(
  props: IAutoMovieRenderPrepareSurfaceGraphicsProps,
): Promise<IAutoMovieResult<IAutoMovieRenderSurfaceGraphicsObject, IAutoMovieConstraintError | IAutoMovieGeometryError, IAutoMovieRenderSurfaceGraphicsObject | null>> {
  const tracks: readonly IAutoMovieSurfaceGraphicTrack[] =
    props.shot.surfaceGraphics ?? [];
  const models: Map<string, IAutoMovieModel> = new Map(
    props.models.map((model: IAutoMovieModel): [string, IAutoMovieModel] => [
      model.id,
      model,
    ]),
  );
  const modelOfNode: Map<string, string> = new Map(
    props.scene.nodes.map(
      (node: { id: string; model: string }): [string, string] => [
        node.id,
        node.model,
      ],
    ),
  );
  const owned: ISurfaceGraphicResource[] = [];
  const textures: Map<string, THREE.Texture> = new Map();
  const roots: THREE.Group[] = [];
  const keyGroups: THREE.Group[][] = [];
  const activeTracks: IAutoMovieSurfaceGraphicTrack[] = [];
  const feeds: ISurfaceGraphicFeed[] = [];
  const errors: (IAutoMovieConstraintError | IAutoMovieGeometryError)[] = [];

  // Whether the feed targets hold display-encoded pictures from the film
  // response stage, which their materials decode, or plain linear light.
  const encoded: THREE.IUniform<number> = { value: 0 };
  function release(): void {
    for (const root of roots) root.removeFromParent();
    for (const resource of owned) resource.dispose();
    for (const texture of textures.values()) texture.dispose();
    for (const feed of feeds) {
      feed.target.dispose();
      feed.standIn.dispose();
      if (feed.stage !== null) disposeFilmResponseStage(feed.stage);
    }
  }

  try {
    const decoded: Awaited<ReturnType<typeof decodeFontSources>> = await decodeFontSources({
      sources: props.shot.fonts ?? [],
      ...(props.readFontAsset === undefined ? {} : { readAsset: props.readFontAsset }),
    });
    if (!decoded.success) errors.push(...decoded.errors);
    const fonts: Map<string, IAutoMovieFont> = decoded.value ?? new Map();
    for (const [trackIndex, track] of tracks.entries()) {
      const path: string = `$input.shot.surfaceGraphics[${trackIndex}]`;
      const label: string =
        AutoMovieEngineRenderNode.autoMovieSurfaceGraphicNodeName(
          track.node,
          track.surface,
        );
      const model: IAutoMovieModel | undefined = models.get(
        modelOfNode.get(track.node) ?? "",
      );
      const object: IAutoMovieRenderModelObject | undefined = props.resolveNode(
        track.node,
      );
      const surface: IAutoMovieAffordance | undefined = (
        model?.affordances ?? []
      ).find(
        (entry: IAutoMovieAffordance): boolean => entry.id === track.surface,
      );
      if (model === undefined) {
        errors.push({
          domain: "constraint", kind: "type", severity: "error",
          path: `${path}.node`, value: track.node,
          expected: "A scene node naming a declared model",
          reason: `Surface graphic "${label}" has no declared prop model`,
          fix: "Name a staged model that carries the graphic's reading surface.",
        });
        continue;
      }
      if (object === undefined)
        throw new Error(`Surface graphic "${label}" has no mounted prop model`);
      if (
        surface?.kind !== "surface" ||
        surface.width! <= 0 ||
        surface.depth! <= 0
      ) {
        errors.push({
          domain: "constraint", kind: "type", severity: "error",
          path: `${path}.surface`, value: track.surface,
          expected: "A model surface with a positive width and depth.",
          reason: `Surface graphic "${label}" names no sized "surface" affordance of model "${model.id}"`,
          fix: "Name a sized surface on the intended prop model.",
        });
        continue;
      }

      const carrier: IAutoMovieModelPart | undefined =
        AutoMovieEngineAffordanceArticulation.surfaceCarrier(
          surface,
          model.affordances,
          model.parts,
        );
      const parent: THREE.Object3D | undefined =
        surface.rides === undefined
          ? object.object
          : carrier === undefined
            ? undefined
            : object.parts.get(carrier.id);
      if (parent === undefined)
        throw new Error(
          `Surface graphic "${label}" has no built rigid carrier for articulation "${surface.rides}"`,
        );

      // Decode each distinct image the track's layers name, model-scoped for
      // carried images, path-scoped for project assets.
      const images: Map<string, IAutoMovieSurfaceGraphicLayerImage> = new Map();
      for (const key of track.keys)
        for (const layer of key.graphic.layers) {
          if (layer.kind !== "image") continue;
          const id: string = surfaceGraphicImageKey(model, layer.asset);
          if (!textures.has(id) && !images.has(id)) images.set(id, layer);
        }
      for (const [id, layer] of images) {
        const texture: THREE.Texture = await loadSurfaceGraphicImage(model, layer, label, props);
        textures.set(id, texture);
        // Surface images are sRGB with their first row at v = 0.
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.flipY = false;
        texture.needsUpdate = true;
      }

      const root: THREE.Group = new THREE.Group();
      root.name = label;
      root.userData[SURFACE_GRAPHIC_KEY] = true;
      const { translation, rotation }: typeof surface.frame = surface.frame;
      root.position.set(translation.x, translation.y, translation.z);
      root.quaternion.set(rotation.x, rotation.y, rotation.z, rotation.w);
      if (carrier !== undefined && carrier.transform !== null)
        bindSurfaceGraphicReadingFrame(root, carrier.transform);
      const lifted: THREE.Group = new THREE.Group();
      lifted.position.y = SURFACE_GRAPHIC_LIFT;
      root.add(lifted);
      const groups: THREE.Group[] = track.keys.map(
        (key: IAutoMovieSurfaceGraphicTrack["keys"][number], keyIndex: number): THREE.Group => {
          const made: ISurfaceGraphicFeed[] = [];
          const meshes: THREE.Mesh<THREE.BufferGeometry, THREE.Material>[] = [];
          const built: ReturnType<typeof buildSurfaceGraphicKey> = buildSurfaceGraphicKey({
            graphic: key.graphic,
            path: `${path}.keys[${keyIndex}].graphic`,
            feed: (layer: IAutoMovieSurfaceGraphicLayerFeed): THREE.Texture => {
              // As wide as the box's aspect on the face, `pixels` high, by the
              // rule the render inventory counts the target with.
              const target: THREE.WebGLRenderTarget =
                new THREE.WebGLRenderTarget(
                  AutoMovieEngineRenderTexture.autoMovieSurfaceFeedWidth(
                    layer,
                    surface.width!,
                    surface.depth!,
                  ),
                  layer.pixels,
                );
              const standIn: THREE.Material =
                key.graphic.background === null
                  ? new THREE.MeshBasicMaterial({
                      colorWrite: false,
                      depthWrite: false,
                      transparent: true,
                    })
                  : createSurfaceGraphicMaterial(
                      key.graphic.emission,
                      key.graphic.background,
                    );
              made.push({
                target,
                standIn,
                camera: layer.camera,
                mesh: null!,
                group: null!,
                stage: null,
              });
              feeds.push(made[made.length - 1]!);
              return target.texture;
            },
            feeds: meshes,
            width: surface.width!,
            depth: surface.depth!,
            ...(surface.outline === undefined
              ? {}
              : { outline: surface.outline }),
            image: (asset: string): THREE.Texture =>
              textures.get(surfaceGraphicImageKey(model, asset))!,
            font: (id: string): IAutoMovieFont | undefined => fonts.get(id),
            owned,
          });
          if (!built.success) errors.push(...built.errors);
          const group: THREE.Group = built.value;
          made.forEach((feed: ISurfaceGraphicFeed, index: number): void => {
            feed.mesh = meshes[index]!;
            feed.group = group;
            addRenderShaderPatch(
              feed.mesh.material,
              decodeSurfaceFeedPatch(encoded),
            );
          });
          group.visible = false;
          lifted.add(group);
          return group;
        },
      );
      parent.add(root);
      roots.push(root);
      keyGroups.push(groups);
      activeTracks.push(track);
    }
  } catch (error) {
    release();
    throw error;
  }

  let disposed: boolean = false;
  const mounted: IAutoMovieRenderSurfaceGraphicsObject = {
    apply: (seconds: number): void => {
      if (seconds < 0 || seconds >= props.shot.duration)
        throw new RangeError(
          `Surface graphics sample ${seconds} s must be inside the shot`,
        );
      activeTracks.forEach(
        (track: IAutoMovieSurfaceGraphicTrack, index: number): void => {
          const shown: number = AutoMovieEnginePractical.sampleSurfaceGraphicKey(
            track,
            seconds,
          );
          keyGroups[index]!.forEach((group: THREE.Group, key: number): void => {
            group.visible = key === shown;
          });
        },
      );
    },
    renderFeeds: (
      renderer: IAutoMovieRenderFilmResponseRenderer,
      scene: THREE.Scene,
      camera: (id: string) => THREE.Camera | undefined,
      response?: { optics: IAutoMovieFilmOptics; seconds: number },
    ): void => {
      const shown: ISurfaceGraphicFeed[] = feeds.filter(
        (feed: ISurfaceGraphicFeed): boolean =>
          feed.group.visible && feed.group.parent?.parent?.visible === true,
      );
      if (shown.length === 0) return;
      encoded.value = response === undefined ? 0 : 1;

      // Every feed draws as its background inside a feed, so no screen shows
      // a view of itself and the feed stays one level deep.
      const materials: THREE.Material[] = feeds.map(
        (feed: ISurfaceGraphicFeed): THREE.Material => feed.mesh.material,
      );
      for (const feed of feeds) feed.mesh.material = feed.standIn;
      const previous: THREE.WebGLRenderTarget | null =
        renderer.getRenderTarget();
      try {
        for (const feed of shown) {
          const view: THREE.Camera | undefined = camera(feed.camera);
          if (view === undefined)
            throw new Error(
              `Surface feed camera "${feed.camera}" is not built`,
            );
          const perspective: THREE.PerspectiveCamera | null =
            isPerspectiveCamera(view) ? view : null;
          const aspect: number | undefined = perspective?.aspect;
          if (perspective !== null) {
            perspective.aspect = feed.target.width / feed.target.height;
            perspective.updateProjectionMatrix();
          }

          // The camera gets its own aspect back even when the draw throws.
          try {
            renderer.setRenderTarget(feed.target);
            if (response === undefined) renderer.render(scene, view);
            else {
              // The film's own response, so the screen shows the exposed and
              // graded picture; each feed keeps a stage at its own raster.
              feed.stage ??= createFilmResponseStage();
              drawFilmResponseStage(feed.stage, {
                renderer,
                scene,
                camera: view,
                optics: response.optics,
                seconds: response.seconds,
                width: feed.target.width,
                height: feed.target.height,
              });
            }
          } finally {
            if (perspective !== null) {
              perspective.aspect = aspect!;
              perspective.updateProjectionMatrix();
            }
          }
        }
      } finally {
        renderer.setRenderTarget(previous);
        feeds.forEach((feed: ISurfaceGraphicFeed, index: number): void => {
          feed.mesh.material = materials[index]!;
        });
      }
    },
    dispose: (): void => {
      if (disposed) return;
      disposed = true;
      release();
    },
  };
  return errors.length === 0
    ? { success: true, value: mounted }
    : { success: false, value: roots.length === 0 ? null : mounted, errors };
}
