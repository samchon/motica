import { AutoMovieEngineFilmTolerance } from "@automovie/engine";
import { AutoMovieRenderFrameGrid } from "@automovie/render";
import { strict as assert } from "node:assert";

import { playgroundRefusal } from "../playground/package/playgroundRefusal";
import type { checkSceneTakes } from "./checkSceneTakes";

/** The five textile actions supply moving native material to the drawn take. */
export const checkTextileScenes: checkSceneTakes.IReader = {
  scene: "cloth-and-rope",
  takes: [0, 2],
  read({ performance, baked }): void {
    const textiles = baked.textiles ?? [];
    assert.equal(textiles.length, 5);
    for (const [subject, actor, action, cue, part] of [
      ["towel", "folder", "foldTowel", "folded", "panel"],
      ["flag", "waver", "waveFlag", "reversed", "panel"],
      ["sheet", "shaker", "shakeSheet", "snapped", "panel"],
      ["rope", "cord", "pullRope", "pulled", "line"],
      ["lace", "cord", "tieShoelace", "cinched", "line"],
    ] as const) {
      const track = textiles.find((textile) => textile.subject === subject);
      assert(track && track.part === part);
      assert.equal(track.frames.length, baked.track.frames);
      if (part === "panel")
        assert(track.topology.indices !== null && track.topology.indices.length > 0,
          `${subject} has nonempty indexed panel topology`);
      else
        assert(track.cordRadius !== undefined && track.cordRadius > 0);
      const segment = performance.segments(actor).find(({ name }) => name === action);
      const event = segment?.motion.events.find(({ name }) => name === cue);
      assert(segment && event);
      const frame = AutoMovieRenderFrameGrid.nearest(
        segment.offset + event.time, baked.duration, baked.track.fps, baked.track.frames - 1,
      );
      const sample = AutoMovieRenderFrameGrid.time(frame, baked.duration, baked.track.fps);
      const positions = track.frames[frame]!.mesh.positions;
      const reader = performance.soft(subject);
      if (!reader.success) assert.fail(playgroundRefusal(reader.errors, reader.warnings).message);
      const native = reader.value(sample);
      assert.equal(positions.length, native.length);
      assert(positions.every((value, index) => value === native[index]));
      const start = track.frames[0]!.mesh.positions;
      assert(positions.some((value, index) =>
        Math.abs(value - start[index]!) > AutoMovieEngineFilmTolerance.SITE),
      `${subject} has displayed material displacement at ${cue}`);
    }
    assert.equal(textiles.find(({ subject }) => subject === "flag")?.staff, "staff");
  },
};
