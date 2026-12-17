import { expect, test } from "bun:test";
import { OwnerButtons, replaceApplicationCommands } from "../src/index.ts";

test("owner-only navigation and one-shot confirmation", () => {
    const buttons = new OwnerButtons("user", 2);
    const ids = buttons
        .row()
        .toJSON()
        .components.map((c) => ("custom_id" in c ? c.custom_id : ""));
    const click = (i: number, id = "user") =>
        buttons.handle({ user: { id }, customId: ids[i] ?? "" });
    expect(click(1, "other")).toBe("denied");
    expect(click(2, "other")).toBe("denied");
    expect(buttons.page).toBe(0);
    expect(click(1)).toBe("next");
    expect(buttons.page).toBe(1);
    expect(click(1)).toBe("ignored");
    expect(click(2)).toBe("confirm");
    expect(click(2)).toBe("expired");
});
test("registration targets exactly one explicit scope", async () => {
    const calls: string[] = [];
    const rest = {
        put: async (path: string) => {
            calls.push(path);
        },
    };
    await replaceApplicationCommands(
        rest,
        { scope: "guild", applicationId: "1", guildId: "2" },
        [],
    );
    await replaceApplicationCommands(
        rest,
        { scope: "global", applicationId: "1" },
        [],
    );
    await expect(
        replaceApplicationCommands(
            rest,
            { scope: "guild", applicationId: "1", guildId: "" },
            [],
        ),
    ).rejects.toThrow();
    expect(calls).toEqual([
        "/applications/1/guilds/2/commands",
        "/applications/1/commands",
    ]);
});
