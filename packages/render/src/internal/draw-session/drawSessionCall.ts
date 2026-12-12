import type {
  IAutoMovieDrawCall,
  IAutoMovieDrawResult,
  IAutoMovieDrawnPicture,
} from "@automovie/interface";

import type { IAutoMovieRenderDrawFrameTransport } from "../../draw/IAutoMovieRenderDrawFrameTransport";
import type { IAutoMovieRenderDrawFunction } from "../../draw/IAutoMovieRenderDrawFunction";
import type { IAutoMovieRenderDrawPageRequest } from "../../draw/IAutoMovieRenderDrawPageRequest";
import { decodeDrawPixels } from "../raster-processing/decodeDrawPixels";
import { DRAW_GLOBALS } from "./DRAW_GLOBALS";
import type { IDrawSession } from "./IDrawSession";
import { boundDrawTask } from "./boundDrawTask";
import { observeDrawActivity } from "./observeDrawActivity";

/**
 * Draw one call on the session's page and decode its picture.
 *
 * When the host supplies a loopback binary `frameTransport` and the page
 * exposes `drawToEndpoint`, raw top-down RGBA bytes stream over binary HTTP
 * `POST` instead of Base64-over-CDP; otherwise falls back to standard `draw`.
 *
 * The call is asked of the page at once, and the page takes the session's
 * calls in the order they are asked. Its timeout starts when the session's
 * previous call answers or runs out of time, so waiting behind that call
 * spends none of it.
 *
 * It rejects when the page's draw throws, when it does not answer within the
 * timeout, naming `what`, and when the picture is not the call's raster.
 */
export async function drawSessionCall(
  session: IDrawSession,
  call: IAutoMovieDrawCall,
  what: string,
): Promise<IAutoMovieDrawnPicture> {
  return observeDrawActivity(
    session.observe,
    {
      stage: "draw-pass",
      seconds: call.seconds,
      pass: call.request.shade,
      budgetMilliseconds: session.timeout,
    },
    async (): Promise<IAutoMovieDrawnPicture> => {
      const transport: IAutoMovieRenderDrawFrameTransport | undefined =
        session.frameTransport;
      const transferId: string | undefined =
        transport === undefined
          ? undefined
          : `${session.sessionId ?? 0}-${(session.transferSequence = (session.transferSequence ?? 0) + 1)}`;
      const expectedLength: number = call.width * call.height * 4;
      const endpoint: string | undefined =
        transport === undefined || transferId === undefined
          ? undefined
          : transport.url(transferId, expectedLength);
      try {
        // Asked now so the page can place it while it reads the earlier call
        // back; timed only from the earlier call's answer.
        const earlier: Promise<void> = session.answered;
        const answer: Promise<IAutoMovieDrawResult> = session.page.evaluate(
          (
            arg: IAutoMovieRenderDrawPageRequest.IDraw,
          ): Promise<IAutoMovieDrawResult> => {
            const host: IAutoMovieRenderDrawFunction = globalThis[arg.name]!;
            if (arg.endpoint !== undefined && host.drawToEndpoint !== undefined)
              return host.drawToEndpoint(arg.call, arg.endpoint);
            return host.draw(arg.call);
          },
          {
            kind: "draw",
            name: DRAW_GLOBALS.draw,
            call,
            ...(endpoint === undefined ? {} : { endpoint }),
          },
        );
        // A refusal is read through `bounded`, after the earlier call answers.
        void answer.catch((): undefined => undefined);
        const bounded: Promise<IAutoMovieDrawResult> = earlier.then(
          (): Promise<IAutoMovieDrawResult> =>
            boundDrawTask(session.timeout, what, answer),
        );
        session.answered = bounded
          .then((): void => undefined)
          .catch((): void => undefined);
        const result: IAutoMovieDrawResult = await bounded;
        if (transport !== undefined && transferId !== undefined) {
          const raw: Uint8Array | undefined = transport.take(transferId);
          if (raw !== undefined) {
            if (result.width !== call.width || result.height !== call.height)
              throw new Error(
                `The page drew ${result.width}x${result.height} pixels where ${call.width}x${call.height} were asked`,
              );
            if (raw.byteLength !== expectedLength)
              throw new Error(
                `The page returned ${raw.byteLength} bytes for a ${result.width}x${result.height} RGBA picture of ${expectedLength}`,
              );
            return {
              picture: {
                width: result.width,
                height: result.height,
                pixels: new Uint8ClampedArray(
                  raw.buffer,
                  raw.byteOffset,
                  raw.byteLength,
                ),
              },
              result,
            };
          }
        }
        return { picture: decodeDrawPixels(result, call), result };
      } finally {
        if (transport !== undefined && transferId !== undefined)
          transport.discard(transferId);
      }
    },
  );
}
