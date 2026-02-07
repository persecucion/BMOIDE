const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ChannelType } = require('discord.js');
const fs = require('fs');
const path = require('path');

const AI_CHANNELS_PATH = path.join(__dirname, '..', 'data', 'ai_channels.json');

// Cargar datos de canales AI
function loadAIChannels() {
    try {
        if (fs.existsSync(AI_CHANNELS_PATH)) {
            const data = fs.readFileSync(AI_CHANNELS_PATH, 'utf8');
            return JSON.parse(data);
        }
    } catch (error) {
        console.error('Error al cargar ai_channels.json:', error);
    }
    return { guilds: {} };
}

// Guardar datos de canales AI
function saveAIChannels(data) {
    try {
        fs.writeFileSync(AI_CHANNELS_PATH, JSON.stringify(data, null, 2), 'utf8');
        return true;
    } catch (error) {
        console.error('Error al guardar ai_channels.json:', error);
        return false;
    }
}

module.exports = {
    name: 'ia',
    description: 'Gestiona el chat AI de BMO en canales específicos',

    data: new SlashCommandBuilder()
        .setName('ia')
        .setDescription('Gestiona el chat AI de BMO')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
        .addSubcommand(subcommand =>
            subcommand
                .setName('enable')
                .setDescription('Activa el chat AI en un canal')
                .addChannelOption(option =>
                    option
                        .setName('canal')
                        .setDescription('Canal donde activar el chat AI')
                        .addChannelTypes(ChannelType.GuildText)
                        .setRequired(true)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('disable')
                .setDescription('Desactiva el chat AI en un canal')
                .addChannelOption(option =>
                    option
                        .setName('canal')
                        .setDescription('Canal donde desactivar el chat AI')
                        .addChannelTypes(ChannelType.GuildText)
                        .setRequired(true)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('status')
                .setDescription('Muestra los canales con chat AI activo')
        ),

    async execute(interactionOrMessage, args) {
        let subcommand;
        let channel;
        let guildId;
        let member;
        let replyFunction;

        // Determinar si es interacción o mensaje
        const isInteraction = interactionOrMessage.isCommand?.() || interactionOrMessage.isChatInputCommand?.();

        if (isInteraction) {
            subcommand = interactionOrMessage.options.getSubcommand();
            channel = interactionOrMessage.options.getChannel('canal');
            guildId = interactionOrMessage.guild.id;
            member = interactionOrMessage.member;
            replyFunction = (opts) => interactionOrMessage.reply(opts);
        } else {
            // Manejo de mensaje
            if (!args || args.length === 0) {
                return interactionOrMessage.reply('❌ Uso: `g!ia <enable|disable|status> [canal]`');
            }
            subcommand = args[0].toLowerCase();
            guildId = interactionOrMessage.guild.id;
            member = interactionOrMessage.member;
            replyFunction = (opts) => interactionOrMessage.reply(opts);

            if (args[1]) {
                const channelId = args[1].replace(/[<#>]/g, '');
                channel = interactionOrMessage.guild.channels.cache.get(channelId);
            }
        }

        // Validación de subcomandos
        if (!['enable', 'disable', 'status'].includes(subcommand)) {
            if (isInteraction) return replyFunction({ content: '❌ Subcomando inválido.', ephemeral: true });
            return replyFunction('❌ Subcomando inválido. Usa: `enable`, `disable` o `status`');
        }

        // Verificar staff
        const config = require('../config');
        if (!member.roles.cache.has(config.staffRoleId)) {
            const embed = new EmbedBuilder()
                .setColor('#ff4757')
                .setTitle('❌ Acceso Denegado')
                .setDescription('Solo los miembros del staff pueden gestionar el chat AI.');

            return replyFunction(isInteraction ? { embeds: [embed], ephemeral: true } : { embeds: [embed] });
        }

        // Cargar datos
        const aiData = loadAIChannels();
        if (!aiData.guilds[guildId]) {
            aiData.guilds[guildId] = {
                enabledChannels: [],
                settings: {
                    maxContextMessages: 10,
                    cooldownSeconds: 3,
                    personality: 'friendly'
                }
            };
        }

        const guildData = aiData.guilds[guildId];

        if (subcommand === 'enable') {
            if (!channel) return replyFunction(isInteraction ? { content: '❌ Debes especificar un canal válido.', ephemeral: true } : '❌ Debes especificar un canal válido.');

            if (guildData.enabledChannels.includes(channel.id)) {
                return replyFunction(isInteraction ? {
                    embeds: [
                        new EmbedBuilder()
                            .setColor('#ff9800')
                            .setTitle('⚠️ Chat AI ya activo')
                            .setDescription(`El chat AI ya está activo en ${channel}.`)
                    ],
                    ephemeral: true
                } : {
                    embeds: [
                        new EmbedBuilder()
                            .setColor('#ff9800')
                            .setTitle('⚠️ Chat AI ya activo')
                            .setDescription(`El chat AI ya está activo en ${channel}.`)
                    ]
                });
            }

            guildData.enabledChannels.push(channel.id);

            if (saveAIChannels(aiData)) {
                return replyFunction({
                    embeds: [
                        new EmbedBuilder()
                            .setColor('#00d9c0')
                            .setTitle('✅ Chat AI Activado')
                            .setDescription(`El chat AI de BMO ha sido activado en ${channel}.\n\n💡 Ahora BMO responderá automáticamente a los mensajes en ese canal.`)
                            .addFields(
                                { name: '⚙️ Configuración', value: `Cooldown: ${guildData.settings.cooldownSeconds}s\nContexto: ${guildData.settings.maxContextMessages} mensajes`, inline: true }
                            )
                            .setFooter({ text: 'Usa /ia disable para desactivar' })
                    ]
                });
            } else {
                return replyFunction(isInteraction ? { content: '❌ Error al guardar.', ephemeral: true } : '❌ Error al guardar.');
            }
        }

        if (subcommand === 'disable') {
            if (!channel) return replyFunction(isInteraction ? { content: '❌ Debes especificar un canal válido.', ephemeral: true } : '❌ Debes especificar un canal válido.');

            const index = guildData.enabledChannels.indexOf(channel.id);
            if (index === -1) {
                return replyFunction(isInteraction ? {
                    embeds: [
                        new EmbedBuilder()
                            .setColor('#ff9800')
                            .setTitle('⚠️ Chat AI no activo')
                            .setDescription(`El chat AI no está activo en ${channel}.`)
                    ],
                    ephemeral: true
                } : {
                    embeds: [
                        new EmbedBuilder()
                            .setColor('#ff9800')
                            .setTitle('⚠️ Chat AI no activo')
                            .setDescription(`El chat AI no está activo en ${channel}.`)
                    ]
                });
            }

            guildData.enabledChannels.splice(index, 1);

            if (saveAIChannels(aiData)) {
                return replyFunction({
                    embeds: [
                        new EmbedBuilder()
                            .setColor('#00d9c0')
                            .setTitle('✅ Chat AI Desactivado')
                            .setDescription(`El chat AI de BMO ha sido desactivado en ${channel}.`)
                            .setFooter({ text: 'Usa /ia enable para reactivar' })
                    ]
                });
            } else {
                return replyFunction(isInteraction ? { content: '❌ Error al guardar.', ephemeral: true } : '❌ Error al guardar.');
            }
        }

        if (subcommand === 'status') {
            const enabledChannels = guildData.enabledChannels;

            const embed = new EmbedBuilder()
                .setColor('#00d9c0')
                .setTitle('🤖 Estado del Chat AI de BMO')
                .setTimestamp();

            if (enabledChannels.length === 0) {
                embed.setDescription('No hay canales con chat AI activo en este servidor.');
            } else {
                const channelList = enabledChannels
                    .map(id => `• <#${id}>`)
                    .join('\n');

                embed.setDescription(`**Canales activos (${enabledChannels.length})**:\n${channelList}`);
                embed.addFields(
                    {
                        name: '⚙️ Configuración Global',
                        value: `Cooldown: ${guildData.settings.cooldownSeconds}s\nContexto: ${guildData.settings.maxContextMessages} mensajes\nPersonalidad: ${guildData.settings.personality}`,
                        inline: false
                    }
                );
            }

            return replyFunction({ embeds: [embed] });
        }
    },

    async slashExecute(interaction) {
        return this.execute(interaction);
    }
};
