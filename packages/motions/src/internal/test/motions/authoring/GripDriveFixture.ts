import {
  AutoMovieEngineAffordanceArticulation,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMoviePhysicalShape,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";
import assert from "node:assert/strict";

import { readHumanObjectArticulation } from "../../../object-articulation/readHumanObjectArticulation";
import { requireArchetypeFixture } from "../../requireArchetypeFixture";
import { GripGeometryFixture } from "./GripGeometryFixture";

/** Articulated props and a live hinge reader for the grip drive tests. */
export namespace GripDriveFixture {
  /** A stock rail whose bar rides a limited hinge. */
  export function hingedRail(x: number): IAutoMovieMotionHumanProp {
    const rail: IAutoMovieMotionHumanProp = GripGeometryFixture.stockRail();
    const bar: IAutoMovieAffordance = {
      ...rail.affordances![0]!,
      rides: "hinge",
    };
    const pivot: IAutoMovieVector3 = {
      ...bar.frame.translation,
      x: bar.frame.translation.x + 0.12,
    };
    const hinge: IAutoMovieAffordance = {
      id: "hinge",
      kind: "hinge",
      extent: null,
      travel: 20,
      frame: {
        ...bar.frame,
        translation: pivot,
        rotation: AutoMovieEngineQuaternion.identity(),
      },
    };
    const rotate = AutoMovieEngineQuaternion.prepareAxisAngle({
      x: 0,
      y: 1,
      z: 0,
    });
    return {
      ...rail,
      fixed: true,
      frame: { ...rail.frame, position: { ...rail.frame.position, x } },
      affordances: [bar, hinge],
      articulate: (state): IAutoMovieMotionHumanProp.IPosed => {
        const rotation: IAutoMovieRigidTransform["rotation"] = rotate(
          state.hinge ?? 0,
        );
        const turn = AutoMovieEngineRigidTransform.prepareCompose({
          position: AutoMovieEngineVector3.subtract(
            pivot,
            AutoMovieEngineQuaternion.rotateVector(rotation, pivot),
          ),
          rotation,
        });
        const site: IAutoMovieRigidTransform = turn({
          position: bar.frame.translation,
          rotation: bar.frame.rotation,
        });
        return {
          affordances: [
            {
              ...bar,
              frame: {
                ...bar.frame,
                translation: site.position,
                rotation: site.rotation,
              },
            },
            hinge,
          ],
          shapes: (rail.shapes ?? []).map(
            (shape): IAutoMoviePhysicalShape => ({
              ...shape,
              transform: turn(shape.transform),
            }),
          ),
        };
      },
    };
  }

  /** A single hinged pull, using the rail fixture's known grip geometry. */
  export function cupboard(x: number, fixed: boolean, limit: number = 20): IAutoMovieMotionHumanProp {
    const rail: IAutoMovieMotionHumanProp = GripGeometryFixture.stockRail();
    const bar: IAutoMovieAffordance = rail.affordances!.find(
      ({ id }) => id === "bar",
    )!;
    const handle: IAutoMovieAffordance = {
      ...bar,
      id: "handle",
      kind: "handle",
      rides: "hinge",
    };
    const pivot: IAutoMovieVector3 = {
      ...handle.frame.translation,
      x: handle.frame.translation.x + 0.25,
    };
    const hinge: IAutoMovieAffordance = {
      id: "hinge",
      kind: "hinge",
      extent: null,
      travel: limit,
      frame: {
        ...handle.frame,
        translation: pivot,
        rotation: AutoMovieEngineQuaternion.identity(),
      },
    };
    const shapes: readonly IAutoMoviePhysicalShape[] = rail.shapes!;
    const admit = AutoMovieEngineAffordanceArticulation.prepareInput(
      [hinge, handle],
      "hinge",
    );
    return {
      subject: "cupboard",
      fixed,
      frame: { ...rail.frame, position: { ...rail.frame.position, x } },
      points: { handle: rail.points.bar! },
      affordances: [hinge, handle],
      shapes,
      articulate: (state): IAutoMovieMotionHumanProp.IPosed => {
        const angle: number = state.hinge ?? 0;
        assert.ok(
          admit(angle).success,
          `hinge travel ${angle} degrees is outside its range`,
        );
        const rotation = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(
          angle,
        );
        const place = AutoMovieEngineRigidTransform.prepareCompose({
          position: AutoMovieEngineVector3.subtract(
            pivot,
            AutoMovieEngineQuaternion.rotateVector(rotation, pivot),
          ),
          rotation,
        });
        const site: IAutoMovieRigidTransform = place({
          position: handle.frame.translation,
          rotation: handle.frame.rotation,
        });
        return {
          affordances: [
            hinge,
            {
              ...handle,
              frame: {
                ...handle.frame,
                translation: site.position,
                rotation: site.rotation,
              },
            },
          ],
          shapes: shapes.map(
            (shape): IAutoMoviePhysicalShape => ({
              ...shape,
              transform: place(shape.transform),
            }),
          ),
        };
      },
    };
  }

  /** Supply the same one-joint site reader before placement and during replay. */
  export function withReader(
    context: IAutoMovieMotionHumanActionContext,
    prop: IAutoMovieMotionHumanProp,
    travel: (t: number) => number,
  ): IAutoMovieMotionHumanActionContext {
    const place: ReturnType<typeof AutoMovieEngineRigidTransform.prepareCompose> = AutoMovieEngineRigidTransform.prepareCompose(prop.frame);
    const reader: IAutoMovieMotionHumanPropReader = {
      prop,
      frame: (): IAutoMovieRigidTransform => prop.frame,
      state: (t: number): Readonly<Record<string, number>> => ({
        hinge: travel(t),
      }),
      prepareSite: (id: string): ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>> =>
        (t: number): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> => {
        const posed: IAutoMovieMotionHumanProp.IPosed = requireArchetypeFixture(
          readHumanObjectArticulation(prop, { hinge: travel(t) }),
        );
        const site: IAutoMovieAffordance = posed.affordances.find((a: IAutoMovieAffordance): boolean => a.id === id)!;
        return { success: true, value: place({
          position: site.frame.translation,
          rotation: site.frame.rotation,
        }) };
      },
    };
    return {
      ...context,
      prop: (id: string): IAutoMovieMotionHumanPropReader =>
        id === prop.subject ? reader : context.prop(id),
    };
  }
}
