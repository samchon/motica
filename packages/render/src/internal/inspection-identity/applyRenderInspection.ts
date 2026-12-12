import type {
  IAutoMovieInspectionFocus,
  IAutoMovieInspectionKindStyle,
  IAutoMovieInspectionLabelPlacement,
  IAutoMovieInspectionLegendEntry,
  IAutoMovieInspectionRequest,
  IAutoMovieMark,
  IAutoMovieMeshDefect,
} from "@automovie/interface";
import * as THREE from "three";

import type { AutoMovieRenderInspectionGeometry } from "../../scene/AutoMovieRenderInspectionGeometry";
import type { AutoMovieRenderInspectionMaterial } from "../../scene/AutoMovieRenderInspectionMaterial";
import type { IAutoMovieRenderApplyInspectionProps } from "../../scene/IAutoMovieRenderApplyInspectionProps";
import type { IAutoMovieRenderInspectionHandle } from "../../scene/IAutoMovieRenderInspectionHandle";
import type { IAutoMovieRenderInspectionMarkSet } from "../../scene/IAutoMovieRenderInspectionMarkSet";
import type { IAutoMovieRenderInspectionMeasured } from "../../scene/IAutoMovieRenderInspectionMeasured";
import type { IAutoMovieRenderInspectionOverlay } from "../../scene/IAutoMovieRenderInspectionOverlay";
import type { IAutoMovieRenderInspectionPath } from "../../scene/IAutoMovieRenderInspectionPath";
import type { IAutoMovieRenderSectionRenderer } from "../../scene/IAutoMovieRenderSectionRenderer";
import type { IAutoMovieRenderViewerSubjectBounds } from "../../scene/IAutoMovieRenderViewerSubjectBounds";
import type { IBuildInspectionMarksOptions } from "../diagnostic-overlays/IBuildInspectionMarksOptions";
import type { IInspectionUnderlay } from "../diagnostic-overlays/IInspectionUnderlay";
import type { IInspectionUnderlayPlacement } from "../diagnostic-overlays/IInspectionUnderlayPlacement";
import { buildInspectionMarks } from "../diagnostic-overlays/buildInspectionMarks";
import { chooseInspectionMarks } from "../diagnostic-overlays/chooseInspectionMarks";
import { colorInspectionObjects } from "../diagnostic-overlays/colorInspectionObjects";
import { createInspectionUnderlay } from "../diagnostic-overlays/createInspectionUnderlay";
import { legendInspectionMarks } from "../diagnostic-overlays/legendInspectionMarks";
import { measureInspectionGrid } from "../diagnostic-overlays/measureInspectionGrid";
import { mergeInspectionLegends } from "../diagnostic-overlays/mergeInspectionLegends";
import { placeInspectionUnderlay } from "../diagnostic-overlays/placeInspectionUnderlay";
import { resolveInspectionColors } from "../diagnostic-overlays/resolveInspectionColors";
import { measureInspectionBounds } from "../displayed-geometry/measureInspectionBounds";
import { measureInspectionMeshes } from "../displayed-geometry/measureInspectionMeshes";
import { measureInspectionPaths } from "../displayed-geometry/measureInspectionPaths";
import { applySectionPlanes } from "../render-modes/applySectionPlanes";
import { restoreRenderModeState } from "../render-modes/restoreRenderModeState";
import { restoreSceneRenderModeOnce } from "../render-modes/restoreSceneRenderModeOnce";
import { isMesh } from "../three-kinds/isMesh";
import { DEFECT_KINDS } from "./DEFECT_KINDS";
import type { IApplyInspectionPaintKindsEntry } from "./IApplyInspectionPaintKindsEntry";
import type { IApplyInspectionReservedItem } from "./IApplyInspectionReservedItem";
import type { IApplyInspectionShade } from "./IApplyInspectionShade";
import type { IInspectionChosen } from "./IInspectionChosen";
import type { IInspectionIdentities } from "./IInspectionIdentities";
import type { IInspectionPlaced } from "./IInspectionPlaced";
import { INSPECTION_PALETTE } from "./INSPECTION_PALETTE";
import { admitInspectionPatterns } from "./admitInspectionPatterns";
import { applyInspectionSection } from "./applyInspectionSection";
import { applyInspectionShade } from "./applyInspectionShade";
import { focusRenderInspection } from "./focusRenderInspection";
import { identifyInspectionPath } from "./identifyInspectionPath";
import { listRenderInspectionPaths } from "./listRenderInspectionPaths";
import { matchInspectionIdentity } from "./matchInspectionIdentity";
import { matchInspectionPath } from "./matchInspectionPath";
import { placeInspectionLabels } from "./placeInspectionLabels";
import { readInspectionIdentities } from "./readInspectionIdentities";
import { readRenderInspectionPath } from "./readRenderInspectionPath";
import { surfaceLegend } from "./surfaceLegend";
import { underlayLegend } from "./underlayLegend";

/**
 * Turn a built scene into the picture an inspection request asks for, in
 * place, and return the handle that keeps its shade and marks current and
 * puts the scene back.
 *
 * The applied scene is drawn by three.js like any other, so the inspector
 * page and the draw-only function show the same picture. In order:
 *
 * 1. **Kinds.** `listInspectionKindOptions` admits lifetime declarations,
 *    supplied kinds, and kinds the inspection measures under the request. A
 *    `marks` pattern that matches none throws and lists the available names.
 *    Matching supplied or measured marks provide the geometry to draw.
 * 2. **Measured marks.** Asked edges and defect kinds are measured on every
 *    drawn, visible mesh that `hide` does not leave out; batched meshes are
 *    not measured. Edges drawn over a surface show how its triangles follow
 *    the form, and with `surface` off they are drawn alone; no material is
 *    switched to wireframe. With `grid`, the asked `grid`, `grid/axis` and
 *    `grid/origin` kinds are measured on the floor rectangle: one mark per
 *    line, `grid/x<v>` or `grid/z<v>`, so a label reads its coordinate.
 * 3. **Selection.** Every drawn object and every mark of an asked kind has a
 *    path, and a mark's path extends the path of the object it belongs to, so
 *    one pattern selects, hides, labels and colours objects and marks alike:
 *    `parts=hero/torso/section/3` draws one curve. An object or a mark is
 *    selected when `parts` is empty or one of its patterns matches, and no
 *    `hide` pattern matches; a mark whose anchor object is invisible or
 *    matched by `hide` is left out too. A `parts`, `hide`, `label` or `color`
 *    pattern that matches no object, mark or kind throws before anything
 *    changes, so a mistyped name is not an empty picture.
 * 4. **Isolation.** Unselected objects, and every mesh when `surface` is off,
 *    are taken off all layers. A layer is tested per object, so the objects
 *    beneath an isolated one stay as they were selected, which hiding it
 *    would not allow.
 * 5. **Shade.** Surfaces are coloured by `shade`. The `outline` pass draws its
 *    shells around the selected meshes only. The `pose` pass draws the
 *    skeleton of the whole scene, since a bone is not a drawn object and has
 *    no path to select.
 * 6. **Colours and marks.** Meshes a `color` pattern matches take its colour as
 *    `AutoMovieRenderInspectionMaterial.colorObjects` draws it. Selected
 *    marks are drawn in their kind's colour, or the `color` a pattern gives
 *    the kind, or the flag colour when flagged, as lines `stroke` pixels wide
 *    and points three strokes across. Two kinds in one picture never share a
 *    colour, and no kind takes the flag colour or the active shade's surface
 *    colours; a clash throws naming both. With `xray` marks ignore depth.
 *    With `underlay`, the named image of `references` is laid on the floor as
 *    an unlit plane drawn over coplanar floor geometry. Two pins fix its
 *    metres per pixel and its turn in closed form from the texture's pixel
 *    size, with the first pin's pixel on its floor point; corners lay it
 *    unturned. The legend lists it with the resolved metres per pixel and
 *    turn. A name the references lack, a texture without pixels, and a corner
 *    rectangle whose aspect ratio differs from the image's by more than 1%
 *    throw before anything changes.
 * 7. **Section.** With `section`, the plane is given to every material in the
 *    scene, marks included. It cuts three.js's built-in materials, the guide
 *    passes and inspection shades, and the marks. A film's own shader
 *    material is cut only when its shader includes three.js's clipping
 *    chunks.
 *
 * The legend lists each drawn kind once with its number of marks, a flag
 * entry per kind with flagged marks, and under the faces shade the two
 * surface colours with the number of surfaces shaded. `selected` lists the
 * paths the request selected, and `labels` places the names the `label`
 * patterns ask for on a picture.
 *
 * A failure at any step undoes the steps before it and throws. An engine
 * refusal while measuring a mesh is rethrown naming the mesh's path.
 *
 * ```ts
 * const inspection = applyInspection({
 *   scene,
 *   request,
 *   marks: production.marks?.(2.4),
 * });
 * try {
 *   production.seek(2.4);
 *   inspection.update(production.marks?.(2.4));
 *   renderer.render(scene, camera);
 * } finally {
 *   inspection.restore();
 * }
 * ```
 */
export function applyRenderInspection(
  props: IAutoMovieRenderApplyInspectionProps,
): IAutoMovieRenderInspectionHandle {
  const scene: THREE.Scene = props.scene;
  const request: IAutoMovieInspectionRequest = props.request;
  if (request.stroke <= 0)
    throw new Error(
      `Inspection stroke ${request.stroke} is not a positive width`,
    );

  // Kind admission includes names declared for frames outside the current one.
  const supplied: readonly IAutoMovieMark[] = props.marks ?? [];
  const defects: IAutoMovieMeshDefect.Kind[] = DEFECT_KINDS.filter(
    (kind: IAutoMovieMeshDefect.Kind): boolean =>
      kind !== "sliver" || request.sliver !== null,
  );
  const admitPaths: ReturnType<typeof admitInspectionPatterns> =
    admitInspectionPatterns(request, supplied, props.markKinds);
  function asks(kind: string): boolean {
    return request.marks.some((pattern: string): boolean =>
      matchInspectionPath(kind, pattern),
    );
  }

  // An object is matched by its inspection path or by its identity path, and a
  // path without an object, such as a mark's, by the identity its leading
  // object path gives it.
  const identities: IInspectionIdentities =
    readInspectionIdentities(scene);
  function identityOf(object: THREE.Object3D): string {
    return identities.objects.get(object)!;
  }
  function identify(path: string): string {
    return identifyInspectionPath(path, (prefix: string): string | undefined =>
      identities.aliases.get(prefix),
    );
  }
  function hiddenAt(path: string, identity: string): boolean {
    return request.hide.some((pattern: string): boolean =>
      matchInspectionIdentity(path, identity, pattern),
    );
  }
  function hidden(path: string): boolean {
    return hiddenAt(path, identify(path));
  }

  // The underlay's image must exist, and its placement hold, before anything
  // is measured or changed.
  const underlayTexture: THREE.Texture | null =
    request.underlay === null
      ? null
      : (props.references?.[request.underlay.name] ?? null);
  if (request.underlay !== null && underlayTexture === null)
    throw new Error(
      `Inspection underlay "${request.underlay.name}" names no reference image of the subject; the references available are ${Object.keys(props.references ?? {}).join(", ") || "none"}`,
    );
  const underlayPlacement: IInspectionUnderlayPlacement | null =
    request.underlay === null || underlayTexture === null
      ? null
      : placeInspectionUnderlay(request.underlay, {
          width: underlayTexture.width,
          height: underlayTexture.height,
        });

  // Measured marks on every drawn, visible mesh the request does not hide, and
  // the floor grid, read before any state changes.
  const drawn: IAutoMovieRenderInspectionPath[] = listRenderInspectionPaths(
    scene,
  );
  const measuredMeshes: AutoMovieRenderInspectionGeometry.IMeasureMeshesResult =
    measureInspectionMeshes({
      drawn,
      defects,
      sliver: request.sliver,
      asks,
      hidden: (path: string, mesh: THREE.Mesh): boolean =>
        hiddenAt(path, identityOf(mesh)),
    });
  const meshes: AutoMovieRenderInspectionGeometry.IMeasureMeshesResult["meshes"] =
    measuredMeshes.meshes;
  // The grid is fixed in the scene root's frame, so its marks never move.
  const measured: IAutoMovieRenderInspectionMeasured[] =
    request.grid === null
      ? measuredMeshes.measured
      : [
          ...measuredMeshes.measured,
          {
            anchor: scene,
            marks: measureInspectionGrid(request.grid, asks),
            refresh: (): void => {},
          },
        ];

  admitPaths(drawn, measured, asks, identityOf, identify);
  function selectsAt(path: string, identity: string): boolean {
    return (
      (request.parts.length === 0 ||
        request.parts.some((pattern: string): boolean =>
          matchInspectionIdentity(path, identity, pattern),
        )) &&
      !hiddenAt(path, identity)
    );
  }
  function selects(path: string): boolean {
    return selectsAt(path, identify(path));
  }
  function selectsObject(path: string, object: THREE.Object3D): boolean {
    return selectsAt(path, identityOf(object));
  }
  const anchors: Map<string, THREE.Object3D> = new Map<
    string,
    THREE.Object3D
  >();
  scene.traverse((object: THREE.Object3D): void => {
    const path: string = readRenderInspectionPath({
      root: scene,
      object,
    });
    if (!anchors.has(path)) anchors.set(path, object);
  });

  // The supplied marks a picture draws, grouped by the object their frame belongs to.
  function choose(marks: readonly IAutoMovieMark[]): IInspectionChosen {
    return chooseInspectionMarks({
      marks,
      asks,
      selects,
      hidden,
      anchors,
    });
  }
  const ownMarks: IAutoMovieMark[] = measured.flatMap(
    (set: IAutoMovieRenderInspectionMeasured): IAutoMovieMark[] =>
      set.marks.filter((mark: IAutoMovieMark): boolean => selects(mark.path)),
  );
  const reserved: IApplyInspectionReservedItem[] = [
    { use: "the flag", color: INSPECTION_PALETTE.flagged },
    ...(request.shade === "clay"
      ? [
          {
            use: "the clay shade",
            color: INSPECTION_PALETTE.clay,
          },
        ]
      : request.shade === "faces"
        ? [
            {
              use: "the front of a surface",
              color: INSPECTION_PALETTE.front,
            },
            {
              use: "the back of a surface",
              color: INSPECTION_PALETTE.back,
            },
          ]
        : []),
  ];
  const style: IBuildInspectionMarksOptions = {
    stroke: request.stroke,
    xray: request.xray,
  };
  function paint(
    sets: Iterable<[THREE.Object3D | null, readonly IAutoMovieMark[]]>,
    kinds: ReadonlyMap<string, IApplyInspectionPaintKindsEntry>,
  ): IAutoMovieRenderInspectionMarkSet[] {
    return [...sets].map(
      ([anchor, marks]: [
        THREE.Object3D | null,
        readonly IAutoMovieMark[],
      ]): IAutoMovieRenderInspectionMarkSet => ({
        anchor,
        marks: marks.map(
          (mark: IAutoMovieMark): { mark: IAutoMovieMark; color: number } => ({
            mark,
            color: mark.flagged
              ? INSPECTION_PALETTE.flagged
              : kinds.get(mark.kind)!.color,
          }),
        ),
      }),
    );
  }
  const shownObjects: IAutoMovieRenderInspectionPath[] = drawn.filter(
    (entry: IAutoMovieRenderInspectionPath): boolean =>
      selectsObject(entry.path, entry.object),
  );
  const shownMeshes: AutoMovieRenderInspectionGeometry.IMeasuredMesh[] =
    meshes.filter(
      ({
        path,
        mesh,
      }: AutoMovieRenderInspectionGeometry.IMeasuredMesh): boolean =>
        selectsObject(path, mesh),
    );
  const objectPaths: string[] = [
    ...new Set<string>(
      shownObjects.map(
        (entry: IAutoMovieRenderInspectionPath): string => entry.path,
      ),
    ),
  ];
  const surfaces: IAutoMovieInspectionLegendEntry[] = surfaceLegend(
    request,
    shownMeshes.length,
  );

  const undo: (() => void)[] = [];
  try {
    // Isolation: off every layer, which leaves the objects beneath as selected.
    const masks: Map<THREE.Object3D, number> = new Map<
      THREE.Object3D,
      number
    >();
    undo.push((): void => {
      for (const [object, mask] of masks) object.layers.mask = mask;
    });
    for (const { path, object } of drawn)
      if (
        !selectsObject(path, object) ||
        (!request.surface && isMesh(object))
      ) {
        masks.set(object, object.layers.mask);
        object.layers.mask = 0;
      }

    // Shade: the override owns its own failure, so the undo is recorded once it stands.
    const shade: IApplyInspectionShade = applyInspectionShade({
      scene,
      shade: request.shade,
      depth: request.depth,
      pose: request.pose,
    });
    undo.push(shade.restore);

    // Colours: the meshes the request colours take their colour over the shade.
    if (request.color.length !== 0)
      undo.push(
        colorInspectionObjects({
          meshes: shownMeshes.map(
            ({
              path,
              mesh,
            }: AutoMovieRenderInspectionGeometry.IMeasuredMesh): AutoMovieRenderInspectionMaterial.IColorObjectsMesh => ({
              path,
              identity: identityOf(mesh),
              mesh,
            }),
          ),
          shade: request.shade,
          color: request.color,
        }),
      );

    // Marks: one group at the scene root holding the measured marks and the current supplied ones.
    const group: THREE.Group = new THREE.Group();
    scene.add(group);
    undo.push((): void => {
      scene.remove(group);
    });
    let current: IInspectionChosen = choose(supplied);
    let kinds: Map<string, IAutoMovieInspectionKindStyle> =
      resolveInspectionColors({
        marks: [...current.marks, ...ownMarks],
        reserved,
        recolor: request.color,
      });
    const own: IAutoMovieRenderInspectionOverlay = buildInspectionMarks(
      paint(
        measured.map(
          (
            set: IAutoMovieRenderInspectionMeasured,
          ): [THREE.Object3D, IAutoMovieMark[]] => [
            set.anchor,
            set.marks.filter((mark: IAutoMovieMark): boolean =>
              selects(mark.path),
            ),
          ],
        ),
        kinds,
      ),
      style,
    );
    undo.push(own.dispose);
    group.add(own.object);
    let overlay: IAutoMovieRenderInspectionOverlay = buildInspectionMarks(
      paint(current.sets, kinds),
      style,
    );
    undo.push((): void => overlay.dispose());
    group.add(overlay.object);

    // Underlay: the reference image on the floor, in the inspection's own group.
    if (
      request.underlay !== null &&
      underlayTexture !== null &&
      underlayPlacement !== null
    ) {
      const plane: IInspectionUnderlay = createInspectionUnderlay(
        request.underlay,
        underlayPlacement,
        underlayTexture,
      );
      undo.push(plane.dispose);
      group.add(plane.object);
    }

    // Section: the cut and the restore of the clipping state it borrows belong to the section owner.
    const renderer: IAutoMovieRenderSectionRenderer = props.renderer ?? {
      localClippingEnabled: false,
    };
    if (request.section !== null)
      undo.push(
        applyInspectionSection({
          scene,
          renderer,
          section: request.section,
        }),
      );

    // The legend and the selection are rewritten in place whenever the supplied marks change.
    const legend: IAutoMovieInspectionLegendEntry[] = [];
    const selected: string[] = [];
    function describe(): void {
      const marks: IAutoMovieMark[] = [...current.marks, ...ownMarks];
      legend.splice(
        0,
        legend.length,
        ...mergeInspectionLegends([
          legendInspectionMarks(marks, kinds),
          surfaces,
          underlayLegend(request, underlayPlacement),
        ]),
      );
      selected.splice(
        0,
        selected.length,
        ...objectPaths,
        ...new Set<string>(
          marks.map((mark: IAutoMovieMark): string => mark.path),
        ),
      );
    }
    describe();

    let size: [number, number] | null = null;
    function update(marks?: readonly IAutoMovieMark[]): void {
      if (marks !== undefined) {
        // Check the new marks before the current ones are released.
        const next: IInspectionChosen = choose(marks);
        const nextKinds: Map<string, IAutoMovieInspectionKindStyle> =
          resolveInspectionColors({
            marks: [...next.marks, ...ownMarks],
            reserved,
            recolor: request.color,
          });
        const built: IAutoMovieRenderInspectionOverlay = buildInspectionMarks(
          paint(next.sets, nextKinds),
          style,
        );
        if (request.section !== null)
          applySectionPlanes({
            renderer,
            root: built.object,
            planes: [request.section],
          });
        if (size !== null) built.resize(size[0], size[1]);
        overlay.dispose();
        overlay = built;
        group.add(overlay.object);
        current = next;
        kinds = nextKinds;
        describe();
      }
      shade.update();
      scene.updateMatrixWorld();
      for (const set of measured) set.refresh();
      own.update();
      overlay.update();
    }
    update();

    // The drawn marks with the objects their frames belong to, for labels and focus.
    function placed(): IInspectionPlaced[] {
      return [
        ...[...current.sets].flatMap(
          ([anchor, marks]: [
            THREE.Object3D | null,
            IAutoMovieMark[],
          ]): IInspectionPlaced[] =>
            marks.map((mark: IAutoMovieMark): IInspectionPlaced => ({ mark, anchor })),
        ),
        ...measured.flatMap(
          (set: IAutoMovieRenderInspectionMeasured): IInspectionPlaced[] =>
            set.marks
              .filter((mark: IAutoMovieMark): boolean => selects(mark.path))
              .map(
                (mark: IAutoMovieMark): IInspectionPlaced => ({
                  mark,
                  anchor: set.anchor,
                }),
              ),
        ),
      ];
    }

    return {
      legend,
      selected,
      update,
      labels: (
        camera: THREE.Camera,
        width: number,
        height: number,
        scale: number,
      ): IAutoMovieInspectionLabelPlacement =>
        placeInspectionLabels({
          boxes: measureInspectionPaths({
            objects: shownObjects,
            marks: placed(),
            choose: (path: string): boolean =>
              request.label.some((pattern: string): boolean =>
                matchInspectionIdentity(path, identify(path), pattern),
              ),
          }),
          camera,
          width,
          height,
          scale,
        }),
      resize: (width: number, height: number): void => {
        if (width <= 0 || height <= 0)
          throw new Error(
            `Inspection target ${width} x ${height} is not a positive size`,
          );
        size = [width, height];
        own.resize(width, height);
        overlay.resize(width, height);
      },
      bounds: (
        focus?: IAutoMovieInspectionFocus | null,
      ): IAutoMovieRenderViewerSubjectBounds | null =>
        focus === undefined || focus === null
          ? measureInspectionBounds(scene)
          : focusRenderInspection({
              focus,
              objects: shownObjects,
              marks: placed(),
            }),
      restore: restoreSceneRenderModeOnce((): void =>
        restoreRenderModeState([...undo].reverse()),
      ),
    };
  } catch (error) {
    return restoreRenderModeState([...undo].reverse(), { error });
  }
}
