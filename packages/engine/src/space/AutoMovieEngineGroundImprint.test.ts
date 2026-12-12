import assert from "node:assert/strict";
import { nclose, vclose } from "@automovie/config";
import type { IAutoMovieMotionGround, IAutoMovieVector3, IAutoMovieWorldGroundSample } from "@automovie/interface";
import { describe, test } from "vitest";
import { wheelTrackSection } from "../internal/test/engine/space/wheelTrackSection";
import { AutoMovieEngineGroundImprint } from "./AutoMovieEngineGroundImprint";

test("A concave sole leaves an imprint within its outline at pressure-derived depth", (): void => {
  function square(x: number): readonly IAutoMovieVector3[] {
    return [
      { x, y: 1, z: 3 },
      { x, y: 1, z: 5 },
      { x: x + 2, y: 1, z: 5 },
      { x: x + 2, y: 1, z: 3 },
    ];
  }

  const ground: IAutoMovieMotionGround = {
    height: (): number => 1,
    normal: (): IAutoMovieVector3 => ({ x: 0, y: 1, z: 0 }),
  };
  const material: AutoMovieEngineGroundImprint.IMaterial = {
    compliance: 0.01,
    compression: 1,
    depth: 0.5,
    repose: 45,
    spacing: 1,
  };
  const first: AutoMovieEngineGroundImprint.IContact = {
    start: 1,
    end: 2,
    load: 320,
    outline: (): readonly IAutoMovieVector3[] => [
      { x: 0, y: 1, z: 0 },
      { x: 5, y: 1, z: 0 },
      { x: 5, y: 1, z: 2 },
      { x: 2, y: 1, z: 2 },
      { x: 2, y: 1, z: 5 },
      { x: 0, y: 1, z: 5 },
    ],
  };
  const second: AutoMovieEngineGroundImprint.IContact = {
    start: 2,
    end: 3,
    load: 40,
    outline: (): readonly IAutoMovieVector3[] => square(3),
  };
  const result = AutoMovieEngineGroundImprint.prepare({
    ground,
    material,
    contacts: [first, second],
  });
  if (!result.success) throw new Error(result.errors[0]!.fix);
  assert.ok(result.value !== null);
  const pressed: IAutoMovieMotionGround = result.value.at(1);
  assert.equal(
    (() =>
    nclose(result.value.prints[0]!.depth, 0.2, 1e-12) &&
    nclose(pressed.height(2, 1), 0.8, 1e-12) &&
    nclose(pressed.height(1, 4), 0.8, 1e-12) &&
    nclose(pressed.height(4, 1), 0.8, 1e-12))(),
    true,
    "interior depths remain equal across the slab join",
  );
  assert.equal(
    (() =>
    nclose(pressed.height(0.5, 0.5), 0.95, 1e-12) &&
    nclose(pressed.height(2, 2), 1, 1e-12) &&
    pressed.normal?.(2, 2) === null)(),
    true,
    "corner interpolation and concave boundary",
  );
  assert.equal(
    (() =>
    nclose(pressed.height(4, 4), 1, 1e-12) &&
    nclose(pressed.normal?.(4, 4)?.y ?? 0, 1, 1e-12) &&
    nclose(result.value.at(3).height(4, 4), 0.9, 1e-12) &&
    nclose(pressed.height(4, 4), 1, 1e-12))(),
    true,
    "the first imprint leaves the notch open",
  );
  const rejected = AutoMovieEngineGroundImprint.prepare({
    ground,
    material,
    contacts: [
      first,
      { ...second, outline: (): readonly IAutoMovieVector3[] => square(1) },
    ],
  });
  assert.equal(
    (() => !rejected.success && rejected.errors[0]!.path === "$input.contacts[1].outline")(),
    true,
    "intersecting interiors are refused",
  );
});

describe("AutoMovieEngineGroundImprint contact prints", (): void => {
  /**
   * A center sinks by its rectangle's load times 0.01 over four square metres.
   * Boundary nodes keep their height and lose their normals at the first press.
   * Uncovered points keep the base support's height and normal.
   */
  function checkHistory(): void {
    const up: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
    const ground: IAutoMovieMotionGround = {
      height: (): number => 2,
      normal: (): IAutoMovieVector3 => up,
      sample: (): IAutoMovieWorldGroundSample => ({ height: 2, normal: up }),
    };
    const material: AutoMovieEngineGroundImprint.IMaterial = {
      compliance: 0.01,
      depth: 0.25,
      compression: 1,
      repose: 45,
      spacing: 1,
    };
    const prepared = AutoMovieEngineGroundImprint.prepare({
      ground,
      material,
      contacts: [
        contact(1.75, 80, 2, 0),
        contact(4.25, 40, 0, 0),
        contact(4.25, 20, 2, 2),
        contact(6.5, 60, -5, -4),
      ],
    });
    if (!prepared.success) throw new Error(prepared.errors[0]!.fix);
    assert.ok(prepared.value !== null);

    const beforeSharedStart: number = 4.25 - 2 ** -50;
    const points: readonly [
      t: number,
      x: number,
      z: number,
      delta: number,
      expectedNormal: IAutoMovieVector3 | null,
    ][] = [
      [1.75, 2, 1, 0, null],
      [beforeSharedStart, 1, 1, 0, up],
      [beforeSharedStart, 3, 3, 0, up],
      [4.25, 1, 1, 0.1, null],
      [4.25, 3, 3, 0.05, null],
      [4.25, 2, 2, 0, null],
      [6.5, -4, -3, 0.15, null],
      [6.5, 1, 3, 0, up],
      [6.5, 8, 8, 0, up],
      [1.75, 3, 1, 0.2, null],
      [1.75, 1, 1, 0, up],
    ];
    for (const [t, x, z, delta, expectedNormal] of points) {
      const view: IAutoMovieMotionGround = prepared.value.at(t);
      assert.ok((() => {
        const sample: IAutoMovieWorldGroundSample | undefined = view.sample?.(
          x,
          z,
        );
        const surfaceNormal: IAutoMovieVector3 | null | undefined =
          view.normal?.(x, z);
        return (
          nclose(view.height(x, z), 2 - delta, 1e-12) &&
          sample !== undefined &&
          nclose(sample.height, 2 - delta, 1e-12) &&
          (expectedNormal === null
            ? surfaceNormal === null && sample.normal === null
            : surfaceNormal !== null &&
              surfaceNormal !== undefined &&
              sample.normal !== null &&
              vclose(surfaceNormal, expectedNormal, 1e-12) &&
              vclose(sample.normal, expectedNormal, 1e-12))
        );
      })(), "support at " + [t, x, z].join(", "));
    }

    function contact(
      start: number,
      load: number,
      x: number,
      z: number,
    ): AutoMovieEngineGroundImprint.IContact {
      return {
        start,
        end: start + 1,
        load,
        outline: (): readonly IAutoMovieVector3[] => square(x, z),
      };
    }
  }

  function square(x: number, z: number = 0): readonly IAutoMovieVector3[] {
    return [
      { x, y: 2, z },
      { x, y: 2, z: z + 2 },
      { x: x + 2, y: 2, z: z + 2 },
      { x: x + 2, y: 2, z },
    ];
  }

  /**
   * A contact lowers the support samples at its start and leaves a permanent print.
   *
   * Scenarios:
   * 1. Press two separate footprints and read before, during and after release.
   * 2. Rigid support retains its identity and yields no print or penetration.
   * 3. Material, interval and grid refusals occur in preparation.
   * 4. Read shared edges, simultaneous starts, uncovered points and earlier seconds again.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Identifies persistence, preparation refusals, shared footprint boundaries, and coincident starts.
   * @evidence contracts/development/testing.md#behavioral-verification Exercises public preparation, surface reads, paired samples, print metadata and bound contact readers. Reads authored seconds in both orders across closed footprint bounds.
   * @evidence contracts/development/testing.md#independent-expectations Winkler compliance 0.01 m/Pa times 100 N over 4 m² gives 0.25 m. A 0.2 m cap sets that print. A corner cell has one lowered node, so its midpoint is 0.2/4 m below the original ground.
   */
  test("A contact lowers the support samples at its start and leaves a permanent print", (): void => {
    const ground: IAutoMovieMotionGround = {
      height: (): number => 2,
      normal: (): IAutoMovieVector3 => ({ x: 0, y: 1, z: 0 }),
      friction: (): number => 0.5,
    };
    const material: AutoMovieEngineGroundImprint.IMaterial = {
      compliance: 0.01,
      depth: 0.2,
      compression: 1,
      repose: 45,
      spacing: 1,
    };
    const first: AutoMovieEngineGroundImprint.IContact = {
      start: 1,
      end: 2,
      load: 100,
      outline: (t: number): readonly IAutoMovieVector3[] => {
        if (t !== 1) throw new Error("The outline is authored at press onset.");
        return square(0);
      },
    };
    const second: AutoMovieEngineGroundImprint.IContact = {
      start: 2,
      end: 3,
      load: 40,
      outline: (): readonly IAutoMovieVector3[] => square(3),
    };
    const prepared = AutoMovieEngineGroundImprint.prepare({
      ground,
      material,
      contacts: [first, second],
    });
    if (!prepared.success) throw new Error(prepared.errors[0]!.fix);
    assert.ok(prepared.value !== null);
    const { at, prints, sunk }: AutoMovieEngineGroundImprint.IPrepared =
      prepared.value;
    const firstSink: (t: number) => number = sunk(0);
    const secondSink: (t: number) => number = sunk(1);
    assert.ok(at(0) === ground, "before contact returns the original support");
    assert.deepEqual(prints.length, 2, "print count");
    assert.deepEqual([prints[0]!.contact, prints[0]!.time], [0, 1], "print contact and instant");
    assert.ok(nclose(prints[0]!.depth, 0.2, 1e-12), "capped first print");
    assert.ok(nclose(prints[1]!.depth, 0.1, 1e-12), "uncapped second print");
    assert.ok(nclose(at(3).height(1, 1), 1.8, 1e-12) &&
        nclose(at(3).height(4, 1), 1.9, 1e-12), "later support includes both impressions");
    assert.ok(nclose(at(1).height(4, 1), 2, 1e-12), "earlier support preserves the second area");
    const pressed: IAutoMovieMotionGround = at(1);
    assert.ok(nclose(pressed.height(0.5, 0.5), 1.95, 1e-12), "bilinear corner cell midpoint");
    assert.ok(nclose(pressed.height(0, 1), 2, 1e-12), "boundary at the original height");
    assert.ok((() => {
        const sample = pressed.sample?.(1, 1);
        return (
          sample !== undefined &&
          nclose(sample.height, 1.8, 1e-12) &&
          sample.normal === null
        );
      })(), "paired sample reads marked height and unknown normal");
    assert.ok(nclose(pressed.friction?.(1, 1) ?? 0, 0.5, 1e-12), "support friction is preserved");
    assert.ok(nclose(firstSink(1), 0.2, 1e-12), "start belongs to the contact");
    assert.deepEqual(firstSink(2), 0, "end is excluded");
    assert.ok(nclose(secondSink(2), 0.1, 1e-12), "adjacent contact starts exactly at handoff");
    assert.deepEqual(sunk(2)(2), 0, "unknown index");

    const rigid = AutoMovieEngineGroundImprint.prepare({
      ground,
      material: { ...material, compliance: 0 },
      contacts: [
        {
          ...first,
          outline: (): readonly IAutoMovieVector3[] => {
            throw new Error("Rigid ground needs no outline.");
          },
        },
      ],
    });
    if (!rigid.success) throw new Error(rigid.errors[0]!.fix);
    assert.ok(rigid.value !== null);
    assert.ok(rigid.value.at(1) === ground, "rigid support identity");
    assert.deepEqual([rigid.value.prints.length, rigid.value.sunk(0)(1)], [0, 0], "rigid prints and sink");

    const independent = AutoMovieEngineGroundImprint.prepare({
      ground,
      material: { ...material, depth: -1, spacing: 0 },
      contacts: [{ ...first, start: -1, end: -2, load: -1, outline: () => {
        throw new Error("Invalid contacts need no outline.");
      } }],
    });
    assert.ok(!independent.success);
    assert.deepEqual(independent.errors.map(({ path }) => path), [
      "$input.material.depth",
      "$input.material.spacing",
      "$input.contacts[0].start",
      "$input.contacts[0].end",
      "$input.contacts[0].load",
    ]);

    assert.ok((() => {
      const result = AutoMovieEngineGroundImprint.prepare({
        ground,
        material: { ...material, compression: 0 },
        contacts: [first],
      });
      return (
        !result.success &&
        result.errors[0]!.kind === "physics" &&
        result.errors[0]!.path === "$input.material.compression"
      );
    })(), "partial compression requires redistribution");
    assert.ok((() => {
      const result = AutoMovieEngineGroundImprint.prepare({
        ground,
        material,
        contacts: [{ ...first, end: first.start }],
      });
      return (
        !result.success &&
        result.errors[0]!.kind === "temporal" &&
        result.errors[0]!.path === "$input.contacts[0].end"
      );
    })(), "empty contact window");
    assert.ok((() => {
      const corners = square(0);
      const result = AutoMovieEngineGroundImprint.prepare({
        ground,
        material,
        contacts: [
          {
            ...first,
            outline: () => [corners[0]!, corners[2]!, corners[1]!, corners[3]!],
          },
        ],
      });
      return !result.success && result.errors[0]!.path === "$input.contacts[0].outline";
    })(), "crossed grid rectangle is refused");
    assert.ok((() => {
      const result = AutoMovieEngineGroundImprint.prepare({
        ground,
        material,
        contacts: [
          { ...first, outline: (): readonly IAutoMovieVector3[] => square(0.5) },
        ],
      });
      return (
        !result.success &&
        result.errors[0]!.kind === "topology" &&
        result.errors[0]!.path === "$input.contacts[0].outline"
      );
    })(), "off-grid outline");
    assert.ok((() => {
        const result = AutoMovieEngineGroundImprint.prepare({
          ground,
          material,
          contacts: [
            second,
            {
              ...second,
              start: 2.5,
              outline: (): readonly IAutoMovieVector3[] => square(4),
            },
          ],
        });
        return (
          !result.success &&
          result.errors[0]!.kind === "topology" &&
          result.errors[0]!.path === "$input.contacts[1].outline"
        );
      })(), "overlapping imprints need a coupled material response");
    assert.ok((() => {
      const result = AutoMovieEngineGroundImprint.prepare({
        ground,
        material: { ...material, repose: 10 },
        contacts: [first],
      });
      return (
        !result.success &&
        result.errors[0]!.kind === "physics" &&
        result.errors[0]!.path === "$input.contacts[0].load"
      );
    })(), "a slope beyond repose is refused");

    checkHistory();
  });
});

describe("AutoMovieEngineGroundImprint outline grid vertices", (): void => {
  /**
   * Concave imprint height reads the represented lattice vertex at each boundary.
   *
   * Scenarios:
   * 1. Read lower endpoints on the rim and upper endpoints at the first lowered column.
   * 2. Read mixed endpoints, then interpolate along one or both lattice axes.
   * 3. Read the same lowered grid vertex through the ground sample and inspect its normal.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Identifies represented grid endpoints, the rim, interpolation, and the ground sample.
   * @evidence contracts/development/testing.md#behavioral-verification Calls the public imprint preparation and reads the held ground at exact and intermediate coordinates.
   * @evidence contracts/development/testing.md#independent-expectations The L-shaped sole covers 28 lattice squares. The given load lowers interior columns by 0.05 m. In the first cell the sole lowers only the upper corner, giving half depth along either adjoining edge and quarter depth at the centre.
   */
  test("concave imprint height reads the represented lattice vertex at each boundary", (): void => {
    const spacing: number = 0.1;
    const outline: readonly (readonly [number, number])[] = [
      [-4, -4],
      [4, -4],
      [4, -2],
      [-2, -2],
      [-2, 4],
      [-4, 4],
    ];
    const result = AutoMovieEngineGroundImprint.prepare({
      ground: { height: (): number => 1 },
      material: {
        compliance: 0.01,
        compression: 1,
        depth: 0.5,
        repose: 45,
        spacing,
      },
      contacts: [
        {
          start: 1,
          end: 2,
          load: 1.4,
          outline: (): IAutoMovieVector3[] =>
            outline.map(
              ([x, z]): IAutoMovieVector3 => ({
                x: x * spacing,
                y: 1,
                z: z * spacing,
              }),
            ),
        },
      ],
    });
    if (!result.success) throw new Error(result.errors[0]!.fix);
    assert.ok(result.value !== null);
    const pressed: IAutoMovieMotionGround = result.value.at(1);
    const rim: number = -4 * spacing;
    // Dividing this represented vertex by spacing rounds below -3.
    const interior: number = -3 * spacing;
    const join: number = -2 * spacing;
    const halfway: number = (rim + interior) / 2;
    const expected: readonly (readonly [number, number, number])[] = [
      [rim, rim, 1],
      [interior, interior, 0.95],
      [interior, join, 0.95],
      [join, interior, 0.95],
      [halfway, interior, 0.975],
      [interior, halfway, 0.975],
      [halfway, halfway, 0.9875],
    ];
    for (const [x, z, height] of expected)
      assert.ok(nclose(pressed.height(x, z), height, 1e-12), `imprint height at (${x}, ${z})`);
    const sample = pressed.sample?.(interior, interior);
    assert.ok(sample !== undefined &&
        nclose(sample.height, 0.95, 1e-12) &&
        sample.normal === null, "the ground sample reads the same lowered column");
  });
});

describe("AutoMovieEngineGroundImprint outline slab joins", (): void => {
  /**
   * Separate spans at a shared slab edge contribute only overlapping interior vertices.
   *
   * Scenarios:
   * 1. Lower both separated spans at each of the first two slab joins.
   * 2. Lower the continuing span at the last join and leave the ending span's rim at grade.
   * 3. Keep the notch at grade and interpolate at the step in the upper span.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Identifies multiple joins, the free rim and the interpolated step.
   * @evidence contracts/development/testing.md#behavioral-verification Prepares a real ground imprint and samples its height on a lattice and between vertices.
   * @evidence contracts/development/testing.md#independent-expectations The four slab areas total 134 square metres, giving 0.2 m of penetration at the stated load. The upper step interpolates halfway from grade to the interior depth.
   */
  test("separate spans at a shared slab edge contribute only overlapping interior vertices", (): void => {
    const ring: readonly (readonly [number, number])[] = [
      [-8, -6],
      [8, -6],
      [8, -2],
      [-2, -2],
      [-2, 2],
      [6, 2],
      [6, 6],
      [2, 6],
      [2, 5],
      [-8, 5],
    ];
    const result = AutoMovieEngineGroundImprint.prepare({
      ground: { height: (): number => 1 },
      material: {
        compliance: 0.01,
        compression: 1,
        depth: 0.5,
        repose: 45,
        spacing: 1,
      },
      contacts: [
        {
          start: 1,
          end: 2,
          load: 2680,
          outline: (): IAutoMovieVector3[] =>
            ring.map(([x, z]): IAutoMovieVector3 => ({ x, y: 1, z })),
        },
      ],
    });
    if (!result.success) throw new Error(result.errors[0]!.fix);
    assert.ok(result.value !== null);
    const pressed: IAutoMovieMotionGround = result.value.at(1);
    const expected: readonly (readonly [number, number, number])[] = [
      [-2, -4, 0.8],
      [-2, 3, 0.8],
      [2, -4, 0.8],
      [2, 3, 0.8],
      [6, -4, 0.8],
      [6, 4, 1],
      [-2, 0, 1],
      [2.5, 5, 0.9],
    ];
    assert.ok(nclose(result.value.prints[0]!.depth, 0.2, 1e-12), "penetration uses the complete concave area");
    for (const [x, z, height] of expected)
      assert.ok(nclose(pressed.height(x, z), height, 1e-12), `imprint height at (${x}, ${z})`);
  });
});

describe("AutoMovieEngineGroundImprint wheel tracks", (): void => {
  /**
   * A wheel track prepared from fixed sections persists after the wheel leaves.
   *
   * Scenarios:
   * 1. Read a narrow rut on graded ground as its two sections appear in order.
   * 2. Read active sink on either side of the section handoff and after release.
   * 3. Replay the same loads on rigid ground with no track or sink.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Describes the order of the two wheel sections, the active sink during their handoff, the retained track and the rigid ground case.
   * @evidence contracts/development/testing.md#behavioral-verification Prepares authored wheel contacts through the public imprint operation and observes the timeline of prints, the sampled ground and the active sink.
   * @evidence contracts/development/testing.md#independent-expectations Each section covers one square metre. The first load reaches the 0.06 m cap, the second sinks by 0.04 m, and the second section's outer cell interpolates halfway back to grade at 0.125 m.
   */
  test("A wheel track prepared from fixed sections persists after the wheel leaves", (): void => {
    const ground: IAutoMovieMotionGround = {
      height: (x: number): number => 3 + x / 10,
    };
    const material: AutoMovieEngineGroundImprint.IMaterial = {
      compliance: 0.0001,
      compression: 1,
      depth: 0.06,
      repose: 45,
      spacing: 0.25,
    };
    const contacts: readonly AutoMovieEngineGroundImprint.IContact[] = [
      wheelTrackSection(0.5, 1, 0, 800),
      wheelTrackSection(1, 1.5, 2, 400),
    ];
    const prepared = AutoMovieEngineGroundImprint.prepare({
      ground,
      material,
      contacts,
    });
    if (!prepared.success) throw new Error(prepared.errors[0]!.fix);
    assert.ok(prepared.value !== null);
    const { at, prints, sunk }: AutoMovieEngineGroundImprint.IPrepared = prepared.value;
    assert.deepEqual(prints.map(
        (print: AutoMovieEngineGroundImprint.IPrint): number => print.time,
      ), [0.5, 1], "section onset clocks");
    assert.ok(nclose(at(0.75).height(1, 0), 3.04, 1e-12) &&
      nclose(at(0.75).height(3, 0), 3.3, 1e-12), "only the first section has pressed at 0.75 s");
    const released: IAutoMovieMotionGround = at(1.5);
    assert.ok(nclose(released.height(1, 0), 3.04, 1e-12) &&
      nclose(released.height(3, 0), 3.26, 1e-12) &&
      nclose(released.height(3, 0.125), 3.28, 1e-12) &&
      nclose(released.height(3, 0.25), 3.3, 1e-12) &&
      nclose(released.height(3, 0.5), 3.3, 1e-12), "the two sections retain their depths and width");
    assert.ok(nclose(released.height(2, 0), 3.2, 1e-12), "shared boundary keeps its original height");
    const first: (t: number) => number = sunk(0);
    const second: (t: number) => number = sunk(1);
    assert.ok(nclose(first(0.5), 0.06, 1e-12) &&
      first(1) === 0 &&
      nclose(second(1), 0.04, 1e-12) &&
      second(1.5) === 0, "sinking follows the half-open sections");

    const rigid = AutoMovieEngineGroundImprint.prepare({
      ground,
      material: { ...material, compliance: 0 },
      contacts,
    });
    if (!rigid.success) throw new Error(rigid.errors[0]!.fix);
    assert.ok(rigid.value !== null);
    assert.ok(rigid.value.at(1) === ground &&
      rigid.value.prints.length === 0 &&
      rigid.value.sunk(1)(1) === 0, "rigid ground keeps the original support");
  });
});

describe("AutoMovieEngineGroundImprint wheel track extent", (): void => {
  /**
   * Adjacent wheel sections can extend on either side of earlier presses.
   *
   * Scenarios:
   * 1. Admit 128 touching sections and read the last section at its onset.
   * 2. Reject the first section that overlaps an earlier section's interior.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the 128 accepted sections, the last section's onset, and the overlapping section refused at the end of the track.
   * @evidence contracts/development/testing.md#behavioral-verification The public imprint preparation reads each staged wheel contact on its authored clock and returns history or the first refusal.
   * @evidence contracts/development/testing.md#independent-expectations Each section covers one square metre, so 400 N lowers its centre by 0.04 m on the supplied material. Shared edges remain at base height and the returning section overlaps the first.
   */
  test("adjacent wheel sections can extend on either side of earlier presses", (): void => {
    const ground: IAutoMovieMotionGround = { height: (): number => 3 };
    const material: AutoMovieEngineGroundImprint.IMaterial = {
      compliance: 0.0001,
      compression: 1,
      depth: 0.06,
      repose: 45,
      spacing: 0.25,
    };
    const reads: number[] = [];
    const contacts: AutoMovieEngineGroundImprint.IContact[] = Array.from(
      { length: 128 },
      (_: unknown, index: number): AutoMovieEngineGroundImprint.IContact => {
        const start: number = index + 1;
        const x: number = index % 2 === 0 ? index : -index - 1;
        const contact: AutoMovieEngineGroundImprint.IContact = wheelTrackSection(
          start,
          start + 1,
          x,
          400,
        );
        return {
          ...contact,
          outline: (t: number): readonly IAutoMovieVector3[] => {
            reads.push(t);
            return contact.outline(t);
          },
        };
      },
    );
    const prepared = AutoMovieEngineGroundImprint.prepare({
      ground,
      material,
      contacts,
    });
    if (!prepared.success) throw new Error(prepared.errors[0]!.fix);
    assert.ok(prepared.value !== null);
    const { at, prints }: AutoMovieEngineGroundImprint.IPrepared = prepared.value;
    assert.deepEqual(reads, contacts.map(
        ({ start }: AutoMovieEngineGroundImprint.IContact): number => start,
      ), "each outline is read once at contact start");
    assert.ok(prints.length === 128 &&
        at(127).height(-127, 0) === 3 &&
        nclose(at(128).height(-127, 0), 2.96, 1e-12) &&
        at(128).height(-126, 0) === 3, "the last section only lowers its interior at onset");

    const conflict = AutoMovieEngineGroundImprint.prepare({
      ground,
      material,
      contacts: [...contacts, wheelTrackSection(129, 130, 1, 400)],
    });
    assert.ok(!conflict.success && conflict.errors[0]!.path === "$input.contacts[128].outline", "returning across the first interior is refused");
  });
});
