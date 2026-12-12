import type { ITake } from "@automovie/gallery";
import type { IAutoMovieFluidSurface } from "@automovie/interface";
import {
  AutoMovieRenderFluidSurface,
  type IAutoMovieRenderFluidSprayObject,
  type IAutoMovieRenderFluidSurfaceObject,
} from "@automovie/render";
import * as THREE from "three";

/** Upload recorded water geometry with the same clock as the rigid prop tracks. */
export function bindSceneWater(
  scene: THREE.Scene,
  take: ITake,
  disposers: (() => void)[],
): ((frame: number) => void) | undefined {
  const water: ITake.IWater[] = take.water ?? [];
  if (water.length === 0) return undefined;
  const readers: ((frame: number) => void)[] = water.map((track) => {
    function at(frame: number): IAutoMovieFluidSurface {
      const sample: ITake.IWater["surfaces"][number] = track.surfaces[frame]!;
      return { ...sample, mesh: { ...track.topology, ...sample.mesh, skin: null } };
    }
    const surface: IAutoMovieRenderFluidSurfaceObject =
      AutoMovieRenderFluidSurface.buildFluidSurfaceObject({ surface: at(0) });
    const spray: IAutoMovieRenderFluidSprayObject | undefined =
      track.spray === undefined
        ? undefined
        : AutoMovieRenderFluidSurface.buildSprayObject({ sample: track.spray[0] ?? {
            step: 0, time: 0, particles: [],
          } });
    scene.add(surface.object);
    if (spray !== undefined) scene.add(spray.object);
    disposers.push((): void => {
      scene.remove(surface.object);
      surface.dispose();
    });
    if (spray !== undefined)
      disposers.push((): void => {
        scene.remove(spray.object);
        spray.dispose();
      });
    return (frame: number): void => {
      if (track.surfaces.length > 1) surface.update(at(frame));
      const sample = track.spray?.[frame] ?? null;
      if (spray !== undefined) {
        spray.object.visible = sample !== null;
        if (sample !== null) spray.update(sample);
      }
    };
  });
  let previous: number = -1;
  return (frame: number): void => {
    if (frame === previous) return;
    for (const read of readers) read(frame);
    previous = frame;
  };
}
