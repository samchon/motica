# `@automovie/ingest`

[![GitHub license](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/samchon/automovie/blob/master/LICENSE) [![NPM Version](https://img.shields.io/npm/v/@automovie/ingest.svg)](https://www.npmjs.com/package/@automovie/ingest) [![NPM Downloads](https://img.shields.io/npm/dm/@automovie/ingest.svg)](https://www.npmjs.com/package/@automovie/ingest) [![Build Status](https://github.com/samchon/automovie/actions/workflows/build.yml/badge.svg)](https://github.com/samchon/automovie/actions/workflows/build.yml) [![Guide Documents](https://img.shields.io/badge/Guide-Documents-forestgreen)](https://automovie.dev/docs/)

Decodes outside media into AutoMovie data: glTF, GLB and VRM models, WAVE audio, PPM images and TrueType fonts. Your code reads each file and passes its bytes, or passes a glTF document it has already parsed with glTF Transform.

A production made by `npx automovie create` already depends on this package. Install it yourself to decode these formats in your own program.

## Example

Decode a WAVE file into samples.

```ts
import { AutoMovieIngestAudio } from "@automovie/ingest";
import fs from "node:fs";

const rain = AutoMovieIngestAudio.decodeAsset({
  path: "audio/rain.wav",
  bytes: fs.readFileSync("audio/rain.wav"),
  sampleRate: 48000,
});
```

Unsupported or malformed input throws with its reason.

## Learn more

The [API documents](https://automovie.dev/api/modules/_automovie_ingest.html) list every format and its limits.
