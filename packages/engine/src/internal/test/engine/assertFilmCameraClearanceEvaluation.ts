import assert from "node:assert/strict";
import type { IAutoMovieCameraClearanceReport } from "@automovie/interface";
import type {
  IFilmCameraClearanceEvaluationInputs,
} from "./IFilmCameraClearanceEvaluationInputs";
import type { IFilmCameraClearanceSample } from "./IFilmCameraClearanceSample";
import type { IFilmCameraClearanceEvaluationOverrides } from "./IFilmCameraClearanceEvaluationOverrides";
import { test12ValuesClose } from "./test12ValuesClose";


/** Run the original continuous numerical clearance and malformed clock assertions. */
export function assertFilmCameraClearanceEvaluation(
  input: IFilmCameraClearanceEvaluationInputs,
): void {
  const {
    identity,
    box,
    envelope,
    evaluate: checked,
  }: IFilmCameraClearanceEvaluationInputs = input;
  function evaluate(over?: IFilmCameraClearanceEvaluationOverrides): IAutoMovieCameraClearanceReport {
    const result: ReturnType<typeof checked> = checked(over);
    assert.ok(result.success);
    return result.value;
  }
  function refuses(closure: () => ReturnType<typeof checked>, text: string): boolean {
    const result: ReturnType<typeof checked> = closure();
    return !result.success && result.value === null && result.errors.some(({ reason }) => reason.includes(text));
  }
  const boundary: ReturnType<typeof evaluate> = evaluate({
    samples: [0, 1].map(
      (time: number): IFilmCameraClearanceSample => ({
        time,
        camera: identity(),
        obstacles: [{ node: "wall", bounds: box({ x: 0.2, y: 0, z: 0 }, 0.1) }],
      }),
    ),
  });
  assert.equal(boundary.status, "blocked", "inclusive static boundary contact");
  assert.ok(test12ValuesClose(boundary.findings, [
      { part: "body", obstacle: "wall", start: 0, end: 1 },
    ]), "boundary finding is addressed");

  const midpoint: ReturnType<typeof evaluate> = evaluate({
    samples: [
      {
        time: 0,
        camera: identity(-2),
        obstacles: [{ node: "wall", bounds: box({ x: 0, y: 0, z: 0 }) }],
      },
      {
        time: 1,
        camera: identity(2),
        obstacles: [{ node: "wall", bounds: box({ x: 0, y: 0, z: 0 }) }],
      },
    ],
  });
  assert.equal(midpoint.status, "blocked", "clear endpoints still catch midpoint penetration");
  const causalMidpoint: ReturnType<typeof evaluate> = evaluate({
    samples: [
      {
        time: 0,
        camera: identity(-2),
        obstacles: [{ node: "wall", bounds: box({ x: 0, y: 0, z: 0 }) }],
      },
      {
        time: 0.5,
        camera: identity(),
        obstacles: [{ node: "wall", bounds: box({ x: 0, y: 0, z: 0 }) }],
      },
      {
        time: 1,
        camera: identity(-2),
        obstacles: [{ node: "wall", bounds: box({ x: 0, y: 0, z: 0 }) }],
      },
    ],
  });
  assert.ok(test12ValuesClose(
      [
        causalMidpoint.status,
        causalMidpoint.intervals,
        causalMidpoint.sampleTimes,
      ],
      ["blocked", 2, [0, 0.5, 1]],
    ), "an off-clock causal key refines rather than replaces the fixed clock");

  const rigOnly: ReturnType<typeof evaluate> = evaluate({
    envelope: envelope(
      { center: { x: 0, y: 3, z: 0 }, radius: 0.1 },
      { center: { x: 0, y: 0, z: 0 }, radius: 0.1 },
    ),
    samples: [0, 1].map(
      (time: number): IFilmCameraClearanceSample => ({
        time,
        camera: identity(),
        obstacles: [{ node: "support", bounds: box({ x: 0, y: 0, z: 0 }) }],
      }),
    ),
  });
  assert.ok(test12ValuesClose(rigOnly.findings, [
      { part: "parent-rig", obstacle: "support", start: 0, end: 1 },
    ]), "rig-only collision is distinct");

  const moving: ReturnType<typeof evaluate> = evaluate({
    samples: [
      {
        time: 0,
        camera: identity(),
        obstacles: [{ node: "actor", bounds: box({ x: -2, y: 0, z: 0 }) }],
      },
      {
        time: 1,
        camera: identity(),
        obstacles: [{ node: "actor", bounds: box({ x: 2, y: 0, z: 0 }) }],
      },
    ],
  });
  assert.equal(moving.status, "blocked", "moving subject same-sample crossing");
  const skewMiss: ReturnType<typeof evaluate> = evaluate({
    samples: [
      {
        time: 0,
        camera: identity(-2, 2, 0),
        obstacles: [
          { node: "z-wall", bounds: box({ x: 0, y: 0, z: 0 }) },
          { node: "a-floor", bounds: box({ x: 8, y: 8, z: 8 }) },
          { node: "m-opening", bounds: box({ x: 9, y: 9, z: 9 }) },
        ],
      },
      {
        time: 1,
        camera: identity(2, 3, 0),
        obstacles: [
          { node: "z-wall", bounds: box({ x: 0, y: 0, z: 0 }) },
          { node: "a-floor", bounds: box({ x: 8, y: 8, z: 8 }) },
          { node: "m-opening", bounds: box({ x: 9, y: 9, z: 9 }) },
        ],
      },
    ],
  });
  assert.equal(skewMiss.status, "clear", "disjoint moving slabs remain clear in stable obstacle order");

  const rotating: ReturnType<typeof evaluate> = evaluate({
    envelope: envelope({ center: { x: 1, y: 0, z: 0 }, radius: 0.01 }),
    samples: [
      {
        time: 0,
        camera: identity(),
        obstacles: [
          { node: "ceiling", bounds: box({ x: 0, y: 1, z: 0 }, 0.01) },
        ],
      },
      {
        time: 1,
        camera: {
          ...identity(),
          rotation: { x: 0, y: 0, z: 1, w: 0 },
        },
        obstacles: [
          { node: "ceiling", bounds: box({ x: 0, y: 1, z: 0 }, 0.01) },
        ],
      },
    ],
  });
  assert.equal(rotating.status, "blocked", "offset rotation arc is conservatively covered");

  const clear: ReturnType<typeof evaluate> = evaluate();
  const stale: ReturnType<typeof evaluate> = evaluate({
    currentRevision: "revision-8",
  });
  const instant: ReturnType<typeof evaluate> = evaluate({
    duration: 0,
    samples: [
      {
        time: 0,
        camera: { ...identity(), scale: { x: 2, y: 1, z: 1 } },
        obstacles: [{ node: "wall", bounds: box({ x: 5, y: 0, z: 0 }) }],
      },
    ],
  });
  const instantContact: ReturnType<typeof evaluate> = evaluate({
    duration: 0,
    samples: [
      {
        time: 0,
        camera: identity(),
        obstacles: [{ node: "wall", bounds: box({ x: 0, y: 0, z: 0 }) }],
      },
    ],
  });
  assert.ok(test12ValuesClose(
      [
        [clear.status, clear.intervals, clear.findings.length],
        [stale.status, stale.intervals, stale.findings.length],
        [instant.status, instant.intervals, instant.findings.length],
        [
          instantContact.status,
          instantContact.intervals,
          instantContact.findings,
        ],
      ],
      [
        ["clear", 1, 0],
        ["stale", 0, 0],
        ["clear", 0, 0],
        ["blocked", 0, [{ part: "body", obstacle: "wall", start: 0, end: 0 }]],
      ],
    ), "current, stale, and zero-duration contact reports stay distinct");

  assert.deepEqual([
      refuses(
        (): ReturnType<typeof checked> => checked({ sampleRate: 0 }),
        "sampleRate",
      ),
      refuses(
        (): ReturnType<typeof checked> => checked({ duration: -1 }),
        "duration",
      ),
      refuses(
        (): ReturnType<typeof checked> => checked({ samples: [] }),
        "fixed-clock",
      ),
      refuses(
        (): ReturnType<typeof checked> =>
          checked({
            samples: [
              { time: 0, camera: identity(), obstacles: [] },
              { time: 0.5, camera: identity(), obstacles: [] },
            ],
          }),
        "fixed-clock",
      ),
      refuses(
        (): ReturnType<typeof checked> =>
          checked({
            samples: [
              { time: 0, camera: identity(), obstacles: [] },
              { time: 0, camera: identity(), obstacles: [] },
              { time: 1, camera: identity(), obstacles: [] },
            ],
          }),
        "strict time order",
      ),
      refuses(
        (): ReturnType<typeof checked> =>
          checked({
            samples: [
              { time: 0, camera: identity(), obstacles: [] },
              { time: -0.5, camera: identity(), obstacles: [] },
              { time: 1, camera: identity(), obstacles: [] },
            ],
          }),
        "strict time order",
      ),
      refuses(
        (): ReturnType<typeof checked> =>
          checked({
            samples: [
              { time: 0, camera: identity(), obstacles: [] },
              { time: 1.5, camera: identity(), obstacles: [] },
              { time: 1, camera: identity(), obstacles: [] },
            ],
          }),
        "strict time order",
      ),
      refuses(
        (): ReturnType<typeof checked> =>
          checked({
            samples: [0, 1].map(
              (time: number): IFilmCameraClearanceSample => ({
                time,
                camera: identity(),
                obstacles: [
                  {
                    node: "wall",
                    bounds: {
                      min: { x: 2, y: 0, z: 0 },
                      max: { x: 1, y: 1, z: 1 },
                    },
                  },
                ],
              }),
            ),
          }),
        "minimum",
      ),
      refuses(
        (): ReturnType<typeof checked> =>
          checked({
            samples: [0, 1].map(
              (time: number): IFilmCameraClearanceSample => ({
                time,
                camera: identity(),
                obstacles: [
                  { node: "wall", bounds: box({ x: 5, y: 0, z: 0 }) },
                  { node: "wall", bounds: box({ x: 6, y: 0, z: 0 }) },
                ],
              }),
            ),
          }),
        "duplicates",
      ),
      refuses(
        (): ReturnType<typeof checked> =>
          checked({
            samples: [
              {
                time: 0,
                camera: identity(),
                obstacles: [
                  { node: "wall", bounds: box({ x: 5, y: 0, z: 0 }) },
                ],
              },
              {
                time: 1,
                camera: identity(),
                obstacles: [
                  { node: "floor", bounds: box({ x: 5, y: 0, z: 0 }) },
                ],
              },
            ],
          }),
        "identity set",
      ),
    ], [true, true, true, true, true, true, true, true, true, true], "malformed evaluation inputs are refused");

  const overflow: ReturnType<typeof checked> = checked({
    duration: 0,
    envelope: envelope({ center: { x: 0, y: 0, z: 0 }, radius: Number.MAX_VALUE }),
    samples: [{ time: 0, camera: { ...identity(), scale: { x: 2, y: 1, z: 1 } }, obstacles: [] }],
  });
  assert.ok(!overflow.success);
  assert.deepEqual([overflow.errors[0]!.path, overflow.errors[0]!.location?.filmTime], ["$input.envelope.body", 0]);
}
