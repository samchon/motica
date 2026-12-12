import {
  AutoMovieRenderFrameGrid,
  AutoMovieRenderHumanPolygon,
  AutoMovieRenderInspectionOverlay,
  AutoMovieRenderSceneLayout,
  AutoMovieRenderSceneRenderMode,
  AutoMovieRenderSceneResource,
  type IAutoMovieRenderModelObject,
} from "@automovie/render";
import type { IAutoMovieError, IAutoMovieRenderSoftPropFrame } from "@automovie/interface";
import * as THREE from "three";

import { BakedClient } from "../../baked/BakedClient";
import {
  SceneTrack,
  SceneArchetype,
  playgroundRefusal,
  scenePracticalLight,
} from "@automovie/gallery";
import type {
  IPlaygroundComposition,
  IPlaygroundRefusal,
  ITake,
  IScene,
} from "@automovie/gallery";
import type { TakeClient } from "../../takes/TakeClient";
import { computeSceneTake } from "../computeSceneTake";
import { expandSceneTrackBounds } from "../internal/scene-bounds/expandSceneTrackBounds";
import type { IScenePlaybackFigure } from "../internal/scene-playback/IScenePlaybackFigure";
import type { IScenePlaybackProp } from "../internal/scene-playback/IScenePlaybackProp";
import { bindScenePropTargets } from "../internal/scene-playback/bindScenePropTargets";
import { bindSceneWater } from "../internal/scene-playback/bindSceneWater";
import { poseSceneFigures } from "../internal/scene-playback/poseSceneFigures";
import { poseSceneProps } from "../internal/scene-playback/poseSceneProps";
import { withSceneFractureParts } from "../internal/scene-playback/withSceneFractureParts";
import type { IScenePlayer } from "../structures/IScenePlayer";

/**
 * Plays a take the take worker computed: the polygon man of every performer,
 * drawn by `@automovie/render` from the take's rest bones, and every placed
 * archetype, posed at any second from the take's track. This module computes no
 * motion and imports neither the motion nor the Human package.
 */
export namespace ScenePlayer {
  /** Metres between the floor grid's lines. */
  const CELL: number = 0.5;

  /** The directions, from the action's middle, each named view looks from. */
  const VIEWS: Readonly<Record<IScene.ICamera["view"], THREE.Vector3>> = {
    "three-quarter": new THREE.Vector3(0.62, 0.42, 0.66).normalize(),
    front: new THREE.Vector3(0, 0.28, 1).normalize(),
    side: new THREE.Vector3(1, 0.28, 0).normalize(),
    top: new THREE.Vector3(0, 1, 0.02).normalize(),
  };

  /**
   * Compute one take of a scene and build its player.
   *
   * Retain the take worker's refusal and build its playable value when the
   * author requested a preview.
   *
   * @param scene The scene's record.
   * @param take The take's index.
   * @param signal Aborted when the view stops waiting.
   * @param baked Where the first take was baked, which plays from its bytes; a
   *   take never baked is computed instead.
   * @param preview Whether to play a refused value with its diagnostics.
   * @returns The player or the take worker's refusal and its drawable preview.
   * @throws {Error} When the worker fails, a baked take is broken, or `signal` aborts.
   */
  export async function load(
    scene: IScene,
    take: number,
    signal?: AbortSignal,
    baked?: BakedClient.Kind,
    preview?: boolean,
  ): Promise<IScenePlayer.IResult> {
    // A take the build computed plays at once; the worker computes it only
    // when the site was served without a bake.
    if (baked !== undefined && take === 0) {
      let read: ITake | null = null;
      try {
        read = await BakedClient.take(baked, scene.id);
      } catch (error: unknown) {
        // Only a take that was never baked falls back; a broken one fails.
        if (!(error instanceof Error) || error.name !== BakedClient.MISSING)
          throw error;
      }
      if (signal?.aborted === true)
        throw new DOMException("The view stopped waiting.", "AbortError");
      if (read !== null) return build(scene, read);
    }
    const result: TakeClient.Result = await computeSceneTake(
      scene,
      take,
      signal,
      preview,
    );
    if (result.kind === "take") return build(scene, result.take);
    return preview === true && result.value !== null
      ? build(scene, result.value, result.refusal)
      : { success: false, value: null, refusal: result.refusal };
  }

  /** Build the scene of a computed take. */
  function build(record: IScene, take: ITake, prior?: IPlaygroundRefusal): IScenePlayer.IResult {
    const track: SceneTrack.ITrack = take.track;
    const reader: SceneTrack.IReader = SceneTrack.prepare(track);
    const { width, offsets }: SceneTrack.IReader = reader;
    if (
      take.duration < 0 ||
      track.fps <= 0 ||
      track.frames < 1 ||
      (track.duration !== undefined &&
        (track.duration !== take.duration ||
          track.frames !==
            AutoMovieRenderFrameGrid.last(take.duration, track.fps) + 1)) ||
      width === 0 ||
      track.orders.length !== take.figures.length + take.props.length ||
      track.orders.some((order: string[]): boolean => order.length === 0) ||
      track.values.length !== track.frames * width
    )
      throw new Error(`The scene ${record.id} has no trackable take.`);
    const scene: THREE.Scene = new THREE.Scene();
    const style: CSSStyleDeclaration = getComputedStyle(
      document.documentElement,
    );
    scene.background = new THREE.Color(
      style.getPropertyValue("--am-viewport").trim() || "#e9e6df",
    );
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8d8a83, 1.2));
    const sun: THREE.DirectionalLight = new THREE.DirectionalLight(
      0xffffff,
      1.5,
    );
    sun.position.set(2, 4, 3);
    scene.add(sun);
    const disposers: (() => void)[] = [];

    // Each figure under the matrix that puts Human's own frame in the world.
    reader.seek(0);
    const reflect: THREE.Matrix4 = new THREE.Matrix4().fromArray(
      take.reflection,
    );
    const figures: IScenePlaybackFigure[] = take.figures.map(
      (figure: ITake.IFigure, i: number): IScenePlaybackFigure => {
        const offset: number = offsets[i]!;
        const posed: SceneTrack.IPlacement[] = track.orders[i]!.map(
          (bone: string, entry: number): SceneTrack.IPlacement => {
            const placement: SceneTrack.IPlacement = {
              bone,
              position: { x: 0, y: 0, z: 0 },
              rotation: { x: 0, y: 0, z: 0, w: 1 },
            };
            reader.read(offset + entry * SceneTrack.STRIDE, placement);
            return placement;
          },
        );
        const drawing: AutoMovieRenderHumanPolygon.IDrawing =
          AutoMovieRenderHumanPolygon.build({ bones: figure.bones, posed });
        const group: THREE.Group = new THREE.Group();
        group.matrixAutoUpdate = false;
        group.matrix.copy(reflect);
        group.add(drawing.object);
        scene.add(group);
        disposers.push((): void => drawing.dispose());
        return { offset, pose: { posed }, drawing };
      },
    );

    // Each prop as its archetype, moved by its frame.
    const objects: readonly IPlaygroundComposition.IObject[] =
      record.composition?.objects ?? [];
    const waterSubjects: ReadonlySet<string> = new Set(take.water?.map(({ subject }) => subject));
    const cloth = take.cloth;
    const textiles = take.textiles ?? [];
    const softTracks: (ITake.ICloth & Pick<ITake.ITextile, "cordRadius">)[] =
      cloth === undefined ? textiles : [cloth, ...textiles];
    const hiddenParts = new Map<string, string>();
    for (const textile of textiles) {
      hiddenParts.set(textile.subject, textile.part);
      if (textile.staff !== undefined) hiddenParts.set(textile.staff, "panel");
    }
    const clothDrape = softTracks.length === 0
      ? undefined
      : AutoMovieRenderSceneLayout.buildSoftProps(scene);
    let drawnCloth: number = 0;
    function softFrame(index: number): IAutoMovieRenderSoftPropFrame[] {
      return softTracks.flatMap(({ subject, status, topology, frames, cordRadius }) => {
        const frame = frames[index];
        return frame === undefined ? [] : [{
          subject,
          status,
          surface: { ...frame, mesh: { ...topology, ...frame.mesh, skin: null } },
          ...(cordRadius === undefined ? {} : { cordRadius }),
        }];
      });
    }
    if (clothDrape !== undefined) {
      clothDrape.update(softFrame(0));
      disposers.push(clothDrape.dispose);
    }
    const drawWater: ((frame: number) => void) | undefined =
      bindSceneWater(scene, take, disposers);
    const fractures = new Map(take.fractures?.map((fracture) => [fracture.subject, fracture]));
    const replacements: ((seconds: number) => void)[] = [];
    const lightErrors: IAutoMovieError[] = [];
    const lightsByProp = new Map<string, IScene.IPracticalLight[]>();
    for (const light of record.practicalLights ?? []) {
      const entries = lightsByProp.get(light.prop);
      if (entries === undefined) lightsByProp.set(light.prop, [light]);
      else entries.push(light);
    }
    const props: IScenePlaybackProp[] = take.props.map(
      (subject: string, i: number): IScenePlaybackProp => {
        const placed: IPlaygroundComposition.IObject | undefined = objects.find(
          (o: IPlaygroundComposition.IObject): boolean => o.subject === subject,
        );
        const group: THREE.Group = new THREE.Group();
        const order: string[] = track.orders[figures.length + i]!;
        const offset: number = offsets[figures.length + i]!;
        let bindings: IScenePlaybackProp["bindings"] = [
          { target: group, offset },
        ];
        const lights: ((seconds: number) => void)[] = [];
        if (placed !== undefined && !waterSubjects.has(subject) && cloth?.subject !== subject) {
          const archetype: SceneArchetype.Model = SceneArchetype.drawn(
            placed,
            take.figures,
          );
          const fracture = fractures.get(subject);
          const model: IAutoMovieRenderModelObject =
            AutoMovieRenderSceneLayout.buildModel(withSceneFractureParts(archetype, fracture));
          if (fracture !== undefined && !("partition" in fracture)) {
            const intact = archetype.parts.map(({ id }) => model.parts.get(id)!);
            const shards = fracture.parts.map(({ id }) => model.parts.get(id)!);
            const visibleFrom: number = "impact" in fracture ? fracture.impact : fracture.from;
            replacements.push((seconds): void => {
              const broken = seconds >= visibleFrom;
              for (const part of intact) part.visible = !broken;
              for (const part of shards) part.visible = broken;
            });
          }
          const hidden = hiddenParts.get(subject);
          if (hidden !== undefined) {
            const rest = model.parts.get(hidden);
            if (rest !== undefined) rest.visible = false;
          }
          group.add(model.object);
          bindings = bindScenePropTargets(order, offset, group, model.parts);
          for (const light of lightsByProp.get(subject) ?? []) {
            const binding = scenePracticalLight(group, archetype, take.timeline, light);
            if (binding.success) lights.push(binding.value);
            else lightErrors.push(...binding.errors);
          }
          lightsByProp.delete(subject);
          disposers.push(
            AutoMovieRenderSceneResource.createSubtreeRetirement(model.object),
          );
        }
        scene.add(group);
        return { bindings, lights };
      },
    );
    for (const prop of lightsByProp.keys())
      lightErrors.push({
        domain: "constraint", kind: "type", severity: "error",
        path: "practicalLights.prop", value: prop, location: { subject: prop },
        expected: "a placed prop with a supported emitter",
        reason: `No displayed prop named "${prop}" can host this practical light`,
        fix: "Choose a displayed prop with a fixed emitter.",
      });

    // One workspace row for every prop entry a seek decodes.
    const propTransform: SceneTrack.ITransform = {
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    };
    let filmTime: number = 0;
    function seek(seconds: number): void {
      filmTime = seconds;
      reader.seek(seconds);
      poseSceneFigures(reader, figures);
      poseSceneProps(reader, props, seconds, propTransform);
      for (const replace of replacements) replace(seconds);
      if (drawWater !== undefined || clothDrape !== undefined) {
        const frame: number = AutoMovieRenderFrameGrid.nearest(
          seconds, take.duration, track.fps, track.frames - 1,
        );
        drawWater?.(frame);
        if (clothDrape !== undefined && frame !== drawnCloth) {
          clothDrape.update(softFrame(frame));
          drawnCloth = frame;
        }
      }
    }
    poseSceneProps(reader, props, 0, propTransform);
    for (const replace of replacements) replace(0);

    // Start with the drawn bodies and props, then include every recorded
    // position. Interpolated positions lie between the recorded endpoints.
    const box: THREE.Box3 = new THREE.Box3().setFromObject(scene);
    expandSceneTrackBounds(
      box,
      track.values,
      reader,
      figures.length,
      reflect,
    );
    const point: THREE.Vector3 = new THREE.Vector3();
    for (const water of take.water ?? []) {
      for (const { bounds } of water.surfaces)
        if (bounds !== null) {
          box.expandByPoint(point.set(bounds.min.x, bounds.min.y, bounds.min.z));
          box.expandByPoint(point.set(bounds.max.x, bounds.max.y, bounds.max.z));
        }
      for (const spray of water.spray ?? [])
        for (const { position } of spray?.particles ?? [])
          box.expandByPoint(point.set(position.x, position.y, position.z));
    }
    for (const { bounds } of cloth?.frames ?? [])
      if (bounds !== null) {
        box.expandByPoint(point.set(bounds.min.x, bounds.min.y, bounds.min.z));
        box.expandByPoint(point.set(bounds.max.x, bounds.max.y, bounds.max.z));
      }
    box.min.y = Math.min(0, box.min.y);
    const centre: THREE.Vector3 = box.getCenter(new THREE.Vector3());
    const floor: THREE.Box3 = box.clone().expandByScalar(1);
    const lines: number[] = [];
    for (
      let x: number = Math.ceil(floor.min.x / CELL) * CELL;
      x <= floor.max.x;
      x += CELL
    )
      lines.push(x, 0, floor.min.z, x, 0, floor.max.z);
    for (
      let z: number = Math.ceil(floor.min.z / CELL) * CELL;
      z <= floor.max.z;
      z += CELL
    )
      lines.push(floor.min.x, 0, z, floor.max.x, 0, z);
    const grid: THREE.LineSegments = new THREE.LineSegments(
      new THREE.BufferGeometry().setAttribute(
        "position",
        new THREE.Float32BufferAttribute(lines, 3),
      ),
      new THREE.LineBasicMaterial({
        color: new THREE.Color(
          style.getPropertyValue("--am-viewport-grid").trim() || "#c9c4ba",
        ),
      }),
    );
    scene.add(grid);
    disposers.push((): void => {
      grid.geometry.dispose();
      (grid.material as THREE.Material).dispose();
    });

    // The camera stands where the record's view looks from, just far enough
    // for the action's box to fit the frame at the camera's aspect, which a
    // view sets to its canvas's shape: the box's corners are measured along
    // the view's own right and up, so a tall single figure and a wide pair
    // are both framed closely, with a tenth to spare.
    const bounds: THREE.Sphere = box.getBoundingSphere(new THREE.Sphere());
    const fieldOfView: number = 35;
    const aspect: number = 16 / 9;
    const tangent: number = Math.tan(THREE.MathUtils.degToRad(fieldOfView / 2));
    const corners: THREE.Vector3[] = [0, 1, 2, 3, 4, 5, 6, 7].map(
      (i: number): THREE.Vector3 =>
        new THREE.Vector3(
          i & 1 ? box.max.x : box.min.x,
          i & 2 ? box.max.y : box.min.y,
          i & 4 ? box.max.z : box.min.z,
        ).sub(centre),
    );
    function fit(toward: THREE.Vector3, ratio: number): number {
      if (record.camera.distance !== undefined) return record.camera.distance;
      const right: THREE.Vector3 = new THREE.Vector3(0, 1, 0)
        .cross(toward)
        .normalize();
      if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
      const up: THREE.Vector3 = toward.clone().cross(right).normalize();
      let needed: number = 0;
      for (const corner of corners) {
        const near: number = corner.dot(toward);
        needed = Math.max(
          needed,
          Math.abs(corner.dot(up)) / tangent + near,
          Math.abs(corner.dot(right)) / (tangent * ratio) + near,
        );
      }
      return needed * 1.1;
    }
    const camera: THREE.PerspectiveCamera = new THREE.PerspectiveCamera(
      fieldOfView,
      aspect,
      0.05,
      fit(VIEWS["top"], aspect) +
        fit(VIEWS["side"], aspect) +
        bounds.radius * 4,
    );
    function frame(view: IScene.ICamera["view"]): void {
      camera.position
        .copy(centre)
        .addScaledVector(VIEWS[view], fit(VIEWS[view], camera.aspect));
      camera.lookAt(centre);
    }
    frame(record.camera.view);

    const warnings = take.warnings ?? prior?.warnings ?? [];
    const errors = [...(prior?.errors ?? []), ...lightErrors];
    const refusal = lightErrors.length === 0 ? prior : prior === undefined
      ? playgroundRefusal(lightErrors, warnings)
      : {
          ...prior,
          message: `${prior.message}\n${playgroundRefusal(lightErrors).message}`,
          errors,
        };
    const overlay = [...errors, ...warnings].some(({ location }) => location?.point !== undefined)
      ? AutoMovieRenderInspectionOverlay.createDiagnosticOverlay()
      : undefined;
    if (overlay !== undefined) disposers.push(overlay.dispose);

    const value: IScenePlayer = {
      scene,
      camera,
      duration: take.duration,
      fps: track.fps,
      timeline: take.timeline,
      ...(refusal === undefined ? {} : { refusal }),
      ...(warnings.length === 0 ? {} : { warnings }),
      ...(overlay === undefined ? {} : {
        render: (width: number, height: number, draw: () => void): void => {
          overlay.render({
            scene, filmTime, width, height, stroke: 2, render: draw,
            holdMotionWitnesses: true,
            validation: errors.length === 0
              ? { success: true, value: take, warnings }
              : { success: false, value: take, errors, warnings },
          });
        },
      }),
      centre: centre.toArray() as [number, number, number],
      seek,
      frame,
      dispose: AutoMovieRenderSceneRenderMode.restoreOnce((): void => {
        AutoMovieRenderSceneRenderMode.restoreState(disposers);
      }),
    };
    return refusal === undefined ? { success: true, value } : { success: false, value, refusal };
  }
}
