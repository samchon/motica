import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidCarrierSample,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanObject,
  IAutoMovieMotionHumanProp,
  IAutoMoviePhysicalShape,
  IAutoMovieRigidTransform,
  IAutoMovieTransform,
} from "@automovie/interface";

import { prepareHumanObjectFrame } from "../object-placement/prepareHumanObjectFrame";
import { readHumanObjectPosedModel } from "./create-human-object-prop/readHumanObjectPosedModel";

/** Expose declared object geometry and optional posed contacts as a performance prop. */
export function createHumanObjectProp(
  subject: string,
  model: IAutoMovieMotionHumanObject.IModel,
  placement: IAutoMovieMotionHumanObject.IPlacement,
  motion?: (t: number) => IAutoMovieMotionHumanObject.IPlacement,
  contact?: AutoMovieEngineRigidCarrierSample.Point,
  tracks?: readonly IAutoMovieMotionHumanProp.ITrack[],
  modelAt?: (
    t: number,
    state: Readonly<Record<string, number>>,
  ) => IAutoMovieMotionHumanObject.IModel,
): IAutoMovieMotionHumanProp {
  const affordances: readonly IAutoMovieAffordance[] =
    model.affordances ?? [];
  const frame: ReturnType<typeof prepareHumanObjectFrame> = prepareHumanObjectFrame();
  const ids: readonly string[] = affordances.map(
    (affordance: IAutoMovieAffordance): string => affordance.id,
  );
  const points: Record<string, IAutoMovieMotionHumanProp.IPointsEntry> = {};
  for (const affordance of affordances)
    points[affordance.id] = {
      point: affordance.frame.translation,
      normal: AutoMovieEngineQuaternion.rotateVector(
        affordance.frame.rotation,
        { x: 0, y: 1, z: 0 },
      ),
    };
  const shapes: IAutoMoviePhysicalShape[] | undefined = model.shapes?.();
  const articulateSite: IAutoMovieMotionHumanProp["articulateSite"] =
    model.prepareArticulateSite?.();
  const articulate: IAutoMovieMotionHumanProp["articulate"] =
    model.articulate === undefined
      ? undefined
      : Object.assign(
          (
            state: Readonly<Record<string, number>>,
          ): IAutoMovieMotionHumanProp.ArticulationResult => {
            const result = model.articulate!(state);
            return "success" in result
              ? { ...result, value: readHumanObjectPosedModel(result.value) }
              : { success: true, value: readHumanObjectPosedModel(result) };
          },
          articulateSite === undefined ? {} : { site: articulateSite },
        );
  const prop: IAutoMovieMotionHumanProp = {
    subject,
    frame: frame(placement),
    points,
    affordances,
    ...(placement.fixed === true ? { fixed: true } : {}),
    ...(shapes === undefined ? {} : { shapes }),
    ...(tracks === undefined || tracks.length === 0 ? {} : { tracks }),
    ...(articulate === undefined && articulateSite !== undefined
      ? { articulateSite }
      : {}),
    ...(model.body === undefined || model.body === null
      ? {}
      : { body: model.body }),

    ...(model.hasArticulations === undefined
      ? {}
      : { hasArticulations: model.hasArticulations }),
    // An object whose parts move is posed by the performance's state.
    ...(articulate === undefined ? {} : { articulate }),
    ...(modelAt === undefined
      ? {}
      : {
          poseAt: (
            t: number,
            state: Readonly<Record<string, number>>,
          ): IAutoMovieMotionHumanProp.IPosed =>
            readHumanObjectPosedModel(modelAt(t, state)),
        }),
    ...(motion === undefined
      ? {}
      : {
          motion: (t: number): IAutoMovieRigidTransform => frame(motion(t)),
        }),
    ...(contact === undefined
      ? {}
      : {
          point: (
            id: string,
          ): ((
            t: number,
            state: Readonly<Record<string, number>>,
          ) => IAutoMovieMotionHumanProp.IPlacedPoint | undefined) => {
            if (!ids.includes(id)) return (): undefined => undefined;
            const read: ReturnType<typeof contact> = contact(id);
            return (
              t: number,
              state: Readonly<Record<string, number>>,
            ): IAutoMovieMotionHumanProp.IPlacedPoint => {
              const placed: IAutoMovieTransform = read(t, state);
              return {
                point: placed.translation,
                rotation: placed.rotation,
                normal: AutoMovieEngineQuaternion.rotateVector(
                  placed.rotation,
                  { x: 0, y: 1, z: 0 },
                ),
              };
            };
          },
        }),
  };
  return AutoMovieEngineRigidCarrierSample.adapt(prop, model, motion, contact);
}
