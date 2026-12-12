import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieResult } from "@automovie/interface";

import type { IHumanVoiceStrum } from "./IHumanVoiceStrum";
import type { IHumanVoiceStrumTail } from "./IHumanVoiceStrumTail";
import { badStrum } from "./badStrum";

/** Admit the envelope after crossing times are known, including adjacent default strums. */
export function checkHumanVoiceStrum(
  envelope: IHumanVoiceStrum | undefined,
  first: number,
  last: number,
  previous: IHumanVoiceStrumTail | undefined,
  context?: Pick<IAutoMovieMotionHumanActionContext, "subject" | "offset">,
): IAutoMovieResult<IHumanVoiceStrumTail, IAutoMovieMotionError, null> {
  if (envelope !== undefined && (envelope.start >= first || last >= envelope.end))
    return badStrum(`strums[${envelope.index}]`, [envelope.start, first, last, envelope.end],
      "the strum must start before its first crossing and finish after its last crossing", context, first);
  const authored: IHumanVoiceStrum | undefined = envelope ?? previous?.envelope;
  if (authored !== undefined && previous !== undefined) {
    const next: number = envelope?.start ?? first;
    const end: number = previous.envelope?.end ?? previous.crossing;
    if (next <= end)
      return badStrum(`strums[${authored.index}]`, [end, next], "the same sounding finger needs time between consecutive strums", context, first);
  }
  return { success: true, value: { crossing: last, envelope } };
}
