import { loadConfig } from "./load-config.ts";
import type { ConfigDefinition, ConfigSchema } from "./types.ts";
/** CLI entry point for consumer scripts. Returns an exit code without creating or migrating files on disk. */
export async function runConfigCheck<T extends ConfigSchema<unknown>>(
    definition: ConfigDefinition<T>,
    args: readonly string[] = Bun.argv.slice(2),
): Promise<number> {
    if (args.length > 1) {
        console.error("Expected at most one config path");
        return 2;
    }
    try {
        const { file, onDiagnostic: _, ...options } = definition;
        await loadConfig({
            ...options,
            file: args[0] ?? file?.path ?? "config.yaml",
            onValidationError: "throw",
            readOnly: true,
        });
        return 0;
    } catch {
        console.error("Configuration validation failed");
        return 1;
    }
}
