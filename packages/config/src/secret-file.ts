import { constants } from "node:fs";
import { open } from "node:fs/promises";
import { ConfigError } from "./errors.ts";

/** POSIX secret-file policy. Defaults to a regular 0600 file of at most 64 KiB. */
export interface SecretFileOptions {
    readonly requireMode0600?: boolean;
    readonly rejectSymlink?: boolean;
    readonly maxBytes?: number;
}

/** Read a regular file through one descriptor. Strip one trailing line ending. */
export async function readSecretFile(
    path: string,
    options: SecretFileOptions = {},
): Promise<string> {
    try {
        const limit = options.maxBytes ?? 65536;
        if (!Number.isSafeInteger(limit) || limit < 1) throw new RangeError();
        const noFollow = options.rejectSymlink !== false;
        if (noFollow && !constants.O_NOFOLLOW) throw new Error();
        const file = await open(
            path,
            constants.O_RDONLY |
                constants.O_NONBLOCK |
                (noFollow ? constants.O_NOFOLLOW : 0),
        );
        try {
            const info = await file.stat();
            if (
                !info.isFile() ||
                (options.requireMode0600 !== false &&
                    (info.mode & 0o7777) !== 0o600) ||
                info.size > limit
            )
                throw new Error();
            const bytes = new Uint8Array(info.size + 1);
            let offset = 0;
            while (offset < bytes.length) {
                const { bytesRead } = await file.read(
                    bytes,
                    offset,
                    bytes.length - offset,
                    null,
                );
                if (!bytesRead) break;
                offset += bytesRead;
            }
            if (offset !== info.size) throw new Error();
            return new TextDecoder("utf-8", { fatal: true })
                .decode(bytes.subarray(0, offset))
                .replace(/\r?\n$/, "");
        } finally {
            await file.close();
        }
    } catch {
        throw new ConfigError("Unable to read secret file", "file");
    }
}
