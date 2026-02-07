const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  PermissionFlagsBits,
} = require("discord.js")
const privateRoomsManager = require("../utils/privateRoomsManager")
const fs = require("fs")
const path = require("path")

// Map para almacenar los mensajes activos y poder actualizarlos
const activeSetupMessages = new Map()

module.exports = {
  name: "privaterooms",
  data: new SlashCommandBuilder()
    .setName("privaterooms")
    .setDescription("Sistema de salas privadas para emparejamiento aleatorio")
    .addSubcommand((subcommand) =>
      subcommand.setName("setup").setDescription("Configurar el sistema de salas privadas"),
    )
    .addSubcommand((subcommand) =>
      subcommand.setName("stats").setDescription("Ver estadísticas del sistema de salas privadas"),
    ),

  // Función helper para generar nombres de sala minimalistas
  generateRoomName(user1, user2) {
    // Obtener solo el nombre de usuario sin discriminador
    const username1 = user1.username || user1.displayName || "user1"
    const username2 = user2.username || user2.displayName || "user2"

    // Limpiar nombres (remover caracteres especiales y limitar longitud)
    const cleanName1 = username1
      .replace(/[^a-zA-Z0-9]/g, "")
      .substring(0, 8)
      .toLowerCase()
    const cleanName2 = username2
      .replace(/[^a-zA-Z0-9]/g, "")
      .substring(0, 8)
      .toLowerCase()

    return `sala-${cleanName1}-&-${cleanName2}`
  },

  // Función alternativa aún más minimalista
  generateMinimalRoomName(user1, user2) {
    // Solo usar los primeros 4 caracteres de cada nombre
    const name1 = (user1.username || "user").substring(0, 4).toLowerCase()
    const name2 = (user2.username || "user").substring(0, 4).toLowerCase()

    return `sala-${name1}-${name2}`
  },

  async execute(messageOrInteraction, argsOrClient, client) {
    const isInteraction = messageOrInteraction.isChatInputCommand !== undefined

    if (isInteraction) {
      return this.handleSlashCommand(messageOrInteraction)
    } else {
      return this.handlePrefixCommand(messageOrInteraction, argsOrClient)
    }
  },

  async handleSlashCommand(interaction) {
    const subcommand = interaction.options.getSubcommand()

    if (subcommand === "setup") {
      await this.setupPrivateRooms(interaction)
    } else if (subcommand === "stats") {
      await this.showStats(interaction)
    }
  },

  async handlePrefixCommand(message, args) {
    const subcommand = args[0]?.toLowerCase()

    if (subcommand === "setup") {
      await this.setupPrivateRooms(message)
    } else if (subcommand === "stats") {
      await this.showStats(message)
    } else {
      await this.showHelp(message)
    }
  },

  // Función para verificar permisos del bot
  checkBotPermissions(channel) {
    const botMember = channel.guild.members.me
    const requiredPermissions = [
      PermissionFlagsBits.SendMessages,
      PermissionFlagsBits.ViewChannel,
      PermissionFlagsBits.CreatePublicThreads,
      PermissionFlagsBits.CreatePrivateThreads,
      PermissionFlagsBits.ManageThreads,
      PermissionFlagsBits.SendMessagesInThreads,
    ]

    const missingPermissions = requiredPermissions.filter(
      (permission) => !botMember.permissionsIn(channel).has(permission),
    )

    return {
      hasPermissions: missingPermissions.length === 0,
      missingPermissions,
    }
  },

  // Función para crear el embed con estadísticas actualizadas
  createSetupEmbed(config = {}) {
    const stats = privateRoomsManager.getStats()

    const embed = new EmbedBuilder()
      .setColor(config.colors?.primary || "#FF6B9D")
      .setTitle(config.texts?.title || "🔒 GW2 Salas Privadas")
      .setDescription(
        config.texts?.description ||
          "*¡Chatea en privado con otro usuario aleatorio!*\n\nHaz clic en el botón de abajo para ser emparejado con alguien que también esté buscando chatear.",
      )
      .addFields(
        {
          name: "📊 **Estadísticas en Tiempo Real**",
          value: `\`\`\`yaml\n👥 Usuarios en Cola: ${stats.usersInQueue}\n🔒 Salas Activas: ${stats.activeRooms}\n📈 Total de Salas: ${stats.totalRooms}\n\`\`\``,
          inline: false,
        },
        {
          name: "⚡ **Estado del Sistema**",
          value:
            stats.usersInQueue > 0
              ? `🟢 **Activo** - ${stats.usersInQueue} usuario${stats.usersInQueue > 1 ? "s" : ""} esperando`
              : "🟡 **En Espera** - No hay usuarios en cola",
          inline: false,
        },
        {
          name: "💡 **Formato de Salas**",
          value: "`sala-user1-&-user2` - Nombres minimalistas y limpios",
          inline: false,
        },
      )
      .setFooter({
        text: `${config.texts?.footer || "GW2 • Salas Privadas"} | Actualizado`,
        iconURL: "https://cdn.discordapp.com/emojis/852881450667081728.gif",
      })
      .setTimestamp()

    // Agregar imagen si está configurada
    if (config.images?.main_image) {
      embed.setImage(config.images.main_image)
    }

    // Agregar thumbnail si está configurado
    if (config.images?.thumbnail) {
      embed.setThumbnail(config.images.thumbnail)
    }

    return embed
  },

  // Función para crear los botones
  createActionRow(config = {}) {
    return new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("private_rooms_start")
        .setLabel(config.texts?.start_button || "🚀 Iniciar Chat")
        .setEmoji(config.emojis?.start_chat || "💬")
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId("private_rooms_leave")
        .setLabel(config.texts?.leave_button || "🚪 Salir de Cola")
        .setEmoji(config.emojis?.leave_queue || "❌")
        .setStyle(ButtonStyle.Danger),
    )
  },

  // Función para actualizar todos los mensajes activos
  async updateAllActiveMessages() {
    const configPath = path.join(__dirname, "..", "data", "private_rooms_config.json")
    let config = {}

    try {
      if (fs.existsSync(configPath)) {
        config = JSON.parse(fs.readFileSync(configPath, "utf8"))
      }
    } catch (error) {
      console.error("Error cargando configuración:", error)
    }

    const embed = this.createSetupEmbed(config)
    const row = this.createActionRow(config)

    for (const [messageId, messageData] of activeSetupMessages.entries()) {
      try {
        await messageData.message.edit({
          embeds: [embed],
          components: [row],
        })
      } catch (error) {
        console.error(`Error actualizando mensaje ${messageId}:`, error)
        // Remover mensajes que ya no se pueden editar
        activeSetupMessages.delete(messageId)
      }
    }
  },

  async setupPrivateRooms(messageOrInteraction) {
    // Verificar permisos del bot
    const channel = messageOrInteraction.channel || messageOrInteraction.channel
    const permissionCheck = this.checkBotPermissions(channel)

    if (!permissionCheck.hasPermissions) {
      const errorEmbed = new EmbedBuilder()
        .setColor("#FF0000")
        .setTitle("❌ **Error de Permisos**")
        .setDescription("El bot no tiene los permisos necesarios para funcionar correctamente.")
        .addFields({
          name: "🔧 **Permisos Requeridos**",
          value:
            "• `Enviar Mensajes`\n• `Ver Canal`\n• `Crear Hilos Públicos`\n• `Crear Hilos Privados`\n• `Gestionar Hilos`\n• `Enviar Mensajes en Hilos`",
          inline: false,
        })
        .addFields({
          name: "💡 **Solución**",
          value: "Contacta a un administrador para que otorgue estos permisos al bot.",
          inline: false,
        })
        .setFooter({ text: "GW2 • Error de Sistema" })
        .setTimestamp()

      if (messageOrInteraction.isChatInputCommand !== undefined) {
        await messageOrInteraction.reply({ embeds: [errorEmbed], ephemeral: true })
      } else {
        await messageOrInteraction.reply({ embeds: [errorEmbed] })
      }
      return
    }

    // Cargar configuración personalizada
    const configPath = path.join(__dirname, "..", "data", "private_rooms_config.json")
    let config = {}

    try {
      if (fs.existsSync(configPath)) {
        config = JSON.parse(fs.readFileSync(configPath, "utf8"))
      }
    } catch (error) {
      console.error("Error cargando configuración de salas privadas:", error)
    }

    const embed = this.createSetupEmbed(config)
    const row = this.createActionRow(config)

    // Para slash commands, usar followUp después de defer
    // Para prefix commands, usar channel.send
    let response
    if (messageOrInteraction.isChatInputCommand !== undefined) {
      // Es una slash command
      await messageOrInteraction.deferReply({ ephemeral: true })
      await messageOrInteraction.deleteReply()
      response = await messageOrInteraction.channel.send({
        embeds: [embed],
        components: [row],
      })
    } else {
      // Es un comando con prefijo
      response = await messageOrInteraction.channel.send({
        embeds: [embed],
        components: [row],
      })
    }

    // Almacenar el mensaje para actualizaciones futuras
    activeSetupMessages.set(response.id, {
      message: response,
      channelId: response.channel.id,
      guildId: response.guild?.id,
      createdAt: Date.now(),
    })

    // Crear collector para los botones
    const collector = response.createMessageComponentCollector({
      time: 24 * 60 * 60 * 1000, // 24 horas
      filter: (i) => ["private_rooms_start", "private_rooms_leave"].includes(i.customId),
    })

    collector.on("collect", async (interaction) => {
      try {
        if (interaction.customId === "private_rooms_start") {
          await this.handleStartChat(interaction)
        } else if (interaction.customId === "private_rooms_leave") {
          await this.handleLeaveQueue(interaction)
        }

        // Actualizar todos los mensajes después de cualquier acción
        setTimeout(() => this.updateAllActiveMessages(), 500)
      } catch (error) {
        console.error("Error en collector:", error)
      }
    })

    collector.on("end", () => {
      // Remover de la lista de mensajes activos
      activeSetupMessages.delete(response.id)

      // Deshabilitar botones cuando expire
      const disabledRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("private_rooms_start")
          .setLabel("🚀 Iniciar Chat")
          .setEmoji("💬")
          .setStyle(ButtonStyle.Success)
          .setDisabled(true),
        new ButtonBuilder()
          .setCustomId("private_rooms_leave")
          .setLabel("🚪 Salir de Cola")
          .setEmoji("❌")
          .setStyle(ButtonStyle.Danger)
          .setDisabled(true),
      )

      response
        .edit({
          components: [disabledRow],
        })
        .catch(() => {})
    })

    // Actualizar estadísticas cada 30 segundos
    const updateInterval = setInterval(() => {
      if (activeSetupMessages.has(response.id)) {
        this.updateAllActiveMessages()
      } else {
        clearInterval(updateInterval)
      }
    }, 30000)
  },

  async handleStartChat(interaction) {
    try {
      if (!interaction.isButton()) return

      if (!interaction.replied && !interaction.deferred) {
        await interaction.deferReply({ ephemeral: true })
      }

      const userId = interaction.user.id
      const guildId = interaction.guildId

      // Verificar permisos antes de intentar agregar a la cola
      const permissionCheck = this.checkBotPermissions(interaction.channel)
      if (!permissionCheck.hasPermissions) {
        const errorEmbed = new EmbedBuilder()
          .setColor("#FF0000")
          .setTitle("❌ **Error de Permisos**")
          .setDescription(
            "No puedo crear salas privadas porque me faltan permisos.\n\n🔧 **Contacta a un administrador para solucionarlo.**",
          )
          .setFooter({ text: "GW2 • Error de Sistema" })
          .setTimestamp()

        await interaction.editReply({ embeds: [errorEmbed] })
        return
      }

      // Pasar la función de generación de nombres al manager
      const result = await privateRoomsManager.addToQueue(userId, guildId, {
        generateRoomName: this.generateRoomName,
        user: interaction.user,
      })

      const embed = new EmbedBuilder().setFooter({ text: "GW2 • Salas Privadas" }).setTimestamp()

      if (result.success) {
        embed
          .setColor("#00FF00")
          .setTitle("✅ **¡Unido a la Cola!**")
          .setDescription(`${result.message}\n\n🔄 **Buscando pareja de chat...**\n⏱️ Tiempo estimado: **1-3 minutos**`)
          .addFields({
            name: "📋 **Próximos Pasos**",
            value:
              "• Mantente atento a las notificaciones\n• Se creará un hilo privado automáticamente\n• Puedes salir de la cola en cualquier momento",
            inline: false,
          })
          .addFields({
            name: "🏷️ **Formato de Sala**",
            value: `Tu sala se llamará: \`sala-${interaction.user.username.substring(0, 8).toLowerCase()}-&-[pareja]\``,
            inline: false,
          })
      } else {
        embed.setColor("#FF0000").setTitle("❌ **Error al Unirse**").setDescription(result.message)
      }

      await interaction.editReply({ embeds: [embed] })
    } catch (error) {
      console.error("Error en handleStartChat:", error)
      try {
        const errorEmbed = new EmbedBuilder()
          .setColor("#FF0000")
          .setTitle("❌ **Error del Sistema**")
          .setDescription(
            "Ocurrió un error inesperado. Posiblemente un problema de permisos.\n\n🔧 **Contacta a un administrador.**",
          )
          .setFooter({ text: "GW2 • Salas Privadas" })
          .setTimestamp()

        if (!interaction.replied && !interaction.deferred) {
          await interaction.reply({ embeds: [errorEmbed], ephemeral: true })
        } else {
          await interaction.editReply({ embeds: [errorEmbed] })
        }
      } catch (replyError) {
        console.error("Error al responder:", replyError)
      }
    }
  },

  async handleLeaveQueue(interaction) {
    try {
      if (!interaction.isButton()) return

      if (!interaction.replied && !interaction.deferred) {
        await interaction.deferReply({ ephemeral: true })
      }

      const userId = interaction.user.id
      const removed = privateRoomsManager.removeFromQueue(userId)

      const embed = new EmbedBuilder().setFooter({ text: "GW2 • Salas Privadas" }).setTimestamp()

      if (removed) {
        embed
          .setColor("#FFA500")
          .setTitle("🚪 **Salido de la Cola**")
          .setDescription(
            "Has salido exitosamente de la cola de emparejamiento.\n\n💡 Puedes volver a unirte cuando quieras.",
          )
      } else {
        embed
          .setColor("#FF0000")
          .setTitle("❌ **No Estabas en Cola**")
          .setDescription(
            "No estabas en la cola de emparejamiento.\n\n🔄 Puedes unirte haciendo clic en **Iniciar Chat**.",
          )
      }

      await interaction.editReply({ embeds: [embed] })
    } catch (error) {
      console.error("Error en handleLeaveQueue:", error)
      try {
        const errorEmbed = new EmbedBuilder()
          .setColor("#FF0000")
          .setTitle("❌ **Error del Sistema**")
          .setDescription("Ocurrió un error inesperado. Por favor, inténtalo de nuevo.")
          .setFooter({ text: "GW2 • Salas Privadas" })
          .setTimestamp()

        if (!interaction.replied && !interaction.deferred) {
          await interaction.reply({ embeds: [errorEmbed], ephemeral: true })
        } else {
          await interaction.editReply({ embeds: [errorEmbed] })
        }
      } catch (replyError) {
        console.error("Error al responder:", replyError)
      }
    }
  },

  async showStats(messageOrInteraction) {
    const stats = privateRoomsManager.getStats()

    const embed = new EmbedBuilder()
      .setColor("#FF6B9D")
      .setTitle("📊 **Estadísticas Detalladas - Salas Privadas**")
      .setDescription("📈 **Resumen completo del sistema de emparejamiento**")
      .addFields(
        { name: "👥 **Usuarios en Cola**", value: `\`${stats.usersInQueue}\``, inline: true },
        { name: "🔒 **Salas Activas**", value: `\`${stats.activeRooms}\``, inline: true },
        { name: "📈 **Total de Salas**", value: `\`${stats.totalRooms}\``, inline: true },
        {
          name: "📊 **Rendimiento**",
          value: `• **Tasa de Éxito**: ${stats.totalRooms > 0 ? Math.round((stats.totalRooms / (stats.totalRooms + stats.usersInQueue)) * 100) : 0}%\n• **Promedio de Espera**: ~2 minutos`,
          inline: false,
        },
        {
          name: "🏷️ **Formato de Salas**",
          value:
            "• Nombres minimalistas: `sala-user1-&-user2`\n• Máximo 8 caracteres por usuario\n• Solo caracteres alfanuméricos",
          inline: false,
        },
      )
      .setFooter({ text: "GW2 • Salas Privadas | Sistema Profesional" })
      .setTimestamp()

    if (messageOrInteraction.reply) {
      await messageOrInteraction.reply({
        embeds: [embed],
        ephemeral: true,
      })
    } else {
      await messageOrInteraction.reply({
        embeds: [embed],
      })
    }
  },

  async showHelp(message) {
    const embed = new EmbedBuilder()
      .setColor("#FF6B9D")
      .setTitle("🔒 **Guía Completa - Salas Privadas**")
      .setDescription("🎯 **Sistema profesional de emparejamiento aleatorio para chats privados**")
      .addFields(
        {
          name: "📋 **Comandos Disponibles**",
          value: "`g!privaterooms setup` - Configurar sistema\n`g!privaterooms stats` - Ver estadísticas detalladas",
          inline: false,
        },
        {
          name: "💡 **¿Cómo Funciona?**",
          value:
            "1️⃣ Haz clic en **🚀 Iniciar Chat**\n2️⃣ Espera a que alguien más se una\n3️⃣ Se creará automáticamente un hilo privado\n4️⃣ ¡Disfruta tu conversación privada!",
          inline: false,
        },
        {
          name: "🏷️ **Nombres de Salas**",
          value: "• Formato: `sala-user1-&-user2`\n• Nombres limpios y minimalistas\n• Fáciles de identificar",
          inline: false,
        },
        {
          name: "📝 **Reglas y Normas**",
          value:
            "• 🤝 Sé respetuoso con otros usuarios\n• 🔒 No compartas información personal\n• ⏰ Las salas se cierran tras 10 min de inactividad\n• 🚫 Prohibido el spam o contenido inapropiado",
          inline: false,
        },
        {
          name: "⚡ **Características**",
          value:
            "• 🔄 Actualización en tiempo real\n• 📊 Estadísticas detalladas\n• 🎯 Emparejamiento inteligente\n• 🛡️ Sistema anti-spam integrado",
          inline: false,
        },
      )
      .setFooter({ text: "GW2 • Salas Privadas | Versión Profesional v2.0" })
      .setTimestamp()

    await message.reply({
      embeds: [embed],
    })
  },
}
