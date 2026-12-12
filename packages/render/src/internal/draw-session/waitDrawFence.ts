import type { IDrawPixelPackContext } from "./IDrawPixelPackContext";

/**
 * Resolve once the GPU signals `sync`, probing it from idle timer tasks.
 *
 * WebGL 2.0 lets a page observe a sync object's completion only after control
 * returns to the event loop, so each probe runs in a later task, as MDN's
 * WebGL best practices poll a flushed fence on a timer. No core spins while
 * waiting: each delay is {@link WAIT_OVERSHOOT} of the time already waited, at
 * least one millisecond, so a probe lands at most that share after the fence
 * completes and a wait of `T` ms takes `O(log T)` probes. three's `probeAsync`
 * probes every 4 ms, whatever the wait.
 *
 * @param context The WebGL2 context that created `sync`.
 * @param sync The fence placed and flushed after the commands to wait on.
 * @returns A promise rejected when the wait fails.
 */
export function waitDrawFence(
  context: Pick<
    IDrawPixelPackContext,
    "SYNC_FLUSH_COMMANDS_BIT" | "TIMEOUT_EXPIRED" | "WAIT_FAILED" | "clientWaitSync"
  >,
  sync: WebGLSync,
): Promise<undefined> {
  return new Promise<undefined>(
    (
      resolve: (value: undefined) => void,
      reject: (error: Error) => void,
    ): void => {
      const started: number = performance.now();
      const probe = (): void => {
        const status: number = context.clientWaitSync(
          sync,
          context.SYNC_FLUSH_COMMANDS_BIT,
          0,
        );
        if (status === context.TIMEOUT_EXPIRED)
          setTimeout(
            probe,
            Math.max(1, (performance.now() - started) * WAIT_OVERSHOOT),
          );
        else if (status === context.WAIT_FAILED)
          reject(new Error("The GPU failed the fence of a draw readback"));
        else resolve(undefined);
      };
      probe();
    },
  );
}

/**
 * The largest share of the time already waited by which a probe may land
 * after the fence completes, which also sets the probes' geometric growth.
 */
const WAIT_OVERSHOOT: number = 0.25;
