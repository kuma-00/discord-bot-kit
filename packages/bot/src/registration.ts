import {
    type REST,
    type RESTPostAPIApplicationCommandsJSONBody,
    Routes,
} from "discord.js";

/** Choose a single registration scope explicitly. */
export type RegistrationTarget = { readonly applicationId: string } & (
    | { readonly scope: "global" }
    | { readonly scope: "guild"; readonly guildId: string }
);

/** Replace the full command list in one scope. Pass [] explicitly to clear it. */
export async function replaceApplicationCommands(
    rest: Pick<REST, "put">,
    target: RegistrationTarget,
    commands: readonly RESTPostAPIApplicationCommandsJSONBody[],
): Promise<void> {
    const valid = (id: string) => /^[1-9][0-9]{0,19}$/.test(id);
    if (!valid(target.applicationId))
        throw new TypeError("Invalid application ID");
    if (target.scope === "global") {
        await rest.put(Routes.applicationCommands(target.applicationId), {
            body: commands,
        });
    } else if (target.scope === "guild" && valid(target.guildId)) {
        await rest.put(
            Routes.applicationGuildCommands(
                target.applicationId,
                target.guildId,
            ),
            { body: commands },
        );
    } else throw new TypeError("Invalid registration scope");
}
