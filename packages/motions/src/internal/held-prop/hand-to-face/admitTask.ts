import type {
  IAutoMovieMotionHumanHandToFace,
  IAutoMovieMotionHumanHandToFaceTask,
} from "@automovie/interface";

/**
 * Resolve a table name to its tagged task.
 */
export function admitTask(
  input: IAutoMovieMotionHumanHandToFace.TaskInput,
): IAutoMovieMotionHumanHandToFaceTask {
  return typeof input === "string" ? { type: "named", name: input } : input;
}
