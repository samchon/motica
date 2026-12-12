import type { AutoMovieArchetypeCloth } from "@automovie/archetypes";
import {
  AutoMovieEngineEntity,
  AutoMovieEngineGravity,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineSoftBody,
} from "@automovie/engine";
import type {
  IAutoMovieEntity,
  IAutoMovieError,
  IAutoMovieIndexedSoftCloth,
  IAutoMovieRenderSoftPropFrame,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";
import { AutoMovieMotionCloth } from "@automovie/motions";

import type { SceneArchetype } from "../../scenes/package/SceneArchetype";
import type { IPlaygroundComposition } from "../structures/IPlaygroundComposition";
import { PlaygroundConstraintRefusal } from "./PlaygroundConstraintRefusal";
import { playgroundEntityLaw } from "./playgroundEntityLaw";

/** The two readers produced by the staged cloth exchange. */
interface IClothExchange {
  prop: playgroundEntityLaw.IPlan;
  at: (seconds: number) => IAutoMovieRenderSoftPropFrame;
}

/** Stage the fabric panel against its authored contact fixture. */
export function playgroundClothExchange(
  textile: IPlacedModel,
  fixture: IPlacedModel,
  velocity: IAutoMovieVector3,
  end: number,
): IAutoMovieResult<IClothExchange, IAutoMovieError, null> {
  const cloth = textile.object;
  const capsule = fixture.object;
  if (cloth.producer !== "createCloth" || cloth.kind !== "towel")
    return PlaygroundConstraintRefusal.unavailable(
      cloth.subject, "entityMotion.cloth.subject", cloth.subject,
      "The cloth exchange needs a stock towel panel.",
      "Place a createCloth towel as the cloth subject.",
    );
  const record = textile.model.record as AutoMovieArchetypeCloth.IRecord;
  const model = fixture.model;
  const tip = model.parts.find((part) => part.id === "ornament");
  if (tip?.geometry.type !== "primitive" || tip.geometry.shape.type !== "capsule" ||
      tip.transform === null || tip.material === null)
    return PlaygroundConstraintRefusal.unavailable(
      capsule.subject, "entityMotion.cloth.capsule", capsule.subject,
      "The cloth exchange needs a stock rounded capsule tip.",
      "Name a placed stock prop whose ornament is a rounded capsule.",
    );
  const modelEntity: IAutoMovieEntity = AutoMovieEngineEntity.fromModel(model);
  const body = modelEntity.bodies[0];
  if (modelEntity.bodies.length !== 1 || body === undefined)
    return PlaygroundConstraintRefusal.unavailable(
      capsule.subject, "entityMotion.cloth.capsule", capsule.subject,
      "The stock rounded tip needs one rigid root body.",
      "Use a stock rigid capsule fixture.",
    );
  const { height, radius } = tip.geometry.shape;
  const prop: IAutoMovieEntity = {
    ...modelEntity,
    bodies: [{
      ...body,
      shapes: [{
        id: tip.id, kind: "capsule", halfLength: height / 2, radius,
        material: tip.material,
        transform: { position: tip.transform.translation, rotation: tip.transform.rotation },
      }],
    }],
  };
  const fabric: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareCompose(
    playgroundEntityLaw.placement(cloth),
  )({ position: record.panel.translation, rotation: record.panel.rotation });
  const place = AutoMovieEngineRigidTransform.preparePoint(fabric);
  const columns: number = 9;
  const rows: number = 11;
  const rest: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let row: number = 0; row < rows; row++)
    for (let column: number = 0; column < columns; column++) {
      const u: number = column / (columns - 1);
      const v: number = row / (rows - 1);
      const point: IAutoMovieVector3 = place({
        x: (u - 0.5) * record.width, y: 0, z: (v - 0.5) * record.length,
      });
      rest.push(point.x, point.y, point.z);
      uvs.push(u, v);
      if (row === rows - 1 || column === columns - 1) continue;
      const a: number = row * columns + column;
      indices.push(a, a + columns, a + 1, a + 1, a + columns, a + columns + 1);
    }
  const fixedStepDuration: number = 1 / 60;
  const maxSteps: number = Math.ceil(end / fixedStepDuration);
  const domain: IAutoMovieIndexedSoftCloth = {
    type: "indexed-cloth", version: 1, id: cloth.subject, units: "meter",
    rest, indices, uvs,
    mass: new Array<number>(rows * columns).fill(record.width * record.length * record.arealMass / (rows * columns)),
    anchors: [], states: [], colliders: [], wind: null, selfCollision: false,
    solver: {
      fixedStepDuration, maxSteps, iterations: 6, referenceSpeed: 1.2,
      gravity: { x: 0, y: -AutoMovieEngineGravity.STANDARD, z: 0 },
      drag: 0.4, stretchCompliance: 0.00001, dihedralCompliance: 0.001,
    },
  };
  const pinned = [0, columns - 1, columns * (rows - 1), columns * rows - 1]
    .map((particle) => ({
      particle,
      position: { x: rest[particle * 3]!, y: rest[particle * 3 + 1]!, z: rest[particle * 3 + 2]! },
    }));
  const attempt = PlaygroundConstraintRefusal.located(
    AutoMovieMotionCloth.capsuleExchange({
      domain, start: 0, prop, velocity, from: playgroundEntityLaw.placement(capsule),
      pins: new Array<typeof pinned>(maxSteps + 1).fill(pinned),
    }),
    cloth.subject,
  );
  if (!attempt.success) return { ...attempt, value: null };
  const exchange = attempt.value;
  const surface = AutoMovieEngineSoftBody.prepareSoftBodySurfaceGeometry(domain);
  const value: IClothExchange = {
    prop: playgroundEntityLaw.bind(model, exchange.prop),
    at: (seconds: number): IAutoMovieRenderSoftPropFrame => {
      const { positions, step } = exchange.at(seconds);
      return { subject: cloth.subject, status: "solved", surface: surface({ positions: [...positions], step }) };
    },
  };
  return { ...attempt, value };
}

/** A placed fixture and the native model prepared for it. */
interface IPlacedModel {
  object: IPlaygroundComposition.IObject;
  model: SceneArchetype.Model;
}
