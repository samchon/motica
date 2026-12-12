import type {
  IAutoMovieConstructionRealization,
  IAutoMovieGeometry,
  IAutoMovieHumanMaterialCoordinate,
  IAutoMovieHumanPreparedSkin,
  IAutoMovieHumanPreparedSkinMouthPart,
  IAutoMovieHumanSegmentFrame,
  IAutoMovieHumanSkinInstance,
  IAutoMovieHumanSkinPoint,
  IAutoMovieMeshMorphTarget,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { describe, test } from "vitest";

import { AutoMovieHumanPreparedSkin as Skin } from "../../../skeleton/AutoMovieHumanPreparedSkin";
import { createHumanSkinTubeFace } from "../../test/skin-rig/createHumanSkinTubeFace";
import { createHumanSkinTubeFrames } from "../../test/skin-rig/createHumanSkinTubeFrames";
import { createHumanSkinTubeMesh } from "../../test/skin-rig/createHumanSkinTubeMesh";
import type { IHumanSkinHeader } from "./IHumanSkinHeader";
import type { IHumanSkinTensor } from "./IHumanSkinTensor";

describe("prepared skin archive", (): void => {
  const mesh: IAutoMovieConstructionRealization.IMesh = createHumanSkinTubeMesh();
  const frames: Map<string, IAutoMovieHumanSegmentFrame> = createHumanSkinTubeFrames();
  const face: ReturnType<typeof createHumanSkinTubeFace> = createHumanSkinTubeFace();
  const { tip, tipTop, molars, dorsum }: typeof face.mouth.tongue = face.mouth.tongue;
  const options: Skin.IPrepareOptions = {
    ...face,
    // A meridian of each globe, from the pupil to the posterior pole.
    eyePieces: [
      {
        name: "eye.globe",
        positions: [0.092, 1.58, 0.032, 0.08, 1.592, 0.032, 0.068, 1.58, 0.032],
        indices: [0, 1, 2],
      },
      {
        name: "eye.globe.mirror",
        positions: [0.092, 1.58, -0.032, 0.08, 1.592, -0.032, 0.068, 1.58, -0.032],
        indices: [0, 1, 2],
      },
    ],
    mouthPieces: [
      {
        name: "mouth.teeth.lower",
        positions: [0.09, 1.52, 0.01, 0.1, 1.52, 0, 0.09, 1.53, -0.01],
        indices: [0, 1, 2],
      },
      {
        name: "mouth.tongue",
        positions: [
          tip / 1000, tipTop / 1000, 0,
          molars / 1000, dorsum / 1000, -0.002,
          molars / 1000, dorsum / 1000, 0.002,
        ],
        indices: [0, 1, 2],
      },
    ],
  };
  const maximumBytes: number = 64 * 1024 ** 2;
  const identity: string = Skin.identity(mesh, frames, options);
  const prepared: IAutoMovieHumanPreparedSkin = Skin.prepare(mesh, frames, options);
  const bytes: Uint8Array = Skin.encode(prepared, identity, maximumBytes);

  /**
   * @evidence contracts/development/common.md#meaningful-documentation Exercises a loaded tube's shared meshes, attachments, expression and pose.
   * @evidence contracts/development/testing.md#behavioral-verification Loads an unaligned archive and uses both public instances after discarding the input bytes.
   * @evidence contracts/development/testing.md#independent-expectations A lossless archive preserves the original arrays and the same operation on them bit for bit.
   */
  test("restores the same skin and pose independently of the input storage", (): void => {
    const backing: Uint8Array = new Uint8Array(bytes.length + 1);
    backing.set(bytes, 1);
    const copy: IAutoMovieHumanPreparedSkin = Skin.decode(backing.subarray(1), identity, bytes.length);
    backing.fill(0);
    assert.deepEqual(copy.stages, []);
    // The comparison below must exercise both the rest contact fields and
    // the stored single-joint corrections on an articulated skin.
    assert.ok((prepared.bodyMesh.contact?.pairs.length ?? 0) > 0);
    assert.ok(prepared.bodyMesh.targets?.some(
      (target: IAutoMovieMeshMorphTarget): boolean => target.name.startsWith("contact."),
    ));
    assert.deepEqual(copy.model, prepared.model);
    assert.deepEqual(copy.coordinates, prepared.coordinates);
    assert.equal(copy.skeleton, copy.model.skeleton);
    assert.deepEqual(copy.jointAxes, prepared.jointAxes);
    assert.deepEqual(copy.restFrames, prepared.restFrames);
    assert.deepEqual(copy.restBones, prepared.restBones);
    assert.deepEqual(copy.jaw, prepared.jaw);
    assert.deepEqual(copy.tongueMotions, prepared.tongueMotions);
    assert.deepEqual(copy.discardedWeightStats, prepared.discardedWeightStats);
    const geometry: IAutoMovieGeometry = copy.model.parts[0]!.geometry;
    assert.ok(geometry.type === "mesh");
    assert.equal(geometry.mesh, copy.bodyMesh);
    const point: IAutoMovieHumanSkinPoint = prepared.locate(prepared.coordinate(1));
    assert.deepEqual(copy.locate(copy.coordinate(1)), point);
    const attachment: IAutoMovieHumanMaterialCoordinate = {
      ...prepared.coordinate(1),
      station: 0.37,
      phase: Math.PI / 11,
    };
    const offset: IAutoMovieHumanSkinPoint = prepared.locate(attachment);
    assert.deepEqual(copy.locate(attachment), offset);
    const a: IAutoMovieHumanSkinInstance = prepared.instantiate();
    const b: IAutoMovieHumanSkinInstance = copy.instantiate();
    for (const instance of [a, b])
      assert.ok(instance.patch({
        joints: [{ bone: "leftLowerArm", flexion: 80, abduction: 0, twist: 0 }],
        expressionWeights: { jawOpen: 0.5, tongueOut: 1 },
      }).success);
    assert.deepEqual(b.positions(), a.positions());
    assert.deepEqual(b.partPositions("eye.globe"), a.partPositions("eye.globe"));
    assert.deepEqual(b.partPositions("eye.globe.mirror"), a.partPositions("eye.globe.mirror"));
    assert.deepEqual(b.partPositions("mouth.teeth.lower"), a.partPositions("mouth.teeth.lower"));
    assert.deepEqual(b.partPositions("mouth.tongue"), a.partPositions("mouth.tongue"));
    assert.deepEqual(b.skinPoint(point), a.skinPoint(point));
    assert.deepEqual(b.skinPoint(offset), a.skinPoint(offset));
    assert.equal(b.stats.bindPreparations, 0);
    assert.equal(b.stats.anatomyGenerations, 0);
    a.dispose();
    b.dispose();
    assert.deepEqual(Skin.encode(copy, identity, bytes.length), bytes);
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation Separates size, version, input and integrity failures.
   * @evidence contracts/development/testing.md#behavioral-verification Corrupts the trailer and independently signs a different version with Node's SHA-256.
   * @evidence contracts/development/testing.md#independent-expectations A signed stale version must pass integrity and fail compatibility. One byte below the actual length is insufficient.
   */
  test("refuses excess size, another identity, broken integrity and another version", (): void => {
    assert.throws(() => Skin.encode(prepared, identity, 39), /budget/u);
    assert.throws(() => Skin.encode(prepared, identity, 40), /budget/u);
    assert.throws(() => Skin.encode(prepared, identity, bytes.length - 1), /budget/u);
    assert.throws(() => Skin.decode(bytes, identity, bytes.length - 1), /budget/u);
    assert.throws(() => Skin.decode(bytes, "sha256:" + "0".repeat(64), maximumBytes), /identity/u);
    const changed: Uint8Array = bytes.slice();
    changed[changed.length - 1] = changed[changed.length - 1]! ^ 1;
    assert.throws(() => Skin.decode(changed, identity, maximumBytes), /trailer/u);
    const marker: string = '"version":"';
    const at: number = Buffer.from(changed.buffer).indexOf(marker);
    assert.ok(at > 0);
    changed[at + marker.length] = 48;
    changed.set(createHash("sha256").update(changed.subarray(0, -32)).digest(), changed.length - 32);
    assert.throws(() => Skin.decode(changed, identity, maximumBytes), /version/u);
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation Reads the external safetensors header and payload without the skin decoder.
   * @evidence contracts/development/testing.md#behavioral-verification Checks the raw digest, field offsets and little-endian coordinates, then signs a broken reference and an invalid span separately.
   * @evidence contracts/development/testing.md#independent-expectations The format defines the starting offset, the length of a double and the SHA-256 trailer. A missing array or a length of zero cannot supply the chart.
   */
  test("writes consecutive typed fields and refuses signed bad references and spans", (): void => {
    const raw: Buffer = Buffer.from(bytes);
    const start: number = 8 + Number(raw.readBigUInt64LE(0));
    assert.equal(start % 8, 0);
    assert.deepEqual(raw.subarray(-32), createHash("sha256").update(raw.subarray(0, -32)).digest());
    const text: string = raw.toString("utf8", 8, start);
    const header: IHumanSkinHeader = JSON.parse(text);
    const name: `coordinates.${number}` = Object.keys(header).find(
      (key: string): key is `coordinates.${number}` => /^coordinates\.\d+$/u.test(key),
    )!;
    const chart: IHumanSkinTensor = header[name]!;
    assert.equal(chart.dtype, "F64");
    assert.deepEqual(chart.shape, [prepared.coordinates.length]);
    const begin: number = chart.data_offsets[0]!;
    assert.equal(chart.data_offsets[1], begin + 8 * prepared.coordinates.length);
    assert.equal(raw.readDoubleLE(start + begin + 8 * 5), prepared.coordinates[5]);
    const reference: number = raw.indexOf(name, 8);
    assert.ok(reference > 8 && reference < start);
    raw[reference] = "x".charCodeAt(0);
    createHash("sha256").update(raw.subarray(0, -32)).digest().copy(raw, raw.length - 32);
    assert.throws(() => Skin.decode(raw, identity, maximumBytes), /tensor reference/u);
    chart.shape[0] = 0;
    raw.fill(32, 8, start);
    raw.write(JSON.stringify(header), 8);
    createHash("sha256").update(raw.subarray(0, -32)).digest().copy(raw, raw.length - 32);
    assert.throws(() => Skin.decode(raw, identity, maximumBytes), /bounds/u);
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation Only the tongue has strain on the tube fixture.
   * @evidence contracts/development/testing.md#behavioral-verification Read the tongue radii directly from the binary payload without the decoder.
   * @evidence contracts/development/testing.md#independent-expectations The Helmholtz response at one rest thickness must retain half the amplitude for each palette joint.
   */
  test("stores the tongue screening radii in palette order", (): void => {
    const tongue: IAutoMovieHumanPreparedSkinMouthPart = prepared.mouthMeshes.find(
      (part: IAutoMovieHumanPreparedSkinMouthPart): boolean => part.name === "mouth.tongue",
    )!;
    const raw: Buffer = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length);
    const start: number = 8 + Number(raw.readBigUInt64LE(0));
    const header: IHumanSkinHeader = JSON.parse(raw.toString("utf8", 8, start));
    const names: `radii.${number}`[] = Object.keys(header).filter(
      (key: string): key is `radii.${number}` => /^radii\.\d+$/u.test(key),
    );
    assert.equal(names.length, 1);
    const tensor: IHumanSkinTensor = header[names[0]!]!;
    const count: number = tongue.mesh.skin!.joints.length;
    assert.equal(tensor.dtype, "F64");
    assert.deepEqual(tensor.shape, [count]);
    const begin: number = tensor.data_offsets[0]!;
    assert.equal(tensor.data_offsets[1], begin + 8 * count);
    const wavelength: number = (dorsum - face.mouth.tongue.floor) / 1000;
    const frequency: number = (2 * Math.PI) / wavelength;
    for (let i: number = 0; i < count; ++i) {
      const radius: number = raw.readDoubleLE(start + begin + 8 * i);
      assert.ok(radius > 0);
      const response: number = 1 / (1 + (frequency * radius) ** 2);
      assert.ok(Math.abs(response - 0.5) <= Number.EPSILON, String(response));
    }
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation Exercises input sensitivity and enumeration-order independence.
   * @evidence contracts/development/testing.md#behavioral-verification Mutates one mesh field, frame component or option at a time.
   * @evidence contracts/development/testing.md#independent-expectations Map order cannot move a named joint. Each edited value can change preparation independently.
   */
  test("keys the realized mesh, named frames and options by content", (): void => {
    assert.equal(Skin.identity(mesh, new Map([...frames].reverse()), {
      mouthPieces: options.mouthPieces,
      faceLandmarks: options.faceLandmarks,
      eyePieces: options.eyePieces,
      mouth: options.mouth,
      onStage: (): void => assert.fail("Hashing must not prepare the skin"),
      onContactProgress: (): void => assert.fail("Hashing must not bake contact"),
    }), identity);
    for (const key of ["positions", "coordinates", "indices"] as const) {
      const values: number[] = mesh[key].slice();
      values[0] = values[0]! + 1;
      assert.notEqual(Skin.identity({ ...mesh, [key]: values }, frames, options), identity);
    }
    const owners: string[] = mesh.owners.slice();
    owners[0] += ".mirror";
    assert.notEqual(Skin.identity({ ...mesh, owners }, frames, options), identity);
    const moved: Map<string, IAutoMovieHumanSegmentFrame> = createHumanSkinTubeFrames();
    moved.get("eye")!.origin[0] += 1;
    assert.notEqual(Skin.identity(mesh, moved, options), identity);
    for (const change of [
      { method: "linear" as const },
      { revision: "changed" },
      { skeletonId: "another" },
      { correctives: false },
      { contact: false },
      { bodyRig: true },
      { mouth: { ...options.mouth, width: options.mouth.width + 1 } },
      {
        mouth: {
          ...options.mouth,
          tongue: { ...options.mouth.tongue, floor: options.mouth.tongue.floor - 1 },
        },
      },
      { faceLandmarks: createHumanSkinTubeFace(2).faceLandmarks },
      { mouthPieces: [] },
      { eyePieces: [] },
      {
        mouthPieces: [
          { ...options.mouthPieces![0]!, indices: [1, 2, 0] },
          options.mouthPieces![1]!,
        ],
      },
    ]) assert.notEqual(Skin.identity(mesh, frames, { ...options, ...change }), identity);
  });

  /**
   * @evidence contracts/development/common.md#meaningful-documentation Pins the synthetic preparation under its storage version.
   * @evidence contracts/development/testing.md#behavioral-verification Hashes the complete archive including the integrity trailer.
   * @evidence contracts/development/testing.md#independent-expectations The reference digest fixes a prior byte stream independently of the decoder.
   */
  test("changes the archive version with prepared output", (): void => {
    assert.deepEqual(
      [Skin.version, createHash("sha256").update(bytes).digest("hex")],
      [30, "661bb217091310713d7faf686bf37df3f8daf98e8be1a1e8d9242a42892aaa37"],
    );
  });
});
