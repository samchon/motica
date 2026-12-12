/**
 * The forms `automovie motion-take` admits, one per mode: `save` requires the
 * output second and takes an optional entry and side, while `open` and
 * `branch` take only their module and artifact. The command prints them when
 * it refuses its arguments, and `--help` shows each as a usage line.
 */
export const MOTION_TAKE_FORMS: readonly string[] = [
  "automovie motion-take save <source-module> <new-artifact> <output-seconds> [entry] [before|after]",
  "automovie motion-take open <source-module> <artifact>",
  "automovie motion-take branch <branch-source-module> <new-artifact>",
];
