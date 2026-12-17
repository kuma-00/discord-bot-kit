import {
    ActionRowBuilder,
    ButtonBuilder,
    type ButtonInteraction,
    ButtonStyle,
} from "discord.js";

/** Outcome of one interaction, with no automatic acknowledgement or side effects. */
export type OwnerAction =
    | "previous"
    | "next"
    | "confirm"
    | "cancel"
    | "denied"
    | "expired"
    | "ignored";

/** Message-local controls. Keep one instance per message and discard on collector end. */
export class OwnerButtons {
    private readonly prefix = crypto.randomUUID();
    private closed = false;
    private readonly deadline: number;
    private index = 0;
    constructor(
        private readonly ownerId: string,
        private readonly pageCount: number = 1,
        timeoutMs = 60000,
    ) {
        if (
            !ownerId ||
            !Number.isSafeInteger(pageCount) ||
            pageCount < 1 ||
            !Number.isSafeInteger(timeoutMs) ||
            timeoutMs < 1
        )
            throw new RangeError("Invalid button session");
        this.deadline = Date.now() + timeoutMs;
    }
    /** Zero-based page for the consumer to render. */
    get page(): number {
        return this.index;
    }
    /** Build fresh controls, disabling unavailable actions. */
    row(): ActionRowBuilder<ButtonBuilder> {
        const row = new ActionRowBuilder<ButtonBuilder>();
        const disabled = this.closed || Date.now() >= this.deadline;
        const button = (
            action: OwnerAction,
            label: string,
            style: ButtonStyle,
            unavailable = false,
        ) =>
            new ButtonBuilder()
                .setCustomId(`${this.prefix}:${action}`)
                .setLabel(label)
                .setStyle(style)
                .setDisabled(disabled || unavailable);
        if (this.pageCount > 1)
            row.addComponents(
                button(
                    "previous",
                    "Previous",
                    ButtonStyle.Secondary,
                    this.index === 0,
                ),
                button(
                    "next",
                    "Next",
                    ButtonStyle.Secondary,
                    this.index === this.pageCount - 1,
                ),
            );
        return row.addComponents(
            button("confirm", "Confirm", ButtonStyle.Success),
            button("cancel", "Cancel", ButtonStyle.Danger),
        );
    }
    /** Check ownership before changing page or consuming a one-shot decision. */
    handle(
        interaction: Pick<ButtonInteraction, "customId"> & {
            readonly user: { readonly id: string };
        },
    ): OwnerAction {
        if (!interaction.customId.startsWith(`${this.prefix}:`))
            return "ignored";
        if (interaction.user.id !== this.ownerId) return "denied";
        if (this.closed || Date.now() >= this.deadline) return "expired";
        const action = interaction.customId.slice(this.prefix.length + 1);
        if (action === "confirm" || action === "cancel") {
            this.closed = true;
            return action;
        }
        if (action === "previous" && this.index > 0) {
            this.index--;
            return action;
        }
        if (action === "next" && this.index < this.pageCount - 1) {
            this.index++;
            return action;
        }
        return "ignored";
    }
}
