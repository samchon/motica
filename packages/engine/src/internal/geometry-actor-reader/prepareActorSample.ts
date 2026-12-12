import type {
  IAutoMovieCompiledShotSource,
  IAutoMovieGeometryActorReader,
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieTransform,
} from "@automovie/interface";

import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type { IPreparedActorSample } from "./IPreparedActorSample";
import type { ObjectRowReader } from "./ObjectRowReader";
import { prepareOrRefuse } from "./prepareOrRefuse";

/**
 * Bind the same shot placement and motion offset for either a pose or its root.
 *
 * `slots` gives the node's translation, rotation and scale places in the row,
 * -1 for a channel the shot never animates, so a sample reads three channels
 * instead of every object track.
 */
export function prepareActorSample<State, Result>(
  actor: IAutoMovieGeometryActorReader.ICompiledActor,
  slots: readonly number[],
  prepareMotion: (
    motion: IAutoMovieCompiledShotSource["motions"][number],
  ) => (t: number) => State,
  heldAt: () => State,
  resolve: (state: State, nodeTransform: IAutoMovieTransform) => Result,
): IPreparedActorSample<Result> {
  const { compiled, node } = actor;
  const id: string = node.id;
  const performance:
    | IAutoMovieCompiledShotSource["shot"]["performances"][number]
    | undefined = compiled.shot.performances.find(
    (
      item: IAutoMovieCompiledShotSource["shot"]["performances"][number],
    ): boolean => item.node === id,
  );
  const motionId: string | null =
    performance === undefined ? node.motion : performance.motion;
  const motion: IAutoMovieCompiledShotSource["motions"][number] | undefined =
    motionId === null
      ? undefined
      : compiled.motions.find(
          (item: IAutoMovieCompiledShotSource["motions"][number]): boolean =>
            item.id === motionId,
        );
  const stateAt: (t: number) => State =
    motionId === null
      ? heldAt
      : motion === undefined
        ? () => {
            throw new Error(
              `Actor "${id}" references missing motion "${motionId}". Recompile the shot source.`,
            );
          }
        : prepareOrRefuse(() => prepareMotion(motion));
  const translationSlot: number = slots[0]!;
  const rotationSlot: number = slots[1]!;
  const scaleSlot: number = slots[2]!;
  function sample(t: number, row: ObjectRowReader): IAutoMovieResult<Result, IAutoMovieGeometryError, null> {
    if (t < 0 || t > compiled.shot.duration)
      return refuseGeometry("measurement",
        `Actor sample time ${t} is outside shot "${compiled.shot.id}" duration 0..${compiled.shot.duration}. Choose a current in-range time.`,
        { path: "$input.time", value: t },
      );
    const state: State = stateAt(
      performance === undefined ? t : Math.max(0, t - performance.startOffset),
    );
    const values: readonly (number[] | undefined)[] = row(t);
    const translation: number[] | undefined =
      translationSlot < 0 ? undefined : values[translationSlot];
    const rotation: number[] | undefined =
      rotationSlot < 0 ? undefined : values[rotationSlot];
    const scale: number[] | undefined =
      scaleSlot < 0 ? undefined : values[scaleSlot];
    const nodeTransform: IAutoMovieTransform = {
      translation:
        translation === undefined
          ? node.transform.translation
          : { x: translation[0]!, y: translation[1]!, z: translation[2]! },
      rotation:
        rotation === undefined
          ? node.transform.rotation
          : { x: rotation[0]!, y: rotation[1]!, z: rotation[2]!, w: rotation[3]! },
      scale:
        scale === undefined
          ? node.transform.scale
          : { x: scale[0]!, y: scale[1]!, z: scale[2]! },
    };
    return { success: true, value: resolve(state, nodeTransform) };
  }
  return { sample, held: motionId === null };
}
