/** Stock Three entry points used to admit CPU geometry and ray methods. */
export type ICameraThreeRuntime = Pick<
  typeof import("three"),
  | "Object3D"
  | "Mesh"
  | "Material"
  | "BufferGeometry"
  | "BufferAttribute"
  | "MeshBasicMaterial"
  | "MeshStandardMaterial"
  | "MeshPhysicalMaterial"
  | "MeshLambertMaterial"
  | "MeshPhongMaterial"
>;
