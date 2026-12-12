import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionHumanVerdicts,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
} from "@automovie/interface";
import {
  type AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanVerdicts,
} from "@automovie/motions";
import { strict as assert } from "node:assert";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { gunzipSync, gzipSync } from "node:zlib";

import { BakedTake, SCENES, SCENE_FPS, SceneTake } from "@automovie/gallery";
import type { IScene, ITake } from "@automovie/gallery";
import { checkEntityTakeSurfaces } from "@automovie/gallery/checks";
import {
  PlaygroundBodies,
  SceneStatus,
  TakeCompute,
} from "@automovie/gallery/compute";
import { FigurePoster } from "../src/baked/FigurePoster";
import type { IBakeJob } from "../src/baked/IBakeJob";
import { PropShapes } from "../src/baked/PropShapes";
import { MotionUsage } from "../src/motions/MotionUsage";

/** Existing consumers of the changed travel, striking and swimming laws. */
const IDS: readonly string[] = [
  "walk-and-talk",
  "change-of-mind",
  "ball-yard",
  "volleyball",
  "low-table-scramble",
  "relay",
  "five-a-side",
  "vault-hall",
  "kickboxing-round",
  "boxing-counters",
  "pool",
  "swim-strokes",
  "swim",
  "treadWater",
  "frontCrawl",
  "breaststroke",
  "backstroke",
  "floating",
];

/** Resolve the same first scene take or standalone trial the bake uses. */
function job(id: string): IBakeJob {
  const scene: IScene | undefined = SCENES.find((item) => item.id === id);
  if (scene !== undefined) {
    assert(scene.composition && scene.takes[0], `${id} has no first take`);
    return {
      kind: "scene",
      id,
      composition: SceneTake.apply(scene.composition, scene.takes[0]),
      view: scene.camera.view,
      from: 0,
    };
  }
  const trial: MotionUsage.ITrial | null = MotionUsage.trial(id);
  assert(trial?.alone, `${id} has no standalone take`);
  return {
    kind: "motion",
    id,
    composition: trial.composition,
    view: "three-quarter",
    from: MotionUsage.OPENING,
  };
}

interface IReader {
  subject: string;
  bones: (t: number) => IAutoMovieResolvedBones;
}

/**
 * Read one real join with its neighbors and a separate off-grid time, then
 * repeat those samples out of order. This exercises seeking in the same SDK
 * performance that produced the baked track. The motion law tests check the
 * physical limits of specific supports, strikes and joins.
 */
function seek(
  built: IAutoMovieMotionHumanPerformance.IView,
  readers: readonly IReader[],
): number {
  const boundary: number | undefined = built.performers
    .flatMap(({ subject }): readonly IAutoMovieMotionHumanSegment[] =>
      built.segments(subject),
    )
    .slice(1)
    .find(
      ({ entryTime }): boolean => entryTime > 0 && entryTime < built.end,
    )?.entryTime;
  const between: number = built.end * 0.617;
  const times: number[] =
    boundary === undefined
      ? [between, built.end]
      : [
          Math.max(0, boundary - 0.0001),
          boundary,
          Math.min(built.end, boundary + 0.0001),
          between,
        ].sort((a: number, b: number): number => a - b);
  function read(at: number): IAutoMovieResolvedBone[] {
    return readers.map(({ subject, bones }): IAutoMovieResolvedBone => {
      const hips: IAutoMovieResolvedBone | undefined = bones(at)[AutoMovieEngineBoneIndex.hips];
      assert(hips, `${subject} has no displayed hips at ${at} s`);
      return hips;
    });
  }
  const start: number = performance.now();
  const ordered: ReturnType<typeof read>[] = times.map(read);
  for (let index: number = times.length - 1; index >= 0; --index)
    assert.deepEqual(
      read(times[index]!),
      ordered[index],
      `seek at ${times[index]} s`,
    );
  return performance.now() - start;
}

/**
 * The fastest a hip travels in any shipped action, metres a second: a sprint's
 * top speed, about 12.4 m/s (Bolt 2009), rounded up. A join that moves the hips
 * faster across a tenth of a millisecond is a jump in the take, not motion.
 */
const JOIN_SPEED: number = 13;

/** Half the span a join is read across, seconds. */
const JOIN_HALF: number = 0.0001;

/**
 * Read every performer's hips across each of its joins, the legal cuts and
 * blends between actions: a join keeps the body where it was. Returns the joins
 * read.
 */
function joins(
  built: IAutoMovieMotionHumanPerformance.IView,
  readers: readonly IReader[],
): number {
  let read: number = 0;
  for (const { subject, bones } of readers) {
    function hips(at: number): IAutoMovieResolvedBone {
      const bone: IAutoMovieResolvedBone | undefined = bones(at)[AutoMovieEngineBoneIndex.hips];
      assert(bone, `${subject} has no displayed hips at ${at} s`);
      return bone;
    }
    for (const { entryTime, name } of built.segments(subject).slice(1)) {
      if (!(entryTime > JOIN_HALF && entryTime < built.end - JOIN_HALF))
        continue;
      const a: IAutoMovieResolvedBone = hips(entryTime - JOIN_HALF);
      const b: IAutoMovieResolvedBone = hips(entryTime + JOIN_HALF);
      const moved: number = Math.hypot(
        b.worldPosition.x - a.worldPosition.x,
        b.worldPosition.y - a.worldPosition.y,
        b.worldPosition.z - a.worldPosition.z,
      );
      assert(
        moved <= JOIN_SPEED * 2 * JOIN_HALF + 1e-6,
        `${subject}'s hips jump ${(moved * 1000).toFixed(2)} mm into ${name} at ${entryTime} s`,
      );
      ++read;
    }
  }
  return read;
}

/**
 * The latency of reading every performer's displayed bones at seconds no frame
 * of the take sampled, in shuffled order: the 95th percentile and the slowest,
 * milliseconds.
 */
function latency(
  built: IAutoMovieMotionHumanPerformance.IView,
  readers: readonly IReader[],
  fps: number,
): { p95: number; max: number } {
  const count: number = 24;
  const times: number[] = Array.from(
    { length: count },
    (_: unknown, k: number): number =>
      Math.min(
        built.end,
        ((((k * 7) % count) + 0.5) / count) * built.end + 0.37 / fps,
      ),
  );
  const spent: number[] = times.map((at: number): number => {
    const start: number = performance.now();
    for (const { bones } of readers) bones(at);
    return performance.now() - start;
  });
  spent.sort((a: number, b: number): number => a - b);
  return {
    p95: spent[Math.min(count - 1, Math.ceil(0.95 * count) - 1)]!,
    max: spent[count - 1]!,
  };
}

/** Run one uncached take through the website's sample and bake contracts. */
function qualify(id: string): void {
  const item: IBakeJob = job(id);
  const missing: string[] = SceneStatus.lacks(item.composition);
  if (missing.length !== 0) {
    process.exitCode = 1;
    console.error(JSON.stringify({ id, missing }));
    return;
  }
  let preparationMs: number = 0;
  let samplingMs: number = 0;
  let packingMs: number = 0;
  let built: AutoMovieMotionHumanPerformance | undefined;
  // Each body is prepared once per process: the first take that names it
  // pays its cold setup, and later takes find it prepared.
  const setupStart: number = performance.now();
  for (const performer of item.composition.performers)
    PlaygroundBodies.get(performer.body);
  const setupMs: number = performance.now() - setupStart;
  const made: ReturnType<typeof TakeCompute.take> = TakeCompute.take(
    item.composition,
    SCENE_FPS,
    (result, prepared, sampled, packed): void => {
      built = result;
      preparationMs = prepared;
      samplingMs = sampled;
      packingMs = packed;
    },
  );
  assert("track" in made, "message" in made ? made.message : undefined);
  const start: number = performance.now();
  const encoded: Uint8Array = BakedTake.encode(made);
  const compressed: Buffer = gzipSync(encoded, { level: 9 });
  const poster: string = FigurePoster.draw(made, {
    view: item.view,
    from: item.from,
    ghosts: item.kind === "scene" ? 3 : 5,
    window: item.kind === "scene" ? 1.6 : undefined,
    props: PropShapes.of(item.composition.objects ?? [], made),
  });
  const bakeMs: number = performance.now() - start;
  const decoded: ITake = BakedTake.decode(gunzipSync(compressed));
  assert(poster.startsWith("<svg"), "the take has no SVG poster");
  assert.equal(decoded.duration, made.duration);
  assert.equal(decoded.track.frames, made.track.frames);
  assert.deepEqual(decoded.track.values, made.track.values);
  const endToEndMs: number = preparationMs + samplingMs + packingMs;
  const timing = {
    id,
    frames: made.track.frames,
    setupMs: Math.round(setupMs),
    preparationMs: Math.round(preparationMs),
    samplingMs: Math.round(samplingMs),
    packingMs: Math.round(packingMs),
    bakeMs: Math.round(bakeMs),
    endToEndMs: Math.round(endToEndMs),
    take: createHash("sha256").update(encoded).digest("hex"),
  };
  if (built === undefined) {
    assert(item.composition.entityMotion !== undefined);
    checkEntityTakeSurfaces(item.composition.entityMotion, made, decoded);
    console.log(JSON.stringify({
      ...timing,
      encodedBytes: encoded.byteLength,
      compressedBytes: compressed.byteLength,
    }));
    return;
  }
  const film: AutoMovieMotionHumanPerformance = built;
  const readers: IReader[] = film.performers.map(({ subject }) => ({
    subject,
    bones: film.bones(subject),
  }));
  const seekMs: number = seek(film, readers);
  const joined: number = joins(film, readers);
  const frame: { p95: number; max: number } = latency(film, readers, SCENE_FPS);
  // The physical witnesses of support, contact and continuity the motion
  // package reads of any performance.
  const verdicts: IAutoMovieMotionHumanVerdicts.IReport =
    AutoMovieMotionHumanVerdicts.read(built, SCENE_FPS);
  console.log(
    JSON.stringify({
      ...timing,
      seekMs: Math.round(seekMs),
      // The historical end-to-end target of an eligible workload (#4327).
      targetGapMs: Math.round(endToEndMs - TARGET_MS),
      frameP95Ms: Number(frame.p95.toFixed(2)),
      frameMaxMs: Number(frame.max.toFixed(2)),
      joins: joined,
      verdicts: {
        clean: verdicts.clean,
        ...(verdicts.errors === undefined ? {} : { errors: verdicts.errors }),
        findings: verdicts.findings.map(
          ({
            check,
            subject,
            act,
            value,
          }: IAutoMovieMotionHumanVerdicts.IFinding) => ({
            check,
            subject,
            act,
            value,
          }),
        ),
      },
    }),
  );
  // A gallery take that plays must also hold its physical witnesses.
  assert(
    verdicts.clean,
    `${id} fails its motion verdicts: ${verdicts.findings
      .map(
        ({ check, subject }: IAutoMovieMotionHumanVerdicts.IFinding): string =>
          `${check} (${subject})`,
      )
      .join(", ")}`,
  );
}

/** The historical end-to-end target of an eligible workload, milliseconds. */
const TARGET_MS: number = 100;

console.log(
  JSON.stringify({
    revision: execFileSync("git", ["rev-parse", "HEAD"], {
      encoding: "utf8",
    }).trim(),
    trackedChanges:
      execFileSync("git", ["status", "--porcelain", "--untracked-files=no"], {
        encoding: "utf8",
      }).trim() !== "",
    node: process.version,
    fps: SCENE_FPS,
  }),
);
const args: string[] = process.argv
  .slice(2)
  .filter((arg: string): boolean => arg !== "--");
const selected: string[] = args;
for (const id of selected.length === 0 ? IDS : selected) {
  try {
    qualify(id);
  } catch (error: unknown) {
    process.exitCode = 1;
    console.error(JSON.stringify({ id, error: String(error) }));
  }
}
