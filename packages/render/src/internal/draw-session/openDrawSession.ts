import type { IAutoMovieDrawDescription } from "@automovie/interface";

import type { AutoMovieRenderDrawSession } from "../../draw/AutoMovieRenderDrawSession";
import type { IAutoMovieRenderDrawPageRequest } from "../../draw/IAutoMovieRenderDrawPageRequest";
import { DRAW_GLOBALS } from "./DRAW_GLOBALS";
import type { IDrawSession } from "./IDrawSession";
import { boundDrawTask } from "./boundDrawTask";
import { observeDrawActivity } from "./observeDrawActivity";

/** Monotonic session counter keeping binary frame transfer keys unique per server. */
let NEXT_SESSION_ID: number = 0;

/**
 * Inject the props, load the draw page, wait for its draw function and
 * describe its subject.
 *
 * Each bounded page operation gets the session timeout. When requested,
 * report host requests and their successful completions. When the page stops
 * responding, the last receipt identifies the pending host operation. A
 * rejected open leaves page cleanup with the caller.
 */
export async function openDrawSession(
  props: AutoMovieRenderDrawSession.IOpenProps,
): Promise<IDrawSession> {
  const { page, timeout, observe } = props;
  await page.addInitScript({
    content: `globalThis[${JSON.stringify(DRAW_GLOBALS.props)}] = ${JSON.stringify(props.props)};`,
  });
  await observeDrawActivity(
    observe,
    { stage: "navigate", budgetMilliseconds: timeout },
    () => page.goto(props.url, { waitUntil: "load", timeout }),
  );
  try {
    await observeDrawActivity(
      observe,
      { stage: "wait-for-draw", budgetMilliseconds: timeout },
      () =>
        page.waitForFunction(
          (name: typeof DRAW_GLOBALS.draw): boolean =>
            globalThis[name] !== undefined,
          DRAW_GLOBALS.draw,
          { timeout },
        ),
    );
  } catch (error) {
    throw new Error(
      `The page at ${props.url} installed no draw function within ${timeout / 1000} s`,
      { cause: error },
    );
  }
  const description: IAutoMovieDrawDescription = await observeDrawActivity(
    observe,
    { stage: "describe", budgetMilliseconds: timeout },
    () =>
      boundDrawTask(
        timeout,
        `Describing the subject at ${props.url}`,
        page.evaluate(
          (
            arg: IAutoMovieRenderDrawPageRequest.IDescribe,
          ): Promise<IAutoMovieDrawDescription> =>
            globalThis[arg.name]!.describe(),
          { kind: "describe", name: DRAW_GLOBALS.draw },
        ),
      ),
  );
  return {
    page,
    timeout,
    observe,
    subject: description.subject,
    renderer: description.renderer,
    backend: `${props.backend}; ${description.renderer}`,
    answered: Promise.resolve(),
    ...(props.frameTransport === undefined
      ? {}
      : {
          frameTransport: props.frameTransport,
          sessionId: ++NEXT_SESSION_ID,
          transferSequence: 0,
        }),
  };
}
