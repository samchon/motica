import { type ChildProcess, spawn } from "node:child_process";
import { getHeapStatistics } from "node:v8";

/** One take a worker computes: its result key and its id for reports. */
export interface IBakeWorkerJob {
  key: string;
  id: string;
}

/** What a worker reports about the take it was assigned. */
export type BakeWorkerMessage =
  | BakeWorkerMessage.IStage
  | BakeWorkerMessage.IComplete
  | BakeWorkerMessage.IFailed;
export namespace BakeWorkerMessage {
  /** The worker entered a phase of the take. */
  export interface IStage {
    type: "stage";
    key: string;
    stage: "computing" | "encoding";
  }

  /** The worker staged the take's result. */
  export interface IComplete {
    type: "complete";
    key: string;
    /**
     * The worker's V8 heap in use after the take, in bytes. A resident worker
     * keeps its heap across takes, so a rising floor over its takes shows
     * memory one take leaves to the next.
     */
    heap: number;

    /** An explicit verdict from a worker that judges rather than stages a take. */
    verdict?: string | null;
  }

  /** The computation threw instead of returning a take or a refusal. */
  export interface IFailed {
    type: "failed";
    key: string;
    message: string;
  }
}

/** A take the queue did not complete, with its last known phase. */
export interface IBakeWorkerFailure {
  job: IBakeWorkerJob;
  type: "worker-failure" | "timeout";
  stage: "queued" | "starting" | "computing" | "encoding";
  elapsed: number;
  message: string;
}

interface IBakeWorkerOptions<Job extends IBakeWorkerJob> {
  args: readonly string[];
  /** Worker environment; when absent, workers inherit the launcher environment. */
  env?: NodeJS.ProcessEnv;
  jobs: readonly Job[];
  parallel: number;
  startupTimeout: number;
  takeTimeout: number;
  totalTimeout: number;
  accept: (job: Job, result: BakeWorkerMessage.IComplete) => "baked" | "refused";
  report: (line: string) => void;
}

interface IWorker {
  child: ChildProcess;
  closed: Promise<void>;
}

/**
 * Run a bounded queue over resident Node processes. The parent owns deadlines,
 * the observed state of each take, and promotion of completed results.
 *
 * Startup, take and queue budgets are milliseconds. A take starts when its
 * worker reports computation. Startup and active work both count toward the
 * queue budget. A failed worker is killed and replaced. A take whose resident
 * worker fails before acknowledging it is retried once on a fresh worker.
 *
 * Each worker's old space is bounded by its lane's share of the memory free
 * when the queue starts, when that share is below V8's own heap limit, so the
 * lanes' heaps together fit the machine: a take that outgrows its share fails
 * in its own worker, and the system kills no worker of another lane. Fewer
 * lanes than `parallel` run when the free memory holds fewer `TAKE_HEAP`s, so
 * no share falls below what a valid take needs on a machine with more cores
 * than memory.
 *
 * @returns Per-take timeouts and process failures, including queued work when
 *   the queue's budget expires.
 * @throws If a worker cannot be retired.
 */
export async function runBakeWorkers<Job extends IBakeWorkerJob>(
  options: IBakeWorkerOptions<Job>,
): Promise<IBakeWorkerFailure[]> {
  const started: number = performance.now();
  const deadline: number = started + options.totalTimeout;
  const failures: IBakeWorkerFailure[] = [];
  const requested: number = Math.min(options.parallel, options.jobs.length);
  const free: number = Math.floor(process.availableMemory() / 1_048_576);
  const parallel: number = Math.max(
    1,
    Math.min(requested, Math.floor(free / TAKE_HEAP)),
  );
  if (parallel < requested)
    options.report(
      `  ${parallel} of ${requested} workers run: ${free} MB free holds ${parallel} of the ${TAKE_HEAP} MB a take may need`,
    );
  const space: number | null = oldSpace(free, parallel);
  const args: readonly string[] =
    space === null
      ? options.args
      : [`--max-old-space-size=${space}`, ...options.args];
  if (space !== null)
    options.report(`  each worker's old space is bounded at ${space} MB`);
  let next: number = 0;

  async function drain(): Promise<void> {
    let worker: IWorker | null = null;
    // Takes the current worker completed. A worker acknowledges a take before
    // computing it, so a resident worker that fails before the acknowledgment
    // died idle, and its take is retried once on a fresh worker.
    let served: number = 0;
    try {
      while (next < options.jobs.length && performance.now() < deadline) {
        const job: Job = options.jobs[next++]!;
        for (;;) {
          worker ??= start(args, options.env);
          const failure: IBakeWorkerFailure | null = await dispatch(
            worker.child,
            job,
            deadline,
            options,
          );
          if (failure === null) {
            ++served;
            break;
          }
          const retry: boolean =
            failure.stage === "starting" &&
            served !== 0 &&
            performance.now() < deadline;
          options.report(
            `${formatFailure(failure)}${retry ? "; retrying on a fresh worker" : ""}`,
          );
          const failed: IWorker = worker;
          worker = null;
          served = 0;
          await stop(failed);
          if (!retry) {
            failures.push(failure);
            break;
          }
        }
      }
    } finally {
      if (worker !== null) await stop(worker);
    }
  }

  const lanes: PromiseSettledResult<void>[] = await Promise.allSettled(
    Array.from({ length: parallel }, drain),
  );
  for (const lane of lanes) if (lane.status === "rejected") throw lane.reason;
  for (const job of options.jobs.slice(next)) {
    const failure: IBakeWorkerFailure = {
      job,
      type: "timeout",
      stage: "queued",
      elapsed: Math.round(performance.now() - started),
      message: "bake budget expired before dispatch",
    };
    failures.push(failure);
    options.report(formatFailure(failure));
  }
  return failures;
}

/**
 * The heap a valid take may need, MiB: the most a worker held after a take it
 * completed, 2,649 MiB in `website` run 48467885836 (2997f68d93), whose
 * workers ran under V8's own limit. Each lane's share is at least this much
 * while the free memory allows; a take that outgrows its share fails in its
 * own lane, as `rescue`'s take, which held about 4 GB, does.
 */
const TAKE_HEAP: number = 2_649;

/**
 * A worker's old-space bound: its lane's share of the free memory, or none
 * when V8's own heap limit, which the workers share with this process through
 * the environment, already lies within the share.
 *
 * @param free The memory free when the queue starts, MiB.
 * @param lanes The workers running at once.
 * @returns The bound in MiB, or `null` for V8's own limit.
 */
function oldSpace(free: number, lanes: number): number | null {
  const share: number = Math.floor(free / lanes);
  return share * 1_048_576 < getHeapStatistics().heap_size_limit
    ? share
    : null;
}

function start(args: readonly string[], env: NodeJS.ProcessEnv | undefined): IWorker {
  const child: ChildProcess = spawn(process.execPath, args, {
    stdio: ["ignore", "inherit", "inherit", "ipc"],
    env,
  });
  // An idle worker can fail before its next take installs the error listener.
  child.on("error", () => {});
  const closed: Promise<void> = new Promise((resolve) =>
    child.once("close", () => resolve()),
  );
  return { child, closed };
}

async function stop(worker: IWorker): Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  try {
    if (worker.child.exitCode === null && worker.child.signalCode === null)
      worker.child.kill("SIGKILL");
    await Promise.race([
      worker.closed,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () =>
            reject(
              new Error(
                `Gallery worker ${worker.child.pid ?? "unknown"} did not close`,
              ),
            ),
          5_000,
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
    // A failed termination is an infrastructure error. Release the parent's
    // handles so its report can reach the build runner.
    if (worker.child.connected) worker.child.disconnect();
    worker.child.unref();
  }
}

function dispatch<Job extends IBakeWorkerJob>(
  child: ChildProcess,
  job: Job,
  queueDeadline: number,
  options: IBakeWorkerOptions<Job>,
): Promise<IBakeWorkerFailure | null> {
  return new Promise((resolve) => {
    const started: number = performance.now();
    let stage: IBakeWorkerFailure["stage"] = "starting";
    let finished: boolean = false;
    let deadline: number = Math.min(
      queueDeadline,
      started + options.startupTimeout,
    );
    function elapsed(): number {
      return Math.round(performance.now() - started);
    }
    function settle(failure: IBakeWorkerFailure | null): void {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      child.off("message", onMessage);
      child.off("error", onError);
      child.off("close", onClose);
      resolve(failure);
    }
    function fail(type: IBakeWorkerFailure["type"], message: string): void {
      return settle({ job, type, message, stage, elapsed: elapsed() });
    }
    function expired(): void {
      return fail(
        "timeout",
        deadline === queueDeadline
          ? "bake budget expired"
          : stage === "starting"
            ? "worker startup budget expired"
            : "take budget expired",
      );
    }
    function onError(error: unknown): void {
      return fail(
        "worker-failure",
        error instanceof Error ? error.message : String(error),
      );
    }
    function onClose(code: number | null, signal: NodeJS.Signals | null): void {
      return fail("worker-failure", `process exited with ${signal ?? code}`);
    }
    function onMessage(message: BakeWorkerMessage): void {
      const received: number = performance.now();
      if (received >= deadline) return expired();
      if (message.key !== job.key)
        return fail("worker-failure", "unexpected result identity");
      if (
        message.type === "stage" &&
        ((stage === "starting" && message.stage === "computing") ||
          (stage === "computing" && message.stage === "encoding"))
      ) {
        stage = message.stage;
        if (stage === "computing") {
          // Loading the compiler and motion modules has its own bound. The
          // take clock starts when the child can actually enter the solve.
          clearTimeout(timer);
          deadline = Math.min(queueDeadline, received + options.takeTimeout);
          timer = setTimeout(expired, deadline - received);
        }
        options.report(`  ${stage} ${job.id} (${elapsed()} ms)`);
      } else if (message.type === "failed") {
        fail("worker-failure", message.message);
      } else if (message.type === "complete" && stage === "encoding") {
        try {
          options.report(
            `  ${options.accept(job, message)} ${job.id} (${elapsed()} ms, heap ${Math.round(message.heap / 1_048_576)} MB)`,
          );
          settle(null);
        } catch (error) {
          onError(error);
        }
      } else {
        fail("worker-failure", "unexpected worker message");
      }
    }
    let timer: NodeJS.Timeout = setTimeout(expired, deadline - started);
    options.report(`  assigned ${job.id} to worker ${child.pid ?? "starting"}`);
    child.on("message", onMessage);
    child.once("error", onError);
    child.once("close", onClose);
    if (deadline <= started) return expired();
    try {
      child.send(job, (error) => {
        if (error !== null) onError(error);
      });
    } catch (error) {
      onError(error);
    }
  });
}

function formatFailure(failure: IBakeWorkerFailure): string {
  return `  ${failure.type} ${failure.job.id} at ${failure.stage} (${failure.elapsed} ms): ${failure.message}`;
}
