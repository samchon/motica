import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieProductionVideoProbe, IAutoMovieProductionVideoProfile } from "@automovie/interface";

import { assertProductionVideoProfile } from "./assertProductionVideoProfile";

/** A 4 x 2 raster at exactly 24 frames per second. */
const PROFILE: IAutoMovieProductionVideoProfile = {
  width: 4,
  height: 2,
  frameRate: { numerator: 24, denominator: 1 },
  brands: { major: "isom", requiredCompatible: ["isom"] },
  trackMatrix: [65_536, 0, 0, 0, 65_536, 0, 0, 0, 1_073_741_824],
  pixelAspect: "square",
  color: { primaries: 1, transfer: 13, matrix: 1, fullRange: true },
};

/**
 * A conforming two-second file: 48 samples of 512 ticks on a 12 288 Hz media
 * clock (24 per second), the last one at 47 x 512 = 24 064, and a 2 000 ms movie.
 */
function probe(): IAutoMovieProductionVideoProbe {
  return {
    kind: "video",
    container: "mp4",
    codec: "h264",
    runtimeSeconds: 2,
    frameRate: { numerator: 24, denominator: 1 },
    brands: { major: "isom", compatible: ["isom", "avc1"] },
    coded: { width: 4, height: 2 },
    trackDisplay: { width16_16: 262_144, height16_16: 131_072 },
    trackMatrix: [65_536, 0, 0, 0, 65_536, 0, 0, 0, 1_073_741_824],
    pixelAspect: { kind: "implicit-square" },
    presentation: { movieTimescale: 1000, mediaTimescale: 12_288, movieDuration: 2000, mediaDuration: 24_576, edits: [] },
    samples: { count: 48, duration: 512, timescale: 12_288, firstDts: 0, lastDts: 24_064, firstCts: 0, lastCts: 24_064 },
    color: {
      container: { kind: "nclx", primaries: 1, transfer: 13, matrix: 1, fullRange: true },
      resolved: { kind: "srgb", source: "container" },
    },
  };
}

const FULL_EDIT: IAutoMovieProductionVideoProbe.IPresentationEdit = { segmentDuration: 2000, mediaTime: 0, mediaRateInteger: 1, mediaRateFraction: 0 };

function check(actual: IAutoMovieProductionVideoProbe): void {
  assertProductionVideoProfile({ expected: PROFILE, actual });
}

describe("assertProductionVideoProfile", (): void => {
  test("accepts a conforming file, with square pixels implicit or 1:1 and no edit or one full zero-start edit", (): void => {
    const p: IAutoMovieProductionVideoProbe = probe();
    check(p);
    check({ ...p, pixelAspect: { kind: "explicit", hSpacing: 3, vSpacing: 3 } });
    check({ ...p, presentation: { ...p.presentation, edits: [FULL_EDIT] } });
  });

  test("accepts the profile rate on any sample clock that reduces to it", (): void => {
    // 2 ticks per frame at 48 Hz is still 24 per second.
    const p: IAutoMovieProductionVideoProbe = probe();
    check({
      ...p,
      presentation: { ...p.presentation, mediaTimescale: 48, mediaDuration: 96 },
      samples: { ...p.samples, duration: 2, timescale: 48, lastDts: 94, lastCts: 94 },
    });
  });

  test("names the first differing field in its fixed order", (): void => {
    const p: IAutoMovieProductionVideoProbe = probe();
    assert.throws((): void => check({ ...p, coded: { width: 8, height: 2 }, brands: { major: "mp42", compatible: ["isom"] } }), {
      message: "unsupported-video-profile.brands.major: expected isom, observed mp42.",
    });
    assert.throws((): void => check({ ...p, coded: { width: 8, height: 2 } }), { message: "unsupported-video-profile.coded.width: expected 4, observed 8." });
  });

  test("requires the raster as coded size and as 16.16 track display size, and the unity matrix", (): void => {
    const p: IAutoMovieProductionVideoProbe = probe();
    assert.throws((): void => check({ ...p, coded: { width: 4, height: 8 } }), { message: "unsupported-video-profile.coded.height: expected 2, observed 8." });
    assert.throws((): void => check({ ...p, trackDisplay: { width16_16: 4, height16_16: 131_072 } }), {
      message: "unsupported-video-profile.trackDisplay.width16_16: expected 262144, observed 4.",
    });
    assert.throws((): void => check({ ...p, trackMatrix: [0, 65_536, 0, -65_536, 0, 0, 0, 0, 1_073_741_824] }), {
      message: "unsupported-video-profile.trackMatrix: expected [65536,0,0,0,65536,0,0,0,1073741824], observed [0,65536,0,-65536,0,0,0,0,1073741824].",
    });
  });

  test("refuses a sample clock that is not positive or runs at another rate", (): void => {
    const p: IAutoMovieProductionVideoProbe = probe();
    assert.throws((): void => check({ ...p, samples: { ...p.samples, duration: 0 } }), { message: "unsupported-video-profile.samples.duration: expected true, observed false." });
    // 12 288 / 491.52 would be 25 per second; 480 ticks makes 25.6.
    assert.throws((): void => check({ ...p, samples: { ...p.samples, duration: 480 } }), { message: "unsupported-video-profile.frameRate: expected true, observed false." });
    // The samples agree with the profile but the reported rate does not.
    assert.throws((): void => check({ ...p, frameRate: { numerator: 25, denominator: 1 } }), { message: "unsupported-video-profile.frameRate: expected true, observed false." });
  });

  test("requires sample times from zero to the last sample's slot, filling both runtimes", (): void => {
    const p: IAutoMovieProductionVideoProbe = probe();
    // 47 samples end at 46 x 512 = 23 552, not at the stamped 24 064.
    assert.throws((): void => check({ ...p, samples: { ...p.samples, count: 47 } }), { message: "unsupported-video-profile.samples.lastDts: expected 23552, observed 24064." });
    assert.throws((): void => check({ ...p, samples: { ...p.samples, firstCts: 1024, lastCts: 25_088 } }), { message: "unsupported-video-profile.samples.firstCts: expected 0, observed 1024." });
    assert.throws((): void => check({ ...p, samples: { ...p.samples, lastDts: 24_576 } }), { message: "unsupported-video-profile.samples.lastDts: expected 24064, observed 24576." });
    assert.throws((): void => check({ ...p, presentation: { ...p.presentation, mediaDuration: 25_088 } }), {
      message: "unsupported-video-profile.presentation.mediaDuration: expected 24576, observed 25088.",
    });
    assert.throws((): void => check({ ...p, presentation: { ...p.presentation, movieDuration: 2500 } }), { message: "unsupported-video-profile.runtimeSeconds.movie: expected 2.5, observed 2." });
  });

  test("requires every compatible brand the profile names, square pixels and the sRGB nclx code points", (): void => {
    const p: IAutoMovieProductionVideoProbe = probe();
    assert.throws((): void => check({ ...p, brands: { major: "isom", compatible: ["avc1"] } }), { message: "unsupported-video-profile.brands.compatible.isom: expected true, observed false." });
    assert.throws((): void => check({ ...p, pixelAspect: { kind: "explicit", hSpacing: 2, vSpacing: 1 } }), { message: "unsupported-video-profile.pixelAspect: expected 2, observed 1." });
    assert.throws((): void => check({ ...p, color: { container: { kind: "absent" }, resolved: { kind: "absent" } } }), { message: "unsupported-video-profile.color.container.kind: expected nclx, observed absent." });
    assert.throws((): void => check({ ...p, color: { ...p.color, container: { kind: "nclx", primaries: 1, transfer: 1, matrix: 1, fullRange: true } } }), {
      message: "unsupported-video-profile.color.transfer: expected 13, observed 1.",
    });
    assert.throws((): void => check({ ...p, color: { ...p.color, container: { kind: "nclx", primaries: 1, transfer: 13, matrix: 1, fullRange: false } } }), {
      message: "unsupported-video-profile.color.fullRange: expected true, observed false.",
    });
  });

  test("refuses an edit list of more than one edit, or one that skips media, changes rate or ends early", (): void => {
    const p: IAutoMovieProductionVideoProbe = probe();
    const edited = (edits: IAutoMovieProductionVideoProbe.IPresentationEdit[]): IAutoMovieProductionVideoProbe => ({ ...p, presentation: { ...p.presentation, edits } });
    const cases: IAutoMovieProductionVideoProbe.IPresentationEdit[][] = [
      [FULL_EDIT, FULL_EDIT],
      [{ ...FULL_EDIT, mediaTime: 1024 }],
      [{ ...FULL_EDIT, mediaRateInteger: 2 }],
      [{ ...FULL_EDIT, mediaRateFraction: 1 }],
      [{ ...FULL_EDIT, segmentDuration: 1000 }],
    ];
    for (const edits of cases)
      assert.throws((): void => check(edited(edits)), {
        message: `unsupported-video-profile.presentation.edits: expected none or one full zero-start edit, observed ${JSON.stringify(edits)}.`,
      });
  });
});
