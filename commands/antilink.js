const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
  PermissionFlagsBits,
} = require("discord.js")
const {
  getAntilinkSettings,
  setAntilinkSettings,
  addWhitelistedUser,
  removeWhitelistedUser,
  getWhitelistedUsers,
  addWhitelistedChannel,
  removeWhitelistedChannel,
  getWhitelistedChannels,
} = require("../utils/antilinkManager")
const config = require("../config")

module.exports = {
  name: "antilink",
  description: "Sistema antilink profesional con múltiples configuraciones y opciones avanzadas.",
  async execute(message, args) {
    const staffRoleId = config.staffRoleId

    // Verificar permisos - solo staff puede usar este comando
    if (!message.member.roles.cache.has(staffRoleId)) {
      const noPermEmbed = new EmbedBuilder()
        .setColor("#e74c3c")
        .setTitle("❌ Sin Permisos")
        .setDescription("Solo los miembros del staff pueden usar este comando.")
        .setFooter({ text: "Sistema Antilink Profesional" })
        .setTimestamp()

      return message.reply({ embeds: [noPermEmbed] })
    }

    // Si no hay argumentos, mostrar panel principal
    if (!args.length) {
      return this.showMainPanel(message)
    }

    const subcommand = args[0].toLowerCase()

    switch (subcommand) {
      case "on":
      case "enable":
        return this.toggleAntilink(message, true)
      case "off":
      case "disable":
        return this.toggleAntilink(message, false)
      case "config":
      case "settings":
        return this.showConfigPanel(message)
      case "whitelist":
        return this.handleWhitelist(message, args.slice(1))
      case "channels":
        return this.handleChannels(message, args.slice(1))
      case "test":
        return this.testAntilink(message)
      case "stats":
        return this.showStats(message)
      default:
        return this.showMainPanel(message)
    }
  },

  async showMainPanel(message) {
    const settings = getAntilinkSettings(message.guild.id)

    const mainEmbed = new EmbedBuilder()
      .setColor(settings.enabled ? "#2ecc71" : "#e74c3c")
      .setTitle("🛡️ Sistema Antilink Profesional")
      .setDescription("Panel de control principal del sistema antilink")
      .addFields(
        {
          name: "📊 Estado Actual",
          value: settings.enabled ? "✅ **Activado**" : "❌ **Desactivado**",
          inline: true,
        },
        {
          name: "🔗 Enlaces Bloqueados",
          value: `${settings.blockedLinks.length} tipos`,
          inline: true,
        },
        {
          name: "👥 Usuarios en Whitelist",
          value: `${settings.whitelistedUsers.length} usuarios`,
          inline: true,
        },
        {
          name: "📝 Canales Excluidos",
          value: `${settings.whitelistedChannels.length} canales`,
          inline: true,
        },
        {
          name: "⚡ Acción por Defecto",
          value: this.getActionText(settings.defaultAction),
          inline: true,
        },
        {
          name: "📈 Enlaces Bloqueados Hoy",
          value: `${settings.stats?.today || 0} enlaces`,
          inline: true,
        },
      )
      .addFields({
        name: "🎯 Tipos de Enlaces Detectados",
        value:
          settings.blockedLinks
            .map((link) => `• ${this.getLinkTypeEmoji(link)} ${this.getLinkTypeName(link)}`)
            .join("\n") || "Ninguno configurado",
        inline: false,
      })
      .setFooter({
        text: `Sistema creado para ${message.guild.name} • Versión 2.0 Pro`,
        iconURL: message.guild.iconURL({ dynamic: true }),
      })
      .setTimestamp()

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("toggle_antilink")
        .setLabel(settings.enabled ? "🔴 Desactivar" : "🟢 Activar")
        .setStyle(settings.enabled ? ButtonStyle.Danger : ButtonStyle.Success),
      new ButtonBuilder().setCustomId("config_antilink").setLabel("⚙️ Configurar").setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId("whitelist_antilink").setLabel("👥 Whitelist").setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId("stats_antilink").setLabel("📊 Estadísticas").setStyle(ButtonStyle.Secondary),
    )

    const response = await message.reply({ embeds: [mainEmbed], components: [row] })
    this.handleMainPanelInteractions(response, message)
  },

  async showConfigPanel(message) {
    const settings = getAntilinkSettings(message.guild.id)

    const configEmbed = new EmbedBuilder()
      .setColor("#3498db")
      .setTitle("⚙️ Configuración Antilink")
      .setDescription("Configura los tipos de enlaces a bloquear y las acciones")
      .addFields(
        {
          name: "🔗 Tipos de Enlaces",
          value: this.getAllLinkTypes()
            .map((type) => {
              const isEnabled = settings.blockedLinks.includes(type)
              return `${isEnabled ? "✅" : "❌"} ${this.getLinkTypeEmoji(type)} ${this.getLinkTypeName(type)}`
            })
            .join("\n"),
          inline: true,
        },
        {
          name: "⚡ Acciones Disponibles",
          value: [
            `${settings.defaultAction === "delete" ? "🔸" : "▫️"} Eliminar mensaje`,
            `${settings.defaultAction === "warn" ? "🔸" : "▫️"} Advertir usuario`,
            `${settings.defaultAction === "timeout" ? "🔸" : "▫️"} Timeout (5 min)`,
            `${settings.defaultAction === "kick" ? "🔸" : "▫️"} Expulsar usuario`,
            `${settings.defaultAction === "ban" ? "🔸" : "▫️"} Banear usuario`,
          ].join("\n"),
          inline: true,
        },
      )
      .addFields({
        name: "📋 Configuraciones Adicionales",
        value: [
          `🔄 **Auto-delete:** ${settings.autoDelete ? "Activado" : "Desactivado"}`,
          `📢 **Notificar Staff:** ${settings.notifyStaff ? "Activado" : "Desactivado"}`,
          `📊 **Logs Detallados:** ${settings.detailedLogs ? "Activado" : "Desactivado"}`,
          `⚠️ **Advertencias Máximas:** ${settings.maxWarnings || 3}`,
          `⏱️ **Timeout Duración:** ${settings.timeoutDuration || 5} minutos`,
        ].join("\n"),
        inline: false,
      })
      .setFooter({ text: "Usa los botones para modificar la configuración" })
      .setTimestamp()

    const row1 = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId("config_links").setLabel("🔗 Tipos de Enlaces").setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId("config_actions").setLabel("⚡ Acciones").setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId("config_advanced").setLabel("🔧 Avanzado").setStyle(ButtonStyle.Secondary),
    )

    const row2 = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId("back_main").setLabel("◀️ Volver").setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId("reset_config").setLabel("🔄 Resetear").setStyle(ButtonStyle.Danger),
    )

    const response = await message.reply({ embeds: [configEmbed], components: [row1, row2] })
    this.handleConfigPanelInteractions(response, message)
  },

  async toggleAntilink(message, enable) {
    const settings = getAntilinkSettings(message.guild.id)
    settings.enabled = enable
    setAntilinkSettings(message.guild.id, settings)

    const toggleEmbed = new EmbedBuilder()
      .setColor(enable ? "#2ecc71" : "#e74c3c")
      .setTitle(`🛡️ Antilink ${enable ? "Activado" : "Desactivado"}`)
      .setDescription(`El sistema antilink ha sido **${enable ? "activado" : "desactivado"}** correctamente.`)
      .addFields({
        name: enable ? "✅ Sistema Activo" : "❌ Sistema Inactivo",
        value: enable
          ? "El bot ahora bloqueará automáticamente los enlaces configurados."
          : "El bot ya no bloqueará enlaces hasta que lo reactives.",
        inline: false,
      })
      .setFooter({
        text: `Configurado por ${message.author.tag}`,
        iconURL: message.author.displayAvatarURL({ dynamic: true }),
      })
      .setTimestamp()

    return message.reply({ embeds: [toggleEmbed] })
  },

  async handleWhitelist(message, args) {
    if (!args.length) {
      return this.showWhitelistPanel(message)
    }

    const action = args[0].toLowerCase()
    const settings = getAntilinkSettings(message.guild.id)

    switch (action) {
      case "add":
        if (!args[1]) {
          return message.reply("❌ Debes mencionar un usuario o proporcionar su ID.")
        }

        const userToAdd = await this.resolveUser(message, args.slice(1))
        if (!userToAdd) {
          return message.reply("❌ No se pudo encontrar el usuario especificado.")
        }

        if (settings.whitelistedUsers.includes(userToAdd.id)) {
          return message.reply(`❌ ${userToAdd.tag} ya está en la whitelist.`)
        }

        addWhitelistedUser(message.guild.id, userToAdd.id)

        const addEmbed = new EmbedBuilder()
          .setColor("#2ecc71")
          .setTitle("✅ Usuario Agregado a Whitelist")
          .setDescription(`**${userToAdd.tag}** ha sido agregado a la whitelist del antilink.`)
          .addFields({
            name: "👤 Usuario",
            value: `${userToAdd.tag} (${userToAdd.id})`,
            inline: true,
          })
          .setThumbnail(userToAdd.displayAvatarURL({ dynamic: true }))
          .setTimestamp()

        return message.reply({ embeds: [addEmbed] })

      case "remove":
        if (!args[1]) {
          return message.reply("❌ Debes mencionar un usuario o proporcionar su ID.")
        }

        const userToRemove = await this.resolveUser(message, args.slice(1))
        if (!userToRemove) {
          return message.reply("❌ No se pudo encontrar el usuario especificado.")
        }

        if (!settings.whitelistedUsers.includes(userToRemove.id)) {
          return message.reply(`❌ ${userToRemove.tag} no está en la whitelist.`)
        }

        removeWhitelistedUser(message.guild.id, userToRemove.id)

        const removeEmbed = new EmbedBuilder()
          .setColor("#e74c3c")
          .setTitle("❌ Usuario Removido de Whitelist")
          .setDescription(`**${userToRemove.tag}** ha sido removido de la whitelist del antilink.`)
          .addFields({
            name: "👤 Usuario",
            value: `${userToRemove.tag} (${userToRemove.id})`,
            inline: true,
          })
          .setThumbnail(userToRemove.displayAvatarURL({ dynamic: true }))
          .setTimestamp()

        return message.reply({ embeds: [removeEmbed] })

      default:
        return this.showWhitelistPanel(message)
    }
  },

  async showWhitelistPanel(message) {
    const whitelistedUsers = getWhitelistedUsers(message.guild.id)
    const whitelistedChannels = getWhitelistedChannels(message.guild.id)

    const whitelistEmbed = new EmbedBuilder()
      .setColor("#f39c12")
      .setTitle("👥 Panel de Whitelist")
      .setDescription("Usuarios y canales excluidos del sistema antilink")
      .addFields(
        {
          name: "👤 Usuarios en Whitelist",
          value:
            whitelistedUsers.length > 0
              ? whitelistedUsers
                  .slice(0, 10)
                  .map((userId, index) => {
                    try {
                      const user = message.client.users.cache.get(userId)
                      return `${index + 1}. ${user ? user.tag : `ID: ${userId}`}`
                    } catch {
                      return `${index + 1}. ID: ${userId}`
                    }
                  })
                  .join("\n") + (whitelistedUsers.length > 10 ? `\n... y ${whitelistedUsers.length - 10} más` : "")
              : "Ningún usuario en whitelist",
          inline: true,
        },
        {
          name: "📝 Canales Excluidos",
          value:
            whitelistedChannels.length > 0
              ? whitelistedChannels
                  .slice(0, 10)
                  .map((channelId, index) => {
                    const channel = message.guild.channels.cache.get(channelId)
                    return `${index + 1}. ${channel ? `#${channel.name}` : `ID: ${channelId}`}`
                  })
                  .join("\n") +
                (whitelistedChannels.length > 10 ? `\n... y ${whitelistedChannels.length - 10} más` : "")
              : "Ningún canal excluido",
          inline: true,
        },
      )
      .addFields({
        name: "📋 Comandos de Whitelist",
        value: [
          "`g!antilink whitelist add @usuario` - Agregar usuario",
          "`g!antilink whitelist remove @usuario` - Remover usuario",
          "`g!antilink channels add #canal` - Excluir canal",
          "`g!antilink channels remove #canal` - Incluir canal",
        ].join("\n"),
        inline: false,
      })
      .setFooter({ text: "Los usuarios y canales en whitelist pueden enviar enlaces libremente" })
      .setTimestamp()

    return message.reply({ embeds: [whitelistEmbed] })
  },

  async showStats(message) {
    const settings = getAntilinkSettings(message.guild.id)
    const stats = settings.stats || {}

    const statsEmbed = new EmbedBuilder()
      .setColor("#9b59b6")
      .setTitle("📊 Estadísticas del Antilink")
      .setDescription("Estadísticas detalladas del sistema antilink")
      .addFields(
        { name: "🔗 Enlaces Bloqueados Hoy", value: `${stats.today || 0}`, inline: true },
        { name: "📅 Enlaces Bloqueados Esta Semana", value: `${stats.week || 0}`, inline: true },
        { name: "📈 Total Enlaces Bloqueados", value: `${stats.total || 0}`, inline: true },
        { name: "👥 Usuarios Sancionados", value: `${stats.usersWarned || 0}`, inline: true },
        { name: "⏱️ Timeouts Aplicados", value: `${stats.timeouts || 0}`, inline: true },
        { name: "🚫 Expulsiones por Spam", value: `${stats.kicks || 0}`, inline: true },
      )
      .addFields({
        name: "🎯 Tipos de Enlaces Más Bloqueados",
        value: this.getTopBlockedLinks(stats.linkTypes || {}),
        inline: false,
      })
      .setFooter({ text: "Las estadísticas se reinician cada semana" })
      .setTimestamp()

    return message.reply({ embeds: [statsEmbed] })
  },

  // Funciones auxiliares
  getAllLinkTypes() {
    return [
      "whatsapp",
      "telegram",
      "discord",
      "instagram",
      "facebook",
      "twitter",
      "tiktok",
      "youtube",
      "twitch",
      "onlyfans",
      "shortened",
      "suspicious",
      "adult",
      "gambling",
      "crypto",
    ]
  },

  getLinkTypeEmoji(type) {
    const emojis = {
      whatsapp: "💬",
      telegram: "✈️",
      discord: "🎮",
      instagram: "📸",
      facebook: "👥",
      twitter: "🐦",
      tiktok: "🎵",
      youtube: "📺",
      twitch: "🎮",
      onlyfans: "🔞",
      shortened: "🔗",
      suspicious: "⚠️",
      adult: "🔞",
      gambling: "🎰",
      crypto: "₿",
    }
    return emojis[type] || "🔗"
  },

  getLinkTypeName(type) {
    const names = {
      whatsapp: "WhatsApp",
      telegram: "Telegram",
      discord: "Discord Invites",
      instagram: "Instagram",
      facebook: "Facebook",
      twitter: "Twitter/X",
      tiktok: "TikTok",
      youtube: "YouTube",
      twitch: "Twitch",
      onlyfans: "OnlyFans",
      shortened: "Enlaces Acortados",
      suspicious: "Enlaces Sospechosos",
      adult: "Contenido Adulto",
      gambling: "Apuestas",
      crypto: "Criptomonedas",
    }
    return names[type] || type
  },

  getActionText(action) {
    const actions = {
      delete: "🗑️ Eliminar mensaje",
      warn: "⚠️ Advertir usuario",
      timeout: "⏱️ Timeout temporal",
      kick: "👢 Expulsar usuario",
      ban: "🔨 Banear usuario",
    }
    return actions[action] || "🗑️ Eliminar mensaje"
  },

  getTopBlockedLinks(linkTypes) {
    const sorted = Object.entries(linkTypes)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5)

    if (sorted.length === 0) {
      return "No hay datos disponibles"
    }

    return sorted
      .map(
        ([type, count], index) =>
          `${index + 1}. ${this.getLinkTypeEmoji(type)} ${this.getLinkTypeName(type)}: ${count}`,
      )
      .join("\n")
  },

  async resolveUser(message, args) {
    const input = args.join(" ")

    // Por mención
    const mentionedUser = message.mentions.users.first()
    if (mentionedUser) return mentionedUser

    // Por ID
    if (/^\d{17,19}$/.test(input)) {
      try {
        return await message.client.users.fetch(input)
      } catch (error) {
        return null
      }
    }

    // Por nombre
    const member = message.guild.members.cache.find(
      (member) =>
        member.user.username.toLowerCase() === input.toLowerCase() ||
        member.displayName.toLowerCase() === input.toLowerCase() ||
        member.user.tag.toLowerCase() === input.toLowerCase(),
    )

    return member ? member.user : null
  },

  async handleMainPanelInteractions(response, originalMessage) {
    const collector = response.createMessageComponentCollector({
      componentType: ComponentType.Button,
      time: 300000, // 5 minutos
    })

    collector.on("collect", async (interaction) => {
      if (interaction.user.id !== originalMessage.author.id) {
        return interaction.reply({
          content: "❌ Solo quien ejecutó el comando puede usar estos botones.",
          ephemeral: true,
        })
      }

      switch (interaction.customId) {
        case "toggle_antilink":
          const settings = getAntilinkSettings(originalMessage.guild.id)
          await this.toggleAntilinkInteraction(interaction, !settings.enabled)
          break
        case "config_antilink":
          await this.showConfigPanelInteraction(interaction)
          break
        case "whitelist_antilink":
          await this.showWhitelistPanelInteraction(interaction)
          break
        case "stats_antilink":
          await this.showStatsInteraction(interaction)
          break
      }
    })

    collector.on("end", () => {
      // Deshabilitar botones cuando expire
      const disabledRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("disabled")
          .setLabel("⏰ Sesión Expirada")
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(true),
      )

      response.edit({ components: [disabledRow] }).catch(() => {})
    })
  },

  async handleConfigPanelInteractions(response, originalMessage) {
    // Similar implementation for config panel interactions
    // This would handle the configuration panel button interactions
  },

  async toggleAntilinkInteraction(interaction, enable) {
    const settings = getAntilinkSettings(interaction.guild.id)
    settings.enabled = enable
    setAntilinkSettings(interaction.guild.id, settings)

    const embed = new EmbedBuilder()
      .setColor(enable ? "#2ecc71" : "#e74c3c")
      .setTitle(`🛡️ Antilink ${enable ? "Activado" : "Desactivado"}`)
      .setDescription(`El sistema ha sido **${enable ? "activado" : "desactivado"}** correctamente.`)
      .setTimestamp()

    await interaction.update({ embeds: [embed], components: [] })
  },
}
