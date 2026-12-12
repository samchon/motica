import type { IAutoMovieConstraintError, IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";
import * as THREE from "three";

import type { IBuildSurfaceGraphicKeyProps } from "./IBuildSurfaceGraphicKeyProps";
import type { ISurfaceGraphicMesh } from "./ISurfaceGraphicMesh";
import { SURFACE_GRAPHIC_FULL_BOX } from "./SURFACE_GRAPHIC_FULL_BOX";
import { SURFACE_GRAPHIC_ORDER } from "./SURFACE_GRAPHIC_ORDER";
import { SURFACE_GRAPHIC_SEAL_ALPHA } from "./SURFACE_GRAPHIC_SEAL_ALPHA";
import { clipSurfaceGraphicGeometry } from "./clipSurfaceGraphicGeometry";
import { createSurfaceGraphicMaterial } from "./createSurfaceGraphicMaterial";
import { createSurfaceGraphicQuad } from "./createSurfaceGraphicQuad";
import { surfaceGraphicImageMesh } from "./surfaceGraphicImageMesh";
import { surfaceGraphicMesh } from "./surfaceGraphicMesh";
import { surfaceGraphicTextMesh } from "./surfaceGraphicTextMesh";

/**
 * Build one key's graphic as a group of flat meshes on the face.
 *
 * The first mesh covers the whole face: the background's colour, or, for a
 * `null` background, a material that writes no colour, so the face still exists
 * as the region the mask paints whatever the layers hold. Each layer follows as
 * its own mesh in order. Render order rises with draw order from
 * GRAPHIC_ORDER, the face at it and layer `i` at one more than `i` past
 * it, and no layer writes depth, so the layers stack by order rather than by
 * depth offsets. That order lies below every other blended mesh, a flame's `-1`
 * and the default `0` included, so a flame or a glass in front of a graphic
 * draws over it instead of being painted over.
 *
 * After the layers, every mesh that writes colour is drawn once more as a seal
 * that writes its depth and no colour, at one order past the last layer, with
 * the layer's own texture and opacity discarding where it covers nothing. So
 * any blended mesh drawn later behind the graphic, the graphic's own host face
 * included when that face is a blended pane of glass or a pool's water, is
 * hidden where the graphic covers: the lettering is neither dimmed in beauty
 * nor held out of the plate by the surface it lies on, and the host draws as
 * itself everywhere else. A feed's seal takes no texture, because a feed is
 * drawn into while the scene renders, and covers its whole quad. Under a
 * translucent layer on a blended host the host's own colour is left out, as the
 * only order one sorted pass offers is the seal's.
 *
 * Image layers take the texture `image` returns for their asset. A `contain`
 * fit shrinks the quad to the image's aspect inside its box, centred; a `cover`
 * fit keeps the box and narrows the texture window to crop, centred; `stretch`
 * maps the whole image onto the box. Aspects are taken in metres on the face,
 * from the image's pixel width and height. A text layer draws triangulated
 * glyphs from its explicit font or a quad with a system-font coverage texture.
 * A feed layer shows the texture `feed` returns, the camera's picture with its
 * first row at the bottom, under the emission.
 *
 * With an `outline`, every mesh, the face included, is clipped to it by
 * `clipSurfaceGraphicGeometry`, so neither the face the mask paints
 * nor any layer reaches past the surface, whatever pass draws them.
 *
 * Every geometry, material and system-font texture is pushed to `owned` as it
 * is made, so the caller releases them even when a later layer throws.
 */
export function buildSurfaceGraphicKey(
  props: IBuildSurfaceGraphicKeyProps,
): IAutoMovieResult<THREE.Group, IAutoMovieConstraintError | IAutoMovieGeometryError> {
  const { graphic, width, depth, owned }: typeof props = props;
  const group: THREE.Group = new THREE.Group();
  const fed: Set<THREE.Mesh> = new Set();

  const face: ISurfaceGraphicMesh = surfaceGraphicMesh(
    createSurfaceGraphicQuad(width, depth, SURFACE_GRAPHIC_FULL_BOX),
    graphic.background === null
      ? new THREE.MeshBasicMaterial({
          colorWrite: false,
          depthWrite: false,
          transparent: true,
        })
      : createSurfaceGraphicMaterial(graphic.emission, graphic.background),
    owned,
  );
  face.renderOrder = SURFACE_GRAPHIC_ORDER;
  group.add(face);
  const layered: ISurfaceGraphicMesh[] = [face];
  const errors: (IAutoMovieConstraintError | IAutoMovieGeometryError)[] = [];

  for (const [index, layer] of graphic.layers.entries()) {
      let drawn: ISurfaceGraphicMesh;
      if (layer.kind === "text") {
        const text: ReturnType<typeof surfaceGraphicTextMesh> =
          surfaceGraphicTextMesh(layer, props, `${props.path}.layers[${index}]`);
        if (!text.success) errors.push(...text.errors);
        if (text.value === null) continue;
        drawn = text.value;
      } else drawn =
        layer.kind === "rect"
          ? surfaceGraphicMesh(
              createSurfaceGraphicQuad(width, depth, layer),
              createSurfaceGraphicMaterial(graphic.emission, layer.color),
              owned,
            )
          : layer.kind === "feed"
              ? surfaceGraphicMesh(
                  // A render target's first row is the picture's bottom, so
                  // the window runs v from 1 at the top to 0 at the bottom.
                  createSurfaceGraphicQuad(width, depth, layer, {
                    u0: 0,
                    v0: 1,
                    u1: 1,
                    v1: 0,
                  }),
                  createSurfaceGraphicMaterial(
                    graphic.emission,
                    { r: 1, g: 1, b: 1, a: null },
                    props.feed(layer),
                  ),
                  owned,
                )
              : surfaceGraphicImageMesh(layer, props);
      if (layer.kind === "feed") {
        props.feeds?.push(drawn);
        fed.add(drawn);
      }
      drawn.renderOrder = SURFACE_GRAPHIC_ORDER + 1 + index;
      group.add(drawn);
      layered.push(drawn);
  }

  // Nothing paints past the surface's outline, in any pass.
  if (props.outline !== undefined)
    for (const child of layered) {
      const clipped: THREE.BufferGeometry = clipSurfaceGraphicGeometry(
        child.geometry,
        props.outline,
      );
      owned.push(clipped);
      child.geometry = clipped;
    }

  // The seals, on the clipped geometry, after every layer.
  for (const child of layered) {
    const material: THREE.MeshBasicMaterial | THREE.MeshLambertMaterial =
      child.material;
    if (!material.colorWrite) continue;
    const seal: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> =
      new THREE.Mesh(
        child.geometry,
        new THREE.MeshBasicMaterial({
          colorWrite: false,
          depthWrite: true,
          transparent: true,
          map: fed.has(child) ? null : material.map,
          opacity: material.opacity,
          alphaTest: SURFACE_GRAPHIC_SEAL_ALPHA,
          side: material.side,
        }),
      );
    owned.push(seal.material);
    seal.castShadow = false;
    seal.receiveShadow = false;
    seal.renderOrder = SURFACE_GRAPHIC_ORDER + 1 + graphic.layers.length;
    group.add(seal);
  }
  return errors.length === 0
    ? { success: true, value: group }
    : { success: false, value: group, errors };
}
