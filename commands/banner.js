const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const { isBlocked } = require('../utils/blockedManager');

module.exports = {
    name: "banner",
    description: "Muestra el banner de un usuario o del servidor",
    aliases: ["bn"],
    cooldown: 3,
    data: new SlashCommandBuilder()
        .setName("banner")
        .setDescription("Muestra el banner de un usuario o del servidor")
        .addSubcommand(subcommand =>
            subcommand
                .setName("user")
                .setDescription("Muestra el banner de un usuario")
                .addUserOption(option => option.setName("usuario").setDescription("Usuario del que quieres ver el banner").setRequired(false))
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName("server")
                .setDescription("Muestra el banner del servidor")
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName("id")
                .setDescription("Muestra el banner de un usuario mediante su ID")
                .addStringOption(option => option.setName("userid").setDescription("ID del usuario").setRequired(true))
        ),

    async execute(message, args, client) {
        try {
            // Comprobar si el mensaje es una respuesta a otro mensaje
            if (message.reference && message.reference.messageId) {
                try {
                    const repliedMsg = await message.channel.messages.fetch(message.reference.messageId);
                    const target = repliedMsg.author;
                    await this.showBannerEmbed(message, target, client, false);
                    return;
                } catch (error) {
                    console.error("Error al obtener mensaje respondido:", error);
                    await message.reply("❌ No se pudo obtener el mensaje respondido.");
                    return;
                }
            }

            // Si el primer argumento es "server", mostrar banner del servidor
            if (args[0] && args[0].toLowerCase() === "server") {
                await this.showServerBannerEmbed(message, client, false);
                return;
            }

            // Si el primer argumento parece ser un ID de usuario
            if (args[0] && /^\d{17,19}$/.test(args[0])) {
                try {
                    const user = await client.users.fetch(args[0], { force: true });
                    await this.showBannerEmbed(message, user, client, false);
                    return;
                } catch (error) {
                    console.error("Error al buscar usuario por ID:", error);
                    await message.reply("❌ No se encontró ningún usuario con esa ID.");
                    return;
                }
            }

            // Obtener el usuario objetivo (mencionado o el autor)
            const target = message.mentions.users.first() || message.author;

            // Verificar bloqueos
            if (target.id !== message.author.id) {
                if (isBlocked(message.author.id, target.id)) {
                    return message.reply(`[❌] Has bloqueado al usuario ${target.tag}, por lo tanto no puedes ver su banner.`);
                }
                if (isBlocked(target.id, message.author.id)) {
                    return message.reply(`[❌] No puedes ver el banner de ${target.tag} porque te ha bloqueado.`);
                }
            }

            // Forzar fetch para obtener el banner
            const fetchedUser = await client.users.fetch(target.id, { force: true });
            await this.showBannerEmbed(message, fetchedUser, client, false);
        } catch (error) {
            console.error("Error en execute del comando banner:", error);
            await message.reply("❌ Ocurrió un error al procesar el comando.");
        }
    },

    async slashExecute(interaction, client) {
        try {
            const subcommand = interaction.options.getSubcommand();

            if (subcommand === "server") {
                await this.showServerBannerEmbed(interaction, client, true);
                return;
            }

            if (subcommand === "id") {
                const userId = interaction.options.getString("userid");

                // Validar formato de ID
                if (!/^\d{17,19}$/.test(userId)) {
                    return interaction.reply({
                        content: "❌ El ID proporcionado no tiene un formato válido.",
                        ephemeral: true
                    });
                }

                try {
                    const user = await client.users.fetch(userId, { force: true });

                    // Verificar bloqueos
                    if (user.id !== interaction.user.id) {
                        if (isBlocked(interaction.user.id, user.id)) {
                            return interaction.reply({
                                content: `[❌] Has bloqueado al usuario ${user.tag}, por lo tanto no puedes ver su banner.`,
                                ephemeral: true
                            });
                        }
                        if (isBlocked(user.id, interaction.user.id)) {
                            return interaction.reply({
                                content: `[❌] No puedes ver el banner de ${user.tag} porque te ha bloqueado.`,
                                ephemeral: true
                            });
                        }
                    }

                    await this.showBannerEmbed(interaction, user, client, true);
                } catch (error) {
                    console.error("Error al buscar usuario por ID en slash:", error);
                    await interaction.reply({
                        content: "❌ No se encontró ningún usuario con esa ID.",
                        ephemeral: true
                    });
                }
                return;
            }

            // Obtener el usuario objetivo (mencionado o el autor)
            const targetUser = interaction.options.getUser("usuario") || interaction.user;

            // Verificar bloqueos
            if (targetUser.id !== interaction.user.id) {
                if (isBlocked(interaction.user.id, targetUser.id)) {
                    return interaction.reply({
                        content: `[❌] Has bloqueado al usuario ${targetUser.tag}, por lo tanto no puedes ver su banner.`,
                        ephemeral: true
                    });
                }
                if (isBlocked(targetUser.id, interaction.user.id)) {
                    return interaction.reply({
                        content: `[❌] No puedes ver el banner de ${targetUser.tag} porque te ha bloqueado.`,
                        ephemeral: true
                    });
                }
            }

            // Forzar fetch para obtener el banner
            const fetchedUser = await client.users.fetch(targetUser.id, { force: true });
            await this.showBannerEmbed(interaction, fetchedUser, client, true);
        } catch (error) {
            console.error("Error en slashExecute del comando banner:", error);
            await interaction.reply({
                content: "❌ Ocurrió un error al procesar el comando.",
                ephemeral: true
            });
        }
    },

    // Método para mostrar banner del usuario
    async showBannerEmbed(context, user, client, isInteraction = false, showingServerBanner = false) {
        try {
            if (!user || !user.id) {
                throw new Error("Usuario inválido");
            }

            const BANNER_SIZE = 1024;
            let bannerURL, title, description;
            let hasServerBanner = false;
            let member = null;

            // Verificar si el usuario tiene banner del servidor
            if (context.guild) {
                try {
                    member = context.guild.members.cache.get(user.id);
                    if (!member) {
                        member = await context.guild.members.fetch(user.id).catch(() => null);
                    }
                    // En D.js v14, el banner del miembro es miembro.banner
                    hasServerBanner = member && member.banner !== null;
                } catch (error) {
                    hasServerBanner = false;
                }
            }

            // Determinar qué banner mostrar
            if (showingServerBanner && hasServerBanner && member) {
                bannerURL = member.bannerURL({ size: BANNER_SIZE });
                title = `🖼️ Banner del servidor de ${user.username}`;
                description = `Este es el banner personalizado de ${user.username} en este servidor.`;
            } else {
                // El banner global del usuario
                bannerURL = user.bannerURL({ size: BANNER_SIZE, extension: 'png', forceStatic: false });
                title = `🖼️ Banner de ${user.username}`;
                description = `Este es el banner global de ${user.username}.`;
            }

            if (!bannerURL) {
                const noBannerMsg = showingServerBanner
                    ? `⚠️ ${user.username} no tiene un banner personalizado en este servidor.`
                    : `⚠️ ${user.username} no tiene un banner global configurado.`;

                if (isInteraction) {
                    await context.reply({ content: noBannerMsg, ephemeral: true });
                } else {
                    await context.channel.send(noBannerMsg);
                }
                return;
            }

            const embed = new EmbedBuilder()
                .setColor("#2F3136")
                .setTitle(title)
                .setDescription(description)
                .setImage(bannerURL)
                .setFooter({
                    text: `ID: ${user.id} • Solicitado por ${isInteraction ? context.user.username : context.author.username}`,
                    iconURL: isInteraction ? context.user.displayAvatarURL({ size: 32 }) : context.author.displayAvatarURL({ size: 32 })
                })
                .setTimestamp();

            const row = new ActionRowBuilder();

            if (showingServerBanner && hasServerBanner) {
                row.addComponents(
                    new ButtonBuilder()
                        .setCustomId(`banner_user_${user.id}_${isInteraction ? context.user.id : context.author.id}`)
                        .setLabel("Ver banner original")
                        .setStyle(ButtonStyle.Primary)
                        .setEmoji("👤")
                );
            } else if (hasServerBanner && !showingServerBanner) {
                row.addComponents(
                    new ButtonBuilder()
                        .setCustomId(`banner_server_${user.id}_${isInteraction ? context.user.id : context.author.id}`)
                        .setLabel("Ver banner del servidor")
                        .setStyle(ButtonStyle.Primary)
                        .setEmoji("🖼️")
                );
            }

            const components = row.components.length > 0 ? [row] : [];

            if (isInteraction) {
                if (context.deferred || context.replied) {
                    await context.editReply({ embeds: [embed], components });
                } else {
                    await context.reply({ embeds: [embed], components });
                }
            } else {
                await context.channel.send({ embeds: [embed], components });
            }
        } catch (error) {
            console.error("❌ [ERROR] Error al mostrar banner:", error);
            const errorMessage = "❌ Ocurrió un error al mostrar el banner. Por favor, inténtalo de nuevo.";

            if (isInteraction) {
                if (context.deferred) {
                    await context.editReply({ content: errorMessage }).catch(() => { });
                } else {
                    await context.reply({ content: errorMessage, ephemeral: true }).catch(() => { });
                }
            } else {
                await context.channel.send(errorMessage).catch(() => { });
            }
        }
    },

    async showServerBannerEmbed(context, client, isInteraction = false) {
        try {
            const guild = context.guild;

            if (!guild.banner) {
                const noBannerMessage = "⚠️ Este servidor no tiene un banner configurado.";

                if (isInteraction) {
                    await context.reply({ content: noBannerMessage, ephemeral: true });
                } else {
                    await context.channel.send(noBannerMessage);
                }
                return;
            }

            const bannerURL = guild.bannerURL({ size: 1024, extension: 'png', forceStatic: false });

            const embed = new EmbedBuilder()
                .setColor("#2F3136")
                .setTitle(`🖼️ Banner del servidor ${guild.name}`)
                .setDescription(`Este es el banner oficial del servidor **${guild.name}**.`)
                .setImage(bannerURL)
                .setFooter({
                    text: `ID: ${guild.id} • Solicitado por ${isInteraction ? context.user.username : context.author.username}`,
                    iconURL: isInteraction ? context.user.displayAvatarURL({ size: 32 }) : context.author.displayAvatarURL({ size: 32 })
                })
                .setTimestamp();

            if (isInteraction) {
                await context.reply({ embeds: [embed] });
            } else {
                await context.channel.send({ embeds: [embed] });
            }
        } catch (error) {
            console.error("❌ [ERROR] Error al mostrar banner del servidor:", error);
            const errorMessage = "❌ Ocurrió un error al mostrar el banner del servidor. Por favor, inténtalo de nuevo.";

            if (isInteraction) {
                await context.reply({ content: errorMessage, ephemeral: true }).catch(() => { });
            } else {
                await context.channel.send(errorMessage).catch(() => { });
            }
        }
    },

    async handleButton(interaction, client) {
        try {
            if (!interaction.customId || !interaction.customId.startsWith("banner_")) {
                return;
            }

            const [action, type, userId, ownerId] = interaction.customId.split("_");

            if (action !== "banner" || !userId) {
                return;
            }

            if (interaction.user.id !== ownerId) {
                await interaction.reply({
                    content: "❌ Solo la persona que ejecutó el comando puede usar este botón.",
                    ephemeral: true
                });
                return;
            }

            await interaction.deferUpdate();

            const user = await client.users.fetch(userId, { force: true });

            if (interaction.user.id !== user.id) {
                if (isBlocked(interaction.user.id, user.id)) {
                    return interaction.followUp({
                        content: `[❌] Has bloqueado al usuario ${user.tag}, por lo tanto no puedes ver su banner.`,
                        ephemeral: true
                    });
                }
                if (isBlocked(user.id, interaction.user.id)) {
                    return interaction.followUp({
                        content: `[❌] No puedes ver el banner de ${user.tag} porque te ha bloqueado.`,
                        ephemeral: true
                    });
                }
            }

            if (type === "server") {
                await this.showBannerEmbed(interaction, user, client, true, true);
            } else if (type === "user") {
                await this.showBannerEmbed(interaction, user, client, true, false);
            }

        } catch (error) {
            console.error("❌ [ERROR] Error al manejar botón de banner:", error);
            try {
                if (interaction.deferred) {
                    await interaction.editReply({
                        content: "❌ Ocurrió un error al procesar esta acción.",
                        components: []
                    });
                } else {
                    await interaction.reply({
                        content: "❌ Ocurrió un error al procesar esta acción.",
                        ephemeral: true
                    });
                }
            } catch (followUpError) {
                console.error("❌ [ERROR] Error al enviar mensaje de error:", followUpError);
            }
        }
    }
};