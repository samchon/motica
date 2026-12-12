import { AutoMovieRenderSceneLayout, type IAutoMovieRenderModelObject } from "@automovie/render";
import * as THREE from "three";

import { SceneArchetype, SceneTrack } from "@automovie/gallery";
import type { IPlaygroundComposition, ITake } from "@automovie/gallery";
import { withSceneFractureParts } from "../scenes/internal/scene-playback/withSceneFractureParts";

/**
 * The outline material of a composition's props: each placed archetype as
 * the 3D player builds it, broken into its meshes, each mesh as the points
 * of its surface in the prop's own frame with its material's colour. A still
 * moves the points by the prop's frame at the drawn second and outlines each
 * mesh by the hull of its projected points, which draws a blade, a racket or
 * a seat as the coarse solid the player shows.
 */
export namespace PropShapes {
  /** One prop's meshes. */
  export interface IShape {
    /** The prop's subject id, which names its frame in the take. */
    subject: string;

    /** Its meshes. */
    parts: IPart[];
  }

  /** One mesh of a prop. */
  export interface IPart {
    /** Its colour, `#rrggbb`. */
    colour: string;

    /** Its material's opacity: 1 when opaque, less for a translucent one such as a net. */
    opacity: number;

    /** Its surface points in its recorded part frame, or in the static prop frame. */
    points: number[];

    /** The entry for this driven part in the prop's track group. */
    entry?: number;

    /** The before or after interval of a breakaway mesh. */
    fracture?: IFractureVisibility;
  }

  interface IFractureVisibility {
    from: number;
    begins: boolean;
  }

  /** Points kept per mesh at most; a hull needs only the outline. */
  const LIMIT: number = 240;

  /**
   * The shapes of a composition's props.
   *
   * @param objects The placed objects.
   * @param take The recorded figures and prop track layout.
   * @returns One shape per object, in order; an object whose producer is missing has no parts.
   */
  export function of(
    objects: readonly IPlaygroundComposition.IObject[],
    take: ITake,
  ): IShape[] {
    const bySubject: Map<string, IPlaygroundComposition.IObject> = new Map(
      objects.map((object) => [object.subject, object]),
    );
    const water: ReadonlySet<string> = new Set(take.water?.map(({ subject }) => subject));
    const fractures = new Map(take.fractures?.map((fracture) => [fracture.subject, fracture]));
    const hiddenParts = new Map<string, string>();
    for (const textile of take.textiles ?? []) {
      hiddenParts.set(textile.subject, textile.part);
      if (textile.staff !== undefined) hiddenParts.set(textile.staff, "panel");
    }
    return take.props.map((subject: string, index: number): IShape => {
      const parts: IPart[] = [];
      const placed: IPlaygroundComposition.IObject | undefined = bySubject.get(subject);
      if (placed === undefined || water.has(subject) || take.cloth?.subject === subject)
        return { subject, parts };
      let model: IAutoMovieRenderModelObject;
      const fracture = fractures.get(subject);
      const fractureFrom: number | undefined = fracture === undefined || "partition" in fracture
        ? undefined
        : "impact" in fracture ? fracture.impact : fracture.from;
      try {
        model = AutoMovieRenderSceneLayout.buildModel(
          withSceneFractureParts(SceneArchetype.drawn(placed, take.figures), fracture),
        );
      } catch {
        return { subject, parts };
      }
      const hidden = hiddenParts.get(subject);
      if (hidden !== undefined)
        model.parts.get(hidden)?.traverse((node) => { node.visible = false; });
      const driven: Map<THREE.Object3D, number> = new Map();
      const shardParts = new Set(fracture?.parts.map(({ id }) => model.parts.get(id)));
      const order: readonly string[] = take.track.orders[take.figures.length + index]!;
      for (let i: number = 1; i < order.length; i++) {
        const target: THREE.Object3D | undefined = model.parts.get(
          order[i]!.slice(SceneTrack.PROP_PART.length),
        );
        if (target !== undefined) driven.set(target, i);
      }
      model.object.updateMatrixWorld(true);
      const point: THREE.Vector3 = new THREE.Vector3();
      model.object.traverse((node: THREE.Object3D): void => {
        if (!(node instanceof THREE.Mesh) || node.visible === false) return;
        const position:
          | THREE.BufferAttribute
          | THREE.InterleavedBufferAttribute
          | undefined = node.geometry.getAttribute("position");
        if (position === undefined) return;
        const seen: Set<string> = new Set<string>();
        const points: number[] = [];
        const entry: number | undefined = driven.get(node);
        const stride: number = Math.max(1, Math.floor(position.count / LIMIT));
        for (let i: number = 0; i < position.count; i += stride) {
          point.fromBufferAttribute(position, i);
          if (entry === undefined) point.applyMatrix4(node.matrixWorld);
          else point.multiply(node.scale);
          const key: string = `${point.x.toFixed(3)},${point.y.toFixed(3)},${point.z.toFixed(3)}`;
          if (seen.has(key)) continue;
          seen.add(key);
          points.push(
            Number(point.x.toFixed(3)),
            Number(point.y.toFixed(3)),
            Number(point.z.toFixed(3)),
          );
        }
        const material: THREE.Material = [
          node.material,
        ].flat()[0] as THREE.Material;
        const colour: THREE.Color | undefined = (
          material as THREE.MeshStandardMaterial
        ).color;
        parts.push({
          colour:
            colour === undefined ? "#8a8478" : `#${colour.getHexString()}`,
          opacity: material.transparent ? Math.min(1, material.opacity) : 1,
          points,
          entry,
          ...(fractureFrom === undefined ? {} : {
            fracture: { from: fractureFrom, begins: shardParts.has(node) },
          }),
        });
      });
      return { subject, parts };
    });
  }
}
