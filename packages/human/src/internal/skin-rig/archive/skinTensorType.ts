/** Physical vertices use -1 for null. Every other field keeps its exact values. */
export function skinTensorType(key: string): "I32" | "F64" | null {
  switch (key) {
    case "indices":
    case "boneIndices":
    case "vertexRegions":
    case "vertices":
      return "I32";
    case "positions":
    case "normals":
    case "uvs":
    case "colors":
    case "reliefWeights":
    case "weights":
    case "coordinates":
    case "centres":
    case "radii":
    case "alphas":
    case "betas":
    case "bounds":
      return "F64";
    default:
      return null;
  }
}
