import { nclose, qclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionEntityReader,
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionFrameTarget,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieEngineMotionFrame,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "../index";

/** A frame translating along X and turning about Y. */
function frame(x: number, degrees: number, sign: number = 1): IAutoMovieRigidTransform {
  const half: number = (degrees * Math.PI) / 360;
  return {
    position: { x, y: 0, z: 0 },
    rotation: { x: 0, y: sign * Math.sin(half), z: 0, w: sign * Math.cos(half) },
  };
}

function changeSample(sample: IAutoMovieMotionFrameSample): void {
  sample.transform.position.x = 99;
  sample.transform.rotation.w = 0;
  sample.velocity.x = 99;
  sample.angularVelocity.x = 99;
  sample.acceleration.x = 99;
}

describe("AutoMovieEngineMotionFrame.attach", (): void => {
  /**
   * Two parents pick up the same child at x=3 and travel in opposite directions.
   * @evidence contracts/development/testing.md#behavioral-verification Reads rigid endpoints, a continuous handoff, and the free child's frame.
   * @evidence contracts/development/testing.md#independent-expectations The candidate positions are 3+t and 3-t. With weights 1-t and t their mean is 3+t-2t².
   */
  test("two parents pick up the same child at x=3 and travel in opposite directions", (): void => {
    const frame = (x: number) => ({
      position: { x, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    });
    const result = AutoMovieEngineMotionFrame.attach({
      child: () => frame(3),
      time: 0,
      parents: [
        { frame: (t) => frame(10 + t), weight: (t) => Math.max(0, 1 - t) },
        { frame: (t) => frame(-t), weight: (t) => t <= 1 ? Math.max(0, t) : 0 },
      ],
    });
    if (!result.success) throw new Error(result.errors[0]!.fix);
    for (const t of [1, 0.51, 0.5, 0.49, 0, 0.5])
      if (!nclose(result.value.transform(t).position.x, 3 + t - 2 * t * t))
        throw new Error("Weighted parent displacement differs from its ramp.");
    if (result.value.transform(2).position.x !== 3)
      throw new Error("The released child must follow its own frame.");

    const quarterTurn = { x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 };
    const turning = AutoMovieEngineMotionFrame.attach({
      child: () => frame(0),
      time: 0,
      parents: [
        { frame: () => frame(0), offset: frame(0), weight: (t) => 1 - t },
        {
          frame: () => ({ ...frame(0), rotation: quarterTurn }),
          offset: frame(2),
          weight: (t) => t,
        },
      ],
    });
    if (!turning.success) throw new Error(turning.errors[0]!.fix);
    const rigid = turning.value.transform(1);
    if (!nclose(rigid.position.x, 0) || !nclose(rigid.position.y, 2))
      throw new Error("The parent quarter-turn must rotate the local offset.");
    // For weights 3:1 and rotations 0 and 90 degrees, the mean angle is atan(1/3).
    const mean = turning.value.transform(0.25).rotation;
    if (!nclose(2 * mean.z * mean.w, 1 / Math.sqrt(10)))
      throw new Error("The weighted mean must maximize the quaternion quadratic form.");
  });

  /**
   * Read the same weighted attachment with either sign of a parent quaternion.
   *
   * Scenarios:
   * 1. Equal weights give the midpoint across the shorter rotation arc on
   *    either side of a half turn. The frame's rates retain the common parent
   *    travel and turn.
   * 2. Orthogonal parent quaternions with unequal weights select the heavier
   *    rotation. A tie retains a unit maximizer in the parents' span.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the quaternion-sign and half-turn cases, common motion and tie.
   * @evidence contracts/development/testing.md#behavioral-verification Calls the public weighted attachment and reads its transform and rates.
   * @evidence contracts/development/testing.md#independent-expectations Equal weights give the midpoint of the shorter arc; for orthogonal quaternions the parents' weights are eigenvalues.
   */
  test("read the same weighted attachment with either sign of a parent quaternion", (): void => {
    const fixed: IAutoMovieRigidTransform = frame(0, 0);
    const speed: number = Math.PI / 4;
    for (const sign of [1, -1])
      for (const angle of [179.9, 180.1]) {
        const prepared: ReturnType<typeof AutoMovieEngineMotionFrame.attach> =
          AutoMovieEngineMotionFrame.attach({
            child: () => fixed,
            time: 0,
            parents: [
              {
                frame: (t: number): IAutoMovieRigidTransform => frame(t, 45 * t),
                offset: fixed,
                weight: () => Number.MAX_VALUE,
              },
              {
                frame: (t: number): IAutoMovieRigidTransform =>
                  frame(t + 2, 45 * t + angle, sign),
                offset: fixed,
                weight: () => Number.MAX_VALUE,
              },
            ],
          });
        if (!prepared.success) throw new Error(prepared.errors[0]!.fix);
        for (const t of [1, 0.25, 0.75, 0.25]) {
          const sample = prepared.value.sample(t);
          const shorter: number = angle < 180 ? angle : angle - 360;
          const expected: IAutoMovieRigidTransform = frame(
            t + 1,
            45 * t + shorter / 2,
          );
          assert.ok(
            vclose(sample.transform.position, expected.position, 1e-12) &&
              qclose(sample.transform.rotation, expected.rotation, 1e-12) &&
              vclose(sample.velocity, { x: 1, y: 0, z: 0 }, 1e-10) &&
              vclose(sample.angularVelocity, { x: 0, y: speed, z: 0 }, 1e-8),
            `common travel and shorter arc at ${t} for ${sign}, ${angle}`,
          );
        }
      }

    const half: IAutoMovieRigidTransform = {
      position: { x: 2, y: 0, z: 0 },
      rotation: { x: 0, y: 1, z: 0, w: 0 },
    };
    const orthogonal: ReturnType<typeof AutoMovieEngineMotionFrame.attach> =
      AutoMovieEngineMotionFrame.attach({
        child: () => fixed,
        time: 0,
        parents: [
          {
            frame: () => fixed,
            offset: fixed,
            weight: (t: number): number => 1 - t,
          },
          { frame: () => half, offset: fixed, weight: (t: number): number => t },
        ],
      });
    if (!orthogonal.success) throw new Error(orthogonal.errors[0]!.fix);
    const at = orthogonal.value.transform;
    const tie = at(0.5).rotation;
    assert.ok(
      qclose(at(0.25).rotation, fixed.rotation, 1e-12) &&
        qclose(at(0.75).rotation, half.rotation, 1e-12) &&
        nclose(tie.x, 0, 1e-12) &&
        nclose(tie.z, 0, 1e-12) &&
        nclose(tie.y * tie.y + tie.w * tie.w, 1, 1e-12),
      "the heavier orthogonal parent wins and the tie stays in their span",
    );
  });
});

describe("AutoMovieEngineMotionFrame.prepareSample", (): void => {
  /**
   * Frame samples own their pose and rates.
   *
   * Scenarios:
   *
   * 1. Fixed world samples have separate zero vectors. Mutating one sample
   *    leaves later samples intact.
   * 2. Mutating an analytic sample leaves the entity's reused record intact.
   * 3. Timed cubic world values produce the stencil's derivatives. Replay
   *    gives the same values after mutation and out-of-order reads.
   * 4. A timed center-value refusal precedes its neighbors. An absent entity
   *    refuses when read.
   * 5. An all-world local offset and turn have exact zero rates and own their
   *    fixed inputs. A coincident turn axis refuses at read.
   * 6. Timed mirrored and turned frames use the requested seconds and share
   *    one entity bind. Varying angle and plane values affect the stencil.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios identify ownership, derivative selection and refusals.
   * @evidence contracts/development/testing.md#behavioral-verification Reads fixed and timed targets through the public prepared sampler.
   * @evidence contracts/development/testing.md#independent-expectations Uses zero rates, the source's vectors, finite differences of a cubic and parabola, and closed-form quarter turns and coordinate reflections.
   */
  test("frame samples own their pose and rates", (): void => {
    const source: IAutoMovieMotionFrameSample = {
      transform: {
        position: { x: 1, y: 2, z: 3 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
      velocity: { x: 2, y: 3, z: 5 },
      angularVelocity: { x: 7, y: 11, z: 13 },
      acceleration: { x: 17, y: 19, z: 23 },
    };
    const provider: IAutoMovieMotionEntityReader = {
      entity: "carrier",
      root: () => {
        throw new Error("analytic rates supply the pose");
      },
      link: () => {
        throw new Error("no link");
      },
      site: () => {
        throw new Error("no site");
      },
      segment: () => {
        throw new Error("no segment");
      },
      rate: () => () => source,
      cycle: () => undefined,
      instant: () => undefined,
      claims: () => [],
      restsThrough: () => false,
    };
    const scope: IAutoMovieMotionEntityReader.IScope = {
      actor: "carrier",
      reader: (entity) => {
        if (entity !== provider.entity) throw new RangeError("missing entity");
        return provider;
      },
    };
    const world = { type: "world", transform: source.transform } as const;
    const root = { type: "root" } as const;
    const bindWorld = AutoMovieEngineMotionFrame.prepareSample<number>(
      scope,
      world,
    );
    const still = bindWorld(world);
    const analytic = AutoMovieEngineMotionFrame.prepareSample(scope, root)(root);
    const zero = { x: 0, y: 0, z: 0 };
    const identity = { x: 0, y: 0, z: 0, w: 1 };

    const previous = still(1);
    previous.velocity.x = 99;
    assert.ok(
      vclose(previous.angularVelocity, zero) &&
        vclose(previous.acceleration, zero),
      "stationary rates have separate storage",
    );
    changeSample(previous);
    const again = still(3);
    assert.ok(
      vclose(again.transform.position, { x: 1, y: 2, z: 3 }) &&
        qclose(again.transform.rotation, identity) &&
        vclose(again.velocity, zero) &&
        vclose(again.angularVelocity, zero) &&
        vclose(again.acceleration, zero),
      "a fixed sample owns its position, rotation and zero vectors",
    );

    changeSample(analytic(2));
    const exact = analytic(0);
    assert.ok(
      vclose(exact.transform.position, { x: 1, y: 2, z: 3 }) &&
        qclose(exact.transform.rotation, identity) &&
        vclose(exact.velocity, { x: 2, y: 3, z: 5 }) &&
        vclose(exact.angularVelocity, { x: 7, y: 11, z: 13 }) &&
        vclose(exact.acceleration, { x: 17, y: 19, z: 23 }),
      "the analytic sample owns its pose and rates",
    );

    const timed = bindWorld(
      (t, input): IAutoMovieMotionFrameTarget.IEntity => ({
        type: "world",
        transform: {
          position: { x: input! * t ** 3, y: 0, z: 0 },
          rotation: source.transform.rotation,
        },
      }),
    );
    const step = AutoMovieEngineMotionFrame.STEP;
    const scale = 2;
    changeSample(timed(1, scale));
    for (const t of [1, -1, 0.5, 1]) {
      const sample = timed(t, scale);
      assert.ok(
        vclose(sample.transform.position, { x: scale * t ** 3, y: 0, z: 0 }) &&
          qclose(sample.transform.rotation, identity) &&
          vclose(
            sample.velocity,
            { x: scale * (3 * t ** 2 + step ** 2), y: 0, z: 0 },
            1e-9,
          ) &&
          vclose(sample.acceleration, { x: scale * 6 * t, y: 0, z: 0 }, 1e-9) &&
          vclose(sample.angularVelocity, zero),
        `timed world sample at ${t}`,
      );
    }

    const time = 2;
    const refuse = bindWorld((t) => {
      throw new Error(t === time ? "center" : "neighbor");
    });
    try {
      refuse(time);
      assert.ok(false, "center read is refused");
    } catch (error) {
      assert.ok(
        error instanceof Error && error.message === "center",
        "center refusal takes precedence",
      );
    }
    const absent = { type: "root", entity: "absent" } as const;
    const readAbsent = AutoMovieEngineMotionFrame.prepareSample(
      scope,
      absent,
    )(absent);
    assert.throws(() => readAbsent(0), "absent entity refuses on read");

    const origin = {
      type: "world",
      transform: {
        position: { x: 0, y: 0, z: 0 },
        rotation: { ...identity },
      },
    } as const;
    const tip = {
      type: "world",
      transform: { position: { x: 0, y: 0, z: 1 }, rotation: identity },
    } as const;
    const fixedTurn = {
      type: "turn",
      of: {
        type: "offset",
        of: origin,
        transform: { position: { x: 2, y: 0, z: 0 }, rotation: identity },
      },
      from: origin,
      to: tip,
      degrees: 90,
    } as const;
    const bindTurn = AutoMovieEngineMotionFrame.prepareSample(scope, fixedTurn);
    const fixed = bindTurn(fixedTurn);
    const coincident = bindTurn({ ...fixedTurn, to: origin });
    assert.throws(
      () =>
        coincident(13),
      "fixed coincident turn axis refuses on read",
    );
    Object.assign(origin.transform.position, { x: 10 });
    Object.assign(origin.transform.rotation, { z: 1, w: 0 });
    const quarter = Math.SQRT1_2;
    const fixedPose = fixed(13);
    assert.ok(
      vclose(fixedPose.transform.position, { x: 0, y: 2, z: 0 }, 1e-12) &&
        qclose(fixedPose.transform.rotation, {
          x: 0,
          y: 0,
          z: quarter,
          w: quarter,
        }) &&
        vclose(fixedPose.velocity, zero, 0) &&
        vclose(fixedPose.acceleration, zero, 0) &&
        vclose(fixedPose.angularVelocity, zero, 0),
      "a fixed world turn owns its local offset and has exact zero rates",
    );

    type TraceEntry =
      | ["bind", string]
      | ["root" | "site" | "values", number, number | undefined];
    const trace: TraceEntry[] = [];
    const liveScope: AutoMovieEngineMotionFrame.IScope<number> = {
      actor: "carrier",
      reader: (entity) => {
        trace.push(["bind", entity]);
        return {
          ...provider,
          root: (t, input) => {
            trace.push(["root", t, input]);
            return {
              position: { x: input! * t ** 2, y: 0, z: 0 },
              rotation: identity,
            };
          },
          site: () => (t, input) => {
            trace.push(["site", t, input]);
            return { position: zero, rotation: identity };
          },
        };
      },
    };
    const mirrored = {
      type: "mirror",
      of: root,
      plane: { type: "world", transform: { position: zero, rotation: identity } },
    } as const;
    const liveTurn = {
      type: "turn",
      of: mirrored,
      from: { type: "site", entity: "carrier", site: "axis" },
      to: tip,
      degrees: 90,
    } as const;
    const bindLiveTurn = AutoMovieEngineMotionFrame.prepareSample(
      liveScope,
      liveTurn,
    );
    const readTurn = bindLiveTurn((t, input) => {
      trace.push(["values", t, input]);
      return liveTurn;
    });
    assert.deepEqual(
      [["bind", "carrier"]],
      trace.splice(0),
      "authored leaves share one entity bind",
    );
    for (const t of [1, -1, 1]) {
      const sample = readTurn(t, scale);
      const before = t - step;
      const after = t + step;
      assert.deepEqual(
        [
          ["values", t, scale],
          ["values", before, scale],
          ["root", before, scale],
          ["site", before, scale],
          ["root", t, scale],
          ["site", t, scale],
          ["values", after, scale],
          ["root", after, scale],
          ["site", after, scale],
        ],
        trace.splice(0),
        "the provider and its leaves read exact seconds",
      );
      assert.ok(
        vclose(
            sample.transform.position,
            { x: 0, y: scale * t ** 2, z: 0 },
            1e-12,
          ) &&
            qclose(sample.transform.rotation, {
              x: 0,
              y: 0,
              z: -quarter,
              w: quarter,
            }) &&
            vclose(sample.velocity, { x: 0, y: 2 * scale * t, z: 0 }, 1e-9) &&
            vclose(sample.acceleration, { x: 0, y: 2 * scale, z: 0 }, 1e-9) &&
            vclose(sample.angularVelocity, zero, 1e-12),
        "a reflected quarter turn carries the parabola from +X to +Y",
      );
      changeSample(sample);
    }

    // The earlier input reflects +X to -X with a zero turn. The later
    // input leaves +X at reflection, then turns it to +Y.
    const varying = bindLiveTurn((t) =>
      t >= 0
        ? liveTurn
        : {
            ...liveTurn,
            degrees: 0,
            of: {
              ...mirrored,
              plane: {
                type: "world",
                transform: {
                  position: zero,
                  rotation: { x: 0, y: 0, z: quarter, w: quarter },
                },
              },
            },
          },
    )(0, scale);
    assert.ok(
      vclose(
        varying.velocity,
        { x: (scale * step) / 2, y: (scale * step) / 2, z: 0 },
        1e-12,
      ) &&
        vclose(varying.acceleration, { x: -scale, y: scale, z: 0 }, 1e-12) &&
        vclose(
          varying.angularVelocity,
          { x: 0, y: 0, z: -Math.PI / (4 * step) },
          1e-9,
        ),
      "opaque neighbor values can change the angle and mirror plane",
    );
  });
});

describe("AutoMovieEngineMotionFrame.prepareSample", (): void => {
  /** The circle the cart's root runs, metres, and its rate, radians a second. */
  const R: number = 3;

  const OMEGA: number = 0.8;

  /*
   * The cart's root circles the origin in the XZ plane from +X toward +Z,
   * turning with its heading: angular velocity −ω ŷ.
   */
  function circle(t: number): IAutoMovieMotionFrameSample {
    const theta: number = OMEGA * t;
    return {
      transform: {
        position: { x: R * Math.cos(theta), y: 0, z: R * Math.sin(theta) },
        rotation: { x: 0, y: -Math.sin(theta / 2), z: 0, w: Math.cos(theta / 2) },
      },
      velocity: {
        x: -R * OMEGA * Math.sin(theta),
        y: 0,
        z: R * OMEGA * Math.cos(theta),
      },
      angularVelocity: { x: 0, y: -OMEGA, z: 0 },
      acceleration: {
        x: -R * OMEGA ** 2 * Math.cos(theta),
        y: 0,
        z: -R * OMEGA ** 2 * Math.sin(theta),
      },
    };
  }

  /*
   * The cart, the scope's actor; `analytic` makes its reader answer `rate` for
   * the root.
   */
  function scope(analytic: true | null): IAutoMovieMotionEntityReader.IScope {
    const reader: IAutoMovieMotionEntityReader = {
      entity: "cart",
      root: (t: number): IAutoMovieRigidTransform => circle(t).transform,
      link: (): never => {
        throw new Error("the cart has no links");
      },
      site: (): never => {
        throw new Error("the cart has no sites");
      },
      segment: (): never => {
        throw new Error("the cart has no links");
      },
      rate:
        (target: IAutoMovieMotionEntityReader.ITarget) =>
        (t: number): IAutoMovieMotionFrameSample | null =>
          analytic !== null && target.type === "root" ? circle(t) : null,
      cycle: () => undefined,
      instant: (): undefined => undefined,
      claims: () => [],
      restsThrough: () => false,
    };
    return {
      actor: "cart",
      reader: (entity: string): IAutoMovieMotionEntityReader => {
        if (entity !== "cart") throw new Error(`no entity ${entity}`);
        return reader;
      },
    };
  }

  /**
   * `AutoMovieEngineMotionFrame` reads a target's reflection in a mirror: its
   * origin reflected in the plane through the mirror's origin square to its +Y,
   * its axes reflected with X negated again, so the frame stays a proper
   * rotation, and its motion reflected with it.
   *
   * Scenarios:
   *
   * 1. A tilted, turned frame reflected in a fixed mirror has the reflected
   *    origin `p − 2((p − c)·n)n`, +Y and +Z the reflections of its own and +X
   *    the reflection negated.
   * 2. In a fixed mirror, a root whose reader answers `rate` keeps exact
   *    derivatives: velocity and acceleration reflected by H = I − 2nnᵀ,
   *    angular velocity by −H.
   * 3. Without a reader rate, the reflection's derivatives are the central
   *    differences within their O(h²) bound of the same closed forms.
   * 4. A fixed point seen in a mirror that rides the circling, turning cart has
   *    the velocity −2(ḋn + dṅ), with d = (p − c)·n, ṅ = ω × n and
   *    ḋ = −v_c·n + (p − c)·ṅ, within the central differences' bound.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the reflected frame, the exact and differenced rates and the moving mirror.
   * @evidence contracts/development/testing.md#behavioral-verification Reads the public frame evaluator on mirror targets over a circling entity.
   * @evidence contracts/development/testing.md#independent-expectations Expected frames and rates are the reflection formula applied by hand to the circle's closed-form frame and derivatives.
   */
  test("reads a target's reflection in a mirror with its motion", (): void => {
    const h: number = AutoMovieEngineMotionFrame.STEP;
    const mirror: IAutoMovieRigidTransform = {
      position: { x: 0.5, y: 1, z: 5 },
      rotation: AutoMovieEngineQuaternion.multiply(
        AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(25),
        AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(-80),
      ),
    };
    const n: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      mirror.rotation,
      { x: 0, y: 1, z: 0 },
    );
    const H = (v: IAutoMovieVector3): IAutoMovieVector3 =>
      AutoMovieEngineVector3.subtract(
        v,
        AutoMovieEngineVector3.scale(n, 2 * AutoMovieEngineVector3.dot(v, n)),
      );
    const axis = (q: IAutoMovieQuaternion, x: number, y: number, z: number) =>
      AutoMovieEngineQuaternion.rotateVector(q, { x, y, z });

    // 1. The reflected frame.
    const frame: IAutoMovieRigidTransform = {
      position: { x: 1.2, y: 1.6, z: 2.1 },
      rotation: AutoMovieEngineQuaternion.multiply(
        AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(70),
        AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(30),
      ),
    };
    const fixed = {
      type: "mirror",
      of: { type: "world", transform: frame },
      plane: { type: "world", transform: mirror },
    } as const;
    const seen = AutoMovieEngineMotionFrame.prepareTransform(
      scope(null),
      fixed,
    )(fixed)(0);
    const depth: number = AutoMovieEngineVector3.dot(
      AutoMovieEngineVector3.subtract(frame.position, mirror.position),
      n,
    );
    assert.ok(
      vclose(
        seen.position,
        AutoMovieEngineVector3.subtract(
          frame.position,
          AutoMovieEngineVector3.scale(n, 2 * depth),
        ),
        1e-12,
      ) &&
        vclose(
          axis(seen.rotation, 1, 0, 0),
          AutoMovieEngineVector3.scale(H(axis(frame.rotation, 1, 0, 0)), -1),
          1e-12,
        ) &&
        vclose(
          axis(seen.rotation, 0, 1, 0),
          H(axis(frame.rotation, 0, 1, 0)),
          1e-12,
        ) &&
        vclose(
          axis(seen.rotation, 0, 0, 1),
          H(axis(frame.rotation, 0, 0, 1)),
          1e-12,
        ),
      "the origin is reflected and the axes reflected with X negated again",
    );

    // 2. Exact rates through a fixed mirror.
    const target: IAutoMovieMotionFrameTarget.IEntity = {
      type: "mirror",
      of: { type: "root" },
      plane: { type: "world", transform: mirror },
    };
    const t: number = 0.9;
    const base: IAutoMovieMotionFrameSample = circle(t);
    const exact = AutoMovieEngineMotionFrame.prepareSample(
      scope(true),
      target,
    )(target)(t);
    assert.ok(
      vclose(exact.velocity, H(base.velocity), 1e-12) &&
        vclose(exact.acceleration, H(base.acceleration), 1e-12) &&
        vclose(
          exact.angularVelocity,
          AutoMovieEngineVector3.scale(H(base.angularVelocity), -1),
          1e-12,
        ),
      "a fixed mirror reflects the reader's rates exactly",
    );

    // 3. Differenced rates through a fixed mirror.
    const bound: number = R * OMEGA ** 3 * h * h;
    const differenced = AutoMovieEngineMotionFrame.prepareSample(
      scope(null),
      target,
    )(target)(t);
    assert.ok(
      vclose(differenced.velocity, H(base.velocity), bound) &&
        vclose(differenced.acceleration, H(base.acceleration), bound * OMEGA) &&
        vclose(
          differenced.angularVelocity,
          AutoMovieEngineVector3.scale(H(base.angularVelocity), -1),
          bound,
        ),
      "without a reader rate the differences match within their bound",
    );

    // 4. A moving mirror.
    const tilt: IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareAxisAngle(
      { x: 0, y: 0, z: 1 },
    )(-60);
    const point: IAutoMovieVector3 = { x: 0.4, y: 1.5, z: -0.8 };
    const movingTarget = {
      type: "mirror",
      of: {
        type: "world",
        transform: {
          position: point,
          rotation: AutoMovieEngineQuaternion.identity(),
        },
      },
      plane: {
        type: "offset",
        of: { type: "root" },
        transform: { position: { x: 0, y: 0, z: 0 }, rotation: tilt },
      },
    } as const;
    const moving = AutoMovieEngineMotionFrame.prepareSample(
      scope(true),
      movingTarget,
    )(movingTarget)(t);
    const normal: IAutoMovieVector3 = axis(
      AutoMovieEngineQuaternion.multiply(base.transform.rotation, tilt),
      0,
      1,
      0,
    );
    const turning: IAutoMovieVector3 = AutoMovieEngineVector3.cross(
      base.angularVelocity,
      normal,
    );
    const arm: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      point,
      base.transform.position,
    );
    const d: number = AutoMovieEngineVector3.dot(arm, normal);
    const rate: number =
      -AutoMovieEngineVector3.dot(base.velocity, normal) +
      AutoMovieEngineVector3.dot(arm, turning);
    assert.ok(
      vclose(
        moving.velocity,
        AutoMovieEngineVector3.scale(
          AutoMovieEngineVector3.add(
            AutoMovieEngineVector3.scale(normal, rate),
            AutoMovieEngineVector3.scale(turning, d),
          ),
          -2,
        ),
        4 * (R + 2) * OMEGA ** 3 * h * h,
      ),
      "a point in a moving mirror moves by the reflection's derivative",
    );
  });
});
