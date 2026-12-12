import assert from "node:assert/strict";
import { describe, it } from "vitest";
import type {
  AutoMovieViolationKind,
  IAutoMovieSoftBodyDomain,
  IAutoMovieSoftSkin,
  IAutoMovieConstraintValidation,
} from "@automovie/interface";

import { hasViolation } from "../internal/test/archetypes/hasViolation";
import { softPanel } from "../internal/test/engine/softPanel";
import { AutoMovieEngineSoftBody } from "./AutoMovieEngineSoftBody";

type Collider = IAutoMovieSoftBodyDomain["colliders"][number];
type Wind = NonNullable<IAutoMovieSoftBodyDomain["wind"]>;

const WIND: Wind = { direction: { x: 1, y: 0, z: 0 }, acceleration: 1, gustAcceleration: 1, gustHz: 2 };

/** A valid 3 x 3 panel with an anchor, a named state, all three collider kinds and a draught. */
function sound(overrides: Partial<IAutoMovieSoftBodyDomain> = {}): IAutoMovieSoftBodyDomain {
  return softPanel({
    columns: 3,
    rows: 3,
    overrides: {
      anchors: [{ id: "hook", particle: 0, position: { x: 0, y: 0, z: 0 } }],
      states: [{ id: "open", anchors: [{ anchor: "hook", position: { x: 0.5, y: 0, z: 0 } }] }],
      colliders: [
        { kind: "plane", id: "floor", normal: { x: 0, y: 1, z: 0 }, offset: -4 },
        { kind: "sphere", id: "ball", center: { x: 0, y: -4, z: 0 }, radius: 0.5 },
        { kind: "box", id: "crate", min: { x: -1, y: -6, z: -1 }, max: { x: 1, y: -5, z: 1 } },
      ],
      wind: WIND,
      ...overrides,
    },
  });
}

/** Validate a domain. */
function validate(domain: IAutoMovieSoftBodyDomain): IAutoMovieConstraintValidation {
  return AutoMovieEngineSoftBody.validateSoftBodyDomain({ domain });
}

/** Assert each one-property change of the sound panel is refused with its kind at its path. */
function refuses(cases: [string, Partial<IAutoMovieSoftBodyDomain>, AutoMovieViolationKind, string][]): void {
  for (const [title, overrides, kind, path] of cases)
    assert.ok(hasViolation(validate(sound(overrides)), kind, path), `${title}: ${kind} at ${path}`);
}

/** The sound panel's solver with a patch. */
function solver(patch: Partial<IAutoMovieSoftBodyDomain["solver"]>): Partial<IAutoMovieSoftBodyDomain> {
  return { solver: { ...sound().solver, ...patch } };
}

/** The sound rest with particle `to` moved onto particle 0. */
function stacked(to: number): number[] {
  const rest: number[] = sound().rest.slice();
  rest.splice(to * 3, 3, rest[0]!, rest[1]!, rest[2]!);
  return rest;
}

/** A plane collider with the given id. */
function plane(id: string, offset: number = -4): Collider {
  return { kind: "plane", id, normal: { x: 0, y: 1, z: 0 }, offset };
}

describe("AutoMovieEngineSoftBody.validateSoftBodyDomain", () => {
  it("admits a complete panel and one without a draught", () => {
    assert.ok(validate(sound()).success);
    assert.ok(validate(sound({ wind: null })).success);
  });

  it("names the lattice and particle arrays", () => {
    const mass: number[] = sound().mass.slice();
    mass[2] = 0;
    refuses([
      ["fractional columns", { lattice: { columns: 2.5, rows: 3 } }, "type", "lattice.columns"],
      ["empty rows", { lattice: { columns: 3, rows: 0 } }, "type", "lattice.rows"],
      ["rest length", { rest: [0, 0, 0] }, "type", "$input.rest"],
      ["mass length", { mass: [1] }, "type", "$input.mass"],
      ["mass value", { mass }, "range", "$input.mass[2]"],
    ]);
    assert.ok(hasViolation(validate({ ...sound(), lattice: { columns: 200, rows: 200 } }), "range", "$input.lattice"));
    assert.ok(hasViolation(validate(softPanel({ columns: 1, rows: 1 })), "range", "$input.lattice"));
  });

  it("names the solver settings", () => {
    refuses([
      ["step", solver({ fixedStepDuration: 0 }), "range", "solver.fixedStepSeconds"],
      ["drag", solver({ drag: -1 }), "range", "solver.drag"],
      ["no iterations", solver({ iterations: 0 }), "type", "solver.iterations"],
      ["iteration budget", solver({ iterations: 65 }), "type", "solver.iterations"],
      ["stiffness", solver({ stiffness: { structural: 1.5, shear: 0.5, bend: 0.25 } }), "range", "solver.stiffness.structural"],
      ["reference speed", solver({ referenceSpeed: 0 }), "range", "solver.referenceSpeed"],
      ["step budget", solver({ maxSteps: 100_001 }), "type", "solver.maxSteps"],
    ]);
  });

  it("names coincident rest particles on both lattice axes that a solve would silently skip", () => {
    refuses([
      ["along a row", { rest: stacked(1) }, "type", "$input.rest[0]"],
      ["along a column", { rest: stacked(3) }, "type", "$input.rest[0]"],
    ]);
    // Solving anyway skips the directionless constraint and stays finite.
    const state = AutoMovieEngineSoftBody.prepareSimulateSoftBody(
      sound({ rest: stacked(1), anchors: [], states: [], colliders: [] }),
    )(2);
    assert.ok(Object.is(state.positions[0], state.positions[3]));
  });

  it("names anchors and named states", () => {
    refuses([
      [
        "duplicate anchor id",
        {
          anchors: [
            { id: "hook", particle: 0, position: null },
            { id: "hook", particle: 1, position: null },
          ],
          states: [],
        },
        "type",
        "anchors[1].id",
      ],
      ["particle range", { anchors: [{ id: "hook", particle: 9, position: null }], states: [] }, "type", "anchors[0].particle"],
      [
        "two anchors on one particle",
        {
          anchors: [
            { id: "a", particle: 0, position: null },
            { id: "b", particle: 0, position: null },
          ],
          states: [],
        },
        "type",
        "anchors[1].particle",
      ],
      [
        "unknown anchor",
        { states: [{ id: "open", anchors: [{ anchor: "nobody", position: { x: 0, y: 0, z: 0 } }] }] },
        "type",
        "states[0].anchors[0].anchor",
      ],
      [
        "posed twice",
        {
          states: [
            {
              id: "open",
              anchors: [
                { anchor: "hook", position: { x: 0, y: 0, z: 0 } },
                { anchor: "hook", position: { x: 1, y: 0, z: 0 } },
              ],
            },
          ],
        },
        "type",
        "states[0].anchors[1].anchor",
      ],
      [
        "state budget",
        { states: Array.from({ length: 33 }, (_, index: number) => ({ id: `state-${index}`, anchors: [] })) },
        "range",
        "$input.states",
      ],
      [
        "duplicate state",
        {
          states: [
            { id: "open", anchors: [] },
            { id: "open", anchors: [] },
          ],
        },
        "type",
        "states[1].id",
      ],
    ]);
  });

  it("names colliders and reads all three axes before calling a panel embedded", () => {
    refuses([
      ["duplicate", { colliders: [plane("floor"), plane("floor", -5)] }, "type", "colliders[1].id"],
      [
        "zero normal",
        { colliders: [{ kind: "plane", id: "flat", normal: { x: 0, y: 0, z: 0 }, offset: 0 }] },
        "type",
        "colliders[0].normal",
      ],
      [
        "radius",
        { colliders: [{ kind: "sphere", id: "ball", center: { x: 0, y: -4, z: 0 }, radius: 0 }] },
        "range",
        "colliders[0].radius",
      ],
      [
        "inverted box",
        { colliders: [{ kind: "box", id: "crate", min: { x: -1, y: -6, z: -1 }, max: { x: -1, y: -5, z: 1 } }] },
        "range",
        "colliders[0].max.x",
      ],
      [
        "embedded in a box",
        { colliders: [{ kind: "box", id: "beam", min: { x: -4, y: -4, z: -4 }, max: { x: 4, y: 4, z: 4 } }] },
        "type",
        "colliders[0]",
      ],
      [
        "collider budget",
        { colliders: Array.from({ length: 65 }, (_, index: number): Collider => plane(`plane-${index}`)) },
        "range",
        "$input.colliders",
      ],
    ]);
    assert.ok(
      validate(
        sound({ colliders: [{ kind: "box", id: "beam", min: { x: -4, y: -4, z: -4 }, max: { x: 4, y: 4, z: -0.5 } }] }),
      ).success,
      "clear of the box on one axis",
    );
  });

  it("names the draught", () => {
    refuses([
      ["zero direction", { wind: { ...WIND, direction: { x: 0, y: 0, z: 0 } } }, "type", "wind.direction"],
      ["negative gust", { wind: { ...WIND, gustAcceleration: -1 } }, "range", "wind.gustAcceleration"],
      ["negative frequency", { wind: { ...WIND, gustHz: -1 } }, "range", "wind.gustHz"],
    ]);
  });

  it("admits a step up to the travel limit and refuses past it without inventing an overflowed overshoot", () => {
    // Reference speed times dt may cross at most the 1/4 m structural edge.
    const base = softPanel({ columns: 2, rows: 1, spacing: { u: 1 / 4, v: 1 / 4 } });
    const check = (step: number, speed: number = 1): IAutoMovieConstraintValidation =>
      validate({ ...base, solver: { ...base.solver, fixedStepDuration: step, referenceSpeed: speed } });
    assert.ok(check(1 / 8).success);
    assert.ok(check(1 / 4).success);
    for (const [title, step, speed] of [
      ["finite overshoot", 1 / 2, 1],
      ["division overflow", Number.MAX_VALUE, 1],
      ["product overflow", Number.MAX_VALUE, Number.MAX_VALUE],
    ] as const) {
      const result = check(step, speed);
      assert.ok(hasViolation(result, "range", "solver.fixedStepSeconds"), title);
      if (title !== "finite overshoot" && !result.success)
        assert.ok(
          result.errors
            .filter((item): boolean => item.path.includes("solver.fixedStepSeconds"))
            .every((item): boolean => item.overshoot === undefined),
          title,
        );
    }
  });
});

describe("AutoMovieEngineSoftBody.validateSoftBodyDomain tethers, dihedral bending and skin", () => {
  const sheet = softPanel({ columns: 3, rows: 3 });
  const cord = softPanel({ columns: 1, rows: 3 });
  const one: IAutoMovieSoftSkin.IParticle = { particle: 0, weights: [{ bone: "chest", weight: 1 }], maxDistance: 0.1 };
  /** The sheet with a skin. */
  const skinned = (particles: IAutoMovieSoftSkin.IParticle[]): IAutoMovieSoftBodyDomain => ({ ...sheet, skin: { actor: "actor", particles } });
  /** The skinned corner triangle 0, 1, 4 with a back stop on particle 0. */
  const surfaced = (backStop: IAutoMovieSoftSkin.IBackStop): IAutoMovieSoftSkin.IParticle[] => [
    { ...one, backStop },
    { ...one, particle: 1 },
    { ...one, particle: 4 },
  ];
  const compliance = (domain: IAutoMovieSoftBodyDomain, dihedral: number): IAutoMovieSoftBodyDomain => ({
    ...domain,
    solver: { ...domain.solver, compliance: { structural: 0, shear: 0, bend: 0, dihedral } },
  });

  it("admits a skin with and without a back stop", () => {
    assert.ok(validate(skinned(surfaced({ distance: 0, radius: 1 }))).success);
    assert.ok(validate(skinned([one])).success);
  });

  it("names each malformed field alone", () => {
    const cases: [string, IAutoMovieSoftBodyDomain, AutoMovieViolationKind, string][] = [
      ["a tether shorter than rest", { ...sheet, tethers: { distance: "euclidean", stretch: 0.9 } }, "range", "$input.tethers.stretch"],
      ["dihedral bending on a cord", compliance(cord, 0), "type", "$input.solver.compliance.dihedral"],
      ["negative dihedral compliance", compliance(sheet, -1), "range", "$input.solver.compliance.dihedral"],
      [
        "weights summing to 3/4",
        skinned([{ ...one, weights: [{ bone: "chest", weight: 0.5 }, { bone: "spine", weight: 0.25 }] }]),
        "range",
        "$input.skin.particles[0].weights",
      ],
      [
        "a skinned anchor",
        { ...skinned([one]), anchors: [{ id: "corner", particle: 0, position: null }] },
        "type",
        "$input.skin.particles[0].particle",
      ],
      ["a back stop with no skinned triangle", skinned([{ ...one, backStop: { distance: 0, radius: 1 } }]), "type", "$input.skin.particles[0].backStop"],
      ["a particle outside the lattice", skinned([{ ...one, particle: 9 }]), "type", "$input.skin.particles[0].particle"],
      ["a particle skinned twice", skinned([one, one]), "type", "$input.skin.particles[1].particle"],
      [
        "five weights",
        skinned([{ ...one, weights: (["hips", "spine", "chest", "neck", "head"] as const).map((bone) => ({ bone, weight: 0.2 })) }]),
        "range",
        "$input.skin.particles[0].weights",
      ],
      [
        "a bone weighted twice",
        skinned([{ ...one, weights: [{ bone: "chest", weight: 0.5 }, { bone: "chest", weight: 0.5 }] }]),
        "type",
        "$input.skin.particles[0].weights[1].bone",
      ],
      ["a negative max distance", skinned([{ ...one, maxDistance: -0.1 }]), "range", "$input.skin.particles[0].maxDistance"],
      ["a negative back-stop distance", skinned(surfaced({ distance: -0.1, radius: 1 })), "range", "$input.skin.particles[0].backStop.distance"],
      ["a zero back-stop radius", skinned(surfaced({ distance: 0, radius: 0 })), "range", "$input.skin.particles[0].backStop.radius"],
    ];
    for (const [title, domain, kind, path] of cases) assert.ok(hasViolation(validate(domain), kind, path), `${title}: ${kind} at ${path}`);
  });
});
