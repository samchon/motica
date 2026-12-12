import { AutoMovieEngineSound } from "@automovie/engine";
import type {
  IAutoMovieDialogueVisemeCompilation,
  IAutoMovieHumanVisemeWeights,
} from "@automovie/interface";

import type { IHumanCapturePhrase } from "./IHumanCapturePhrase";

/**
 * Compile “He packed three fresh blue socks” on the dialogue clock.
 *
 * The initial /h/ has no oral articulation. Each word receives a chunk of
 * the two-second diagnostic line. The engine divides each chunk among its
 * phonemes and applies the same coarticulation as a dialogue take.
 */
export function prepareHumanCapturePhrase(
  person: string,
): IHumanCapturePhrase {
  const fps: number = 24;
  const frames: number = 2 * fps;
  const { timeline }: IAutoMovieDialogueVisemeCompilation =
    AutoMovieEngineSound.joinDialogueVisemes({
      line: {
        id: "viseme-matrix",
        text: "He packed three fresh blue socks.",
        language: "en",
        speaker: person,
        startFrame: 0,
        endFrame: frames,
      },
      bindings: [{ speaker: person, actor: person }],
      sourceSampleRate: fps,
      fps,
      visemes: AutoMovieEngineSound.phonemesToVisemes({
        chunks: [
          { phonemes: "hi", startSample: 0, endSample: 4 },
          { phonemes: "pækt", startSample: 4, endSample: 14 },
          { phonemes: "θɹi", startSample: 14, endSample: 21 },
          { phonemes: "fɹɛʃ", startSample: 21, endSample: 30 },
          { phonemes: "blu", startSample: 30, endSample: 38 },
          { phonemes: "sɔks", startSample: 38, endSample: frames },
        ],
      }),
    });
  if (timeline === null) throw new Error("Missing viseme matrix speaker");
  return {
    fps,
    frames,
    at: (frame: number): IAutoMovieHumanVisemeWeights =>
      AutoMovieEngineSound.sampleDialogueVisemeWeights({ timeline, frame, fps }),
  };
}
