import { AutoMovieEnginePhysicalGeometry } from "@automovie/engine";
import type {
  IAutoMovieInspectionDiagnostics,
  IAutoMovieMark,
  IAutoMovieModelPart,
  IAutoMoviePreparePhysicalGeometry,
  IAutoMovieTransform,
} from "@automovie/interface";
import {
  AutoMovieRenderInspection,
  AutoMovieRenderSceneLayout,
  AutoMovieRenderSceneMotion,
  AutoMovieRenderThreeKind,
  type IAutoMovieRenderDrawScene,
  type IAutoMovieRenderDrawSubject,
  type IAutoMovieRenderModelObject,
} from "@automovie/render";
import * as THREE from "three";

import { AutoMovieArchetypeMarks } from "../core/AutoMovieArchetypeMarks";
import { archetypeCaptureCatalog } from "./internal/archetypeCaptureCatalog";
import { archetypeQuadrupedMarks } from "./internal/archetypeQuadrupedMarks";
import type { ArchetypeCaptureSubjectFactory } from "./internal/capture-subjects/ArchetypeCaptureSubjectFactory";
import type { IArchetypeCaptureMember } from "./internal/capture-subjects/IArchetypeCaptureMember";
import type { IArchetypeCaptureSubject } from "./internal/capture-subjects/IArchetypeCaptureSubject";
import { requireArchetypeFixture } from "../internal/seeded-parameters/requireArchetypeFixture";

/**
 * The archetypes as the subjects a draw-only page offers, for `automovie
 * capture --module src/executable/subjects.ts` and the inspector: every subject
 * of `archetypeCaptureCatalog`, by its name.
 *
 * Each subject holds one or several archetypes, each built by `render`'s
 * `buildModel` with its parts named by their ids under an object named after
 * the member inside the group `set`, several set along a diagonal 0.15 of the
 * largest member's diagonal apart so that a front and a side view each show
 * every member apart, on a light background under an ambient light and one key
 * light, over a floor grid named `ground` whose cell is the length of 1, 2.5 or
 * 5 times a power of ten metres nearest an eighth of that diagonal, so a bee's
 * cells are millimetres and an aircraft's metres. Its affordances are marks of
 * the kinds `affordance/<kind>` from `AutoMovieArchetypeMarks`, so `--marks
 * affordance/*` draws every contact frame and extent over the model. A still
 * archetype lasts one frame; a ridden one lasts its ride, and seeking rebuilds
 * the model at that second under its root's placement. The delivery camera
 * stands three-quarters to the front; the instrument's named views, fitted to
 * what is drawn, are how it is read. The props are not read.
 *
 * Quadrupeds with a neutral reference also expose native `rig/*` marks: bar
 * axes and joints, independently carried parent attachments, lowest
 * primitive-height rulers and sole supports. Rest consumers additionally supply
 * their same-sample terminal goals and goal-error segments. `surface=false`
 * draws these marks alone; `xray=true` explicitly shows them through surfaces.
 * These are model-space observations anchored to the same current member object
 * that drawing uses, including its ride/layout transform.
 *
 * ```powershell
 * pnpm capture --subject seats --views "three-quarter@focus=set/seat-office;right@ortho@focus=set/seat-office" --marks "affordance/*"
 * ```
 */
export function subjects(): Readonly<
  Record<string, IAutoMovieRenderDrawSubject>
> {
  return Object.fromEntries(
    Object.entries(archetypeCaptureCatalog()).map(
      ([name, create]: [string, ArchetypeCaptureSubjectFactory]): [
        string,
        IAutoMovieRenderDrawSubject,
      ] => [
        name,
        {
          create: async (): Promise<IAutoMovieRenderDrawScene> => build(
            name,
            create(),
            ENTITY_INSPECTION_SUBJECTS.has(name)
              ? await AutoMovieEnginePhysicalGeometry.prepare()
              : undefined,
          ),
        },
      ],
    ),
  );
}

/** The stock rest and articulation pairs whose acceptance includes collision. */
const ENTITY_INSPECTION_SUBJECTS: ReadonlySet<string> = new Set([
  "aircraft",
  "bird",
  "fish",
  "flower",
  "grass",
  "helicopter",
  "insect",
  "shrub",
  "snake",
]);

/*
 * Width and height of every picture drawn, pixels: square, because an archetype
 * is read from all sides.
 */
const RASTER: number = 960;

/*
 * Floor grid cells per diagonal of the largest member: the cell, a scale to
 * judge heights against, is the length of 1, 2.5 or 5 times a power of ten
 * metres nearest that share, so a bee and an aircraft both read against a
 * handful of cells whose length is named at a glance.
 */
const GRID_CELLS: number = 8;

/*
 * Gap between neighbouring members along X and along Z, as a share of the
 * largest member's diagonal, so members of any size stand apart alike: about
 * 0.35 m beside a sofa, the furniture's spacing before the share.
 */
const GAP: number = 0.15;

/*
 * Margin the floor keeps round everything drawn, as a share of the largest
 * member's diagonal.
 */
const MARGIN: number = 0.05;

/*
 * Frames per second of a moving subject's clock.
 */
const FPS: number = 30;

/*
 * Build one subject's scene.
 */
function build(
  name: string,
  entry: IArchetypeCaptureSubject,
  geometry: IAutoMoviePreparePhysicalGeometry.IQueries | undefined,
): IAutoMovieRenderDrawScene {
  const scene: THREE.Scene = new THREE.Scene();
  scene.background = new THREE.Color(0xeef1f5);
  scene.add(new THREE.AmbientLight(0xffffff, 0.75));
  const key: THREE.DirectionalLight = new THREE.DirectionalLight(0xffffff, 1.8);
  key.position.set(1.5, 3, 2.5);
  scene.add(key, key.target);

  // Every member hangs under one group, so a sweep over `set/*` draws each alone.
  const set: THREE.Group = new THREE.Group();
  set.name = "set";
  scene.add(set);

  // Each member's bounds at its first second, and the largest diagonal, which scales the gap, the margin and the grid.
  const boxes: THREE.Box3[] = entry.members.map(
    (member: IArchetypeCaptureMember): THREE.Box3 => {
      const probe: IAutoMovieRenderModelObject =
        AutoMovieRenderSceneLayout.buildModel(member.at(0).archetype);
      const box: THREE.Box3 = new THREE.Box3().setFromObject(probe.object);
      release(probe);
      return box;
    },
  );
  const scale: number = Math.max(
    0,
    ...boxes.map((box: THREE.Box3): number =>
      box.getSize(new THREE.Vector3()).length(),
    ),
  );
  if (!(scale > 0))
    throw new Error("A capture subject draws nothing to lay out and frame.");

  // Members stand along a diagonal, each clear of the others along both X and Z, so a front and a side view each show every member apart.
  const offsets: IBuildOffset[] = [];
  const arrows: number[] = [];
  let cursor: number = 0;
  let depth: number = 0;
  for (const box of boxes) {
    offsets.push(
      entry.members.length === 1
        ? { x: 0, z: 0 }
        : { x: cursor - box.min.x, z: depth - box.min.z },
    );
    arrows.push(
      Math.max(
        0.015,
        Math.min(
          AutoMovieArchetypeMarks.ARROW,
          0.35 * box.getSize(new THREE.Vector3()).length(),
        ),
      ),
    );
    cursor += box.max.x - box.min.x + GAP * scale;
    depth += box.max.z - box.min.z + GAP * scale;
  }

  // A still retains its bound parts. A timed subject can move the root and rebuild its parts.
  const diagnostics: ReturnType<typeof archetypeQuadrupedMarks>[] =
    entry.members.map(
      (
        member: IArchetypeCaptureMember,
      ): ReturnType<typeof archetypeQuadrupedMarks> =>
        archetypeQuadrupedMarks(member.reference),
    );
  let current: IAutoMovieRenderModelObject[] = [];
  let marks: IAutoMovieMark[] = [];
  function place(seconds: number): THREE.Object3D[] {
    if (entry.duration === undefined && current.length > 0)
      return current.map(
        (built: IAutoMovieRenderModelObject): THREE.Object3D => built.object,
      );
    for (const built of current) release(built);
    current = [];
    marks = [];
    try {
      entry.members.forEach(
        (member: IArchetypeCaptureMember, index: number): void => {
          const posed: ReturnType<IArchetypeCaptureMember["at"]> =
            member.at(seconds);
          const placement: IAutoMovieTransform = {
            translation: {
              x: (posed.placement?.translation.x ?? 0) + offsets[index]!.x,
              y: posed.placement?.translation.y ?? 0,
              z: (posed.placement?.translation.z ?? 0) + offsets[index]!.z,
            },
            rotation: posed.placement?.rotation ?? { x: 0, y: 0, z: 0, w: 1 },
            scale: { x: 1, y: 1, z: 1 },
          };
          const observed: readonly IAutoMovieMark[] = [
            ...diagnostics[index]!(
              posed.archetype,
              `set/${member.name}`,
              posed.goals,
            ),
            ...AutoMovieArchetypeMarks.of(
              `set/${member.name}`,
              posed.archetype.affordances,
              placement,
              arrows[index]!,
            ),
          ];
          const built: IAutoMovieRenderModelObject =
            geometry === undefined
              ? AutoMovieRenderSceneLayout.buildModel(posed.archetype)
              : buildArticulatedMember(posed.archetype);
          built.object.name = member.name;
          built.object.position.set(
            placement.translation.x,
            placement.translation.y,
            placement.translation.z,
          );
          built.object.quaternion.set(
            placement.rotation.x,
            placement.rotation.y,
            placement.rotation.z,
            placement.rotation.w,
          );
          built.object.updateMatrixWorld(true);
          set.add(built.object);
          set.updateMatrixWorld(true);
          current.push(built);
          marks.push(...observed);
        },
      );
    } catch (error) {
      for (const built of current) release(built);
      current = [];
      marks = [];
      throw error;
    }
    return current.map(
      (built: IAutoMovieRenderModelObject): THREE.Object3D => built.object,
    );
  }

  // The floor under everything drawn at any second, and the delivery camera framing it.
  const duration: number = entry.duration ?? 1 / FPS;
  const extent: THREE.Box3 = new THREE.Box3();
  const samples: number = entry.duration === undefined ? 1 : 24;
  for (let k: number = 0; k < samples; k++)
    for (const object of place((duration * k) / Math.max(1, samples - 1)))
      extent.expandByObject(object);
  place(0);
  extent.expandByPoint(new THREE.Vector3(extent.min.x, 0, extent.min.z));
  extent.expandByScalar(MARGIN * scale);
  const cell: number = roundLength(scale / GRID_CELLS);
  const lines: number[] = [];
  for (
    let k: number = Math.ceil(extent.min.x / cell);
    k * cell <= extent.max.x;
    k++
  )
    lines.push(k * cell, 0, extent.min.z, k * cell, 0, extent.max.z);
  for (
    let k: number = Math.ceil(extent.min.z / cell);
    k * cell <= extent.max.z;
    k++
  )
    lines.push(extent.min.x, 0, k * cell, extent.max.x, 0, k * cell);
  const grid: THREE.LineSegments = new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute(
      "position",
      new THREE.Float32BufferAttribute(lines, 3),
    ),
    new THREE.LineBasicMaterial({ color: 0xc3c8d0 }),
  );
  grid.name = "ground";
  scene.add(grid);

  const centre: THREE.Vector3 = extent.getCenter(new THREE.Vector3());
  const size: number = extent.getSize(new THREE.Vector3()).length();
  const camera: THREE.PerspectiveCamera = new THREE.PerspectiveCamera(
    35,
    1,
    Math.max(0.005, size / 100),
    size * 10,
  );
  camera.position
    .copy(centre)
    .add(
      new THREE.Vector3(0.6, 0.45, 1).normalize().multiplyScalar(size * 1.7),
    );
  camera.lookAt(centre);
  camera.updateMatrixWorld(true);
  return {
    scene,
    camera,
    durationSeconds: duration,
    fps: FPS,
    width: RASTER,
    height: RASTER,
    instants: entry.instants?.map(({ time, label }) => ({
      seconds: time,
      label,
    })),
    marks: (): readonly IAutoMovieMark[] => marks,
    ...(geometry === undefined ? {} : {
      inspectPlaced: (sample: IAutoMovieRenderDrawScene.IPlacedSample): IAutoMovieInspectionDiagnostics => ({
        scope: name,
        time: sample.time,
        ...AutoMovieRenderInspection.observePlacedSceneCollisions({
          time: sample.time,
          layers: [{ id: name, root: set, localSeconds: sample.time.filmTime, required: true }],
          geometry,
          refinement: "region",
          // A stock pair has bounded part counts. Inspect the entire pair,
          // including the normal renderer obligations for articulated parts.
          limits: {
            comparisons: Infinity,
            posedVertices: Infinity,
            surfaceTriangles: Infinity,
            sweptCells: 0,
          },
        }),
      }),
    }),
    seek: async (seconds: number): Promise<void> => {
      place(seconds);
    },
    dispose: (): void => {
      for (const built of current) release(built);
      grid.geometry.dispose();
      for (const material of [grid.material].flat()) material.dispose();
    },
  };
}

/** Draw a fixed member with its collision assembly bound before posing. */
function buildArticulatedMember(
  posed: ReturnType<IArchetypeCaptureMember["at"]>["archetype"],
): IAutoMovieRenderModelObject {
  const neutral: typeof posed = requireArchetypeFixture(posed.articulate({}));
  if (
    posed.parts.length !== neutral.parts.length ||
    posed.parts.some(
      (part: IAutoMovieModelPart, index: number): boolean =>
        part.id !== neutral.parts[index]!.id ||
        part.geometry !== neutral.parts[index]!.geometry,
    )
  )
    throw new Error(
      "Placed capture requires fixed geometry across articulation",
    );
  const built: IAutoMovieRenderModelObject =
    AutoMovieRenderSceneLayout.buildModel(neutral);
  for (const part of posed.parts)
    if (part.transform !== null)
      AutoMovieRenderSceneMotion.applyTransform(
        built.parts.get(part.id)!,
        part.transform,
      );
  return built;
}

/*
 * The length of 1, 2.5 or 5 times a power of ten metres nearest a positive
 * length on a logarithmic scale.
 */
function roundLength(length: number): number {
  const decade: number = 10 ** Math.floor(Math.log10(length));
  return [1, 2.5, 5, 10]
    .map((step: number): number => step * decade)
    .reduce(
      (best: number, candidate: number): number =>
        Math.abs(Math.log(candidate / length)) <
        Math.abs(Math.log(best / length))
          ? candidate
          : best,
    );
}

/*
 * Take a built model out of its parent and release its geometry and materials.
 */
function release(built: IAutoMovieRenderModelObject): void {
  built.object.removeFromParent();
  built.object.traverse((object: THREE.Object3D): void => {
    // three's literal class flag tells a mesh, whose resources are its own.
    if (!AutoMovieRenderThreeKind.isMesh(object)) return;
    object.geometry.dispose();
    for (const material of [object.material].flat()) material.dispose();
  });
}

interface IBuildOffset {
  x: number;
  z: number;
}
