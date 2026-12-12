import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineFluid } from "@automovie/engine";
import type { IAutoMovieFluidDomain, IAutoMovieFluidSpray, IAutoMovieFluidSprayParticle, IAutoMovieFluidSpraySample, IAutoMovieFluidState, IAutoMovieFluidSurface } from "@automovie/interface";
import type { AutoMovieMotionWave } from "../../../entity/AutoMovieMotionWave";
import { fluidDomain } from "../../test/motions/fluidDomain";
import { spray as waveSpray } from "./spray";
import { exactArray } from "../../test/motions/exactArray";

/** Assert a condition, naming the check. */
function predicate(title: string, condition: boolean): void {
  assert.ok(condition, title);
}

/** Assert deep equality, naming the check. */
function equals<T>(title: string, actual: T, expected: T): void {
  assert.deepEqual(actual, expected, title);
}

/**
 * A decorative spray follows the authored film cue and solved water heights.
 *
 * Scenarios:
 * 1. At the cue a particle starts at the cell centre and free surface. The
 *    last state owns the last film step, and both outside reads are inactive.
 * 2. At step five near and far cameras keep distinct live particles. Their
 *    displayed positions follow the independently calculated ballistic heights.
 * 3. Seek backwards and then revisit seeded spray. An alternate seed changes
 *    its world position, while the original result repeats in a fresh list.
 * 4. An invalid emitter cell, mismatched snapshots, incomplete clock and a
 *    film origin that merges adjacent ticks are refused before playback.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the distinct cue, fixed-step, particle and admission witnesses.
 * @evidence contracts/development/testing.md#behavioral-verification Solves a one-cell pool through the public Engine and reads world particles through the public Motions entry.
 * @evidence contracts/development/testing.md#independent-expectations Cell area, inflow, emitter rate and gravity determine literal hand calculations for particle position, LOD and expiry.
 */
describe("entity wave spray", () => {
  test("a decorative spray follows the authored film cue and solved water heights", () => {
    const jet: IAutoMovieFluidSpray = {
      id: "jet",
      column: 0,
      row: 0,
      rate: 8,
      lifetime: 0.5,
      speed: 3,
      direction: { x: 0, y: 1, z: 0 },
      spread: 0,
      size: 0.02,
      seed: 11,
      maxParticles: 2,
      lodDistance: 10,
    };
    const mist: IAutoMovieFluidSpray = {
      ...jet,
      id: "mist",
      rate: 4,
      spread: 0.25,
      seed: 42,
      maxParticles: 1,
    };
    const domain: IAutoMovieFluidDomain = fluidDomain({
      grid: {
        columns: 1,
        rows: 1,
        cellX: 2,
        cellZ: 4,
        origin: { x: 3, y: 5, z: -4 },
      },
      bed: [0.5],
      depth: [0.25],
      solid: [false],
      sources: [
        { id: "inflow", column: 0, row: 0, flowRate: 2, start: 0, end: null },
      ],
      sprays: [jet, mist],
    });
    const states: IAutoMovieFluidState[] = Array.from(
      { length: 8 },
      (_, step): IAutoMovieFluidState =>
        AutoMovieEngineFluid.simulateFluidDomain(domain, step),
    );
    const prepared: AutoMovieMotionWave.IPreparedSpray = prepare({
      domain,
      states,
      start: 4,
    });
    const middle: IAutoMovieFluidSpraySample = at(prepared, 4.625);
    const away: IAutoMovieFluidSpraySample = at(prepared, 4.625, 10);
    const first: IAutoMovieFluidSpraySample = at(prepared, 4);
    const replay: IAutoMovieFluidSpraySample = at(prepared, 4.625);
    const other: IAutoMovieFluidSpraySample = at(
      prepare({
        domain: { ...domain, sprays: [jet, { ...mist, seed: 43 }] },
        states,
        start: 4,
      }),
      4.625,
    );

    predicate(
      "the film cue starts the zero-step emitters and the final step excludes its end",
      prepared.start === 4 &&
        prepared.end === 5 &&
        prepared.at(3.999) === null &&
        prepared.at(5) === null &&
        first.step === 0 &&
        at(prepared, 4.999).step === 7 &&
        at(prepared, 4.6249).step === 4 &&
        middle.step === 5 &&
        middle.time === 0.625 &&
        first.particles.length === 2 &&
        first.particles.every(
          (particle): boolean =>
            particle.index === 0 &&
            particle.ageRatio === 0 &&
            vclose(particle.position, { x: 4, y: 5.75, z: -2 }, 1e-12),
        ),
    );

    const nearJet: IAutoMovieFluidSprayParticle[] = middle.particles.filter(
      ({ spray }): boolean => spray === "jet",
    );
    const farJet: IAutoMovieFluidSprayParticle[] = away.particles.filter(
      ({ spray }): boolean => spray === "jet",
    );
    equals(
      "near cap keeps the two newest launches",
      nearJet.map(({ index }): number => index),
      [4, 5],
    );
    equals(
      "far thinning drops odd launches and the expired one",
      farJet.map(({ index }): number => index),
      [2, 4],
    );
    // Area 8 receives 2 m³/s for five 1/8 s steps. Its free surface is 5.90625 m.
    // At age 1/8 s, the vertical term is 3/8 − 4/64 = 0.3125 m.
    predicate(
      "ballistic heights start at the solved cell surface",
      vclose(nearJet[0]!.position, { x: 4, y: 6.21875, z: -2 }, 1e-12) &&
        nclose(nearJet[0]!.ageRatio, 0.25, 1e-12) &&
        vclose(nearJet[1]!.position, { x: 4, y: 5.90625, z: -2 }, 1e-12) &&
        vclose(farJet[0]!.position, { x: 4, y: 6.46875, z: -2 }, 1e-12) &&
        nclose(farJet[0]!.ageRatio, 0.75, 1e-12),
    );
    const mistPosition: IAutoMovieFluidSprayParticle["position"] = mistAt(
      middle,
    ).position;
    predicate(
      "seeded motion repeats after a reverse seek and changes with the emitter seed",
      middle.particles !== replay.particles &&
        vclose(mistPosition, mistAt(replay).position, 0) &&
        !vclose(mistPosition, mistAt(other).position, 1e-6),
    );

    rejects(
      { domain: { ...domain, sprays: [{ ...jet, column: 1 }] }, states, start: 4 },
      "$input.domain.sprays[0].column",
    );
    rejects(
      { domain, states: [{ ...states[0]!, domain: "other" }], start: 4 },
      "$input.states[0].domain",
    );
    rejects(
      { domain, states: [states[0]!, states[2]!], start: 4 },
      "$input.states[1]",
    );
    rejects(
      { domain, states: [{ ...states[0]!, depth: [] }], start: 4 },
      "$input.states[0].depth",
    );
    rejects({ domain, states: [], start: 4 }, "$input.states");
    rejects({ domain, states, start: Number.MAX_SAFE_INTEGER }, "$input.start");
  });


  function mistAt(sample: IAutoMovieFluidSpraySample): IAutoMovieFluidSprayParticle {
    return sample.particles.find(({ spray }): boolean => spray === "mist")!;
  }

  function prepare(
    props: AutoMovieMotionWave.ISpray,
  ): AutoMovieMotionWave.IPreparedSpray {
    const result: ReturnType<typeof waveSpray> =
      waveSpray(props);
    if (!result.success) throw new Error(JSON.stringify(result.errors));
    return result.value;
  }

  function at(
    prepared: AutoMovieMotionWave.IPreparedSpray,
    time: number,
    distance?: number,
  ): IAutoMovieFluidSpraySample {
    const sample: IAutoMovieFluidSpraySample | null = prepared.at(time, distance);
    if (sample === null) throw new Error(`Expected active spray at ${time}`);
    return sample;
  }

  function rejects(props: AutoMovieMotionWave.ISpray, path: string): void {
    const result: ReturnType<typeof waveSpray> =
      waveSpray(props);
    predicate(
      path,
      !result.success && result.errors.some((entry): boolean => entry.path === path),
    );
  }
});

/**
 * A placed fluid patch publishes the drawable surface of its owned step.
 *
 * Scenarios:
 * 1. A dry first step has no drawable geometry. Uniform inflow wets the
 *    quad at the next film key with measured world heights and bounds.
 * 2. Out-of-order reads match the direct Engine geometry for every attribute.
 *    Repeated reads own their mesh arrays and share the spray clock. The
 *    surface is absent outside the half-open window.
 * 3. A truncated face layout or a history beyond its step budget is refused.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Distinguishes active dry water, later wet water, and a malformed history.
 * @evidence contracts/development/testing.md#behavioral-verification Reads the placed mesh at and around film keys, compares every attribute with the direct Engine projection and checks ownership across repeated reads.
 * @evidence contracts/development/testing.md#independent-expectations Divides uniform inflow over one step by the authored cell area and derives the bounds from the outer cell centres.
 */
describe("entity wave surface", () => {
  test("a decorative spray follows the authored film cue and solved water heights", () => {
    const domain: IAutoMovieFluidDomain = fluidDomain({
      grid: {
        columns: 2,
        rows: 2,
        cellX: 2,
        cellZ: 4,
        origin: { x: 3, y: 5, z: -4 },
      },
      bed: [0.5, 0.5, 0.5, 0.5],
      depth: [0, 0, 0, 0],
      solid: [false, false, false, false],
      sources: Array.from({ length: 4 }, (_, cell) => ({
        id: `feed-${cell}`,
        row: Math.floor(cell / 2),
        column: cell % 2,
        flowRate: 2,
        start: 0,
        end: null,
      })),
    });
    const states: IAutoMovieFluidState[] = [0, 1, 2].map((step) =>
      AutoMovieEngineFluid.simulateFluidDomain(domain, step),
    );
    const props: AutoMovieMotionWave.ISpray = { domain, states, start: 4 };
    const result: ReturnType<typeof waveSpray> =
      waveSpray(props);
    if (!result.success) throw new Error(JSON.stringify(result.errors));
    const prepared: AutoMovieMotionWave.IPreparedSpray = result.value;

    const later: IAutoMovieFluidSurface = read(4.25);
    const dry: IAutoMovieFluidSurface = read(4.1249);
    const wet: IAutoMovieFluidSurface = read(4.125);
    const replay: IAutoMovieFluidSurface = read(4.25);
    predicate(
      "an active dry step has no drawable quad or drawn bounds",
      dry.step === 0 && dry.mesh.indices?.length === 0 && dry.bounds === null,
    );

    // An eighth of a second at 2 m³/s raises each 8 m² cell by 1/32 m.
    const positions: readonly number[] = [
      4, 5.53125, -2, 6, 5.53125, -2, 4, 5.53125, 2, 6, 5.53125, 2,
    ];
    predicate(
      "the wet quad projects cell centres and solved elevations in world metres",
      wet.step === 1 &&
        wet.mesh.indices !== null &&
        exactArray(wet.mesh.indices, [0, 2, 1, 1, 2, 3]) &&
        wet.mesh.positions.length === positions.length &&
        wet.mesh.positions.every(
          (value, index): boolean => nclose(value, positions[index]!, 1e-12),
        ) &&
        wet.bounds !== null &&
        vclose(wet.bounds.min, { x: 4, y: 5.53125, z: -2 }, 1e-12) &&
        vclose(wet.bounds.max, { x: 6, y: 5.53125, z: 2 }, 1e-12),
    );
    predicate(
      "reverse seeks retain the final step and both outputs agree at its opening",
      later.step === 2 &&
        later.bounds !== null &&
        nclose(later.bounds.min.y, 5.5625, 1e-12) &&
        prepared.at(4.25)?.step === 2 &&
        prepared.surface(3.999) === null &&
        prepared.surface(4.375) === null,
    );
    for (const [step, sample] of [
      [2, later],
      [0, dry],
      [1, wet],
      [2, replay],
    ] as const) {
      const direct: IAutoMovieFluidSurface =
        AutoMovieEngineFluid.fluidSurfaceGeometry({
          domain,
          state: states[step]!,
        });
      predicate(
        `the placed mesh has the direct Engine attributes for step ${step}`,
        sample.domain === direct.domain &&
          sample.step === direct.step &&
          sample.mesh.skin === direct.mesh.skin &&
          exactArray(sample.mesh.positions, direct.mesh.positions) &&
          sample.mesh.normals !== null &&
          direct.mesh.normals !== null &&
          exactArray(sample.mesh.normals, direct.mesh.normals) &&
          sample.mesh.uvs !== null &&
          direct.mesh.uvs !== null &&
          exactArray(sample.mesh.uvs, direct.mesh.uvs) &&
          sample.mesh.indices !== null &&
          direct.mesh.indices !== null &&
          exactArray(sample.mesh.indices, direct.mesh.indices) &&
          exactArray(sample.flow, direct.flow) &&
          (sample.bounds === null || direct.bounds === null
            ? sample.bounds === direct.bounds
            : vclose(sample.bounds.min, direct.bounds.min, 0) &&
              vclose(sample.bounds.max, direct.bounds.max, 0)),
      );
    }
    predicate(
      "each repeat read owns every mesh array and the drawn bounds",
      replay.mesh.positions !== later.mesh.positions &&
        replay.mesh.normals !== later.mesh.normals &&
        replay.mesh.uvs !== later.mesh.uvs &&
        replay.mesh.indices !== later.mesh.indices &&
        replay.flow !== later.flow &&
        replay.bounds !== later.bounds,
    );

    rejects(
      { ...props, states: [{ ...states[0]!, velocityX: [] }] },
      "$input.states[0].velocityX",
    );
    rejects(
      { ...props, states: [{ ...states[0]!, velocityZ: [] }] },
      "$input.states[0].velocityZ",
    );
    rejects(
      {
        ...props,
        domain: { ...domain, solver: { ...domain.solver, maxSteps: 1 } },
      },
      "$input.states",
    );

    function read(time: number): IAutoMovieFluidSurface {
      const surface: IAutoMovieFluidSurface | null = prepared.surface(time);
      if (surface === null) throw new Error(`Expected an active surface at ${time}`);
      return surface;
    }
  });


  function rejects(props: AutoMovieMotionWave.ISpray, path: string): void {
    const result: ReturnType<typeof waveSpray> =
      waveSpray(props);
    predicate(
      path,
      !result.success &&
        result.errors.some((entry): boolean => entry.path === path),
    );
  }
});
