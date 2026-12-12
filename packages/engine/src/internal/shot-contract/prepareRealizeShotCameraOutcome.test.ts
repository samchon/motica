import { nclose, qclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieCamera,
  IAutoMovieClip,
  IAutoMovieDeliveryCrop,
  IAutoMovieShotContractSubjectReader,
  IAutoMovieSubjectBox,
} from "@automovie/interface";

import type { ICameraOutcome } from "./ICameraOutcome";
import type { IShotCameraOutcomeInput } from "./IShotCameraOutcomeInput";
import { prepareRealizeShotCameraOutcome } from "./prepareRealizeShotCameraOutcome";
import { shotContractDiagnostic } from "./shotContractDiagnostic";

test("realizes a shot camera after its prerequisites are available", (): void => {
  /**
   * Integer clip positions at the midpoint and identity projection give exact
   * binary64 depths.
   */
  const EXACT_PLACEMENT_TOLERANCE: number = 0;

  /** The staged camera: at (0, 0, 10) looking down -Z, a 50° vertical field. */
  const CAMERA: IAutoMovieCamera = {
    id: "cam",
    transform: {
      translation: { x: 0, y: 0, z: 10 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    },
    fovY: 50,
    near: 0.1,
    far: 100,
    depthPrecision: { minimumDepthBits: 24, maximumStepMeters: 100 },
  };

  function box(lift: number): IAutoMovieSubjectBox {
    return {
      min: { x: -0.5, y: -0.5 + lift, z: -2 },
      max: { x: 0.5, y: 0.5 + lift, z: 2 },
    };
  }
  function subjectBox(subject: string): IAutoMovieSubjectBox {
    const bounds: IAutoMovieSubjectBox = box(subject === "canopy" ? 10 : 0);
    if (subject === "near")
      return {
        min: { ...bounds.min, z: 3 },
        max: { ...bounds.max, z: 4 },
      };
    if (subject === "far")
      return {
        min: { ...bounds.min, z: -3 },
        max: { ...bounds.max, z: -2 },
      };
    if (subject === "side")
      return {
        min: { ...bounds.min, x: 3.5, z: -4 },
        max: { ...bounds.max, x: 4.5, z: 3 },
      };
    return bounds;
  }

  function prepareSubjects(
    subjects: readonly string[],
  ): ReturnType<IAutoMovieShotContractSubjectReader["prepareCameraSubjects"]> {
    return () => subjects.map((subject) => {
      if (subject === "ghost" || subject === "unboxed") {
        const placed: boolean = subject === "unboxed";
        return {
          success: false,
          value: placed ? { x: 1, y: 2, z: 3 } : null,
          errors: [shotContractDiagnostic({
            kind: "type",
            path: placed ? "$shot.compiled.models" : "$shot.compiled.scene.nodes",
            value: subject,
            location: { subject },
            expected: "A staged subject has a readable world box.",
            reason: placed ? "the subject has no box" : "ghost is not staged",
            fix: "Correct the scene node and its compiled model.",
          })],
        };
      }
      return { success: true, value: subjectBox(subject) };
    });
  }
  const move: IAutoMovieClip = {
    id: "move",
    name: null,
    duration: 2,
    loop: "none",
    tracks: [
      {
        channel: { kind: "node", node: "cam", path: "translation" },
        times: [0, 2],
        values: [0, 0, 10, 0, 0, 20],
        interpolation: "linear",
      },
    ],
  };
  function gradeResult(
    subjects: string[],
    input: Partial<IShotCameraOutcomeInput> = {},
    time: number = 1,
  ): ReturnType<ReturnType<typeof prepareRealizeShotCameraOutcome>> {
    return prepareRealizeShotCameraOutcome(
      {
        requiredSubjects: subjects,
        cameras: [CAMERA],
        camera: "cam",
        cameraMotion: null,
        frameFormat: { width: 1920, height: 1080 },
        ...input,
      },
      () => prepareSubjects(subjects),
    )(time);
  }

  function grade(
    subjects: string[],
    input?: Partial<IShotCameraOutcomeInput>,
    time?: number,
  ): ICameraOutcome {
    const result = gradeResult(subjects, input, time);
    assert.ok(result.success);
    return result.value;
  }

  const still: ICameraOutcome = grade(["crate"]);
  assert.equal(
    still.passed &&
      still.placement === undefined &&
      still.resolvedSubjects === 1 &&
      still.readableSubjects === 1 &&
      nclose(
        still.depthPrecision.requiredNear ?? Number.NaN,
        8,
        EXACT_PLACEMENT_TOLERANCE,
      ) &&
      nclose(
        still.depthPrecision.requiredFar ?? Number.NaN,
        12,
        EXACT_PLACEMENT_TOLERANCE,
      ),
    true,
    "a locked-off camera holds the crate 8 to 12 m deep",
  );

  const moving: ICameraOutcome = grade(["crate"], {
    cameraMotion: move,
  });
  assert.equal(
    moving.passed &&
      moving.placement !== undefined &&
      vclose(
        moving.placement.position,
        { x: 0, y: 0, z: 15 },
        EXACT_PLACEMENT_TOLERANCE,
      ) &&
      qclose(
        moving.placement.rotation,
        CAMERA.transform.rotation,
        EXACT_PLACEMENT_TOLERANCE,
      ) &&
      nclose(
        moving.depthPrecision.requiredNear ?? Number.NaN,
        13,
        EXACT_PLACEMENT_TOLERANCE,
      ) &&
      nclose(
        moving.depthPrecision.requiredFar ?? Number.NaN,
        17,
        EXACT_PLACEMENT_TOLERANCE,
      ),
    true,
    "a moving camera records where it measured from",
  );

  assert.deepEqual(
    [
      gradeResult(["canopy"]),
      gradeResult(["ghost"]),
      gradeResult(["crate"], { camera: "missing" }),
      gradeResult(["crate"], { frameFormat: undefined }),
    ].map((outcome) => [
      outcome.success,
      outcome.value.resolvedSubjects,
      outcome.value.readableSubjects,
      outcome.value.passed,
    ]),
    [
      [true, 1, 0, false],
      [false, 0, 0, false],
      [false, 0, 0, false],
      [false, 0, 0, false],
    ],
    "unheld, unresolved and ungraded subjects fail",
  );

  const clipped: ICameraOutcome = grade(["crate"], {
    cameras: [{ ...CAMERA, far: 10 }],
  });
  const coarse: ICameraOutcome = grade(["crate"], {
    cameras: [
      {
        ...CAMERA,
        depthPrecision: { minimumDepthBits: 8, maximumStepMeters: 0.01 },
      },
    ],
  });
  assert.deepEqual(
    [clipped, coarse].map((outcome: ICameraOutcome) => [
      outcome.readableSubjects,
      outcome.depthPrecision.status,
      outcome.passed,
    ]),
    [
      [1, "outside-clipping-range", false],
      [1, "insufficient-precision", false],
    ],
    "each readable box still needs its full depth range and precision",
  );
  const partlyRead = gradeResult([
    "near",
    "unboxed",
    "far",
  ]);
  assert.ok(!partlyRead.success);
  assert.deepEqual(
    partlyRead.errors.map(({ path, value, reason, location }) => [path, value, reason, location]),
    [["$shot.compiled.models", "unboxed", "the subject has no box", {
      subject: "unboxed",
      point: { x: 1, y: 2, z: 3 },
    }]],
  );
  const mixture: ICameraOutcome = partlyRead.value;
  assert.equal(
    mixture.requiredSubjects === 3 &&
      mixture.resolvedSubjects === 3 &&
      mixture.readableSubjects === 2 &&
      mixture.passed === false &&
      nclose(mixture.depthPrecision.requiredNear ?? Number.NaN, 6, 0) &&
      nclose(mixture.depthPrecision.requiredFar ?? Number.NaN, 13, 0),
    true,
    "both boxed subjects contribute depth and the unboxed placement still counts",
  );

  let cropReads: number = 0;
  const frameFormat: NonNullable<IShotCameraOutcomeInput["frameFormat"]> = {
    width: 1920,
    height: 1080,
    get crop(): IAutoMovieDeliveryCrop {
      ++cropReads;
      return { left: 0, right: 0.5, top: 0, bottom: 1 };
    },
  };
  assert.ok(!gradeResult(["ghost", "unboxed"], { frameFormat }).success);
  assert.deepEqual(
    cropReads,
    0,
    "a subject without a box does not need the crop",
  );
  const cropped: ICameraOutcome = grade(["crate", "side"], {
    frameFormat,
  });
  assert.equal(
    cropped.resolvedSubjects === 2 &&
      cropped.readableSubjects === 1 &&
      cropped.passed === false &&
      nclose(cropped.depthPrecision.requiredNear ?? Number.NaN, 7, 0) &&
      nclose(cropped.depthPrecision.requiredFar ?? Number.NaN, 14, 0),
    true,
    "the crop excludes the side box but the depth report still measures it",
  );
  assert.deepEqual(
    cropReads,
    1,
    "the delivery crop is shared by both boxed subjects",
  );

  const croppedRefusal = gradeResult(["crate"], {
    frameFormat: {
      width: 1920,
      height: 1080,
      crop: { left: 0.8, right: 0.2, top: 0, bottom: 1 },
    },
  });
  assert.ok(!croppedRefusal.success);
  assert.deepEqual(
    croppedRefusal.errors.map(({ kind, path }) => [kind, path]),
    [["range", "$shot.frameFormat.crop"]],
  );
  const invalidCrop: ICameraOutcome = croppedRefusal.value;
  assert.equal(
    invalidCrop.resolvedSubjects === 1 &&
      invalidCrop.readableSubjects === 0 &&
      invalidCrop.depthPrecision.status === "invalid" &&
      invalidCrop.depthPrecision.requiredNear === Number.POSITIVE_INFINITY &&
      invalidCrop.depthPrecision.requiredFar === Number.NEGATIVE_INFINITY &&
      invalidCrop.passed === false,
    true,
    "an inverted crop leaves placement resolved and its depth unmeasured",
  );
});
