import { AutoMovieEngineSound } from "@automovie/engine";
import type {
  AutoMovieInspectionShade,
  IAutoMovieControlRecord,
  IAutoMovieDeliveredCutEntry,
  IAutoMovieDialogueLipSync,
  IAutoMovieDrawCall,
  IAutoMovieDrawnPass,
  IAutoMovieDrawnVideoResult,
  IAutoMovieInspectionDiagnostics,
  IAutoMoviePlaybackTimeline,
  IAutoMovieVideoEncodingError,
} from "@automovie/interface";
import {
  AutoMovieRenderDelivery,
  AutoMovieRenderMp4SrgbColour,
  AutoMovieRenderVideo,
} from "@automovie/render";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { describe, test } from "vitest";

import { createRenderDeliveryHost } from "../test/cli/createRenderDeliveryHost";
import { writeDeliveryMp4Header } from "../test/cli/writeDeliveryMp4Header";
import type { AutoMovieCliRender } from "../../render/AutoMovieCliRender";
import { renderVideoImplementation } from "./renderVideoImplementation";

type Host = ReturnType<typeof createRenderDeliveryHost>;

describe("render progress", () => {
  test("reports the requested and acknowledged frames of a draw that stops, keeping the published film", async () => {
    await withHost(async (host: Host): Promise<void> => {
      await host.render();
      const published: Buffer = await fs.readFile(host.video);
      host.state.sceneError = true;
      const passes: [string, number | undefined, number | undefined][] = [];
      const result: Awaited<ReturnType<typeof renderVideoImplementation>> =
        await renderVideoImplementation(
          {
            ...host.input,
            observe(activity) {
              if (activity.stage === "draw-pass") passes.push([activity.type, activity.frame, activity.seconds]);
            },
            host: {
              ...host.input.host,
              async session(props) {
                const session = await host.input.host.session(props);
                return {
                  ...session,
                  // Each frame draws one pass, which names only its film second.
                  async frame(seconds, ...rest) {
                    props.observe?.({ type: "requested", stage: "draw-pass", seconds, pass: "beauty" });
                    if (seconds === 0.5) throw new Error("Fixture draw stopped");
                    const pictures = await session.frame(seconds, ...rest);
                    props.observe?.({ type: "acknowledged", stage: "draw-pass", seconds, pass: "beauty", elapsedMilliseconds: 0 });
                    return pictures;
                  },
                };
              },
            },
          },
          host.run,
        );
      assert.equal(result.success, false);
      assert.equal(result.value?.report, host.report);
      assert.equal(result.errors[0]?.kind, "draw");
      assert.match(result.errors[0]?.reason ?? "", /Fixture draw stopped/u);
      const draw = await host.readReport();
      // Frames 0 and 1 are asked for together and frame 2 while frame 0 is
      // written. Frame 2 stops unacknowledged, frame 1 was the last one written
      // and each pass carries the frame it draws, not the latest one asked for.
      assert.deepEqual(draw.frames.map((frame: { index: number }) => frame.index), [0, 1]);
      assert.equal(draw.progress.frameCount, 4);
      assert.deepEqual([draw.progress.requested.stage, draw.progress.requested.frame], ["draw-frame", 2]);
      assert.deepEqual([draw.progress.acknowledged.stage, draw.progress.acknowledged.frame], ["write-frame", 1]);
      assert.deepEqual(
        [...passes].sort((a, b) => a[2]! - b[2]! || Number(a[0] > b[0]) - Number(a[0] < b[0])),
        [
          ["acknowledged", 0, 0],
          ["requested", 0, 0],
          ["acknowledged", 1, 0.25],
          ["requested", 1, 0.25],
          ["requested", 2, 0.5],
        ],
      );
      assert.deepEqual(
        [
          draw.diagnostics.observedOutputFrames,
          draw.diagnostics.expectedOutputFrames,
          draw.diagnostics.unresolvedRequiredCoverage,
        ],
        [2, 4, true],
      );
      assert.deepEqual(await fs.readFile(host.video), published);
    });
  });

  test("names the mount request with no acknowledgement or frame count when the session cannot mount", async () => {
    await withHost(async (host: Host): Promise<void> => {
      await host.render();
      const published: Buffer = await fs.readFile(host.video);
      const result: Awaited<ReturnType<typeof renderVideoImplementation>> =
        await renderVideoImplementation(
          {
            ...host.input,
            host: {
              ...host.input.host,
              async session() {
                throw new Error("Fixture mount stopped");
              },
            },
          },
          host.run,
        );
      assert.equal(result.success, false);
      assert.equal(result.value?.report, host.report);
      assert.equal(result.errors[0]?.path, "delivery.mount");
      assert.match(result.errors[0]?.reason ?? "", /Fixture mount stopped/u);
      const mount = await host.readReport();
      assert.deepEqual([mount.status, mount.failure.phase, mount.progress.requested.stage], ["failed", "mount", "mount"]);
      assert.equal(mount.progress.acknowledged, null);
      assert.equal(mount.progress.frameCount, null);
      assert.deepEqual(mount.frames, []);
      assert.deepEqual(await fs.readFile(host.video), published);
    });
  });

  test("names the encode request after every frame is written when the encoder refuses", async () => {
    await withHost(async (host: Host): Promise<void> => {
      await host.render();
      const published: Buffer = await fs.readFile(host.video);
      host.state.refuseEncode = true;
      const result: Awaited<ReturnType<typeof renderVideoImplementation>> = await host.render();
      assert.equal(result.success, false);
      assert.equal(result.value?.report, host.report);
      assert.equal(result.errors[0]?.kind, "encode");
      assert.match(result.errors[0]?.reason ?? "", /Fixture encoder refused input/u);
      const encode = await host.readReport();
      assert.deepEqual([encode.status, encode.failure.phase, encode.progress.requested.stage], ["failed", "encode", "encode"]);
      assert.deepEqual([encode.progress.acknowledged.stage, encode.progress.acknowledged.frame], ["write-frame", 3]);
      assert.deepEqual(encode.frames.map((frame: { index: number }) => frame.index), [0, 1, 2, 3]);
      assert.deepEqual(await fs.readFile(host.video), published);
    });
  });

  test("keeps the publish result or the original refusal when session cleanup fails", async (): Promise<void> => {
    await withHost(async (host: Host): Promise<void> => {
      const cleanup: Error = new Error("Fixture close stopped");
      const input: AutoMovieCliRender.IRenderVideoInput = {
        ...host.input,
        host: {
          ...host.input.host,
          async session(
            props: Parameters<AutoMovieCliRender.IRenderVideoInputHost["session"]>[0],
          ): Promise<AutoMovieCliRender.IRenderVideoSession> {
            const session: AutoMovieCliRender.IRenderVideoSession = await host.input.host.session(props);
            return {
              ...session,
              async close(): Promise<void> {
                throw cleanup;
              },
            };
          },
        },
      };
      const published: Awaited<ReturnType<typeof renderVideoImplementation>> =
        await renderVideoImplementation(input, host.run);
      assert.equal(published.success, true);
      assert.equal(published.value.video, host.video);
      assert.equal(published.warnings?.[0]?.kind, "cleanup");
      assert.equal(published.warnings?.[0]?.severity, "warning");
      assert.equal(published.warnings?.[0]?.value, cleanup);

      host.state.refuseEncode = true;
      const failed: Awaited<ReturnType<typeof renderVideoImplementation>> =
        await renderVideoImplementation(input, host.run);
      assert.equal(failed.success, false);
      assert.equal(failed.value?.report, host.report);
      assert.match(failed.errors[0]?.reason ?? "", /Fixture encoder refused input/u);
      assert.equal(failed.errors[1]?.kind, "cleanup");
      assert.equal(failed.errors[1]?.value, cleanup);
    });
  });
});

describe("published cut", () => {
  /** At 4 fps a 0.6 s cut falls between frames 2 and 3, so the entries live on [0, 3) and [3, 4). */
  const cut: IAutoMoviePlaybackTimeline = {
    runtime: 1,
    entries: [
      { entry: 0, shot: "shot:a", start: 0, played: 0.6, offset: 0 },
      { entry: 1, shot: "shot:a", start: 0.6, played: 0.4, offset: 2 },
    ],
  };

  test("keeps the cut with its live frames beside the digest of the published film", async () => {
    await withHost(async (host: Host): Promise<void> => {
      host.state.cut = cut;
      await host.render();
      const published = await host.readReport();
      assert.equal(published.status, "published");
      assert.equal(published.source.sha256, host.sha256(await fs.readFile(host.video)));
      assert.deepEqual(published.cut, [
        { entry: 0, shot: "shot:a", start: 0, played: 0.6, offset: 0, liveFrames: [0, 3] },
        { entry: 1, shot: "shot:a", start: 0.6, played: 0.4, offset: 2, liveFrames: [3, 4] },
      ] satisfies IAutoMovieDeliveredCutEntry[]);
    });
  });

  test("writes no cut field for a subject without a cut", async () => {
    await withHost(async (host: Host): Promise<void> => {
      await host.render();
      assert.equal("cut" in (await host.readReport()), false);
    });
  });

  test("installs a blocked report with its own digest beside the kept earlier film", async () => {
    await withHost(async (host: Host): Promise<void> => {
      host.state.cut = cut;
      await host.render();
      const kept: Buffer = await fs.readFile(host.video);
      // A limited-range colour box is refused.
      host.state.encoded = host.silent(false);
      await host.rejected();
      const blocked = await host.readReport();
      assert.equal(blocked.status, "blocked");
      assert.deepEqual(await fs.readFile(host.video), kept);
      assert.equal(blocked.source.sha256, host.sha256(host.silent(false)));
      assert.notEqual(blocked.source.sha256, host.sha256(kept));
    });
  });
});

describe("render checkpoint resume", () => {
  test("redraws only the missing suffix after an interruption, then reencodes a complete checkpoint without the draw host", async () => {
    await withHost(async (host: Host): Promise<void> => {
      // Four native 4 fps samples: 0, 0.25, 0.5 and 0.75 s; the draw stops at 0.5 s.
      const attempted: number[] = [];
      const steer = { interrupted: true, unavailable: false, opened: 0 };
      const input: Host["input"] = {
        ...host.input,
        checkpoint: { directory: "retained", identity: "1".repeat(64), rendererIdentity: "fixture-backend" },
        host: {
          ...host.input.host,
          async session(props) {
            ++steer.opened;
            if (steer.unavailable) throw new Error("Fixture draw host unavailable");
            const session = await host.input.host.session(props);
            return {
              ...session,
              async frame(seconds, ...rest) {
                attempted.push(seconds);
                if (steer.interrupted && seconds === 0.5) throw new Error("Fixture stopped");
                return session.frame(seconds, ...rest);
              },
            };
          },
        },
      };
      const interrupted: Awaited<ReturnType<typeof renderVideoImplementation>> = await renderVideoImplementation(input, host.run);
      assert.equal(interrupted.success, false);
      assert.equal(interrupted.value?.report, host.report);
      assert.match(interrupted.errors[0]?.reason ?? "", /Fixture stopped/u);
      const failed = await host.readReport();
      assert.deepEqual(attempted, [0, 0.25, 0.5]);
      assert.equal(failed.failure.phase, "draw");
      assert.deepEqual(failed.checkpoint.retainedFrames, [0, 1]);
      const { elapsedMilliseconds, ...lastWrite } = failed.progress.acknowledged;
      assert.ok(elapsedMilliseconds >= 0);
      assert.deepEqual(lastWrite, { type: "acknowledged", stage: "write-frame", frame: 1, seconds: 0.25, frameCount: 4 });
      assert.deepEqual(failed.progress.requested, { type: "requested", stage: "draw-frame", frame: 2, seconds: 0.5, frameCount: 4 });

      steer.interrupted = false;
      attempted.length = 0;
      await renderVideoImplementation(input, host.run);
      const resumed = await host.readReport();
      assert.deepEqual([attempted, steer.opened, resumed.status], [[0.5, 0.75], 2, "published"]);
      assert.deepEqual([resumed.checkpoint.retainedFrames, resumed.checkpoint.reusedFrames], [[0, 1, 2, 3], [0, 1]]);
      assert.deepEqual(resumed.frames.slice(0, 2), failed.frames);
      const previous: Buffer = await fs.readFile(host.video);

      steer.unavailable = true;
      attempted.length = 0;
      await renderVideoImplementation(input, host.run);
      const reused = await host.readReport();
      assert.deepEqual([attempted, steer.opened], [[], 2]);
      assert.deepEqual(reused.checkpoint.reusedFrames, [0, 1, 2, 3]);
      assert.deepEqual(reused.frames, resumed.frames);
      assert.equal(reused.source.sha256, resumed.source.sha256);
      assert.deepEqual(await fs.readFile(host.video), previous);
    });
  });
});

describe("lip-sync release gate", () => {
  /** A failed line at one 250 ms frame of lag, outside the -45 to +125 ms window. */
  const late: IAutoMovieDialogueLipSync = {
    line: "late", actor: "ann", status: "measured", lagFrames: 1, lagMilliseconds: 250, correlation: 0.9, verdict: "fail",
  };

  test("blocks a film whose measured line fails, naming the line and its lag", async () => {
    await withHost(async (host: Host): Promise<void> => {
      const message: string = await rejectedWith(host, [late]);
      assert.match(message, /lip-sync late: the sound is 250\.0 ms after the mouth, outside -45 to \+125 ms/u);
      assert.equal((await host.readReport()).status, "blocked");
    });
  });

  test("publishes inconclusive and unmeasured lines and lists both in the report", async () => {
    await withHost(async (host: Host): Promise<void> => {
      await renderVideoImplementation(
        withLipSync(host, [
          { line: "unsure", actor: "ann", status: "measured", lagFrames: 0, lagMilliseconds: 0, correlation: 0.1, verdict: "inconclusive" },
          { line: "hum", actor: "ann", status: "unmeasured", reason: "envelope-jaw" },
        ]),
        host.run,
      );
      const listed = await host.readReport();
      assert.equal(listed.status, "published");
      assert.deepEqual(
        listed.sound.lipSync.map((entry: IAutoMovieDialogueLipSync): string =>
          entry.status === "measured" ? entry.verdict : entry.reason,
        ),
        ["inconclusive", "envelope-jaw"],
      );
    });
  });

  async function rejectedWith(host: Host, lipSync: IAutoMovieDialogueLipSync[]): Promise<string> {
    const result: Awaited<ReturnType<typeof renderVideoImplementation>> = await renderVideoImplementation(withLipSync(host, lipSync), host.run);
    assert.equal(result.success, false, "the late line published");
    assert.equal(result.value?.report, host.report);
    return result.errors.map(({ reason }) => reason).join("\n");
  }

  /** The host's own drawing, handing the encoder the mixed sound record a sound list would produce. */
  function withLipSync(host: Host, lipSync: IAutoMovieDialogueLipSync[]): Host["input"] {
    return {
      ...host.input,
      host: {
        ...host.input.host,
        render: {
          ...host.input.host.render,
          AutoMovieRenderVideo: {
            ...host.input.host.render.AutoMovieRenderVideo,
            renderDrawnVideo: (props) =>
              AutoMovieRenderVideo.renderDrawnVideo({
                ...props,
                encode: (args, drawn) => props.encode(args, { ...drawn, sound: soundRecord(lipSync) }),
              }),
          },
        },
      },
    };
  }
});

describe("render delivery", () => {
  /** The published folder's entries, in name order. */
  async function published(host: Host): Promise<string[]> {
    return (await fs.readdir(path.dirname(host.report))).sort((a: string, b: string): number => a.localeCompare(b));
  }

  test("publishes a generic video-only render through the minimal host over an interrupted empty reservation", async () => {
    await withHost(async (host: Host): Promise<void> => {
      await fs.mkdir(host.reservation, { recursive: true });
      const { render, session } = host.input.host;
      const minimal: AutoMovieCliRender.IRenderVideoInputHost = {
        session,
        render: {
          AutoMovieRenderMp4SrgbColour: render.AutoMovieRenderMp4SrgbColour,
          AutoMovieRenderVideo: { renderDrawnVideo: render.AutoMovieRenderVideo.renderDrawnVideo },
          AutoMovieRenderDelivery: {
            assertAacProfile: render.AutoMovieRenderDelivery.assertAacProfile,
            assertVideoProfile: render.AutoMovieRenderDelivery.assertVideoProfile,
            auditContent: render.AutoMovieRenderDelivery.auditContent,
            isBlockingInspectionFinding: render.AutoMovieRenderDelivery.isBlockingInspectionFinding,
            isUnresolvedRequiredCoverage: render.AutoMovieRenderDelivery.isUnresolvedRequiredCoverage,
            resolveVideoProfile: render.AutoMovieRenderDelivery.resolveVideoProfile,
          },
        },
      };
      await renderVideoImplementation({ ...host.input, host: minimal }, host.run);
      const report = await host.readReport();
      // Without declared intent, black the drawn frames also show needs no approval.
      assert.deepEqual(
        [report.status, report.video, report.source.sha256, report.delivery.streams.audio.type, report.delivery.findings[0].outcome, report.profile],
        ["published", "film.mp4", host.sha256(host.silent()), "missing", "drawn", []],
      );
      assert.deepEqual(await published(host), ["film.mp4", "render-report.json"]);
    });
  });

  test("blocks a limited-range file with the field it fails and keeps the conforming film", async () => {
    await withHost(async (host: Host): Promise<void> => {
      await host.render();
      host.state.encoded = host.silent(false);
      const warning: IAutoMovieVideoEncodingError = {
        domain: "video-encoding", kind: "audio", severity: "warning",
        path: "sound.cues[0].gain", value: 0, expected: "An audible cue.",
        reason: "The selected cue is silent.", fix: "Raise the cue gain.",
        location: { filmTime: 0.25 },
      };
      const input: AutoMovieCliRender.IRenderVideoInput = {
        ...host.input,
        host: {
          ...host.input.host,
          render: {
            ...host.input.host.render,
            AutoMovieRenderVideo: {
              async renderDrawnVideo(props) {
                const drawn = await host.input.host.render.AutoMovieRenderVideo.renderDrawnVideo(props);
                return { ...drawn, warnings: [warning] };
              },
            },
          },
        },
      };
      const blocked = await renderVideoImplementation(input, host.run);
      assert(!blocked.success);
      assert.match(blocked.errors.map(({ reason }) => reason).join("\n"), /unsupported-video-profile\.color/u);
      assert.deepEqual(blocked.warnings, [warning]);
      const refused = await host.readReport();
      assert.deepEqual(
        [refused.status, refused.source.sha256, refused.profile],
        ["blocked", host.sha256(host.silent(false)), [{ media: "video", field: "color.resolved.kind", expected: "srgb", observed: "absent" }]],
      );
      assert.deepEqual(await fs.readFile(host.video), host.silent());
    });
  });

  test("keeps scene and decoded blockers at one frame with the refused cut, which the next publish removes", async () => {
    await withHost(async (host: Host): Promise<void> => {
      await host.render();
      const refusedCut: string = path.join(path.dirname(host.video), "film.blocked.mp4");
      host.state.intent = {};
      host.state.sceneError = true;
      host.state.encoded = host.silent(true, [1, 1]);
      const failure: string = await host.rejected();
      assert.match(failure, /SCENE_FIXTURE at frame 1 \(0\.25 s\)/u);
      assert.match(failure, /black at frame 1 \(0\.25 s\)/u);
      const blocked = await host.readReport();
      assert.deepEqual(
        [
          blocked.status,
          blocked.video,
          blocked.source.sha256,
          blocked.diagnostics.episodes[0].first.time.outputFrame,
          blocked.delivery.findings[0].firstOutputFrame,
          blocked.candidate,
        ],
        ["blocked", null, host.sha256(host.silent(true, [1, 1])), 1, 1, "film.blocked.mp4"],
      );
      assert.equal(host.sha256(await fs.readFile(refusedCut)), blocked.source.sha256);
      assert.deepEqual(await fs.readFile(host.video), host.silent());

      host.state.intent = undefined;
      host.state.sceneError = false;
      host.state.encoded = host.silent();
      await host.render();
      assert.equal((await host.readReport()).candidate, null);
      assert.deepEqual(await published(host), ["film.mp4", "render-report.json"]);
    });
  });

  test("publishes permitted thigh and hand contact but preserves that film after a confirmed torso penetration", async (): Promise<void> => {
    await withHost(async (host: Host): Promise<void> => {
      const contacts = [
        ["thigh-bench", ["actor/thigh", "bench/seat"], -0.01, -0.015],
        ["hand-carton", ["actor/hand", "carton/handle"], -0.005, -0.01],
      ] as const;
      host.state.sceneFindings = contacts.map(
        ([key, paths, value, limit]): IAutoMovieInspectionDiagnostics.IFinding => ({
          check: "collision",
          key,
          paths,
          code: "permitted-contact",
          category: "warning",
          confidence: "confirmed",
          message: "Contact within its measured allowance.",
          witness: {
            measurements: [{ name: "separation", value, unit: "m", limit }],
          },
        }),
      );
      await host.render();
      const accepted = await host.readReport();
      assert.equal(accepted.status, "published");
      assert.equal(accepted.diagnostics.hasBlockingFinding, false);
      const observations: readonly IAutoMovieInspectionDiagnostics.IEpisode[] =
        accepted.diagnostics.episodes;
      assert.deepEqual(
        observations.map(({ worst: { finding } }) => [
          finding.key, finding.category, finding.confidence,
        ]).sort(),
        [
          ["hand-carton", "warning", "confirmed"],
          ["thigh-bench", "warning", "confirmed"],
        ],
      );
      assert.deepEqual(await published(host), ["film.mp4", "render-report.json"]);
      const kept: Buffer = await fs.readFile(host.video);
      assert.equal(accepted.source.sha256, host.sha256(kept));

      host.state.sceneFindings = [{
        check: "collision",
        key: "torso-torso",
        paths: ["actor/torso", "partner/torso"],
        code: "scene-penetration",
        category: "error",
        confidence: "confirmed",
        message: "Measured torso penetration exceeds the allowed depth.",
        witness: {
          measurements: [{ name: "separation", value: -0.06, unit: "m", limit: -0.001 }],
        },
      }];
      host.state.encoded = host.silent(true, [1, 1]);
      assert.match(await host.rejected(), /scene-penetration at frame 1 \(0\.25 s\)/u);
      const blocked = await host.readReport();
      assert.equal(blocked.status, "blocked");
      assert.equal(blocked.candidate, "film.blocked.mp4");
      assert.equal(blocked.diagnostics.hasBlockingFinding, true);
      assert.deepEqual(await fs.readFile(host.video), kept);
      assert.deepEqual(
        await fs.readFile(path.join(path.dirname(host.video), blocked.candidate)),
        host.state.encoded,
      );
    });
  });

  test("resolves the soundtrack, allows authored silence and counts samples past the container end as padding", async () => {
    await withHost(async (host: Host): Promise<void> => {
      await host.render();
      const start = { ticks: 1, timeBase: [1, 4] as const };
      const end = { ticks: 1, timeBase: [1, 1] as const };
      host.state.intent = {
        audio: { path: "sound/accompaniment.wav", required: true },
        allowances: [
          { detector: "black", start, end },
          { detector: "silence", start, end },
        ],
      };
      host.state.includeAudio = true;
      // A 750 ms edit presents 36,000 of the 48,000 samples a one-second film needs.
      host.state.encoded = host.soundtrack(750);
      assert.match(await host.rejected(), /audio: The decoded stream does not cover the commissioned presentation/u);
      assert.equal((await host.readReport()).delivery.streams.audio.end.ticks, 36_000);
      assert.deepEqual(await fs.readFile(host.video), host.silent());

      host.state.encoded = host.soundtrack(1000);
      await host.render();
      const approved = await host.readReport();
      assert.equal(host.state.soundtrack, path.join(host.input.root, "sound", "accompaniment.wav"));
      assert.deepEqual(
        [
          approved.status,
          approved.delivery.findings[1].outcome,
          approved.delivery.findings[1].firstOutputFrame,
          approved.delivery.streams.audio.end.ticks,
          approved.delivery.streams.audio.trailingPadding,
        ],
        ["published", "intentional", undefined, 48_000, 24_000],
      );
    });
  });

  test("refuses an absent required audio stream without replacing the film", async () => {
    await withHost(async (host: Host): Promise<void> => {
      await host.render();
      host.state.intent = { audio: { path: null, required: true } };
      host.state.encoded = "rejected candidate";
      assert.match(await host.rejected(), /commissioned stream is absent/u);
      assert.deepEqual(await fs.readFile(host.video), host.silent());
    });
  });

  test("reports an encode refusal with its phase, no source or cut, and the scene inspection drawn before it", async () => {
    await withHost(async (host: Host): Promise<void> => {
      await host.render();
      host.state.refuseEncode = true;
      host.state.sceneError = true;
      assert.ok((await host.rejected()).includes(host.report));
      const failed = await host.readReport();
      assert.deepEqual(
        [failed.status, failed.video, failed.failure.phase, failed.source, failed.candidate],
        ["failed", null, "encode", null, null],
      );
      assert.deepEqual(
        [failed.frames.length, failed.diagnostics.hasBlockingFinding, failed.diagnostics.episodes[0].first.time.outputFrame],
        [4, true, 1],
      );
      assert.deepEqual(await fs.readFile(host.video), host.silent());
      assert.equal(host.state.sessionsClosed, 2);
      assert.deepEqual(await published(host), ["film.mp4", "render-report.json"]);
    });
  });

  test("leaves both published files alone while another render holds a live reservation", async () => {
    await withHost(async (host: Host): Promise<void> => {
      await host.render();
      const report: Buffer = await fs.readFile(host.report);
      await fs.mkdir(host.reservation);
      await fs.writeFile(path.join(host.reservation, `owner-${process.pid}-.render-live`), "");
      host.state.encoded = "never published";
      assert.match(await host.rejected(), /Another render has reserved/u);
      assert.deepEqual([await fs.readFile(host.video), await fs.readFile(host.report)], [host.silent(), report]);
    });
  });

  test("restores the previous film when the report cannot be installed", async () => {
    await withHost(async (host: Host): Promise<void> => {
      await host.render();
      // A directory in the report's place refuses the report's rename.
      await fs.rm(host.report);
      await fs.mkdir(path.join(host.report, "occupied"), { recursive: true });
      host.state.encoded = "never published";
      assert.match(await host.rejected(), /could not publish/u);
      assert.deepEqual(await fs.readFile(host.video), host.silent());
      assert.deepEqual(await published(host), ["film.mp4", "render-report.json"]);
    });
  });
});

describe("control channels", () => {
  /** Four 2 by 2 frames at 4 fps, sRGB-tagged in the given range. */
  function header(fullRange: boolean): Buffer {
    return writeDeliveryMp4Header({
      movieTimescale: 4,
      video: {
        timescale: 4,
        frames: 4,
        delta: 1,
        movieDuration: 4,
        width: 2,
        height: 2,
        colour: { primaries: 1, transfer: 13, matrix: 1, fullRange },
      },
    });
  }

  /** A render of depth and mask guides whose encoder writes `state.encoded`. */
  async function withChannels(
    run: (fixture: {
      root: string;
      state: { encoded: Buffer; requests: [IAutoMovieDrawCall["inspectionDiagnostics"], AutoMovieInspectionShade | undefined][] };
      render: (out?: string) => Promise<Awaited<ReturnType<typeof renderVideoImplementation>>>;
    }) => Promise<void>,
  ): Promise<void> {
    const root: string = await fs.mkdtemp(path.join(os.tmpdir(), "automovie-controls-"));
    const state = {
      encoded: header(true),
      requests: [] as [IAutoMovieDrawCall["inspectionDiagnostics"], AutoMovieInspectionShade | undefined][],
    };
    const host: AutoMovieCliRender.IRenderVideoInputHost = {
      render: {
        AutoMovieRenderVideo,
        createAutoMovieLoudnessMeter: AutoMovieEngineSound.createLoudnessMeter,
        AutoMovieRenderMp4SrgbColour,
        AutoMovieRenderDelivery,
      },
      session: async () => ({
        backend: "fixture",
        subject: { name: "test", durationSeconds: 1, fps: 4, width: 2, height: 2, views: [], marks: [], drawables: [] },
        frame: async (
          _seconds: number,
          passes: readonly AutoMovieInspectionShade[],
          inspectionDiagnostics?: IAutoMovieDrawCall["inspectionDiagnostics"],
          _background?: IAutoMovieDrawCall["background"],
          diagnosticPass?: AutoMovieInspectionShade,
        ): Promise<IAutoMovieDrawnPass[]> => {
          state.requests.push([inspectionDiagnostics, diagnosticPass]);
          return passes.map(
            (pass: AutoMovieInspectionShade, slot: number): IAutoMovieDrawnPass => ({
              pass,
              picture: { width: 2, height: 2, pixels: new Uint8ClampedArray(16).fill(255 - slot * 60) },
              ...(pass === "mask" ? { semanticMask: null } : {}),
            }),
          );
        },
        // No sound list, so the dialogue mouths are never handed.
        speak: async (): Promise<void> => {},
        close: async (): Promise<void> => {},
      }),
    };
    const encode: NonNullable<Parameters<typeof renderVideoImplementation>[1]> = async (_binary, args) => {
      if (!args.includes("-xerror")) {
        await fs.writeFile(args.at(-1)!, state.encoded);
        return "";
      }
      // Four quarter-second frames with no black interval.
      return [
        "Input #0, mov, from 'fixture.mp4':",
        "  Stream #0:0[0x1](und): Video: h264 (High)",
        "Stream mapping:",
        "[Parsed_showinfo_0 @ abc] config in time_base: 1/1000, frame_rate: 4/1",
        ...[0, 250, 500, 750].map(
          (pts: number, index: number): string =>
            `[Parsed_showinfo_0 @ abc] n: ${index} pts: ${pts} pts_time:${pts / 1000} duration: 250 duration_time:0.25 fmt:yuv420p`,
        ),
      ].join("\n");
    };
    try {
      await run({
        root,
        state,
        render: (out?: string) =>
          renderVideoImplementation(
            {
              host,
              subject: null,
              root,
              ...(out === undefined ? {} : { out }),
              props: null,
              ffmpeg: "fixture-ffmpeg",
              passes: ["depth", "mask"],
            },
            encode,
          ),
      });
    } finally {
      await fs.rm(root, { recursive: true });
    }
  }

  async function readFolder(folder: string): Promise<Map<string, Buffer>> {
    const names: string[] = (await fs.readdir(folder)).sort();
    return new Map(
      await Promise.all(
        names.map(async (name: string): Promise<[string, Buffer]> => [name, await fs.readFile(path.join(folder, name))]),
      ),
    );
  }

  const sha256 = (bytes: Buffer): string => createHash("sha256").update(bytes).digest("hex");

  test("publishes every guide's frames under out/controls with a record bound to the published film", async () => {
    await withChannels(async ({ root, state, render }) => {
      const out: string = path.join(root, "out");
      const result: Awaited<ReturnType<typeof render>> = await render("out");
      assert.equal(result.success, true);
      const written: AutoMovieCliRender.IRenderVideoResult = result.value;
      assert.deepEqual(state.requests, Array(4).fill(["delivery", "beauty"]));
      assert.equal(written.controls, path.join(out, "controls"));
      const report = JSON.parse(await fs.readFile(path.join(out, "render-report.json"), "utf8"));
      const controls: Map<string, Buffer> = await readFolder(path.join(out, "controls"));
      assert.deepEqual(
        [...controls.keys()],
        [
          ...[0, 1, 2, 3].flatMap((index: number): string[] => [`frame_0000${index}.depth.png`, `frame_0000${index}.mask.png`]),
          "record.json",
        ].sort(),
      );
      const record: IAutoMovieControlRecord = JSON.parse(controls.get("record.json")!.toString("utf8"));
      const film: string = sha256(await fs.readFile(path.join(out, "film.mp4")));
      assert.deepEqual([record.filmSha256, report.source.sha256], [film, film]);
      assert.deepEqual(record.channels.map((channel: IAutoMovieControlRecord.IChannel): string => channel.pass), ["depth", "mask"]);
      for (const channel of record.channels)
        for (const frame of channel.frames)
          assert.equal(frame.sha256, sha256(controls.get(`frame_0000${frame.index}.${channel.pass}.png`)!));
      assert.deepEqual(record.clock, { frameRate: [4, 1], frameCount: 4, width: 2, height: 2 });
    });
  });

  test("publishes the guides beside the default film folder without --out", async () => {
    await withChannels(async ({ root, render }) => {
      await render();
      const folder: string = path.join(root, "media", "automovie", "test", "videos", "controls");
      assert.ok((await readFolder(folder)).has("record.json"));
    });
  });

  test("keeps the former film and guides byte for byte after a blocked attempt", async () => {
    await withChannels(async ({ root, state, render }) => {
      const out: string = path.join(root, "out");
      await render("out");
      const film: Buffer = await fs.readFile(path.join(out, "film.mp4"));
      const controls: Map<string, Buffer> = await readFolder(path.join(out, "controls"));
      state.encoded = header(false);
      const result: Awaited<ReturnType<typeof render>> = await render("out");
      assert.equal(result.success, false);
      assert.equal(result.value?.candidate, path.join(out, "film.blocked.mp4"));
      assert.match(result.errors.map(({ reason }) => reason).join("\n"), /unsupported-video-profile\.color/u);
      const blocked = JSON.parse(await fs.readFile(path.join(out, "render-report.json"), "utf8"));
      assert.equal(blocked.status, "blocked");
      assert.notEqual(blocked.source.sha256, sha256(film));
      assert.deepEqual(await fs.readFile(path.join(out, "film.mp4")), film);
      assert.deepEqual(await readFolder(path.join(out, "controls")), controls);
    });
  });
});

describe("transparent layer", () => {
  /** One box: its 32-bit size, its type and its payload. */
  function box(type: string, ...payload: Buffer[]): Buffer {
    const body: Buffer = Buffer.concat(payload);
    const header: Buffer = Buffer.alloc(8);
    header.writeUInt32BE(8 + body.length, 0);
    header.write(type, 4, "latin1");
    return Buffer.concat([header, body]);
  }

  /** 32-bit big-endian words. */
  function words(...values: number[]): Buffer {
    const out: Buffer = Buffer.alloc(values.length * 4);
    values.forEach((value: number, index: number): void => {
      out.writeUInt32BE(value, index * 4);
    });
    return out;
  }

  /** A minimal QuickTime file of one `vide` track whose samples are `frames`, in one chunk after the movie box. */
  function writeMov(frames: Buffer[]): Buffer {
    const movie = (offset: number): Buffer =>
      box(
        "moov",
        box(
          "trak",
          box(
            "mdia",
            box("hdlr", words(0, 0), Buffer.from("vide", "latin1"), words(0, 0, 0), Buffer.from([0])),
            box(
              "minf",
              box(
                "stbl",
                box("stsz", words(0, 0, frames.length, ...frames.map((frame: Buffer): number => frame.length))),
                box("stsc", words(0, 1, 1, frames.length, 1)),
                box("stco", words(0, 1, offset)),
              ),
            ),
          ),
        ),
      );
    return Buffer.concat([movie(movie(0).length + 8), box("mdat", ...frames)]);
  }

  /**
   * A transparent render of a film that requires a soundtrack. The wrapper
   * stores the drawn PNG files as samples, appending a byte to the second one
   * when `state.corrupt` is set.
   */
  async function withLayer(
    run: (fixture: {
      folder: string;
      state: { corrupt: boolean; backgrounds: (IAutoMovieDrawCall["background"] | undefined)[] };
      render: () => Promise<Awaited<ReturnType<typeof renderVideoImplementation>>>;
    }) => Promise<void>,
  ): Promise<void> {
    const root: string = await fs.mkdtemp(path.join(os.tmpdir(), "automovie-alpha-"));
    const state = { corrupt: false, backgrounds: [] as (IAutoMovieDrawCall["background"] | undefined)[] };
    const input: Parameters<typeof renderVideoImplementation>[0] = {
      host: {
        render: {
          AutoMovieRenderVideo,
          createAutoMovieLoudnessMeter: AutoMovieEngineSound.createLoudnessMeter,
          AutoMovieRenderMp4SrgbColour,
          AutoMovieRenderDelivery,
        },
        session: async () => ({
          backend: "fixture",
          subject: {
            name: "test",
            durationSeconds: 1,
            fps: 4,
            width: 2,
            height: 2,
            views: [],
            marks: [],
            drawables: [],
            delivery: { audio: { path: null, required: true } },
          },
          frame: async (
            seconds: number,
            passes: readonly AutoMovieInspectionShade[],
            _diagnostics?: IAutoMovieDrawCall["inspectionDiagnostics"],
            background?: IAutoMovieDrawCall["background"],
          ): Promise<IAutoMovieDrawnPass[]> => {
            state.backgrounds.push(background);
            // A sign's two opaque pixels over two transparent ones.
            const pixels = Uint8ClampedArray.from([200, 40 * seconds, 20, 255, 0, 0, 0, 0, 0, 0, 0, 0, 30, 60, 90, 255]);
            return passes.map((pass: AutoMovieInspectionShade): IAutoMovieDrawnPass => ({
              pass,
              picture: { width: 2, height: 2, pixels },
            }));
          },
          // No sound list, so the dialogue mouths are never handed.
          speak: async (): Promise<void> => {},
          close: async (): Promise<void> => {},
        }),
      },
      subject: null,
      root,
      props: null,
      ffmpeg: "fixture-ffmpeg",
      background: "transparent",
    };
    const wrap: NonNullable<Parameters<typeof renderVideoImplementation>[1]> = async (_binary, args) => {
      // The decoders read the video log; the layer has no audio stream to decode.
      if (args.includes("-xerror"))
        return args.includes("0:v:0")
          ? [
              "Input #0, mov, from 'fixture.mov':",
              "  Stream #0:0[0x1](und): Video: png",
              "Stream mapping:",
              "[Parsed_showinfo_0 @ abc] config in time_base: 1/1000, frame_rate: 4/1",
              ...[0, 250, 500, 750].map(
                (pts: number, index: number): string =>
                  `[Parsed_showinfo_0 @ abc] n: ${index} pts: ${pts} pts_time:${pts / 1000} duration: 250 duration_time:0.25 fmt:rgba`,
              ),
            ].join("\n")
          : "";
      const pattern: string = args[args.indexOf("-i") + 1]!;
      const count: number = Number(args[args.indexOf("-frames:v") + 1]);
      const frames: Buffer[] = await Promise.all(
        Array.from({ length: count }, (_: unknown, index: number) =>
          fs.readFile(pattern.replace("%05d", String(index).padStart(5, "0"))),
        ),
      );
      if (state.corrupt) frames[1] = Buffer.concat([frames[1]!, Buffer.from([0])]);
      await fs.writeFile(args.at(-1)!, writeMov(frames));
      return "";
    };
    try {
      await run({
        folder: path.join(root, "media", "automovie", "test"),
        state,
        render: () => renderVideoImplementation(input, wrap),
      });
    } finally {
      await fs.rm(root, { recursive: true });
    }
  }

  const sha256 = (bytes: Buffer): string => createHash("sha256").update(bytes).digest("hex");

  test("publishes a straight-alpha film.mov of the copied frames in its own folder without audio", async () => {
    await withLayer(async ({ folder, state, render }) => {
      const layer: string = path.join(folder, "transparent");
      const result: Awaited<ReturnType<typeof render>> = await render();
      assert.equal(result.success, true);
      const written: AutoMovieCliRender.IRenderVideoResult = result.value;
      const report = JSON.parse(await fs.readFile(path.join(layer, "render-report.json"), "utf8"));
      const film: Buffer = await fs.readFile(path.join(layer, "film.mov"));
      assert.deepEqual(
        [written.video, report.status, report.video, report.layer, report.source.sha256, report.profile],
        [path.join(layer, "film.mov"), "published", "film.mov", { background: "transparent", audio: "none" }, sha256(film), []],
      );
      assert.deepEqual((await fs.readdir(layer)).sort(), ["film.mov", "render-report.json"]);
      assert.deepEqual(state.backgrounds, Array(4).fill("transparent"));
      assert.deepEqual(
        [report.args.filter((arg: string): boolean => arg === "-i").length, report.args.includes("copy"), report.args.includes("-an")],
        [1, true, true],
      );
    });
  });

  test("blocks a layer whose second sample differs from its frame and keeps the earlier layer and film report", async () => {
    await withLayer(async ({ folder, state, render }) => {
      // The film's own report, which no layer attempt may touch.
      await fs.mkdir(path.join(folder, "videos"), { recursive: true });
      await fs.writeFile(path.join(folder, "videos", "render-report.json"), "film\n");
      const layer: string = path.join(folder, "transparent");
      await render();
      const film: Buffer = await fs.readFile(path.join(layer, "film.mov"));
      state.corrupt = true;
      const result: Awaited<ReturnType<typeof render>> = await render();
      assert.equal(result.success, false);
      assert.equal(result.value?.candidate, path.join(layer, "film.blocked.mov"));
      const blocked = JSON.parse(await fs.readFile(path.join(layer, "render-report.json"), "utf8"));
      assert.deepEqual([blocked.status, blocked.profile[0].field], ["blocked", "sample[1].sha256"]);
      assert.notEqual(blocked.source.sha256, sha256(film));
      assert.deepEqual(await fs.readFile(path.join(layer, "film.mov")), film);
      assert.equal(await fs.readFile(path.join(folder, "videos", "render-report.json"), "utf8"), "film\n");
    });
  });
});

/** The mixed sound record of a silent one-second film with these lip-sync entries. */
function soundRecord(lipSync: IAutoMovieDialogueLipSync[]): NonNullable<IAutoMovieDrawnVideoResult["sound"]> {
  return {
    file: "soundtrack.wav",
    sha256: "sha256:" + "0".repeat(64),
    receipts: [],
    analysis: {
      version: 2,
      sampleRate: 48_000,
      sampleFrames: 48_000,
      runtimeSeconds: 1,
      integratedLoudness: null,
      truePeakDbtp: null,
      samplePeak: 0,
      clippingSamples: 0,
      longestSilenceSeconds: 1,
      eventAlignment: [],
    },
    loudness: {
      intent: { integratedLufs: -23, toleranceLu: 0.5, maximumTruePeakDbtp: -1 },
      source: "ebu-r128-default",
      dialogueLufs: -23,
      ceilingDbtp: -2,
      lines: [],
      master: { mixLufs: null, gainDb: 0, limiterGainDb: 0 },
    },
    lipSync,
  };
}

async function withHost(run: (host: Host) => Promise<void>): Promise<void> {
  const root: string = await fs.mkdtemp(path.join(os.tmpdir(), "automovie-render-"));
  try {
    await run(createRenderDeliveryHost(root));
  } finally {
    await fs.rm(root, { recursive: true });
  }
}
