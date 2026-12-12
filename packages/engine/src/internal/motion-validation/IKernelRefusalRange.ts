/** A kernel's measured limits before they are attached to a public error. */
export interface IKernelRefusalRange {
  type: "range";
  minimum: number | null;
  maximum: number | null;
  unit: string;
}
