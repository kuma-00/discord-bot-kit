import { ConfigError } from "./errors.ts";
import type { EnvironmentBinding, LoadConfigOptions } from "./types.ts";
/** Resolve bindings once, before checking templates and recording redaction paths. */
export function resolveBindings(
    options: Pick<LoadConfigOptions<unknown>, "bindings" | "dynamicBindings">,
    env: Readonly<Record<string, string | undefined>>,
): EnvironmentBinding[] {
    let dynamic: readonly EnvironmentBinding[];
    try {
        dynamic = options.dynamicBindings?.(env) ?? [];
    } catch {
        throw new ConfigError(
            "Unable to resolve environment bindings",
            "environment",
        );
    }
    return [...(options.bindings ?? []), ...dynamic].map((binding) =>
        binding.secretFile ? { ...binding, secret: true } : binding,
    );
}
