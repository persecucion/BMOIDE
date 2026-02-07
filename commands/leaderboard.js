const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")
const leaderboardManager = require("../utils/leaderboardManager")
const statsManager = require("../utils/statsManager")

module.exports = {
  name: "leaderboard",
  data: new SlashCommandBuilder()
    .setName("leaderboard")
    .setDescription("Manage leaderboards for text and voice activity")
    .addSubcommand((subcommand) =>
      subcommand
        .setName("setup")
        .setDescription("Configura una tabla de clasificación en un canal")
        .addChannelOption((option) =>
          option.setName("canal").setDescription("Canal donde configurar la tabla de clasificación").setRequired(true),
        )
        .addStringOption((option) =>
          option
            .setName("tipo")
            .setDescription("Tipo de tabla de clasificación")
            .setRequired(true)
            .addChoices(
              { name: "Unificado (Texto + Voz)", value: "unified_10" },
            ),
        )
        .addIntegerOption((option) =>
          option
            .setName("intervalo")
            .setDescription("Intervalo de actualización en minutos (por defecto: 5, mínimo: 2)")
            .setRequired(false)
            .setMinValue(2)
            .setMaxValue(60),
        ),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName("clear")
        .setDescription("Clear a specific leaderboard")
        .addStringOption((option) =>
          option.setName("message_id").setDescription("ID of the leaderboard message to clear").setRequired(true),
        ),
    )
    .addSubcommand((subcommand) =>
      subcommand.setName("reset").setDescription("Reset all leaderboard stats (Staff only)"),
    )
    .addSubcommand((subcommand) => subcommand.setName("help").setDescription("Show help for leaderboard commands"))
    .addSubcommand((subcommand) =>
      subcommand.setName("status").setDescription("Show status of all active leaderboards"),
    )
    .addSubcommand((subcommand) =>
      subcommand.setName("health").setDescription("Show detailed health status of leaderboards"),
    ),

  // Universal execute method that detects command type
  async execute(messageOrInteraction, argsOrClient, client) {
    // Determine if this is a message (prefix command) or interaction (slash command)
    const isInteraction = messageOrInteraction.isChatInputCommand !== undefined

    if (isInteraction) {
      // Handle slash command
      return this.handleSlashCommand(messageOrInteraction)
    } else {
      // Handle prefix command
      return this.handlePrefixCommand(messageOrInteraction, argsOrClient)
    }
  },

  // Handler for slash commands
  async handleSlashCommand(interaction) {
    const config = require("../config.js")

    // Check if user has the required role
    if (!interaction.member.roles.cache.has(config.leaderboardRoleId)) {
      const errorEmbed = new EmbedBuilder()
        .setColor("#FF0000")
        .setTitle("❌ Sin Permisos")
        .setDescription("No tienes los permisos necesarios para usar comandos de leaderboard.")
        .setFooter({ text: "GW2 • Sistema de Rankings" })
        .setTimestamp()

      await interaction.reply({ embeds: [errorEmbed], ephemeral: true })
      return
    }

    const subcommand = interaction.options.getSubcommand()

    // Si el subcomando es help, mostrar el menú de ayuda
    if (subcommand === "help") {
      const helpEmbed = new EmbedBuilder()
        .setColor("#FFB6C1")
        .setTitle("📊 Sistema de Rankings - Ayuda")
        .setDescription(
          "El sistema de rankings permite mostrar tablas de clasificación para la actividad de texto y voz en el servidor.",
        )
        .addFields(
          {
            name: "📋 Configurar Leaderboard",
            value:
              "`g!leaderboard setup <#canal> <tipo> [intervalo]`\n\n**Tipos disponibles:**\n• `unified_10` - Ranking unificado de Texto y Voz (Estilo GW2)\n\n**Intervalo:** Tiempo en minutos entre actualizaciones (por defecto: 5, mínimo: 2)\n\n*Ejemplo: `g!leaderboard setup #rankings unified_10 5`*",
          },
          {
            name: "🗑️ Eliminar Leaderboard",
            value:
              "`g!leaderboard clear <message_id>`\n\nElimina una tabla de clasificación específica usando su ID de mensaje.\n\n*Ejemplo: `g!leaderboard clear 1234567890123456`*",
          },
          {
            name: "🔄 Resetear Estadísticas",
            value:
              "`g!leaderboard reset`\n\nReinicia todas las estadísticas de actividad. **Solo disponible para Staff.**\n\n*Ejemplo: `g!leaderboard reset`*",
          },
          {
            name: "📊 Estado",
            value:
              "`g!leaderboard status`\n\nMuestra el estado de todos los leaderboards activos.\n\n*Ejemplo: `g!leaderboard status`*",
          },
          {
            name: "❓ Ayuda",
            value: "`g!leaderboard help`\n\nMuestra este menú de ayuda.\n\n*Ejemplo: `g!leaderboard help`*",
          },
        )
        .setFooter({ text: "GW2 • Sistema de Rankings" })
        .setTimestamp()

      // Help messages don't auto-delete
      await interaction.reply({
        embeds: [helpEmbed],
        ephemeral: true,
      })
      return
    }

    if (subcommand === "health") {
      const activeLeaderboards = leaderboardManager.activeLeaderboards

      if (activeLeaderboards.size === 0) {
        const healthEmbed = new EmbedBuilder()
          .setColor("#FFA500")
          .setTitle("🏥 Estado de Salud - Leaderboards")
          .setDescription("No hay leaderboards activos en este momento.")
          .setFooter({ text: "GW2 • Sistema de Alta Disponibilidad" })
          .setTimestamp()

        await interaction.reply({
          embeds: [healthEmbed],
          ephemeral: true,
        })
        return
      }

      const healthEmbed = new EmbedBuilder()
        .setColor("#00FF00")
        .setTitle("🏥 Estado de Salud - Leaderboards")
        .setDescription(`**${activeLeaderboards.size}** leaderboard(s) activo(s) con alta disponibilidad`)
        .setFooter({ text: "GW2 • Sistema de Alta Disponibilidad" })
        .setTimestamp()

      for (const [messageId, leaderboard] of activeLeaderboards.entries()) {
        const lastUpdate = leaderboard.lastUpdate || new Date(0)
        const timeSinceUpdate = Math.round((Date.now() - lastUpdate) / 60000) // minutos
        const isHealthy = timeSinceUpdate < (leaderboard.updateInterval || 5) * 2
        const isRecovering = leaderboard.isRecovering || false
        const recoveryAttempts = leaderboard.recoveryAttempts || 0
        const errorCount = leaderboard.errorCount || 0

        let status = "✅"
        if (isRecovering) status = "🔄"
        else if (!isHealthy) status = "⚠️"
        else if (errorCount > 0) status = "🔧"

        healthEmbed.addFields({
          name: `${status} ${leaderboard.type} (ID: ${messageId})`,
          value: `**Canal:** <#${leaderboard.channelId}>\n**Intervalo:** ${leaderboard.updateInterval || 5} min\n**Última actualización:** ${timeSinceUpdate} min atrás\n**Errores:** ${errorCount}\n**Recuperaciones:** ${recoveryAttempts}\n**Estado:** ${isRecovering ? "Recuperando" : isHealthy ? "Saludable" : "Necesita atención"}`,
          inline: true,
        })
      }

      await interaction.reply({
        embeds: [healthEmbed],
        ephemeral: true,
      })
      return
    }

    if (subcommand === "status") {
      const activeLeaderboards = leaderboardManager.activeLeaderboards

      if (activeLeaderboards.size === 0) {
        const statusEmbed = new EmbedBuilder()
          .setColor("#FFA500")
          .setTitle("📊 Estado de Leaderboards")
          .setDescription("No hay leaderboards activos en este momento.")
          .setFooter({ text: "GW2 • Sistema de Rankings" })
          .setTimestamp()

        await interaction.reply({
          embeds: [statusEmbed],
          ephemeral: true,
        })
        return
      }

      const statusEmbed = new EmbedBuilder()
        .setColor("#00FF00")
        .setTitle("📊 Estado de Leaderboards")
        .setDescription(`**${activeLeaderboards.size}** leaderboard(s) activo(s)`)
        .setFooter({ text: "GW2 • Sistema de Rankings" })
        .setTimestamp()

      for (const [messageId, leaderboard] of activeLeaderboards.entries()) {
        const lastUpdate = leaderboard.lastUpdate || new Date(0)
        const timeSinceUpdate = Math.round((Date.now() - lastUpdate) / 60000) // minutos
        const status = timeSinceUpdate < (leaderboard.updateInterval || 5) * 3 ? "✅" : "⚠️"

        statusEmbed.addFields({
          name: `${status} ${leaderboard.type} (ID: ${messageId})`,
          value: `**Canal:** <#${leaderboard.channelId}>\n**Intervalo:** ${leaderboard.updateInterval || 5} min\n**Última actualización:** ${timeSinceUpdate} min atrás\n**Errores:** ${leaderboard.errorCount || 0}`,
          inline: true,
        })
      }

      await interaction.reply({
        embeds: [statusEmbed],
        ephemeral: true,
      })
      return
    }

    if (subcommand === "setup") {
      const channel = interaction.options.getChannel("canal")
      const type = interaction.options.getString("tipo")
      // Obtener el intervalo de actualización (por defecto: 5 minutos)
      const updateInterval = interaction.options.getInteger("intervalo") || 5
      const [baseType, limitStr] = type.split("_")
      const limit = Number.parseInt(limitStr)

      try {
        const messageId = await leaderboardManager.startLeaderboard(
          channel,
          baseType,
          limit,
          updateInterval, // Pasar el intervalo de actualización al leaderboardManager
        )

        const embed = new EmbedBuilder()
          .setColor("#FFB6C1")
          .setTitle("✨ Tabla de Clasificación Configurada")
          .setDescription(
            `La tabla de clasificación ha sido configurada con éxito en ${channel}.\n\n📌 **ID del Mensaje:** \`${messageId}\`\n⏱️ **Intervalo de actualización:** ${updateInterval} minutos\n💡 **Tip:** Guarda este ID si deseas eliminar la tabla más tarde con \`/leaderboard clear message_id:${messageId}\``,
          )
          .setFooter({ text: "GW2 • Sistema de Rankings" })
          .setTimestamp()

        // Send message and delete after 5 seconds
        const reply = await interaction.reply({
          embeds: [embed],
          ephemeral: true,
        })
      } catch (error) {
        console.error("Error setting up leaderboard:", error)
        const errorEmbed = new EmbedBuilder()
          .setColor("#FF0000")
          .setTitle("❌ Error")
          .setDescription(
            "Ocurrió un error al configurar la tabla de clasificación. Por favor, inténtalo de nuevo más tarde.",
          )
          .setFooter({ text: "GW2 • Sistema de Rankings" })
          .setTimestamp()

        // Send error message
        await interaction.reply({
          embeds: [errorEmbed],
          ephemeral: true,
        })
      }
    } else if (subcommand === "reset") {
      if (!interaction.member.roles.cache.has(config.staffRoleId)) {
        const errorEmbed = new EmbedBuilder()
          .setColor("#FF0000")
          .setTitle("❌ Sin Permisos")
          .setDescription("No tienes permisos de staff para resetear estadísticas.")
          .setFooter({ text: "GW2 • Sistema de Rankings" })
          .setTimestamp()

        await interaction.reply({ embeds: [errorEmbed], ephemeral: true })
        return
      }

      try {
        await leaderboardManager.resetStats(false) // No anunciar ganadores en reset manual

        // Resetear tiempo de todos los leaderboards activos
        const now = new Date()
        for (const [messageId, leaderboard] of leaderboardManager.activeLeaderboards.entries()) {
          leaderboard.resetTime = new Date(now.getTime() + (7 * 24 * 60 * 60 * 1000)) // 7 días exactos
          leaderboard.lastUpdate = now
        }
        leaderboardManager.saveState()

        const successEmbed = new EmbedBuilder()
          .setColor("#00FF00")
          .setTitle("🌀 Éxito")
          .setDescription("¡El leaderboard ha sido reseteado con éxito! Nuevo countdown de 7 días iniciado.")
          .setFooter({ text: "GW2 • Sistema de Rankings" })
          .setTimestamp()

        // Send success message and delete after 5 seconds
        const reply = await interaction.reply({
          embeds: [successEmbed],
          ephemeral: false,
          fetchReply: true,
        })

        setTimeout(() => {
          if (reply && !reply.ephemeral) {
            reply.delete().catch(() => { })
          }
        }, 5000)
      } catch (error) {
        console.error("Error resetting leaderboard:", error)
        const errorEmbed = new EmbedBuilder()
          .setColor("#FF0000")
          .setTitle("❌ Error")
          .setDescription("Ocurrió un error al resetear el leaderboard. Por favor, inténtalo de nuevo más tarde.")
          .setFooter({ text: "GW2 • Sistema de Rankings" })
          .setTimestamp()

        // Send error message and delete after 5 seconds
        const reply = await interaction.reply({
          embeds: [errorEmbed],
          ephemeral: false,
          fetchReply: true,
        })

        setTimeout(() => {
          if (reply && !reply.ephemeral) {
            reply.delete().catch(() => { })
          }
        }, 5000)
      }
    } else if (subcommand === "clear") {
      if (!interaction.member.permissions.has("ManageMessages")) {
        const errorEmbed = new EmbedBuilder()
          .setColor("#FF0000")
          .setTitle("❌ Sin Permisos")
          .setDescription("No tienes permisos para gestionar mensajes. Se requiere el permiso 'Gestionar Mensajes'.")
          .setFooter({ text: "GW2 • Sistema de Rankings" })
          .setTimestamp()

        await interaction.reply({ embeds: [errorEmbed], ephemeral: true })
        return
      }

      const messageId = interaction.options.getString("message_id")

      try {
        const success = await leaderboardManager.clearLeaderboard(messageId)
        if (success) {
          const successEmbed = new EmbedBuilder()
            .setColor("#00FF00")
            .setTitle("🗑️ Éxito")
            .setDescription("¡La tabla de clasificación ha sido eliminada con éxito!")
            .setFooter({ text: "GW2 • Sistema de Rankings" })
            .setTimestamp()

          // Send success message and delete after 5 seconds
          const reply = await interaction.reply({
            embeds: [successEmbed],
            ephemeral: false,
            fetchReply: true,
          })

          setTimeout(() => {
            if (reply && !reply.ephemeral) {
              reply.delete().catch(() => { })
            }
          }, 5000)
        } else {
          const notFoundEmbed = new EmbedBuilder()
            .setColor("#FFA500")
            .setTitle("❓ No Encontrado")
            .setDescription("No se encontró la tabla de clasificación especificada.")
            .setFooter({ text: "GW2 • Sistema de Rankings" })
            .setTimestamp()

          // Send not found message and delete after 5 seconds
          const reply = await interaction.reply({
            embeds: [notFoundEmbed],
            ephemeral: false,
            fetchReply: true,
          })

          setTimeout(() => {
            if (reply && !reply.ephemeral) {
              reply.delete().catch(() => { })
            }
          }, 5000)
        }
      } catch (error) {
        console.error("Error clearing leaderboard:", error)
        const errorEmbed = new EmbedBuilder()
          .setColor("#FF0000")
          .setTitle("❌ Error")
          .setDescription(
            "Ocurrió un error al eliminar la tabla de clasificación. Por favor, inténtalo de nuevo más tarde.",
          )
          .setFooter({ text: "GW2 • Sistema de Rankings" })
          .setTimestamp()

        // Send error message and delete after 5 seconds
        const reply = await interaction.reply({
          embeds: [errorEmbed],
          ephemeral: false,
          fetchReply: true,
        })

        setTimeout(() => {
          if (reply && !reply.ephemeral) {
            reply.delete().catch(() => { })
          }
        }, 5000)
      }
    }
  },

  // Handler for prefix commands
  async handlePrefixCommand(message, args) {
    const config = require("../config.js")

    // Check if user has the required role - silently fail if not
    if (!message.member.roles.cache.has(config.leaderboardRoleId)) {
      return // No response, no logs
    }

    // Si no hay argumentos o el primer argumento es "help", mostrar ayuda
    if (!args || !args.length || args[0].toLowerCase() === "help") {
      const helpEmbed = new EmbedBuilder()
        .setColor("#FFB6C1")
        .setTitle("📊 Sistema de Rankings - Ayuda")
        .setDescription(
          "El sistema de rankings permite mostrar tablas de clasificación para la actividad de texto y voz en el servidor.",
        )
        .addFields(
          {
            name: "📋 Configurar Leaderboard",
            value:
              "`g!leaderboard setup <#canal> <tipo> [intervalo]`\n\n**Tipos disponibles:**\n• `unified_10` - Ranking unificado de Texto y Voz (Estilo GW2)\n\n**Intervalo:** Tiempo en minutos entre actualizaciones (por defecto: 5, mínimo: 2)\n\n*Ejemplo: `g!leaderboard setup #rankings unified_10 5`*",
          },
          {
            name: "🗑️ Eliminar Leaderboard",
            value:
              "`g!leaderboard clear <message_id>`\n\nElimina una tabla de clasificación específica usando su ID de mensaje.\n\n*Ejemplo: `g!leaderboard clear 1234567890123456`*",
          },
          {
            name: "🔄 Resetear Estadísticas",
            value:
              "`g!leaderboard reset`\n\nReinicia todas las estadísticas de actividad. **Solo disponible para Staff.**\n\n*Ejemplo: `g!leaderboard reset`*",
          },
          {
            name: "📊 Estado",
            value:
              "`g!leaderboard status`\n\nMuestra el estado de todos los leaderboards activos.\n\n*Ejemplo: `g!leaderboard status`*",
          },
          {
            name: "❓ Ayuda",
            value: "`g!leaderboard help`\n\nMuestra este menú de ayuda.\n\n*Ejemplo: `g!leaderboard help`*",
          },
        )
        .setFooter({ text: "GW2 • Sistema de Rankings" })
        .setTimestamp()

      // Help messages don't auto-delete
      await message.reply({ embeds: [helpEmbed] })
      return
    }

    const subcommand = args[0].toLowerCase()

    if (subcommand === "health") {
      const activeLeaderboards = leaderboardManager.activeLeaderboards

      if (activeLeaderboards.size === 0) {
        const healthEmbed = new EmbedBuilder()
          .setColor("#FFA500")
          .setTitle("🏥 Estado de Salud - Leaderboards")
          .setDescription("No hay leaderboards activos en este momento.")
          .setFooter({ text: "GW2 • Sistema de Alta Disponibilidad" })
          .setTimestamp()

        const reply = await message.reply({ embeds: [healthEmbed] })

        // Delete both command and reply after 10 seconds
        setTimeout(() => {
          message.delete().catch(() => { })
          reply.delete().catch(() => { })
        }, 10000)

        return
      }

      const healthEmbed = new EmbedBuilder()
        .setColor("#00FF00")
        .setTitle("🏥 Estado de Salud - Leaderboards")
        .setDescription(`**${activeLeaderboards.size}** leaderboard(s) activo(s) con alta disponibilidad`)
        .setFooter({ text: "GW2 • Sistema de Alta Disponibilidad" })
        .setTimestamp()

      for (const [messageId, leaderboard] of activeLeaderboards.entries()) {
        const lastUpdate = leaderboard.lastUpdate || new Date(0)
        const timeSinceUpdate = Math.round((Date.now() - lastUpdate) / 60000) // minutos
        const isHealthy = timeSinceUpdate < (leaderboard.updateInterval || 5) * 2
        const isRecovering = leaderboard.isRecovering || false
        const recoveryAttempts = leaderboard.recoveryAttempts || 0
        const errorCount = leaderboard.errorCount || 0

        let status = "✅"
        if (isRecovering) status = "🔄"
        else if (!isHealthy) status = "⚠️"
        else if (errorCount > 0) status = "🔧"

        healthEmbed.addFields({
          name: `${status} ${leaderboard.type} (ID: ${messageId})`,
          value: `**Canal:** <#${leaderboard.channelId}>\n**Intervalo:** ${leaderboard.updateInterval || 5} min\n**Última actualización:** ${timeSinceUpdate} min atrás\n**Errores:** ${errorCount}\n**Recuperaciones:** ${recoveryAttempts}\n**Estado:** ${isRecovering ? "Recuperando" : isHealthy ? "Saludable" : "Necesita atención"}`,
          inline: true,
        })
      }

      const reply = await message.reply({ embeds: [healthEmbed] })

      // Delete both command and reply after 10 seconds
      setTimeout(() => {
        message.delete().catch(() => { })
        reply.delete().catch(() => { })
      }, 10000)

      return
    }

    if (subcommand === "status") {
      const activeLeaderboards = leaderboardManager.activeLeaderboards

      if (activeLeaderboards.size === 0) {
        const statusEmbed = new EmbedBuilder()
          .setColor("#FFA500")
          .setTitle("📊 Estado de Leaderboards")
          .setDescription("No hay leaderboards activos en este momento.")
          .setFooter({ text: "GW2 • Sistema de Rankings" })
          .setTimestamp()

        const reply = await message.reply({ embeds: [statusEmbed] })

        // Delete both command and reply after 10 seconds
        setTimeout(() => {
          message.delete().catch(() => { })
          reply.delete().catch(() => { })
        }, 10000)

        return
      }

      const statusEmbed = new EmbedBuilder()
        .setColor("#00FF00")
        .setTitle("📊 Estado de Leaderboards")
        .setDescription(`**${activeLeaderboards.size}** leaderboard(s) activo(s)`)
        .setFooter({ text: "GW2 • Sistema de Rankings" })
        .setTimestamp()

      for (const [messageId, leaderboard] of activeLeaderboards.entries()) {
        const lastUpdate = leaderboard.lastUpdate || new Date(0)
        const timeSinceUpdate = Math.round((Date.now() - lastUpdate) / 60000) // minutos
        const status = timeSinceUpdate < (leaderboard.updateInterval || 5) * 3 ? "✅" : "⚠️"

        statusEmbed.addFields({
          name: `${status} ${leaderboard.type} (ID: ${messageId})`,
          value: `**Canal:** <#${leaderboard.channelId}>\n**Intervalo:** ${leaderboard.updateInterval || 5} min\n**Última actualización:** ${timeSinceUpdate} min atrás\n**Errores:** ${leaderboard.errorCount || 0}`,
          inline: true,
        })
      }

      const reply = await message.reply({ embeds: [statusEmbed] })

      // Delete both command and reply after 10 seconds
      setTimeout(() => {
        message.delete().catch(() => { })
        reply.delete().catch(() => { })
      }, 10000)

      return
    }

    if (subcommand === "setup") {
      if (args.length < 3) {
        const errorEmbed = new EmbedBuilder()
          .setColor("#FFA500")
          .setTitle("⚠️ Parámetros Faltantes")
          .setDescription(
            "Por favor, especifica un canal y tipo: `setup #canal text_3|text_10|voice_3|voice_10 [intervalo]`",
          )
          .setFooter({ text: "GW2 • Sistema de Rankings" })
          .setTimestamp()

        const reply = await message.reply({ embeds: [errorEmbed] })

        // Delete both command and reply after 5 seconds
        setTimeout(() => {
          message.delete().catch(() => { })
          reply.delete().catch(() => { })
        }, 5000)

        return
      }

      const channelMention = args[1]
      const channelId = channelMention.replace(/[<#>]/g, "")
      const channel = message.guild.channels.cache.get(channelId)

      if (!channel) {
        const errorEmbed = new EmbedBuilder()
          .setColor("#FF0000")
          .setTitle("❌ Canal Inválido")
          .setDescription("Por favor, especifica un canal válido.")
          .setFooter({ text: "GW2 • Sistema de Rankings" })
          .setTimestamp()

        const reply = await message.reply({ embeds: [errorEmbed] })

        // Delete both command and reply after 5 seconds
        setTimeout(() => {
          message.delete().catch(() => { })
          reply.delete().catch(() => { })
        }, 5000)

        return
      }

      const type = args[2].toLowerCase()

      // Validar tipo
      const validTypes = ["unified_10"]
      if (!validTypes.includes(type)) {
        const errorEmbed = new EmbedBuilder()
          .setColor("#FFA500")
          .setTitle("⚠️ Tipo Inválido")
          .setDescription("Por favor, especifica un tipo válido: unified_10")
          .setFooter({ text: "GW2 • Sistema de Rankings" })
          .setTimestamp()

        const reply = await message.reply({ embeds: [errorEmbed] })

        // Delete both command and reply after 5 seconds
        setTimeout(() => {
          message.delete().catch(() => { })
          reply.delete().catch(() => { })
        }, 5000)

        return
      }

      // Obtener el intervalo de actualización (opcional, por defecto: 5 minutos)
      let updateInterval = 5 // Valor por defecto
      if (args.length >= 4) {
        const parsedInterval = Number.parseInt(args[3])
        if (!isNaN(parsedInterval) && parsedInterval >= 2) {
          updateInterval = parsedInterval
        }
      }

      const [baseType, limitStr] = type.split("_")
      const limit = Number.parseInt(limitStr)

      try {
        const messageId = await leaderboardManager.startLeaderboard(
          channel,
          baseType,
          limit,
          updateInterval, // Pasar el intervalo de actualización al leaderboardManager
        )

        const embed = new EmbedBuilder()
          .setColor("#FFB6C1")
          .setTitle("✨ Tabla de Clasificación Configurada")
          .setDescription(
            `La tabla de clasificación ha sido configurada con éxito en ${channel}.\n\n📌 **ID del Mensaje:** \`${messageId}\`\n⏱️ **Intervalo de actualización:** ${updateInterval} minutos\n💡 **Tip:** Guarda este ID si deseas eliminar la tabla más tarde con \`g!leaderboard clear ${messageId}\``,
          )
          .setFooter({ text: "GW2 • Sistema de Rankings" })
          .setTimestamp()

        const reply = await message.reply({ embeds: [embed] })

        // Delete both command and reply after 10 seconds
        setTimeout(() => {
          message.delete().catch(() => { })
          reply.delete().catch(() => { })
        }, 10000)
      } catch (error) {
        console.error("Error setting up leaderboard:", error)
        const errorEmbed = new EmbedBuilder()
          .setColor("#FF0000")
          .setTitle("❌ Error")
          .setDescription(
            "Ocurrió un error al configurar la tabla de clasificación. Por favor, inténtalo de nuevo más tarde.",
          )
          .setFooter({ text: "GW2 • Sistema de Rankings" })
          .setTimestamp()

        const reply = await message.reply({ embeds: [errorEmbed] })

        // Delete both command and reply after 5 seconds
        setTimeout(() => {
          message.delete().catch(() => { })
          reply.delete().catch(() => { })
        }, 5000)
      }
    } else if (subcommand === "reset") {
      if (!message.member.roles.cache.has(config.staffRoleId)) {
        return // Silently fail if no staff role
      }

      try {
        await leaderboardManager.resetStats(false) // No anunciar ganadores en reset manual

        // Resetear tiempo de todos los leaderboards activos
        const now = new Date()
        for (const [messageId, leaderboard] of leaderboardManager.activeLeaderboards.entries()) {
          leaderboard.resetTime = new Date(now.getTime() + (7 * 24 * 60 * 60 * 1000)) // 7 días exactos
          leaderboard.lastUpdate = now
        }
        leaderboardManager.saveState()

        const successEmbed = new EmbedBuilder()
          .setColor("#00FF00")
          .setTitle("🌀 Éxito")
          .setDescription("¡El leaderboard ha sido reseteado con éxito! Nuevo countdown de 7 días iniciado.")
          .setFooter({ text: "GW2 • Sistema de Rankings" })
          .setTimestamp()

        const reply = await message.reply({ embeds: [successEmbed] })

        // Delete both command and reply after 5 seconds
        setTimeout(() => {
          message.delete().catch(() => { })
          reply.delete().catch(() => { })
        }, 5000)
      } catch (error) {
        console.error("Error resetting leaderboard:", error)
        const errorEmbed = new EmbedBuilder()
          .setColor("#FF0000")
          .setTitle("❌ Error")
          .setDescription("Ocurrió un error al resetear el leaderboard. Por favor, inténtalo de nuevo más tarde.")
          .setFooter({ text: "GW2 • Sistema de Rankings" })
          .setTimestamp()

        const reply = await message.reply({ embeds: [errorEmbed] })

        // Delete both command and reply after 5 seconds
        setTimeout(() => {
          message.delete().catch(() => { })
          reply.delete().catch(() => { })
        }, 5000)
      }
    } else if (subcommand === "clear") {
      if (!message.member.permissions.has("ManageMessages")) {
        return // Silently fail if no permissions
      }

      const messageId = args[1]
      if (!messageId) {
        const errorEmbed = new EmbedBuilder()
          .setColor("#FFA500")
          .setTitle("⚠️ ID Faltante")
          .setDescription("Por favor, proporciona el ID del mensaje de la tabla de clasificación que deseas eliminar.")
          .setFooter({ text: "GW2 • Sistema de Rankings" })
          .setTimestamp()

        const reply = await message.reply({ embeds: [errorEmbed] })

        // Delete both command and reply after 5 seconds
        setTimeout(() => {
          message.delete().catch(() => { })
          reply.delete().catch(() => { })
        }, 5000)

        return
      }

      try {
        const success = await leaderboardManager.clearLeaderboard(messageId)
        if (success) {
          const successEmbed = new EmbedBuilder()
            .setColor("#00FF00")
            .setTitle("🗑️ Éxito")
            .setDescription("¡La tabla de clasificación ha sido eliminada con éxito!")
            .setFooter({ text: "GW2 • Sistema de Rankings" })
            .setTimestamp()

          const reply = await message.reply({ embeds: [successEmbed] })

          // Delete both command and reply after 5 seconds
          setTimeout(() => {
            message.delete().catch(() => { })
            reply.delete().catch(() => { })
          }, 5000)
        } else {
          const notFoundEmbed = new EmbedBuilder()
            .setColor("#FFA500")
            .setTitle("❓ No Encontrado")
            .setDescription("No se encontró la tabla de clasificación especificada.")
            .setFooter({ text: "GW2 • Sistema de Rankings" })
            .setTimestamp()

          const reply = await message.reply({ embeds: [notFoundEmbed] })

          // Delete both command and reply after 5 seconds
          setTimeout(() => {
            message.delete().catch(() => { })
            reply.delete().catch(() => { })
          }, 5000)
        }
      } catch (error) {
        console.error("Error clearing leaderboard:", error)
        const errorEmbed = new EmbedBuilder()
          .setColor("#FF0000")
          .setTitle("❌ Error")
          .setDescription(
            "Ocurrió un error al eliminar la tabla de clasificación. Por favor, inténtalo de nuevo más tarde.",
          )
          .setFooter({ text: "GW2 • Sistema de Rankings" })
          .setTimestamp()

        const reply = await message.reply({ embeds: [errorEmbed] })

        // Delete both command and reply after 5 seconds
        setTimeout(() => {
          message.delete().catch(() => { })
          reply.delete().catch(() => { })
        }, 5000)
      }
    } else {
      // Subcomando desconocido - mostrar ayuda
      const errorEmbed = new EmbedBuilder()
        .setColor("#FFA500")
        .setTitle("⚠️ Subcomando Inválido")
        .setDescription("Por favor, especifica un subcomando válido: `setup`, `clear`, `reset` o `help`")
        .setFooter({ text: "GW2 • Sistema de Rankings" })
        .setTimestamp()

      const reply = await message.reply({ embeds: [errorEmbed] })

      // Delete both command and reply after 5 seconds
      setTimeout(() => {
        message.delete().catch(() => { })
        reply.delete().catch(() => { })
      }, 5000)
    }
  },

  // Método para compatibilidad con slash commands
  async slashExecute(interaction, client) {
    // Simplemente llama al método execute original para interacciones
    await this.execute(interaction, null, client)
  },
}
