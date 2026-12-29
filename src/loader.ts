import type { OpenApiSpec } from "./types.js";

/**
 * Load a JSON string or parsed OpenAPI object with a paths map.
 * YAML is not supported directly — users should use js-yaml to parse YAML before passing.
 */
export function loadSpec(spec: object | string): OpenApiSpec {
  let parsed: unknown = spec;
  if (typeof spec === "string") {
    try {
      parsed = JSON.parse(spec);
    } catch (error) {
      throw new Error(
        "Failed to parse spec string as JSON. For YAML specs, parse with js-yaml first and pass the resulting object.",
        { cause: error }
      );
    }
  }

  const paths =
    typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
      ? (parsed as { paths?: unknown }).paths
      : undefined;
  if (typeof paths !== "object" || paths === null || Array.isArray(paths)) {
    throw new TypeError("Expected an OpenAPI spec with a paths object");
  }
  return parsed as OpenApiSpec;
}
