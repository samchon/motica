import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { AutoMovieArchetypeStartingGate } from "../../sport/AutoMovieArchetypeStartingGate";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A horse-racing starting gate: a row of stalls between padded partitions under
 * an overhead frame, each with a pair of front doors that open together and a
 * rear door a horse is loaded through.
 */
export function createStartingGateArchetype(
  params: AutoMovieArchetypeStartingGate.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeStartingGate.Affordance,
  AutoMovieArchetypeStartingGate.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const stalls: number =
    params.stalls ?? AutoMovieArchetypeStartingGate.STALLS;
  if (!Number.isInteger(stalls) || stalls < 1 || stalls > AutoMovieArchetypeStartingGate.MOST_STALLS)
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype: "startingGate",
      axis: "stalls",
      value: stalls,
      feasible: {
        kind: "range",
        minimum: 1,
        maximum: AutoMovieArchetypeStartingGate.MOST_STALLS,
        unit: "",
      },
      reason: `a gate of ${stalls} stalls is not a whole number from 1 to ${AutoMovieArchetypeStartingGate.MOST_STALLS}`,
      fix: "give a whole number of stalls a racing gate carries",
    }));
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeStartingGate.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeStartingGate.Dimension>(
      "startingGate",
      AutoMovieArchetypeStartingGate.UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypeStartingGate.Dimension, number> = {
    ...draw.dimensions(AutoMovieArchetypeStartingGate.BANDS),
    pitch: AutoMovieArchetypeStartingGate.PITCH,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const row: number[] = Array.from(
    {
      length: stalls,
    },
    (_: unknown, index: number): number => index,
  );
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeStartingGate.Affordance,
    AutoMovieArchetypeStartingGate.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "steel",
    id: params.id,
    name: `starting gate of ${stalls} stalls`,
    draw,
  });
  const width: number = stalls * d.pitch;
  const clear: number = d.pitch - d.partition;
  const leaf: number = clear / 2;
  const door: number = d.doorFoot + d.doorHeight / 2;
  const post: number = d.partition / 2;

  // The overhead frame: a beam over the front and one over the back.
  for (const [part, z] of [
    ["beam-front", 0],
    ["beam-rear", -d.depth],
  ] as const)
    builder.box(
      part,
      AutoMovieEngineVector3.create(
        width + d.partition,
        d.partition,
        d.partition,
      ),
      AutoMovieEngineVector3.create(0, d.height - d.partition / 2, z),
      { color: "#d8d8d8" },
    );

  // Each partition: a padded panel between a front and a rear post.
  for (let k: number = 0; k <= stalls; ++k) {
    const x: number = (k - stalls / 2) * d.pitch;
    builder.box(
      `partition${k}`,
      AutoMovieEngineVector3.create(d.partition, d.doorHeight, d.depth),
      AutoMovieEngineVector3.create(x, door, -d.depth / 2),
      { color: "#2f6b3a" },
    );
    for (const [end, z] of [
      ["front", 0],
      ["rear", -d.depth],
    ] as const)
      builder.rod(
        `post${k}-${end}`,
        post,
        AutoMovieEngineVector3.create(x, 0, z),
        AutoMovieEngineVector3.create(x, d.height, z),
        {
          color: "#d8d8d8",
        },
      );
  }

  // Each stall: two front leaves hinged at its partitions, a rear door and its floor.
  for (const k of row) {
    const middle: number = (k + 0.5 - stalls / 2) * d.pitch;
    for (const [index, sign] of [
      [2 * k, -1],
      [2 * k + 1, 1],
    ] as const) {
      const id: `door${number}` = `door${index}`;
      const hinge: number = middle + (sign * clear) / 2;
      builder.box(
        `leaf${index}`,
        AutoMovieEngineVector3.create(leaf, d.doorHeight, d.leafThickness),
        AutoMovieEngineVector3.create(middle + (sign * leaf) / 2, door, 0),
        { color: "#c8102e" },
      );
      builder.affordance({
        id,
        kind: "hinge",

        // The axis turns the leaf, which reaches from its hinge toward the
        // stall's middle, out toward +Z under a positive travel.
        frame: AutoMovieArchetypeFrame.facing(
          AutoMovieEngineVector3.create(hinge, door, 0),
          AutoMovieEngineVector3.create(0, sign, 0),
          AutoMovieEngineVector3.create(-sign, 0, 0),
        ),
        extent: null,
        travel: AutoMovieArchetypeStartingGate.SWING,
        parts: [`leaf${index}`],
        ...(index === 0
          ? {}
          : { follows: { type: "ratio" as const, id: "door0", ratio: 1 } }),
      });
    }
    builder.box(
      `rear-leaf${k}`,
      AutoMovieEngineVector3.create(clear, d.doorHeight, d.leafThickness),
      AutoMovieEngineVector3.create(middle, door, -d.depth),
      { color: "#c8102e" },
    );
    builder.affordance({
      id: `rear${k}`,
      kind: "hinge",

      // Hinged at the +X partition and reaching toward -X, it swings back toward -Z.
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(middle + clear / 2, door, -d.depth),
        AutoMovieEngineVector3.create(0, -1, 0),
        AutoMovieEngineVector3.create(-1, 0, 0),
      ),
      extent: null,
      travel: AutoMovieArchetypeStartingGate.SWING,
      parts: [`rear-leaf${k}`],
    });
    builder.affordance({
      id: `stall${k}`,
      kind: "surface",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(middle, 0, -d.depth / 2),
        AutoMovieEngineVector3.create(0, 1, 0),
        AutoMovieEngineVector3.create(1, 0, 0),
      ),
      extent: null,
      width: clear,
      depth: d.depth,
    });
  }
  return { success: true, value: builder.build(d.mass * stalls) };
}
