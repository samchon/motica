import assert from "node:assert/strict";
import { nclose, throwsError } from "@automovie/config";
import type { IAutoMovieResolvedBone, IAutoMovieSoftAnchor, IAutoMovieSoftBodyBoundarySample, IAutoMovieSoftBodyDomain, IAutoMovieSoftSkin, IAutoMovieConstraintValidation, IAutoMovieWearableSoftFrame } from "@automovie/interface";
import { describe, test } from "vitest";
import { hasViolation } from "../internal/test/archetypes/hasViolation";
import { softPanel } from "../internal/test/engine/softPanel";
import { test12ValuesClose } from "../internal/test/engine/test12ValuesClose";
import { wearableSoftBodyTestActorFrame as actorFrame } from "../internal/test/engine/wearableSoftBodyTestActorFrame";
import { wearableSoftBodyTestBone as bone } from "../internal/test/engine/wearableSoftBodyTestBone";
import { wearableSoftBodyTestDomain as domain } from "../internal/test/engine/wearableSoftBodyTestDomain";
import { AutoMovieEngineSoftBody } from "./AutoMovieEngineSoftBody";

describe("AutoMovieEngineSoftBody", (): void => {
  test("finds row-major particle neighbours and marks off-lattice positions", (): void => {
    assert.deepEqual(
      [1, 7, 9].map((at: number): number =>
        AutoMovieEngineSoftBody.softBodyNeighbourOf(4, 3, 1, 1, at),
      ),
      [6, 10, 7],
      "neighbours on the lattice",
    );
    assert.deepEqual(
      [8, 10].map((at: number): number =>
        AutoMovieEngineSoftBody.softBodyNeighbourOf(4, 3, 1, 1, at),
      ),
      [-1, -1],
      "neighbours off the lattice",
    );
  });

  test("measures Euclidean distance between indexed soft-body particles", (): void => {
    const values: number[] = [0, 0, 0, 3, 4, 12];
    assert.deepEqual(
      AutoMovieEngineSoftBody.softBodyParticleDistance(values, 0, 1),
      13,
      "3-4-12",
    );
    assert.deepEqual(
      AutoMovieEngineSoftBody.softBodyParticleDistance(values, 1, 0),
      13,
      "reversed",
    );
    assert.deepEqual(
      AutoMovieEngineSoftBody.softBodyParticleDistance(values, 1, 1),
      0,
      "itself",
    );
  });
});

describe("AutoMovieEngineSoftBody lattice measures", (): void => {
  test("counts a cloth lattice's structural, shear and bend constraints and gathers", (): void => {
    // 3 x 3: structural (C-1)R + C(R-1) = 12, shear 2(C-1)(R-1) = 8,
    // bend (C-2)R + C(R-2) = 6, two xyz arrays of 9 numbers = 432 bytes,
    // gathers 2 iterations * 26 constraints * 2 ends * 1000 steps.
    const budget = AutoMovieEngineSoftBody.softBodyBudget(softPanel({ columns: 3, rows: 3 }));
    assert.deepEqual(
      [
        budget.particles,
        budget.structural,
        budget.shear,
        budget.bend,
        budget.triangles,
        budget.stateBytes,
        budget.worstCaseGathers,
        budget.worstCaseSelfContactPairs,
      ],
      [9, 12, 8, 6, 8, 432, 104000, 0],
    );
    assert.equal(AutoMovieEngineSoftBody.softBodyBudget(softPanel({ columns: 2, rows: 2 })).bend, 0);
    const strip = AutoMovieEngineSoftBody.softBodyBudget(softPanel({ columns: 2, rows: 1 }));
    assert.deepEqual([strip.particles, strip.structural, strip.shear, strip.bend], [2, 1, 0, 0]);
  });

  test("states a 5 x 4 drape's cost and draws exactly its declared triangles", (): void => {
    const domain = softPanel({ columns: 5, rows: 4, overrides: { id: "drape" } });
    const budget = AutoMovieEngineSoftBody.softBodyBudget(domain);
    // structural 4*4 + 5*3 = 31, shear 2*4*3 = 24, bend 3*4 + 5*2 = 22, 2 xyz arrays * 20 * 8 bytes.
    assert.deepEqual(
      [budget.domain, budget.particles, budget.triangles, budget.structural, budget.shear, budget.bend],
      ["drape", 20, 24, 31, 24, 22],
    );
    assert.deepEqual(
      [budget.colliders, budget.stateBytes, budget.maxSteps, budget.worstCaseGathers, budget.travel],
      [0, 960, 1_000, 2 * (31 + 24 + 22) * 2 * 1_000, 0.25],
    );
    assert.ok(AutoMovieEngineSoftBody.validateSoftBodyDomain({ domain }).success);
    const drawn = AutoMovieEngineSoftBody.prepareSoftBodySurfaceGeometry(domain)(
      AutoMovieEngineSoftBody.prepareSimulateSoftBody(domain)(0),
    );
    assert.equal(drawn.mesh.indices!.length / 3, budget.triangles);
    assert.equal(drawn.mesh.positions.length / 3, budget.particles);
    const cord = softPanel({ columns: 1, rows: 4, overrides: { id: "cord" } });
    assert.equal(AutoMovieEngineSoftBody.softBodyBudget(cord).triangles, 0);
    assert.deepEqual(
      AutoMovieEngineSoftBody.prepareSoftBodySurfaceGeometry(cord)(AutoMovieEngineSoftBody.prepareSimulateSoftBody(cord)(0))
        .mesh.indices,
      [],
    );
  });

  test("measures an undeclarable lattice without walking it and refuses a lone particle", (): void => {
    const absurd = softPanel({ columns: 2, rows: 2, overrides: { id: "absurd", lattice: { columns: 1e9, rows: 1e9 } } });
    assert.ok(Object.is(AutoMovieEngineSoftBody.softBodyTravelNumber(absurd), 0));
    assert.ok(Object.is(AutoMovieEngineSoftBody.softBodyBudget(absurd).travel, 0));
    const refused = AutoMovieEngineSoftBody.validateSoftBodyDomain({ domain: absurd });
    assert.ok(hasViolation(refused, "range", "$input.lattice"));
    assert.ok(hasViolation(refused, "type", "$input.rest"));
    const lone = softPanel({ columns: 1, rows: 1, overrides: { id: "lone" } });
    assert.equal(AutoMovieEngineSoftBody.softBodyBudget(lone).structural, 0);
    assert.ok(hasViolation(AutoMovieEngineSoftBody.validateSoftBodyDomain({ domain: lone }), "range", "lattice"));
  });

  test("refuses a step whose travel number exceeds one with the overshoot measured", (): void => {
    const hasty = softPanel({ columns: 5, rows: 4, overrides: { id: "hasty" } });
    hasty.solver = { ...hasty.solver, fixedStepDuration: 0.25, maxSteps: 100 };
    // (1/4 s)(4 m/s) / 0.25 m = 4.
    assert.ok(nclose(AutoMovieEngineSoftBody.softBodyTravelNumber(hasty), 4, 1e-12));
    const validation = AutoMovieEngineSoftBody.validateSoftBodyDomain({ domain: hasty });
    assert.ok(hasViolation(validation, "range", "solver.fixedStepSeconds"));
    assert.ok(!validation.success && validation.errors.some((item): boolean => nclose(item.overshoot ?? 0, 3, 1e-9)));
  });

  test("reads whole fixed steps with a rounding allowance and holds negative time at zero", (): void => {
    const stepAt = AutoMovieEngineSoftBody.prepareSoftBodyStepAt(softPanel({ columns: 2, rows: 2 }));
    assert.deepEqual([stepAt(0.5), stepAt(0.51), stepAt(0.5 - 1e-15), stepAt(-1)], [32, 32, 32, 0]);
  });

  test("measures the shortest rest edge and the per-step travel along it", (): void => {
    assert.equal(
      AutoMovieEngineSoftBody.shortestRestLength(
        softPanel({ columns: 3, rows: 2, spacing: { u: 0.5, v: 0.25 } }),
      ),
      0.25,
    );
    assert.equal(AutoMovieEngineSoftBody.shortestRestLength(softPanel({ columns: 1, rows: 1 })), Infinity);
    // (1/64 s)(4 m/s) / 0.25 m.
    assert.ok(
      nclose(AutoMovieEngineSoftBody.softBodyTravelNumber(softPanel({ columns: 2, rows: 2 })), 0.25, 1e-15),
    );
    assert.equal(AutoMovieEngineSoftBody.softBodyTravelNumber(softPanel({ columns: 1, rows: 1 })), 0);
  });
});

describe("AutoMovieEngineSoftBody closed volume", (): void => {
  const RING: readonly (readonly [number, number])[] = [
    [1, 0],
    [0, -1],
    [-1, 0],
    [0, 1],
  ];

  /** A sphere-closure octahedron: four south poles, an equator ring, four north poles. */
  function octahedron(ring: readonly (readonly [number, number])[]): number[] {
    return [
      ...ring.flatMap((): number[] => [0, -1, 0]),
      ...ring.flatMap(([x, z]): number[] => [x, 0, z]),
      ...ring.flatMap((): number[] => [0, 1, 0]),
    ];
  }

  test("encloses the octahedron's 4/3 m^3 under a sphere closure", (): void => {
    const rest: number[] = octahedron(RING);
    const domain = softPanel({
      columns: 4,
      rows: 3,
      overrides: { rest, pressure: { amount: 1, ambient: 0, closure: "sphere" } },
    });
    assert.ok(nclose(AutoMovieEngineSoftBody.prepareSoftBodyVolume(domain)(rest), 4 / 3, 1e-12));
  });

  test("balances gas against ambient pressure and refuses an inside-out enclosure", (): void => {
    const dt: number = 1 / 64;
    const domain = softPanel({ columns: 4, rows: 3 });
    domain.rest = octahedron(RING);
    domain.solver.fixedStepDuration = dt;
    domain.solver.gravity = { x: 0, y: 0, z: 0 };
    domain.solver.stiffness = { structural: 0, shear: 0, bend: 0 };
    domain.pressure = { closure: "sphere", amount: 4, ambient: 3 };
    assert.ok(AutoMovieEngineSoftBody.validateSoftBodyDomain({ domain }).success, "coincident poles close");
    const volume = AutoMovieEngineSoftBody.prepareSoftBodyVolume(domain);
    // 4 J of gas at 3 Pa holds 4/3 m^3.
    const equilibrium = AutoMovieEngineSoftBody.prepareSimulateSoftBody(domain)(64);
    assert.ok(nclose(volume(equilibrium.positions), 4 / 3, (4 / 3) * 0.01));
    // In vacuum the four incident faces each give one sixth of the outward
    // impulse at 3 Pa on 1/8 kg: 16 m/s^2 at the +x equator particle.
    domain.pressure = { ...domain.pressure, ambient: 0 };
    const inflated = AutoMovieEngineSoftBody.prepareSimulateSoftBody(domain)(1);
    assert.ok(nclose(inflated.positions[12]!, 1 + 16 * dt * dt, 1e-12));
    assert.ok(volume(inflated.positions) > 4 / 3);
    domain.rest = octahedron([...RING].reverse());
    assert.ok(!AutoMovieEngineSoftBody.validateSoftBodyDomain({ domain }).success);
  });
});

describe("AutoMovieEngineSoftBody constraint budgets", (): void => {
  const [columns, rows] = [4, 3];
  const sheet = softPanel({ columns, rows });
  const halves = [
    { bone: "chest", weight: 0.5 },
    { bone: "spine", weight: 0.5 },
  ] as const;
  const skin: IAutoMovieSoftSkin = {
    actor: "actor",
    particles: [
      { particle: 5, weights: [...halves], maxDistance: 0.1 },
      { particle: 6, weights: [...halves], maxDistance: 0.1 },
      { particle: 9, weights: [{ bone: "chest", weight: 1 }], maxDistance: 0 },
    ],
  };

  test("counts dihedral bends in place of distance bends, tethers and skin weights", (): void => {
    const plain = AutoMovieEngineSoftBody.softBodyBudget(sheet);
    const declared = AutoMovieEngineSoftBody.softBodyBudget({
      ...sheet,
      solver: { ...sheet.solver, compliance: { structural: 0, shear: 0, bend: 0, dihedral: 0 } },
      anchors: [
        { id: "left", particle: 0, position: null },
        { id: "right", particle: 3, position: null },
      ],
      tethers: { distance: "euclidean", stretch: 1 },
      skin,
    });
    const measure = (budget: typeof plain): number[] => [budget.bend, budget.dihedral, budget.tethers, budget.skinned, budget.skinWeights];
    // 4 x 3: 17 structural, 12 shear, 10 second-neighbour bends; 6 diagonals,
    // 3 interior row and 4 interior column edges bend dihedrally; 10 particles are free.
    assert.deepEqual(measure(plain), [10, 0, 0, 0, 0]);
    assert.deepEqual(measure(declared), [0, 13, 10, 3, 5]);
    // Two ends per distance edge, four corners per dihedral bend, one root per skinned particle.
    assert.equal(declared.worstCaseGathers, (2 * (17 + 12 + 10) + 4 * 13 + 3) * sheet.solver.iterations * sheet.solver.maxSteps);
  });

  test("tethers every other particle to a lone moving anchor", (): void => {
    const budget = AutoMovieEngineSoftBody.softBodyBudget({
      ...sheet,
      anchors: [{ id: "hand", particle: 0, position: null, binding: { kind: "node", node: "hand", offset: { x: 0, y: 0, z: 0 } } }],
      tethers: { distance: "geodesic", stretch: 1 },
    });
    assert.equal(budget.tethers, columns * rows - 1);
  });

  test("counts the skin bones a wearable seek resolves at every step", (): void => {
    const frames: IAutoMovieWearableSoftFrame[] = [0, 1, 2].map((step) => ({
      step,
      nodes: [],
      actors: [
        {
          actor: "actor",
          bones: (["chest", "spine"] as const).map(
            (bone): IAutoMovieResolvedBone => ({
              bone,
              localRotation: { x: 0, y: 0, z: 0, w: 1 },
              worldPosition: { x: 0, y: bone === "chest" ? -0.4 : -0.6, z: 0 },
              worldRotation: { x: 0, y: 0, z: 0, w: 1 },
            }),
          ),
        },
      ],
    }));
    const worn = AutoMovieEngineSoftBody.prepareSimulateAutoMovieWearableSoftBody({ domain: { ...sheet, skin }, subjectIndex: 0, maxSubjects: 1 })({
      step: 2,
      frames,
    }).budget;
    // Two bones at each of steps 0 to 2.
    assert.deepEqual([worn.bonesPerStep, worn.boundaryRecords], [2, 6]);
  });
});

describe("AutoMovieEngineSoftBody wearable boundaries", (): void => {
  /**
   * Observe only successful admission; this does not synthesize missing capsule
   * geometry.
   */
  function clean(validation: IAutoMovieConstraintValidation): boolean {
    return validation.success === true;
  }

  /**
   * Moving attachments and shared capsules follow one fixed-step pose snapshot.
   *
   * Scenarios:
   *
   * 1. A bone-bound anchor follows its bone to x = 1, the free particle leaves the
   *    torso capsule at its radius with one contact, the budget counts one anchor
   *    and one capsule per step over four boundary records, and a repeat run is
   *    identical.
   * 2. Full structural stiffness moves the free particle toward the moved anchor and
   *    its x coordinate matches the full-projection expectation.
   * 3. A static curtain keeps its exact rest state.
   * 4. Validation refuses a bound anchor that also states a position, a blank
   *    capsule actor, a zero radius and coincident capsule ends, and leaves an
   *    unresolved moving capsule clean.
   * 5. Budget overflow, a missing actor, a non-unit rotation, a static seek of a
   *    moving domain, and boundary records missing an anchor or a capsule
   *    refuse.
   * 6. A node-bound anchor adds its offset, a capsule-only domain budgets one
   *    record, a named state starts at step 0, and a distant capsule leaves the
   *    rest untouched.
   * 7. Wearable admission refuses fractional steps, missing frames, a domain with no
   *    moving boundary, a misnumbered frame, missing or repeated nodes, actors
   *    and bones, non-finite coordinates, and invalid subject bounds.
   * 8. The boundary solver refuses missing, misnumbered, invalid, static, repeated,
   *    non-finite, blank, foreign and zero-radius records.
   * 9. A particle coincident with a point, horizontal or diagonal capsule returns
   *    finite positions.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls actual domain admission, wearable boundary resolution and static/moving solvers, observing anchor/capsule geometry, structural projection, exact replay/rest records, budget counts and the original refusals; directly invokes extracted original Scenarios 7, 8 and 9 in order.
   * @evidence contracts/development/testing.md#independent-expectations Literal bone/node targets, .25 capsule radius and two-step boundary counts determine expectations; the .5 rest link from moved anchor(1,1) independently implies free x=1-1/sqrt(5). Existing tolerances stay unchanged and formerly exact numeric/JSON records use the existing shape-preserving zero-tolerance comparator.
   * @evidence contracts/development/common.md#meaningful-documentation Bone- and node-bound anchors, capsules, stiffness and a static twin exercise placement. Malformed bindings, missing frames, budgets and degenerate contacts exercise distinct refusal and finite fallback cases.
   */
  test("moving attachments and shared capsules follow one fixed-step pose snapshot", (): void => {
    const simulate = AutoMovieEngineSoftBody.prepareSimulateAutoMovieWearableSoftBody(
      {
        domain: domain(),
        subjectIndex: 0,
        maxSubjects: 1,
      },
    );
    const moment = { step: 1, frames: [actorFrame(0, 0), actorFrame(1, 1)] };
    const solved = simulate(moment);
    const again = simulate(moment);
    assert.ok(test12ValuesClose(
        {
          anchorX: solved.state.positions[0],
          capsuleDistance: nclose(Math.abs(solved.state.positions[5]!), 0.25),
          contacts: solved.state.contacts,
          budget: solved.budget,
          deterministic: test12ValuesClose(solved.state, again.state),
        },
        {
          anchorX: 1,
          capsuleDistance: true,
          contacts: 1,
          budget: {
            subjectIndex: 0,
            maxSubjects: 1,
            anchorsPerStep: 1,
            capsulesPerStep: 1,
            bonesPerStep: 0,
            boundaryRecords: 4,
          },
          deterministic: true,
        },
      ), "wearable cloth follows its current bone, leaves the current capsule, and reports cost");

    const coupledDomain: IAutoMovieSoftBodyDomain = {
      ...domain(),
      solver: {
        ...domain().solver,
        stiffness: { structural: 1, shear: 0, bend: 0 },
      },
      colliders: [],
    };
    const coupled = AutoMovieEngineSoftBody.prepareSimulateAutoMovieWearableSoftBody({
      domain: coupledDomain,
      subjectIndex: 0,
      maxSubjects: 1,
    })({
      step: 1,
      frames: [actorFrame(0, 0), actorFrame(1, 1)],
    });
    assert.ok(test12ValuesClose(
        {
          anchorX: coupled.state.positions[0],
          freeParticleMoved: coupled.state.positions[3]! > 0.5,
          // Full projection of the 0.5 m rest link from the anchor at (1, 1).
          freeParticleX: nclose(
            coupled.state.positions[3]!,
            1 - 1 / Math.sqrt(5),
          ),
        },
        { anchorX: 1, freeParticleMoved: true, freeParticleX: true },
      ), "nonzero structural stiffness transfers a moving anchor to the free particle");

    const staticDomain: IAutoMovieSoftBodyDomain = {
      ...domain(),
      id: "curtain",
      anchors: [{ id: "rail", particle: 0, position: { x: 0, y: 1, z: 0 } }],
      colliders: [],
    };
    assert.ok(test12ValuesClose(
        AutoMovieEngineSoftBody.prepareSimulateSoftBody(staticDomain)(1).positions,
        staticDomain.rest,
      ), "the legacy static path retains its exact rest state");

    const invalidAnchor: IAutoMovieSoftBodyDomain = {
      ...domain(),
      anchors: domain().anchors.map(
        (anchor: IAutoMovieSoftAnchor): IAutoMovieSoftAnchor => ({
          ...anchor,
          position: { x: 0, y: 1, z: 0 },
        }),
      ),
    };
    const invalidCapsule: IAutoMovieSoftBodyDomain = {
      ...domain(),
      colliders: [
        {
          kind: "body-capsule",
          id: "bad",
          actor: "",
          capsule: { from: "hips", to: "head", radius: 0 },
        },
      ],
    };
    const embeddedMovingCapsule: ReturnType<
      typeof AutoMovieEngineSoftBody.validateSoftBodyDomain
    > = AutoMovieEngineSoftBody.validateSoftBodyDomain({ domain: domain() });
    assert.deepEqual({
        anchorPosition: hasViolation(
          AutoMovieEngineSoftBody.validateSoftBodyDomain({
            domain: invalidAnchor,
          }),
          "type",
          "anchors[0].position",
        ),
        radius: hasViolation(
          AutoMovieEngineSoftBody.validateSoftBodyDomain({
            domain: invalidCapsule,
          }),
          "range",
          "colliders[0].capsule.radius",
        ),
        distinctEndpoints: hasViolation(
          AutoMovieEngineSoftBody.validateSoftBodyDomain({
            domain: {
              ...invalidCapsule,
              colliders: [
                {
                  kind: "body-capsule",
                  id: "same-endpoint",
                  actor: "soloist",
                  capsule: { from: "hips", to: "hips", radius: 0.25 },
                },
              ],
            },
          }),
          "range",
          "colliders[0].capsule.to",
        ),
        unresolvedDoesNotEmbed: clean(embeddedMovingCapsule),
      }, {
        anchorPosition: true,
        radius: true,
        distinctEndpoints: true,
        unresolvedDoesNotEmbed: true,
      }, "validation refuses contradictory bindings but never invents an origin capsule");

    assert.deepEqual({
        budget: throwsError(
          () =>
            AutoMovieEngineSoftBody.prepareSimulateAutoMovieWearableSoftBody({
              domain: domain(),
              subjectIndex: 1,
              maxSubjects: 1,
            })({
              step: 1,
              frames: [actorFrame(0, 0), actorFrame(1, 1)],
            }),
          "budget",
        ),
        actor: throwsError(
          () =>
            AutoMovieEngineSoftBody.prepareSimulateAutoMovieWearableSoftBody({
              domain: domain(),
              subjectIndex: 0,
              maxSubjects: 1,
            })({
              step: 0,
              frames: [{ step: 0, nodes: [], actors: [] }],
            }),
          'missing actor "actor"',
        ),
        rotation: throwsError(
          () =>
            AutoMovieEngineSoftBody.prepareSimulateAutoMovieWearableSoftBody({
              domain: domain(),
              subjectIndex: 0,
              maxSubjects: 1,
            })({
              step: 0,
              frames: [
                {
                  ...actorFrame(0, 0),
                  actors: [
                    {
                      actor: "actor",
                      bones: [
                        {
                          ...bone("leftShoulder", 0, 1),
                          worldRotation: { x: 0, y: 0, z: 0, w: 2 },
                        },
                        bone("hips", 0, 0),
                        bone("head", 0, 1),
                      ],
                    },
                  ],
                },
              ],
            }),
          "unit length",
        ),
        unresolvedStatic: throwsError(
          () =>
            AutoMovieEngineSoftBody.prepareSimulateSoftBody(domain())(1),
          "resolved moving boundaries",
        ),
        missingAnchorBoundary: throwsError(
          () =>
            AutoMovieEngineSoftBody.prepareSimulateSoftBodyWithBoundaries(domain())(0, [
              {
                step: 0,
                anchors: [],
                capsules: [
                  {
                    id: "torso",
                    from: { x: 0, y: 0, z: 0 },
                    to: { x: 0, y: 1, z: 0 },
                    radius: 0.25,
                  },
                ],
              },
            ]),
          "missing authored moving anchor",
        ),
        missingCapsuleBoundary: throwsError(
          () =>
            AutoMovieEngineSoftBody.prepareSimulateSoftBodyWithBoundaries(domain())(0, [
              {
                step: 0,
                anchors: [{ particle: 0, position: { x: 0, y: 1, z: 0 } }],
                capsules: [],
              },
            ]),
          "missing authored body capsule",
        ),
      }, {
        budget: true,
        actor: true,
        rotation: true,
        unresolvedStatic: true,
        missingAnchorBoundary: true,
        missingCapsuleBoundary: true,
      }, "missing moving facts and admission overflow are explicit failures");

    const nodeDomain: IAutoMovieSoftBodyDomain = {
      ...domain(),
      id: "flag",
      anchors: [
        {
          id: "pole",
          particle: 0,
          position: null,
          binding: {
            kind: "node",
            node: "pole",
            offset: { x: 0.25, y: 0, z: 0 },
          },
        },
      ],
      colliders: [],
    };
    const nodeFrame: IAutoMovieWearableSoftFrame = {
      step: 0,
      nodes: [
        {
          node: "pole",
          worldPosition: { x: 1, y: 1, z: 0 },
          worldRotation: { x: 0, y: 0, z: 0, w: 1 },
        },
      ],
      actors: [],
    };
    const capsuleOnly: IAutoMovieSoftBodyDomain = {
      ...domain(),
      anchors: [],
    };
    const farCapsuleFrame: ReturnType<typeof actorFrame> = actorFrame(0, 0);
    farCapsuleFrame.actors[0]!.bones = [
      bone("leftShoulder", 0, 1),
      bone("hips", 10, 0),
      bone("head", 10, 1),
    ];
    const farCapsule = AutoMovieEngineSoftBody.prepareSimulateAutoMovieWearableSoftBody({
      domain: capsuleOnly,
      subjectIndex: 0,
      maxSubjects: 1,
    })({
      step: 0,
      frames: [farCapsuleFrame],
    });
    assert.ok(test12ValuesClose(
        {
          nodeAnchor: AutoMovieEngineSoftBody.prepareSimulateAutoMovieWearableSoftBody({
            domain: nodeDomain,
            subjectIndex: 0,
            maxSubjects: 1,
          })({
            step: 0,
            frames: [nodeFrame],
          }).state.positions[0],
          capsuleOnly: AutoMovieEngineSoftBody.prepareSimulateAutoMovieWearableSoftBody({
            domain: capsuleOnly,
            subjectIndex: 0,
            maxSubjects: 1,
          })({
            step: 0,
            frames: [actorFrame(0, 0)],
          }).budget,
          namedState: AutoMovieEngineSoftBody.prepareSimulateAutoMovieWearableSoftBody({
            domain: {
              ...domain(),
              states: [{ id: "draped", anchors: [] }],
            },
            subjectIndex: 0,
            maxSubjects: 1,
            state: "draped",
          })({
            step: 0,
            frames: [actorFrame(0, 0)],
          }).state.step,
          farCapsuleContacts: farCapsule.state.contacts,
          farCapsulePositionsUnchanged: test12ValuesClose(
            farCapsule.state.positions,
            capsuleOnly.rest,
          ),
        },
        {
          nodeAnchor: 1.25,
          capsuleOnly: {
            subjectIndex: 0,
            maxSubjects: 1,
            anchorsPerStep: 0,
            capsulesPerStep: 1,
            bonesPerStep: 0,
            boundaryRecords: 1,
          },
          namedState: 0,
          farCapsuleContacts: 0,
          farCapsulePositionsUnchanged: true,
        },
      ), "node anchors, capsule-only boundaries, and named state inputs remain explicit");

    {
        const solveWearable =
          AutoMovieEngineSoftBody.prepareSimulateAutoMovieWearableSoftBody({
            domain: domain(),
            subjectIndex: 0,
            maxSubjects: 1,
          });
        assert.deepEqual({
            missingFrame: throwsError(
              () => solveWearable({ step: 1, frames: [actorFrame(0, 0)] }),
              "frames 0 through 1",
            ),
            noMovingBoundary: throwsError(
              () =>
                AutoMovieEngineSoftBody.prepareSimulateAutoMovieWearableSoftBody({
                  domain: staticDomain,
                  subjectIndex: 0,
                  maxSubjects: 1,
                })({
                  step: 0,
                  frames: [{ step: 0, nodes: [], actors: [] }],
                }),
              "declares no moving boundary",
            ),
            wrongFrameStep: throwsError(
              () => solveWearable({ step: 0, frames: [actorFrame(1, 0)] }),
              "must name absolute step 0",
            ),
            missingNode: throwsError(
              () =>
                AutoMovieEngineSoftBody.prepareSimulateAutoMovieWearableSoftBody({
                  domain: nodeDomain,
                  subjectIndex: 0,
                  maxSubjects: 1,
                })({
                  step: 0,
                  frames: [{ step: 0, nodes: [], actors: [] }],
                }),
              'missing node "pole"',
            ),
            missingCapsuleActor: throwsError(
              () =>
                AutoMovieEngineSoftBody.prepareSimulateAutoMovieWearableSoftBody({
                  domain: capsuleOnly,
                  subjectIndex: 0,
                  maxSubjects: 1,
                })({
                  step: 0,
                  frames: [{ step: 0, nodes: [], actors: [] }],
                }),
              "missing capsule actor",
            ),
            duplicateActor: throwsError((): void => {
              const frame: ReturnType<typeof actorFrame> = actorFrame(0, 0);
              solveWearable({
                step: 0,
                frames: [{ ...frame, actors: [...frame.actors, frame.actors[0]!] }],
              });
            }, "ids must be unique"),
            missingBone: throwsError((): void => {
              const frame: ReturnType<typeof actorFrame> = actorFrame(0, 0);
              solveWearable({
                step: 0,
                frames: [
                  {
                    ...frame,
                    actors: [
                      {
                        actor: "actor",
                        bones: frame.actors[0]!.bones.filter(
                          (entry: IAutoMovieResolvedBone): boolean =>
                            entry.bone !== "leftShoulder",
                        ),
                      },
                    ],
                  },
                ],
              });
            }, "missing bone"),
            duplicateBone: throwsError((): void => {
              const frame: ReturnType<typeof actorFrame> = actorFrame(0, 0);
              solveWearable({
                step: 0,
                frames: [
                  {
                    ...frame,
                    actors: [
                      {
                        actor: "actor",
                        bones: [
                          ...frame.actors[0]!.bones,
                          frame.actors[0]!.bones[0]!,
                        ],
                      },
                    ],
                  },
                ],
              });
            }, "repeats bone"),
            invalidMaxSubjects: throwsError(
              () =>
                AutoMovieEngineSoftBody.prepareSimulateAutoMovieWearableSoftBody({
                  domain: domain(),
                  subjectIndex: 0,
                  maxSubjects: -1,
                })({ step: 0, frames: [actorFrame(0, 0)] }),
              "max subjects",
            ),
            invalidSubjectIndex: throwsError(
              () =>
                AutoMovieEngineSoftBody.prepareSimulateAutoMovieWearableSoftBody({
                  domain: domain(),
                  subjectIndex: -1,
                  maxSubjects: 1,
                })({ step: 0, frames: [actorFrame(0, 0)] }),
              "subject index must",
            ),
          }, {
            missingFrame: true,
            noMovingBoundary: true,
            wrongFrameStep: true,
            missingNode: true,
            missingCapsuleActor: true,
            duplicateActor: true,
            missingBone: true,
            duplicateBone: true,
            invalidMaxSubjects: true,
            invalidSubjectIndex: true,
          }, "wearable admission, frame identity, lookup, and transform failures are closed");
    }
    {
        /**
         * Construct the original complete boundary as the unchanged negative-twin
         * base.
         */
        function validBoundary(): IAutoMovieSoftBodyBoundarySample {
          return {
            step: 0,
            anchors: [{ particle: 0, position: { x: 0, y: 1, z: 0 } }],
            capsules: [
              {
                id: "torso",
                from: { x: 0, y: 0, z: 0 },
                to: { x: 0, y: 1, z: 0 },
                radius: 0.25,
              },
            ],
          };
        }
        const solveWithBoundaries =
          AutoMovieEngineSoftBody.prepareSimulateSoftBodyWithBoundaries(domain());
        assert.deepEqual({
            missingSequence: throwsError(
              () => solveWithBoundaries(0, []),
              "one moving boundary",
            ),
            wrongBoundaryStep: throwsError(
              () => solveWithBoundaries(0, [{ ...validBoundary(), step: 1 }]),
              "must name absolute step 0",
            ),
            negativeParticle: throwsError(
              () =>
                solveWithBoundaries(0, [
                  {
                    ...validBoundary(),
                    anchors: [{ particle: -1, position: { x: 0, y: 1, z: 0 } }],
                  },
                ]),
              "invalid anchor particle",
            ),
            outOfRangeParticle: throwsError(
              () =>
                solveWithBoundaries(0, [
                  {
                    ...validBoundary(),
                    anchors: [{ particle: 2, position: { x: 0, y: 1, z: 0 } }],
                  },
                ]),
              "invalid anchor particle",
            ),
            staticAnchorOverride: throwsError(
              () =>
                AutoMovieEngineSoftBody.prepareSimulateSoftBodyWithBoundaries({
                  ...domain(),
                  anchors: staticDomain.anchors,
                })(0, [validBoundary()]),
              "not an authored moving anchor",
            ),
            duplicateAnchor: throwsError((): void => {
              const boundary: ReturnType<typeof validBoundary> = validBoundary();
              solveWithBoundaries(0, [
                {
                  ...boundary,
                  anchors: [...boundary.anchors, boundary.anchors[0]!],
                },
              ]);
            }, "repeats anchor particle"),
            duplicateCapsule: throwsError((): void => {
              const boundary: ReturnType<typeof validBoundary> = validBoundary();
              solveWithBoundaries(0, [
                {
                  ...boundary,
                  capsules: [...boundary.capsules, boundary.capsules[0]!],
                },
              ]);
            }, "repeats capsule"),
            foreignCapsule: throwsError((): void => {
              const boundary: ReturnType<typeof validBoundary> = validBoundary();
              solveWithBoundaries(0, [
                {
                  ...boundary,
                  capsules: [{ ...boundary.capsules[0]!, id: "foreign" }],
                },
              ]);
            }, "not an authored body capsule"),
            zeroRadius: throwsError((): void => {
              const boundary: ReturnType<typeof validBoundary> = validBoundary();
              solveWithBoundaries(0, [
                {
                  ...boundary,
                  capsules: [{ ...boundary.capsules[0]!, radius: 0 }],
                },
              ]);
            }, "radius must be positive"),
          }, {
            missingSequence: true,
            wrongBoundaryStep: true,
            negativeParticle: true,
            outOfRangeParticle: true,
            staticAnchorOverride: true,
            duplicateAnchor: true,
            duplicateCapsule: true,
            foreignCapsule: true,
            zeroRadius: true,
          }, "the lower moving-boundary solver refuses incomplete and foreign records");
    }
  });
});
