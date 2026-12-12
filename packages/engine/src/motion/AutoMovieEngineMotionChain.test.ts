import { nclose, qclose, throwsError, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieJointLimitRotation,
  IAutoMovieMotionChain,
  IAutoMovieMotionChainFabrik,
  IAutoMovieMotionChainTwoBone,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMotionChain,
  AutoMovieEngineMotionPath,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
  type IAutoMovieEngineMotionChainWavePeristaltic,
} from "../index";

describe("AutoMovieEngineMotionChain.wave", (): void => {
  /**
   * A shortening wave advances a chain while its compressed points stay still.
   *
   * Scenarios:
   * 1. Unequal links integrate the mobile lobe over their material lengths.
   * 2. The head stays fixed on the shortened plateau then advances exactly
   *    one predicted distance per cycle. Link rates agree with position slopes.
   * 3. Reversing the frequency reverses the rates and advance. A stopped
   *    wave and a fully anchored wave hold their positions.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the spatial integral, contact plateau, signed advance and stationary boundaries.
   * @evidence contracts/development/testing.md#behavioral-verification Reads the public wave's anchored frames, stretch and rates.
   * @evidence contracts/development/testing.md#independent-expectations Half of the mobile lobe has mean one half. The lobe occupies half the cycle, so one period advances four metres times one half strain times one quarter mean extension.
   */
  test("a shortening wave advances a chain while its compressed points stay still", (): void => {
    const course: IAutoMovieEngineMotionChainWavePeristaltic = {
      type: "peristaltic",
      links: [1, 1, 2],
      wavelength: 4,
      frequency: 1,
      strain: 0.5,
      duty: 0.5,
    };
    const wave: typeof AutoMovieEngineMotionChain.wave =
      AutoMovieEngineMotionChain.wave;
    const prepared: ReturnType<typeof wave> = wave(course);
    if (!prepared.success) throw new Error(prepared.errors[0]!.fix);
    assert.ok(prepared.value !== null);
    const { at, rate, stretch, speed, advance } = prepared.value;
    const tolerance: number = 1e-12;
    const initial: number[] = stretch(0);
    assert.ok(
      nclose(initial[0]!, 0.75, tolerance) &&
        nclose(initial[1]!, 0.5, tolerance) &&
        nclose(initial[2]!, 0.625, tolerance) &&
        nclose(at(0)[1]!.position.z, -0.75, tolerance) &&
        nclose(at(0)[2]!.position.z, -1.25, tolerance),
      "the spans cover one half lobe, pure anchor, and one quarter mean lobe",
    );
    assert.ok(
      speed === 4 &&
        nclose(advance, 0.5, tolerance) &&
        [0.75, 0.25, 0.5].every(
          (t: number): boolean =>
            nclose(at(t)[0]!.position.z, 0.25, tolerance) && rate(t)[0]!.z === 0,
        ),
      "the head advances one quarter metre before the compressed half period",
    );
    const second: number = 0.31;
    const step: number = 1e-6;
    const oneCycleBefore = at(second - 1);
    const current = at(second);
    const before = at(second - step);
    const after = at(second + step);
    const rates = rate(second);
    assert.ok(
      current.every(
        ({ position }, i: number): boolean =>
          nclose(position.z - oneCycleBefore[i]!.position.z, advance, tolerance) &&
          nclose(
            (after[i]!.position.z - before[i]!.position.z) / (2 * step),
            rates[i]!.z,
            1e-8,
          ),
      ),
      "every material point advances by the same period distance and has the exact slope",
    );

    const backwards: ReturnType<typeof wave> = wave({ ...course, frequency: -1 });
    const stopped: ReturnType<typeof wave> = wave({ ...course, frequency: 0 });
    const anchored: ReturnType<typeof wave> = wave({ ...course, duty: 1 });
    assert.ok(
      backwards.success &&
        nclose(backwards.value.advance, -advance, tolerance) &&
        nclose(
          backwards.value.at(-second)[1]!.position.z,
          current[1]!.position.z,
          tolerance,
        ) &&
        nclose(backwards.value.rate(-second)[1]!.z, -rates[1]!.z, tolerance) &&
        stopped.success &&
        stopped.value.advance === 0 &&
        nclose(stopped.value.at(10)[2]!.position.z, -1.25, tolerance) &&
        anchored.success &&
        anchored.value.advance === 0 &&
        anchored.value
          .stretch(10)
          .every((ratio: number): boolean => nclose(ratio, 0.5, tolerance)) &&
        anchored.value.rate(10).every(({ z }): boolean => z === 0),
      "reverse time and stationary boundaries remain addressable",
    );
  });

  /**
   * Pins the axial wave and its anchoring boundary.
   *
   * Scenarios:
   *
   * 1. Unequal links take their length ratios from rest midpoint phases.
   * 2. Leading positions and velocities sum the preceding links' contributions.
   * 3. Reversed time, a still phase and edits to returned values preserve replay.
   * 4. A negative anchor duty and unrepresentable motion return typed refusals.
   *
   * @evidence contracts/development/common.md#meaningful-documentation States the sampled motion and the three refusal causes.
   * @evidence contracts/development/testing.md#behavioral-verification Calls the exported wave on an in-memory three-link chain.
   * @evidence contracts/development/testing.md#independent-expectations Uses half-turn and quarter-turn cosine values, their exact slopes, and adjacent anchor duties.
   */
  test("pins the axial wave and its anchoring boundary", (): void => {
    const props: IAutoMovieEngineMotionChainWavePeristaltic = {
      type: "peristaltic",
      links: [1, 1, 2],
      wavelength: 4,
      frequency: 2,
      phase: 1 / 8,
      strain: 1 / 2,
      duty: 0,
    };
    const wave = AutoMovieEngineMotionChain.wave;
    const admitted = wave(props);
    if (!admitted.success) throw new Error(admitted.errors[0]!.fix);
    assert.ok(admitted.value !== null);
    const preview = admitted.value;
    const tolerance: number = 1e-12;
    const origin: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };

    const frame = preview.at(1 / 8);
    const rate = preview.rate(1 / 8);
    const initial = preview.stretch(0);
    assert.ok(
      preview.speed === 8 &&
        preview.advance === 0 &&
        initial.length === 3 &&
        nclose(initial[0]!, 1, tolerance) &&
        nclose(initial[1]!, 3 / 4, tolerance) &&
        nclose(initial[2]!, (3 - Math.SQRT1_2) / 4, tolerance) &&
        nclose(preview.stretch(1 / 4)[0]!, 1 / 2, tolerance),
      "phase speed and midpoint ratios include the unequal final link",
    );
    assert.ok(
      vclose(frame[0]!.position, origin, tolerance) &&
        vclose(frame[1]!.position, { ...origin, z: -3 / 4 }, tolerance) &&
        vclose(frame[2]!.position, { ...origin, z: -7 / 4 }, tolerance) &&
        frame.every((link) =>
          qclose(link.rotation, { ...origin, w: 1 }, tolerance),
        ) &&
        vclose(rate[0]!, origin, tolerance) &&
        vclose(rate[1]!, { ...origin, z: Math.PI }, tolerance) &&
        vclose(rate[2]!, { ...origin, z: Math.PI }, tolerance),
      "frames stay axial and leading rates sum only earlier links",
    );

    frame[2]!.position.z = 100;
    rate[2]!.z = 100;
    initial[0] = 100;
    preview.at(1 / 4);
    const reversed = wave({ ...props, frequency: -2 });
    const still = wave({ ...props, frequency: 0 });
    assert.ok(
      vclose(preview.at(5 / 8)[2]!.position, { ...origin, z: -7 / 4 }, tolerance) &&
        vclose(preview.rate(1 / 8)[2]!, { ...origin, z: Math.PI }, tolerance) &&
        nclose(preview.stretch(0)[0]!, 1, tolerance) &&
        reversed.success &&
        reversed.value.speed === -8 &&
        vclose(
          reversed.value.at(-1 / 8)[2]!.position,
          { ...origin, z: -7 / 4 },
          tolerance,
        ) &&
        vclose(
          reversed.value.rate(-1 / 8)[2]!,
          { ...origin, z: -Math.PI },
          tolerance,
        ) &&
        still.success &&
        nclose(still.value.stretch(3)[1]!, 3 / 4, tolerance) &&
        vclose(still.value.rate(3)[2]!, origin, tolerance),
      "absolute seconds, reverse phase and returned copies preserve replay",
    );

    const negativeDuty = wave({ ...props, duty: -Number.EPSILON });
    const overflow = wave({ ...props, links: [8e307, 8e307] });
    const collapsed = wave({
      ...props,
      links: [1, Number.EPSILON],
      strain: 3 / 4,
    });
    assert.ok(
      !negativeDuty.success &&
        negativeDuty.errors[0]!.cause === "amplitude" &&
        negativeDuty.errors[0]!.axis === "duty" &&
        negativeDuty.errors[0]!.value === -Number.EPSILON &&
        negativeDuty.errors[0]!.feasible?.minimum === 0 &&
        !overflow.success &&
        overflow.errors[0]!.cause === "amplitude" &&
        overflow.errors[0]!.axis === "strain" &&
        !collapsed.success &&
        collapsed.errors[0]!.cause === "amplitude" &&
        collapsed.errors[0]!.axis === "strain",
      "an invalid duty or a nonrepresentable position or rate refuses in preparation",
    );
  });
});

describe("AutoMovieEngineMotionChain.wave", (): void => {
  /**
   * Pin the in-place wave's local frames, length ratios and rates.
   *
   * Scenarios:
   *
   * 1. A sampled transverse sine passes its quarter-wave tests and differentiates.
   * 2. A midpoint serpenoid has a 30-degree rigid leading link and analytic rate.
   * 3. Zero strain leaves peristaltic geometry at rest.
   * 4. Refusals report the invalid wavelength, geometry, envelope or strain.
   */
  test("pins the in-place wave's frames, ratios, rates and refusals", (): void => {
    const side: IAutoMovieVector3 = { x: 1, y: 0, z: 0 };
    const forward: IAutoMovieVector3 = { x: 0, y: 0, z: 1 };
    const args = { links: [1, 1], wavelength: 4, frequency: 2, plane: side };
    const wave = AutoMovieEngineMotionChain.wave;
    const transverse = {
      ...args,
      type: "transverse" as const,
      amplitude: (distance: number): number => distance / 4,
    };
    const transverseResult = wave(transverse);
    if (!transverseResult.success) throw new Error(transverseResult.errors[0]!.fix);
    assert.ok(transverseResult.value !== null);
    const fish = transverseResult.value;
    const quarter: number = 1 / 8;
    assert.ok(
      fish.speed === 8 &&
        fish.advance === 0 &&
        vclose(fish.at(0)[1]!.position, { x: -0.25, y: 0, z: -1 }, 1e-12) &&
        vclose(fish.at(quarter)[1]!.position, { x: 0, y: 0, z: -1 }, 1e-12) &&
        vclose(fish.rate(quarter)[1]!, { x: Math.PI, y: 0, z: 0 }, 1e-12) &&
        nclose(fish.stretch(0)[0]!, Math.sqrt(17) / 4, 1e-12) &&
        vclose(
          AutoMovieEngineQuaternion.rotateVector(
            fish.at(0)[0]!.rotation,
            forward,
          ),
          { x: 1 / Math.sqrt(17), y: 0, z: 4 / Math.sqrt(17) },
          1e-12,
        ),
      "2 Hz and 4 m give 8 m/s phase propagation",
    );
    const reverse = wave({ ...transverse, frequency: -2 });
    assert.ok(
      reverse.success &&
        reverse.value.speed === -8 &&
        vclose(
          reverse.value.rate(quarter)[1]!,
          { x: Math.PI, y: 0, z: 0 },
          1e-12,
        ),
      "negative frequency moves the wave toward the head",
    );

    const serpenoid = {
      ...args,
      type: "serpenoid" as const,
      winding: 30,
      phase: 1 / 8,
    };
    const serpenoidResult = wave(serpenoid);
    if (!serpenoidResult.success) throw new Error(serpenoidResult.errors[0]!.fix);
    assert.ok(serpenoidResult.value !== null);
    const snake = serpenoidResult.value;
    const expectedHeading: IAutoMovieVector3 = {
      x: 0.5,
      y: 0,
      z: Math.sqrt(3) / 2,
    };
    assert.ok(
      vclose(
        AutoMovieEngineQuaternion.rotateVector(
          snake.at(0)[0]!.rotation,
          forward,
        ),
        expectedHeading,
        1e-12,
      ) &&
        vclose(
          snake.at(0)[1]!.position,
          { x: -0.5, y: 0, z: -Math.sqrt(3) / 2 },
          1e-12,
        ) &&
        snake.stretch(quarter).every((ratio) => ratio === 1) &&
        vclose(
          snake.rate(quarter)[1]!,
          { x: (2 * Math.PI * Math.PI) / 3, y: 0, z: 0 },
          1e-12,
        ),
      "rigid serpenoid links and summed velocity",
    );
    snake.at(quarter);
    assert.ok(
      vclose(
        snake.at(0)[1]!.position,
        { x: -0.5, y: 0, z: -Math.sqrt(3) / 2 },
        1e-12,
      ),
      "link frame is unchanged by another read",
    );

    const rest = wave({ ...args, type: "peristaltic", strain: 0, duty: 0.2 });
    assert.ok(
      rest.success &&
        rest.value.advance === 0 &&
        vclose(rest.value.at(3)[1]!.position, { x: 0, y: 0, z: -1 }, 0) &&
        vclose(rest.value.rate(3)[1]!, { x: 0, y: 0, z: 0 }, 0) &&
        rest.value.stretch(3)[1] === 1,
      "zero strain stays at rest",
    );

    const links = wave({ ...transverse, links: [1, 0] });
    const wavelength = wave({ ...transverse, wavelength: 0 });
    const plane = wave({ ...transverse, plane: forward });
    const envelope = wave({ ...transverse, amplitude: () => 1 });
    const fold = wave({ ...serpenoid, wavelength: 2, winding: 100 });
    const strain = wave({ ...args, type: "peristaltic", strain: 1, duty: 0.2 });
    assert.ok(
      !links.success &&
        links.errors[0]!.cause === "links" &&
        links.errors[0]!.axis === "links[1]" &&
        !wavelength.success &&
        wavelength.errors[0]!.cause === "wavelength" &&
        wavelength.errors[0]!.value === 0 &&
        !plane.success &&
        plane.errors[0]!.cause === "plane" &&
        plane.errors[0]!.value === 0 &&
        !envelope.success &&
        envelope.errors[0]!.cause === "amplitude" &&
        envelope.errors[0]!.axis === "amplitude" &&
        envelope.errors[0]!.value === 1 &&
        !fold.success &&
        fold.errors[0]!.cause === "amplitude" &&
        fold.errors[0]!.axis === "winding" &&
        fold.errors[0]!.value === 100 &&
        !strain.success &&
        strain.errors[0]!.cause === "amplitude" &&
        strain.errors[0]!.axis === "strain" &&
        strain.errors[0]!.value === 1,
      "typed refusals name the failing input",
    );
  });
});

describe("AutoMovieEngineMotionChain.prepareAim", (): void => {
  /** Check weighted turns and the geometry of a displaced aim ray. */
  function checkWeightedAndOffsetAim(): void {
    const identity: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
    const parent: IAutoMovieRigidTransform = {
      position: { x: 0, y: 0, z: 0 },
      rotation: identity,
    };
    const chain: IAutoMovieMotionChain.ILink[] = [
      { link: "root", rest: parent, limit: { type: "free" } },
      { link: "tip", rest: parent, limit: { type: "free" } },
    ];
    const axis: IAutoMovieVector3 = { x: 0, y: 0, z: 1 };
    const up: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
    const weighted = AutoMovieEngineMotionChain.prepareAim({
      chain,
      axis,
      weights: [0, 0.5],
    });
    const base: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: -1 };
    const turned = weighted({
      base: [base, identity],
      parent,
      up,
      target: { x: 2, y: 0, z: 0 },
    });
    assert.deepEqual(
      turned.rotations[0],
      base,
      "zero weight keeps the exact base",
    );
    assert.ok(
      nclose(turned.residual, 45, 1e-12) &&
        vclose(
          AutoMovieEngineQuaternion.rotateVector(turned.rotations[1]!, axis),
          { x: Math.SQRT1_2, y: 0, z: Math.SQRT1_2 },
          1e-12,
        ),
      "45-degree correction and residual",
    );

    const single = AutoMovieEngineMotionChain.prepareAim({
      chain: [chain[0]!],
      axis,
      weights: [1],
      offset: { position: { x: 1, y: 0, z: 0 }, rotation: identity },
    });
    const read = (z: number): IAutoMovieMotionChain.IAimResult =>
      single({ base: [identity], parent, target: { x: 0, y: 0, z }, up });
    const missed = read(0.5);
    const solved = read(2);
    assert.ok(
      nclose(solved.residual, 0, 1e-12) &&
        vclose(
          AutoMovieEngineQuaternion.rotateVector(solved.rotations[0]!, axis),
          { x: -0.5, y: 0, z: Math.sqrt(3) / 2 },
          1e-12,
        ),
      "one metre lever on two metre radius gives a thirty-degree turn",
    );
    assert.ok(
      nclose(missed.residual, (Math.atan(2) * 180) / Math.PI, 1e-12) &&
        vclose(
          AutoMovieEngineQuaternion.rotateVector(missed.rotations[0]!, axis),
          axis,
          0,
        ),
      "target inside lever radius leaves the ray unchanged",
    );
    assert.ok(
      throwsError( () =>
        AutoMovieEngineMotionChain.prepareAim({ chain, axis, weights: [0.5] })),
      "one weight per link",
    );
    assert.ok(
      throwsError( () =>
        AutoMovieEngineMotionChain.prepareAim({ chain, axis, weights: [0, 2] })),
      "weights in [0, 1]",
    );
    const held = AutoMovieEngineMotionChain.prepareAim({
      chain,
      axis,
      weights: [0, 0],
    });
    const behind = held({
      base: [identity, identity],
      parent,
      target: { x: 0, y: 0, z: -2 },
    });
    assert.ok(
      behind.residual === 180,
      "antiparallel residual needs no turn axis when both links are held",
    );
  }

  /**
   * A chain aim turns its links so an axis fixed in the tip points at a world
   * target, shares the turn by each link's swing reach, holds every link within
   * its limit, declares an antiparallel turn's side by `up`, and repeats.
   *
   * Links stand on a world-identity parent at the origin, each with its twist
   * axis along the tip's +Z, which is the aimed axis, and targets lie far enough
   * (1 km) that a link's offset from the aimed axis's origin barely moves the
   * target's direction:
   *
   * Scenarios:
   *
   * 1. One free link aims +Z at a target on +X: the residual is below the default
   *    tolerance and the link's rotation carries +Z onto +X.
   * 2. Two free links of equal reach share a 90-degree aim equally: each turns 45
   *    degrees about +Y.
   * 3. A link held in a 30-degree cone aims 90 degrees away: it swings 30 degrees
   *    and the residual is 60.
   * 4. A 20-degree cone link above a free link share a 90-degree aim by their
   *    reaches, 20 to 180: 9 and 81 degrees, the residual below the tolerance.
   * 5. An aim straight away from the target turns about `up`: with up +Y the
   *    rotation is about +Y, with up +X about +X, and either brings +Z onto -Z.
   * 6. The same inputs give the same rotations.
   * 7. An empty chain, a budget of no passes, a negative tolerance, a target at the
   *    aimed axis's origin, and an antiparallel aim whose `up` lies along the
   *    aimed axis each throw a `RangeError`.
   * 8. Zero weight keeps a link's base and half weight turns a free link 45
   *    degrees. Invalid weights are refused. Fully held links report a
   *    180-degree residual without an up axis.
   * 9. A 1 m offset aiming at a 2 m target requires a 30-degree turn. A target
   *    inside the offset radius leaves the ray unchanged and reports its miss.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios name swing sharing, limits, antiparallel turns, replay, weights, offset rays and refusals.
   * @evidence contracts/development/testing.md#behavioral-verification Runs the kernel on synthetic chains and reads its rotations and residuals.
   * @evidence contracts/development/testing.md#independent-expectations The swing reach and weights give the shares of the turn and the limits give the residual. The offset ray forms right triangles whose sides give the 30-degree turn and the arctangent residual.
   */
  test("points a tip axis at a target by each link's swing reach", (): void => {
    const IDENTITY: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
    const origin: IAutoMovieRigidTransform = {
      position: { x: 0, y: 0, z: 0 },
      rotation: IDENTITY,
    };
    const FREE: IAutoMovieJointLimitRotation = { type: "free" };
    const cone = (swing: number): IAutoMovieJointLimitRotation => ({
      type: "cone",
      swing,
      twist: { min: -180, max: 180 },
    });
    // Each link's twist axis lies along the aimed +Z, so turning the aim is a
    // swing, which a cone bounds.
    const link = (
      name: string,
      limit: IAutoMovieJointLimitRotation,
      rise: number = 0,
    ): IAutoMovieMotionChain.ILink => ({
      link: name,
      rest: { position: { x: 0, y: rise, z: 0 }, rotation: IDENTITY },
      axes: {
        flexion: { x: 1, y: 0, z: 0 },
        abduction: { x: 0, y: 1, z: 0 },
        twist: { x: 0, y: 0, z: 1 },
      },
      limit,
    });
    const far = (v: IAutoMovieVector3): IAutoMovieVector3 =>
      AutoMovieEngineVector3.scale(v, 1000);
    const aim = (
      chain: readonly IAutoMovieMotionChain.ILink[],
      target: IAutoMovieVector3,
      up: IAutoMovieVector3 = { x: 0, y: 1, z: 0 },
    ): IAutoMovieMotionChain.IAimResult =>
      AutoMovieEngineMotionChain.prepareAim({
        chain,
        axis: { x: 0, y: 0, z: 1 },
      })({
        base: chain.map((): IAutoMovieQuaternion => IDENTITY),
        parent: origin,
        target,
        up,
      });
    const angle = (q: IAutoMovieQuaternion): number =>
      (2 * Math.acos(Math.min(1, Math.abs(q.w))) * 180) / Math.PI;

    const one = aim([link("a", FREE)], far({ x: 1, y: 0, z: 0 }));
    assert.ok(
      one.residual <= AutoMovieEngineMotionChain.AIM_TOLERANCE &&
        vclose(
          AutoMovieEngineQuaternion.rotateVector(one.rotations[0]!, {
            x: 0,
            y: 0,
            z: 1,
          }),
          { x: 1, y: 0, z: 0 },
          1e-4,
        ),
      "one free link brings its axis onto the target",
    );

    const two = aim(
      [link("a", FREE), link("b", FREE)],
      far({ x: 1, y: 0, z: 0 }),
    );
    assert.ok(
      nclose(angle(two.rotations[0]!), 45, 1e-3) &&
        nclose(angle(two.rotations[1]!), 45, 1e-3) &&
        nclose(two.rotations[0]!.x, 0, 1e-9) &&
        nclose(two.rotations[0]!.z, 0, 1e-9),
      "two free links share the turn equally about +Y",
    );

    const held = aim([link("a", cone(30))], far({ x: 1, y: 0, z: 0 }));
    assert.ok(
      nclose(angle(held.rotations[0]!), 30, 1e-6) &&
        nclose(held.residual, 60, 1e-3),
      "a cone link swings to its half angle and leaves the rest as residual",
    );

    const passed = aim(
      [link("a", cone(20)), link("b", FREE)],
      far({ x: 1, y: 0, z: 0 }),
    );
    assert.ok(
      nclose(angle(passed.rotations[0]!), 9, 1e-3) &&
        nclose(angle(passed.rotations[1]!), 81, 1e-3) &&
        passed.residual <= AutoMovieEngineMotionChain.AIM_TOLERANCE,
      "two links share the turn by their reaches",
    );

    const behind: IAutoMovieVector3 = far({ x: 0, y: 0, z: -1 });
    const aboutY = aim([link("a", FREE)], behind, { x: 0, y: 1, z: 0 });
    const aboutX = aim([link("a", FREE)], behind, { x: 1, y: 0, z: 0 });
    const back = (q: IAutoMovieQuaternion): IAutoMovieVector3 =>
      AutoMovieEngineQuaternion.rotateVector(q, { x: 0, y: 0, z: 1 });
    assert.ok(
      nclose(aboutY.rotations[0]!.x, 0, 1e-9) &&
        nclose(aboutY.rotations[0]!.z, 0, 1e-9) &&
        nclose(aboutX.rotations[0]!.y, 0, 1e-9) &&
        nclose(aboutX.rotations[0]!.z, 0, 1e-9) &&
        vclose(back(aboutY.rotations[0]!), { x: 0, y: 0, z: -1 }, 1e-4) &&
        vclose(back(aboutX.rotations[0]!), { x: 0, y: 0, z: -1 }, 1e-4),
      "an aim straight away from the target turns about the declared up axis",
    );

    const chain: IAutoMovieMotionChain.ILink[] = [
      link("a", cone(25)),
      link("b", FREE, 0.3),
      link("c", cone(40), 0.2),
    ];
    const target: IAutoMovieVector3 = { x: 0.7, y: 1.4, z: -0.2 };
    const prepared = AutoMovieEngineMotionChain.prepareAim({
      chain,
      axis: { x: 0, y: 0, z: 1 },
    });
    const goal: AutoMovieEngineMotionChain.IAimGoal = {
      base: [IDENTITY, IDENTITY, IDENTITY],
      parent: origin,
      target,
      up: { x: 0, y: 1, z: 0 },
    };
    const replay = (): string => JSON.stringify(prepared(goal));
    const firstRead: string = replay();
    prepared({ ...goal, target: behind });
    assert.deepEqual(
      replay(),
      firstRead,
      "a prepared aim is independent of preceding reads",
    );

    const throws = (run: () => unknown): boolean => {
      try {
        run();
        return false;
      } catch (error) {
        return error instanceof RangeError;
      }
    };
    assert.ok(
      throws(() => aim([], far({ x: 1, y: 0, z: 0 }))) &&
        [
          { iterations: 0, tolerance: 1e-3 },
          { iterations: 4, tolerance: -1 },
        ].every((solver: IAutoMovieMotionChain.ISolver): boolean =>
          throws(() =>
            AutoMovieEngineMotionChain.prepareAim({
              chain: [link("a", FREE)],
              axis: { x: 0, y: 0, z: 1 },
              solver,
            }),
          ),
        ) &&
        throws(() => aim([link("a", FREE)], { x: 0, y: 0, z: 0 })) &&
        throws(() => aim([link("a", FREE)], behind, { x: 0, y: 0, z: 1 })),
      "an empty chain, a bad budget, a target at the origin and a degenerate up axis throw",
    );

    checkWeightedAndOffsetAim();
  });
});

describe("AutoMovieEngineMotionChain.prepareAim", (): void => {
  /**
   * A weighted aim carries the displaced ray through one pass.
   *
   * Scenarios:
   * 1. A two-link chain with a displaced aim ray uses half the root turn and
   *    points the final ray at the target. Default, explicit read budget, and
   *    read order agree.
   * 2. A quarter-weight correction through a half turn uses the declared up
   *    axis and advances by 45 degrees even with a negated base quaternion.
   * 3. A ray already inside the read tolerance keeps its articulation. Its
   *    link's twist limit still applies to the entry pose.
   * 4. A terminal hinge leaves a residual in a direction it cannot turn.
   *    A key can use a repeated fit to recover that turn at the root.
   * 5. A target on the ray origin or an articulation count mismatch is refused.
   */
  test("carries a displaced weighted ray through one pass", (): void => {
    const zero: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const axis: IAutoMovieVector3 = { x: 0, y: 0, z: 1 };
    const up: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
    const identity: IAutoMovieQuaternion = AutoMovieEngineQuaternion.identity();
    const parent: IAutoMovieRigidTransform = {
      position: zero,
      rotation: identity,
    };
    const root: IAutoMovieMotionChain.ILink = {
      link: "root",
      rest: parent,
      limit: { type: "free" },
    };
    const tip: IAutoMovieMotionChain.ILink = {
      link: "tip",
      rest: { position: axis, rotation: identity },
      limit: { type: "free" },
    };
    const offset: IAutoMovieRigidTransform = {
      position: { x: 0.3, y: 0, z: 0 },
      rotation: identity,
    };
    const source: AutoMovieEngineMotionChain.IAimSource = {
      chain: [root, tip],
      axis,
      offset,
    };
    const goal: AutoMovieEngineMotionChain.IAimGoal = {
      base: [identity, identity],
      parent,
      target: { x: 2, y: 0, z: 2 },
      up,
    };
    const defaultAim: ReturnType<typeof AutoMovieEngineMotionChain.prepareAim> =
      AutoMovieEngineMotionChain.prepareAim(source);
    const readAim: ReturnType<typeof AutoMovieEngineMotionChain.prepareAim> =
      AutoMovieEngineMotionChain.prepareAim({
        ...source,
        solver: AutoMovieEngineMotionChain.AIM_READ,
      });
    const solved: IAutoMovieMotionChain.IAimResult = readAim(goal);
    const rootTurn: IAutoMovieQuaternion = solved.rotations[0]!;
    const tipTurn: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
      rootTurn,
      solved.rotations[1]!,
    );
    const rayOrigin: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      AutoMovieEngineQuaternion.rotateVector(rootTurn, tip.rest.position),
      AutoMovieEngineQuaternion.rotateVector(tipTurn, offset.position),
    );
    // At the root the ray is 0.3 m from the pivot and intersects the sphere
    // at asin(0.3 / sqrt(8)) off +Z. The first joint shares the resulting yaw.
    const rootYaw: number =
      (45 - (Math.asin(0.3 / Math.sqrt(8)) * 180) / Math.PI) / 2;
    const aboutUp: (degrees: number) => IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.prepareAxisAngle(up);
    assert.ok(
      AutoMovieEngineMotionChain.AIM_READ.iterations === 1 &&
        qclose(rootTurn, aboutUp(rootYaw), 1e-12) &&
        solved.residual <= AutoMovieEngineFilmTolerance.REFINEMENT_ANGLE &&
        vclose(
          AutoMovieEngineQuaternion.rotateVector(tipTurn, axis),
          AutoMovieEngineVector3.normalize(
            AutoMovieEngineVector3.subtract(goal.target, rayOrigin),
          ),
          1e-12,
        ),
      "one pass applies the analytic root share and meets the target",
    );
    readAim({ ...goal, target: { x: -2, y: 0, z: 2 } });
    for (const next of [readAim(goal), defaultAim(goal)])
      assert.ok(
        next.rotations.every((q, i): boolean =>
          qclose(q, solved.rotations[i]!, 1e-12),
        ) && nclose(next.residual, solved.residual, 1e-12),
        "the same cold inputs give the same rotations and residual",
      );

    const single: AutoMovieEngineMotionChain.IAimSource = { chain: [root], axis };
    const quarter: ReturnType<typeof AutoMovieEngineMotionChain.prepareAim> =
      AutoMovieEngineMotionChain.prepareAim({ ...single, weights: [0.25] });
    const behind: IAutoMovieMotionChain.IAimResult = quarter({
      parent,
      base: [{ x: 0, y: 0, z: 0, w: -1 }],
      target: { x: 0, y: 0, z: -2 },
      up,
    });
    assert.ok(
      qclose(behind.rotations[0]!, aboutUp(45), 1e-12) &&
        nclose(behind.residual, 135, 1e-12),
      "the declared up axis applies a quarter of a half turn",
    );

    const readSingle: ReturnType<typeof AutoMovieEngineMotionChain.prepareAim> =
      AutoMovieEngineMotionChain.prepareAim(single);
    const fine: IAutoMovieMotionChain.IAimResult = readSingle({
      parent,
      base: [identity],
      target: AutoMovieEngineQuaternion.rotateVector(aboutUp(0.25), axis),
    });
    assert.ok(
      qclose(fine.rotations[0]!, identity, 1e-12) &&
        nclose(fine.residual, 0.25, 1e-12),
      "a ray already within angular refinement holds its base",
    );

    const axes: NonNullable<IAutoMovieMotionChain.ILink["axes"]> = {
      flexion: { x: 1, y: 0, z: 0 },
      abduction: up,
      twist: axis,
    };
    const twistReader: ReturnType<typeof AutoMovieEngineMotionChain.prepareAim> =
      AutoMovieEngineMotionChain.prepareAim({
        axis,
        chain: [
          {
            ...root,
            axes,
            limit: { type: "cone", swing: 30, twist: { min: -10, max: 10 } },
          },
        ],
      });
    const aboutTip: (degrees: number) => IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.prepareAxisAngle(axis);
    const untwisted: IAutoMovieMotionChain.IAimResult = twistReader({
      parent,
      base: [aboutTip(30)],
      target: axis,
    });
    assert.ok(
      qclose(untwisted.rotations[0]!, aboutTip(10), 1e-12) &&
        nclose(untwisted.residual, 0, 1e-12),
      "alignment preserves the aimed direction while admitting the base twist",
    );

    const hinge: IAutoMovieMotionChain.ILink = {
      link: "hinge",
      rest: parent,
      axes,
      limit: {
        type: "clinical",
        constraint: {
          flexion: { min: -30, max: 30 },
          abduction: null,
          twist: null,
        },
      },
    };
    const bounded: AutoMovieEngineMotionChain.IAimSource = {
      chain: [root, hinge],
      axis,
    };
    const side: AutoMovieEngineMotionChain.IAimGoal = {
      ...goal,
      target: { x: 2, y: 0, z: 0 },
    };
    const pass: IAutoMovieMotionChain.IAimResult =
      AutoMovieEngineMotionChain.prepareAim(bounded)(side);
    const fit: IAutoMovieMotionChain.IAimResult =
      AutoMovieEngineMotionChain.prepareAim({
        ...bounded,
        solver: {
          iterations: AutoMovieEngineMotionChain.AIM_ITERATIONS,
          tolerance: AutoMovieEngineMotionChain.AIM_TOLERANCE,
        },
      })(side);
    assert.ok(
      nclose(pass.residual, (90 * 30) / (180 + 30), 1e-9) &&
        qclose(pass.rotations[1]!, identity, 1e-12) &&
        fit.residual <= AutoMovieEngineMotionChain.AIM_TOLERANCE &&
        qclose(fit.rotations[1]!, identity, 1e-12),
      "the terminal hinge leaves its yaw for a repeated key fit to recover",
    );

    assert.ok(
      throwsError(
        () => readAim({ ...goal, target: { x: 0.3, y: 0, z: 1 } })),
      "the origin of a displaced ray has no aim direction",
    );
    assert.ok(
      throwsError( () =>
        readAim({ ...goal, base: [identity] })),
      "each link needs one base articulation",
    );
  });
});

describe("AutoMovieEngineMotionChain.alongCurve", (): void => {
  /**
   * Lay contiguous links at the limits of open and closed paths.
   *
   * Scenarios:
   *
   * 1. Unequal links on a straight path keep their arc spacing through both
   *    open endpoints and inherit the path's cant.
   * 2. A square admits two half-lap links and refuses one full-lap link.
   * 3. A path that doubles back admits in preparation and refuses the timed
   *    read where the endpoints coincide.
   * 4. Head reads outside the open range, an infinite one included, refuse.
   *
   * @evidence contracts/development/common.md#meaningful-documentation States the spacing, cant, full-lap and sample refusal cases.
   * @evidence contracts/development/testing.md#behavioral-verification Prepare and read the chain on straight and square public path producers with authored head and twist callbacks.
   * @evidence contracts/development/testing.md#independent-expectations Subtract cumulative lengths on the line, use opposite square corners for half-lap offsets, and use Cartesian chord directions and a 30-degree roll for the frames.
   */
  test("lays contiguous links at the limits of open and closed paths", (): void => {
    const along: typeof AutoMovieEngineMotionChain.alongCurve =
      AutoMovieEngineMotionChain.alongCurve;
    const origin: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const up: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
    const cantedUp: IAutoMovieVector3 = { x: -0.5, y: Math.sqrt(3) / 2, z: 0 };
    const line = AutoMovieEngineMotionPath.prepare({
      points: [origin, { x: 0, y: 0, z: 5 }],
      join: "straight",
      tilt: [30, 30],
    });
    if (!line.success) throw new Error(line.errors[0]!.fix);
    assert.ok(line.value !== null);
    const links = [
      { link: "head", length: 1.25 },
      { link: "body", length: 0.5 },
      { link: "tail", length: 0.25, gap: 100 },
    ];
    const chain = along({
      links,
      path: line.value,
      head: (t: number): number => t,
    });
    if (!chain.success) throw new Error(chain.errors[0]!.fix);
    assert.ok(chain.value !== null);
    assert.ok(
      nclose(chain.value.length, 2, 1e-12),
      "the trailing gap has no successor",
    );
    for (const head of [2, 3.25, line.value.length]) {
      const frames: IAutoMovieRigidTransform[] = chain.value.at(head);
      const stations: readonly number[] = [head, head - 1.25, head - 1.75];
      assert.ok(
        frames.length === stations.length &&
          frames.every(
            ({ position, rotation }, index): boolean =>
              AutoMovieEngineVector3.distance(position, {
                x: 0,
                y: 0,
                z: stations[index]!,
              }) <= 1e-3 &&
              vclose(
                AutoMovieEngineQuaternion.rotateVector(rotation, up),
                cantedUp,
                1e-12,
              ),
          ),
        `each link keeps its station and cant at head ${head}`,
      );
      assert.ok(
        nclose(frames[0]!.position.z - frames[1]!.position.z, 1.25, 1e-12) &&
          nclose(frames[1]!.position.z - frames[2]!.position.z, 0.5, 1e-12),
        `adjacent link origins keep their spans at head ${head}`,
      );
    }
    assert.ok(
      throwsError(
        () => chain.value.at(line.value.length + 0.001),
        "head distance",
      ),
      "head past the open upper endpoint",
    );
    assert.ok(
      throwsError(() => chain.value.at(Infinity), "head distance"),
      "an infinite head is past the open endpoint",
    );

    const square = AutoMovieEngineMotionPath.prepare({
      points: [
        origin,
        { x: 0, y: 0, z: 2 },
        { x: 2, y: 0, z: 2 },
        { x: 2, y: 0, z: 0 },
      ],
      join: "straight",
      closed: true,
    });
    if (!square.success) throw new Error(square.errors[0]!.fix);
    assert.ok(square.value !== null);
    const lap: number = square.value.length;
    const full = along({
      links: [{ link: "whole", length: lap }],
      path: square.value,
      head: (): number => 0,
    });
    assert.ok(
      !full.success && full.errors[0]!.cause === "closed" && full.errors[0]!.axis === "links[0].length",
      "one link cannot make a chord across a full lap",
    );
    const circuit = along({
      links: [
        { link: "front", length: lap / 2 },
        { link: "back", length: lap / 2 },
      ],
      path: square.value,
      head: (t: number): number => t,
    });
    if (!circuit.success) throw new Error(circuit.errors[0]!.fix);
    assert.ok(circuit.value !== null);
    const [front, back] = circuit.value.at(-lap);
    assert.ok(
      nclose(circuit.value.length, lap, 1e-12) &&
        vclose(front!.position, origin, 1e-12) &&
        vclose(back!.position, { x: 2, y: 0, z: 2 }, 1e-12),
      "two links can fill the lap at opposite corners",
    );

    const outAndBack = AutoMovieEngineMotionPath.prepare({
      points: [
        origin,
        { x: 0, y: 0, z: 2 },
        origin,
        { x: 2, y: 0, z: 0 },
        origin,
      ],
      join: "straight",
    });
    if (!outAndBack.success) throw new Error(outAndBack.errors[0]!.fix);
    assert.ok(outAndBack.value !== null);
    const half: number = outAndBack.value.length / 2;
    const returnPath = along({
      links: [{ link: "turn", length: half }],
      path: outAndBack.value,
      head: (t: number): number => t,
    });
    if (!returnPath.success) throw new Error(returnPath.errors[0]!.fix);
    assert.ok(returnPath.value !== null);
    assert.ok(
      throwsError(() => returnPath.value.at(half), "coincident chord endpoints"),
      "a sampled chord can vanish at a repeated point",
    );
    assert.ok(
      vclose(
        returnPath.value.at(half + 0.5)[0]!.position,
        { x: 0.5, y: 0, z: 0 },
        1e-12,
      ),
      "the same link reads after passing the point",
    );
  });
});

describe("AutoMovieEngineMotionChain.prepareReach", (): void => {
  /** Check that prepared reach geometry survives large translations and edits. */
  function checkPreparedGeometry(): void {
    const rotation: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
    const root: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const segment: IAutoMovieVector3 = { x: 1, y: 0, z: 0 };
    const point: IAutoMovieVector3 = { x: 1, y: 0, z: 0 };
    const reach = AutoMovieEngineMotionChain.prepareReach({
      chain: [
        {
          link: "root",
          rest: { position: root, rotation },
          limit: { type: "free" },
        },
        {
          link: "tip",
          rest: { position: segment, rotation },
          limit: { type: "free" },
        },
      ],
      point,
      solver: { type: "twoBone" },
    });
    const translated: number = 2 ** 54;
    const goal: AutoMovieEngineMotionChain.IReachGoal = {
      base: [rotation, rotation],
      parent: { position: { x: translated, y: 0, z: 0 }, rotation },
      target: { x: translated + 8, y: 0, z: 0 },
    };
    const check = (): boolean => {
      const result = reach(goal);
      return (
        result.span?.near === 0 && result.span.far === 2 && result.residual === 8
      );
    };
    assert.ok(
      check,
      "two one-metre segments keep their span above world precision",
    );
    assert.ok(
      reach({
        ...goal,
        parent: { position: root, rotation },
        target: { x: 1, y: 0, z: 0 },
        pole: { x: 0, y: 1, z: 0 },
      }).residual < 1e-12,
      "a normal read reaches within the triangle",
    );
    segment.x = 4;
    point.x = 5;
    assert.ok(check, "authored geometry is bound once");
  }

  /**
   * A chain reach brings a point fixed in the tip onto a world target: the
   * two-link closed form by the law of cosines, forward and backward reaching and
   * cyclic coordinate descent, each holding every link within its limit, an asked
   * tip attitude kept when the point still lands, and a target out of reach left
   * with its residual rather than reached for.
   *
   * The legs stand on a world-identity parent at the origin, hanging along -Y,
   * with +Z forward; each link's clinical axes are the default basis (flexion
   * about +X, twist about +Y):
   *
   * Scenarios:
   *
   * 1. Two free 0.4 m links reach a target 0.6 m below the hip with the pole in
   *    front: the knee lands where the law of cosines puts it, (0, -0.3,
   *    0.4·sin(acos 0.75)), and the point on the target; the pole behind mirrors
   *    the knee behind; a target exactly 0.8 m away lays both links straight
   *    onto it, each keeping its length.
   * 2. A target 0.9 m away, past the 0.8 m span, leaves the chain as it was, with a
   *    0.1 m residual and the span 0 to 0.8.
   * 3. A hinge knee (flexion 0 to 135 only) reaches the same target with the pole in
   *    front and with the pole to the side: either way the knee turns about its
   *    own flexion axis by 180 less the triangle's knee angle, acos(-0.125), and
   *    the point lands; to the side the thigh rolls a quarter turn so the hinge's
   *    axis stands normal to the bend plane, and the pole on the other side
   *    mirrors the knee.
   * 4. A target 0.1 m from the hip, inside the span but nearer than the knee's 135
   *    degrees fold, is missed: the thigh takes the law of cosines' place, the
   *    knee stops at exactly 135 and the residual is that stopped point's
   *    distance from the target. Each edge of the span is tried from both sides:
   *    a target 1e-6 m past 0.8 m is left with that residual, and unequal 0.45
   *    and 0.35 m links reach a target 1e-3 m outside their 0.1 m inner bound
   *    and leave one 1e-3 m inside it as they were.
   * 5. Three free 0.3 m links reach a target off their line by FABRIK and by CCD to
   *    the tolerance; a target past their 0.9 m leaves them as they were; a
   *    target 0.6 m down their own line leaves them hanging, 0.3 m short, with no
   *    pole, and with a pole in front FABRIK folds them forward onto it.
   * 6. Three links held in 10-degree cones are asked for a bend they cannot make:
   *    every link stops within its cone, at least one on its edge, and the
   *    residual stays.
   * 7. With an attitude the three free links can take (a pole naming the side the
   *    two links before the tip fold to), the tip takes it and the point lands;
   *    with one a 5-degree tip cone refuses, the point still lands and the result
   *    reports the attitude's miss.
   * 8. The same inputs give the same rotations.
   * 9. An empty chain, articulations not one per link, a two-bone reach of three
   *    links, a budget of no passes, a two-bone link of no length, a pole on the
   *    line to the target, and a straight chain along that line with no pole each
   *    throw a `RangeError`.
   * 10. Two one-metre segments retain their local span at a world offset of
   *     2^54 m, after an intervening read and edits to the authored geometry.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the closed form, the out-of-reach rule, the hinge roll, the limit stops, both iterative solvers, the attitude, determinism and the refusals.
   * @evidence contracts/development/testing.md#behavioral-verification Runs the kernel on synthetic legs and chains and reads its rotations, residuals, spans and attitude misses.
   * @evidence contracts/development/testing.md#independent-expectations The law of cosines gives the knee pose. The 135-degree triangle gives the folded residual. Two one-metre local segments give a 0 to 2 m span even where a one-metre displacement rounds away in world space.
   */
  test("brings a tip point onto a world target within link limits", (): void => {
    const IDENTITY: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
    const origin: IAutoMovieRigidTransform = {
      position: { x: 0, y: 0, z: 0 },
      rotation: IDENTITY,
    };
    const FREE: IAutoMovieJointLimitRotation = { type: "free" };
    const KNEE: IAutoMovieJointLimitRotation = {
      type: "clinical",
      constraint: {
        flexion: { min: 0, max: 135 },
        abduction: null,
        twist: null,
      },
    };
    const cone = (swing: number): IAutoMovieJointLimitRotation => ({
      type: "cone",
      swing,
      twist: { min: -180, max: 180 },
    });
    const link = (
      name: string,
      limit: IAutoMovieJointLimitRotation,
      drop: number,
    ): IAutoMovieMotionChain.ILink => ({
      link: name,
      rest: { position: { x: 0, y: -drop, z: 0 }, rotation: IDENTITY },
      limit,
    });
    const reach = (
      chain: readonly IAutoMovieMotionChain.ILink[],
      point: number,
      target: IAutoMovieVector3,
      solver: IAutoMovieMotionChain.IMethod,
      extra: Partial<AutoMovieEngineMotionChain.IReachGoal> = {},
    ): IAutoMovieMotionChain.IReachResult =>
      AutoMovieEngineMotionChain.prepareReach({
        chain,
        point: { x: 0, y: -point, z: 0 },
        solver,
      })({
        base: chain.map((): IAutoMovieQuaternion => IDENTITY),
        parent: origin,
        target,
        ...extra,
      });
    // World frames of a chain's links, root to tip.
    const frames = (
      chain: readonly IAutoMovieMotionChain.ILink[],
      rotations: readonly IAutoMovieQuaternion[],
    ): IAutoMovieRigidTransform[] => {
      const out: IAutoMovieRigidTransform[] = [];
      let frame: IAutoMovieRigidTransform = origin;
      chain.forEach((l: IAutoMovieMotionChain.ILink, i: number): void => {
        frame = {
          position: AutoMovieEngineVector3.add(
            frame.position,
            AutoMovieEngineQuaternion.rotateVector(
              frame.rotation,
              l.rest.position,
            ),
          ),
          rotation: AutoMovieEngineQuaternion.multiply(
            AutoMovieEngineQuaternion.multiply(frame.rotation, l.rest.rotation),
            rotations[i]!,
          ),
        };
        out.push(frame);
      });
      return out;
    };
    const degrees = (q: IAutoMovieQuaternion): number =>
      (2 * Math.acos(Math.min(1, Math.abs(q.w))) * 180) / Math.PI;
    const TWO: IAutoMovieMotionChainTwoBone = { type: "twoBone" };

    // 1. The law of cosines.
    const leg: IAutoMovieMotionChain.ILink[] = [
      link("thigh", FREE, 0),
      link("shank", FREE, 0.4),
    ];
    const below: IAutoMovieVector3 = { x: 0, y: -0.6, z: 0 };
    const front: IAutoMovieVector3 = { x: 0, y: -0.3, z: 1 };
    const free = reach(leg, 0.4, below, TWO, { pole: front });
    assert.ok(
      free.residual < 1e-9 &&
        vclose(
          frames(leg, free.rotations)[1]!.position,
          { x: 0, y: -0.3, z: 0.4 * Math.sqrt(1 - 0.75 * 0.75) },
          1e-9,
        ) &&
        free.span !== undefined &&
        nclose(free.span.near, 0, 1e-12) &&
        nclose(free.span.far, 0.8, 1e-12),
      "two free links put the knee by the law of cosines and land the point",
    );
    // The pole mirrored through the bend plane's normal mirrors the knee.
    const behind = reach(leg, 0.4, below, TWO, {
      pole: { x: 0, y: -0.3, z: -1 },
    });
    assert.ok(
      behind.residual < 1e-9 &&
        vclose(
          frames(leg, behind.rotations)[1]!.position,
          { x: 0, y: -0.3, z: -0.4 * Math.sqrt(1 - 0.75 * 0.75) },
          1e-9,
        ),
      "a mirrored pole mirrors the knee and still lands the point",
    );
    // A target exactly at the span lays the links straight along it, both
    // keeping their lengths.
    const reachOut: IAutoMovieVector3 = { x: 0, y: -0.48, z: 0.64 };
    const full = reach(leg, 0.4, reachOut, TWO, { pole: front });
    const straight: IAutoMovieRigidTransform[] = frames(leg, full.rotations);
    assert.ok(
      full.residual < 1e-9 &&
        vclose(straight[1]!.position, { x: 0, y: -0.24, z: 0.32 }, 1e-9) &&
        nclose(AutoMovieEngineVector3.length(straight[1]!.position), 0.4, 1e-12),
      "a target at the span lays the chain straight onto it, lengths kept",
    );

    // 2. Out of reach.
    const far = reach(leg, 0.4, { x: 0, y: -0.9, z: 0 }, TWO, { pole: front });
    assert.ok(
      far.rotations.every(
          (q: IAutoMovieQuaternion): boolean => degrees(q) < 1e-9,
        ) &&
          nclose(far.residual, 0.1, 1e-12) &&
          far.span !== undefined &&
          nclose(far.span.far, 0.8, 1e-12),
      "a target past the span leaves the chain as it was with its residual",
    );

    // 3. A hinge knee, pole in front and to the side.
    const knee: IAutoMovieMotionChain.ILink[] = [
      link("thigh", FREE, 0),
      link("shank", KNEE, 0.4),
    ];
    const flexion: number = 180 - (Math.acos(-0.125) * 180) / Math.PI;
    const bentAbout = (result: IAutoMovieMotionChain.IReachResult): boolean => {
      const q: IAutoMovieQuaternion = result.rotations[1]!;
      return (
        result.residual < 1e-9 &&
        nclose(q.y, 0, 1e-9) &&
        nclose(q.z, 0, 1e-9) &&
        q.x * Math.sign(q.w || 1) > 0 &&
        nclose(degrees(q), flexion, 1e-6)
      );
    };
    const ahead = reach(knee, 0.4, below, TWO, { pole: front });
    const aside = reach(knee, 0.4, below, TWO, { pole: { x: 1, y: -0.3, z: 0 } });
    const asideKnee: IAutoMovieVector3 = frames(knee, aside.rotations)[1]!
      .position;
    const mirrored = reach(knee, 0.4, below, TWO, {
      pole: { x: -1, y: -0.3, z: 0 },
    });
    const mirroredKnee: IAutoMovieVector3 = frames(knee, mirrored.rotations)[1]!
      .position;
    assert.ok(
      bentAbout(ahead) &&
        bentAbout(aside) &&
        bentAbout(mirrored) &&
        asideKnee.x > 0.2 &&
        nclose(asideKnee.z, 0, 1e-9) &&
        vclose(
          mirroredKnee,
          { x: -asideKnee.x, y: asideKnee.y, z: asideKnee.z },
          1e-9,
        ),
      "a hinge knee bends about its own axis toward a front, a side or the mirrored side pole",
    );

    // 4. The knee's fold stops a near target. The thigh takes the law of
    // cosines' place for 0.1 m, cos = 0.125 from the hip toward the front pole,
    // and the shank stops at its 135-degree flexion in the bend plane toward the
    // target, so the point lands short by a closed-form distance.
    const nearTarget: IAutoMovieVector3 = { x: 0, y: -0.1, z: 0 };
    const near = reach(knee, 0.4, nearTarget, TWO, { pole: front });
    const thigh: IAutoMovieVector3 = {
      x: 0,
      y: -0.125,
      z: Math.sqrt(1 - 0.125 * 0.125),
    };
    const nearKnee: IAutoMovieVector3 = AutoMovieEngineVector3.scale(thigh, 0.4);
    const toTarget: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      nearTarget,
      nearKnee,
    );
    const inward: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      AutoMovieEngineVector3.subtract(
        toTarget,
        AutoMovieEngineVector3.scale(
          thigh,
          AutoMovieEngineVector3.dot(toTarget, thigh),
        ),
      ),
    );
    const stopped: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      nearKnee,
      AutoMovieEngineVector3.scale(
        AutoMovieEngineVector3.add(
          AutoMovieEngineVector3.scale(thigh, Math.cos((135 * Math.PI) / 180)),
          AutoMovieEngineVector3.scale(inward, Math.sin((135 * Math.PI) / 180)),
        ),
        0.4,
      ),
    );
    assert.ok(
      nclose(degrees(near.rotations[1]!), 135, 1e-9) &&
        vclose(frames(knee, near.rotations)[1]!.position, nearKnee, 1e-9) &&
        nclose(
          near.residual,
          AutoMovieEngineVector3.distance(stopped, nearTarget),
          1e-9,
        ),
      "a knee its range stops short sits at 135 and leaves the closed-form residual",
    );

    // 4b. The span's two edges, each side. A target 1e-6 m past 0.8 m is left
    // with its 1e-6 m residual; unequal 0.45 and 0.35 m links reach a target
    // 1e-3 m outside their 0.1 m inner bound and leave one 1e-3 m inside it as
    // they were, the residual the rest point's distance.
    const beyond = reach(leg, 0.4, { x: 0, y: -0.800001, z: 0 }, TWO, {
      pole: front,
    });
    const uneven: IAutoMovieMotionChain.ILink[] = [
      link("thigh", FREE, 0),
      link("shank", FREE, 0.45),
    ];
    const outside = reach(uneven, 0.35, { x: 0, y: -0.101, z: 0 }, TWO, {
      pole: front,
    });
    const inside = reach(uneven, 0.35, { x: 0, y: -0.099, z: 0 }, TWO, {
      pole: front,
    });
    assert.ok(
      nclose(beyond.residual, 1e-6, 1e-12) &&
        outside.residual < 1e-9 &&
        outside.span !== undefined &&
        nclose(outside.span.near, 0.1, 1e-12) &&
        inside.rotations.every(
          (q: IAutoMovieQuaternion): boolean => degrees(q) < 1e-9,
        ) &&
        nclose(inside.residual, 0.8 - 0.099, 1e-12),
      "the span's edges: past the far edge and inside the near edge are left, just within each is reached",
    );

    // 5. FABRIK and CCD on a free three-link chain.
    const spine: IAutoMovieMotionChain.ILink[] = [
      link("a", FREE, 0),
      link("b", FREE, 0.3),
      link("c", FREE, 0.3),
    ];
    const off: IAutoMovieVector3 = { x: 0.3, y: -0.6, z: 0.1 };
    const fab = reach(spine, 0.3, off, {
      type: "fabrik",
      iterations: 64,
      tolerance: 1e-6,
    });
    const cyc = reach(spine, 0.3, off, {
      type: "ccd",
      iterations: 256,
      tolerance: 1e-6,
    });
    const past = reach(
      spine,
      0.3,
      { x: 0, y: -1, z: 0 },
      {
        type: "fabrik",
        iterations: 64,
        tolerance: 1e-6,
      },
    );
    const inLine: IAutoMovieVector3 = { x: 0, y: -0.6, z: 0 };
    const stuck = reach(spine, 0.3, inLine, {
      type: "fabrik",
      iterations: 64,
      tolerance: 1e-6,
    });
    const folded3 = reach(
      spine,
      0.3,
      inLine,
      { type: "fabrik", iterations: 64, tolerance: 1e-6 },
      { pole: { x: 0, y: -0.3, z: 1 } },
    );
    assert.ok(
      fab.residual <= 1e-6 &&
        cyc.residual <= 1e-6 &&
        past.rotations.every(
          (q: IAutoMovieQuaternion): boolean => degrees(q) < 1e-9,
        ) &&
        nclose(past.residual, 0.1, 1e-12) &&
        nclose(stuck.residual, 0.3, 1e-9) &&
        folded3.residual <= 1e-6 &&
        frames(spine, folded3.rotations)[1]!.position.z > 0,
      "FABRIK and CCD reach a target in range, leave one past the chain, and fold a straight chain only toward a pole",
    );

    // 6. Cones stop the bend.
    const stiff: IAutoMovieMotionChain.ILink[] = [
      link("a", cone(10), 0),
      link("b", cone(10), 0.3),
      link("c", cone(10), 0.3),
    ];
    const bent = reach(
      stiff,
      0.3,
      { x: 0.5, y: -0.4, z: 0 },
      {
        type: "fabrik",
        iterations: 64,
        tolerance: 1e-6,
      },
    );
    assert.ok(
      bent.rotations.every(
          (q: IAutoMovieQuaternion): boolean => degrees(q) <= 10 + 1e-9,
        ) &&
          bent.rotations.some((q: IAutoMovieQuaternion): boolean =>
            nclose(degrees(q), 10, 1e-9),
          ) &&
          bent.residual > 0.1,
      "links in cones stop within them and leave the residual",
    );

    // 7. An attitude kept, and one refused.
    // A quarter turn about +Z puts the tip's 0.3 m point along +X, so the tip's
    // origin must sit at (0, -0.5, 0), 0.5 m from the root: within the two
    // links before it.
    const facing: IAutoMovieQuaternion = {
      x: 0,
      y: 0,
      z: Math.SQRT1_2,
      w: Math.SQRT1_2,
    };
    const side: IAutoMovieVector3 = { x: 0.3, y: -0.5, z: 0 };
    // A stiff tip slows FABRIK to a linear rate: 256 passes reach the
    // tolerance where 64 leave half a millimetre.
    const FAB: IAutoMovieMotionChainFabrik = {
      type: "fabrik",
      iterations: 256,
      tolerance: 1e-6,
    };
    // That origin lies on the hanging chain's own line, so a pole names the
    // side the two links fold to.
    const toward: IAutoMovieVector3 = { x: 1, y: -0.25, z: 0 };
    const kept = reach(spine, 0.3, side, FAB, { rotation: facing, pole: toward });
    const tipped: IAutoMovieMotionChain.ILink[] = [
      link("a", FREE, 0),
      link("b", FREE, 0.3),
      link("c", cone(5), 0.3),
    ];
    const refused = reach(tipped, 0.3, side, FAB, {
      rotation: facing,
      pole: toward,
    });
    assert.ok(
      kept.residual <= 1e-6 &&
        kept.turn !== undefined &&
        kept.turn < 1e-6 &&
        refused.residual <= 1e-6 &&
        refused.turn !== undefined &&
        refused.turn > 1,
      "a reachable attitude is kept, and a refused one is reported as a miss",
    );

    // 8. Determinism.
    const replay = AutoMovieEngineMotionChain.prepareReach({
      chain: stiff,
      point: { x: 0, y: -0.3, z: 0 },
      solver: FAB,
    });
    const replayGoal: AutoMovieEngineMotionChain.IReachGoal = {
      base: stiff.map((): IAutoMovieQuaternion => IDENTITY),
      parent: origin,
      target: side,
      rotation: facing,
    };
    const firstRead: string = JSON.stringify(replay(replayGoal));
    replay({ ...replayGoal, target: off });
    assert.deepEqual(
      JSON.stringify(replay(replayGoal)),
      firstRead,
      "a prepared reach is independent of preceding reads",
    );

    // 9. Refusals.
    const throws = (run: () => unknown): boolean => {
      try {
        run();
        return false;
      } catch (error) {
        return error instanceof RangeError;
      }
    };
    assert.ok(
      throws(() => reach([], 0.4, below, TWO)) &&
        throws(() =>
          AutoMovieEngineMotionChain.prepareReach({
            chain: leg,
            point: { x: 0, y: -0.4, z: 0 },
            solver: TWO,
          })({
            base: [IDENTITY],
            parent: origin,
            target: below,
          }),
        ) &&
        throws(() => reach(spine, 0.3, off, TWO)) &&
        throws(() =>
          reach(spine, 0.3, off, { type: "ccd", iterations: 0, tolerance: 1e-6 }),
        ) &&
        throws(() => reach(leg, 0, below, TWO, { pole: front })) &&
        throws(() =>
          reach(leg, 0.4, below, TWO, { pole: { x: 0, y: -2, z: 0 } }),
        ) &&
        throws(() => reach(leg, 0.4, below, TWO)),
      "malformed chains, budgets and bend planes throw",
    );

    checkPreparedGeometry();
  });
});
