const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType } = require("discord.js")
const { blockUser, isBlocked, getBlockedUsers, unblockUser } = require("../utils/blockedManager")
const config = require("../config")

module.exports = {
  name: "block",
  description: "Sistema de bloqueo de usuarios con múltiples opciones.",
  async execute(message, args) {
    const vipRoleId = config.vipRoleId
    const boosterRoleId = config.boosterRoleId
    const leaderboardRoleId = config.leaderboardRoleId

    // Verificar permisos - ahora incluye leaderboardRoleId
    if (
      !message.member.roles.cache.has(vipRoleId) &&
      !message.member.roles.cache.has(boosterRoleId) &&
      !message.member.roles.cache.has(leaderboardRoleId)
    ) {
      return message.reply("Solo los usuarios con VIP, Booster o Staff pueden usar este comando.")
    }

    // Si no hay argumentos, verificar si es una respuesta a un mensaje
    if (!args.length) {
      // Verificar si el mensaje es una respuesta
      if (message.reference && message.reference.messageId) {
        return this.handleBlock(message, args)
      }
      // Si no es una respuesta y no hay argumentos, mostrar ayuda
      return this.showHelp(message)
    }

    const subcommand = args[0].toLowerCase()

    switch (subcommand) {
      case "add":
        return this.handleBlock(message, args)
      case "list":
        return this.handleList(message)
      default:
        // Si el primer argumento no es un subcomando, tratar como bloqueo directo
        return this.handleBlock(message, args)
    }
  },

  async showHelp(message) {
    const helpEmbed = new EmbedBuilder()
      .setColor("#3498db")
      .setTitle("🚫 Sistema de Bloqueo")
      .setDescription("Comandos disponibles para el sistema de bloqueo:")
      .addFields(
        { name: "`g!block @usuario`", value: "Bloquea por mención", inline: true },
        { name: "`g!block 123456789`", value: "Bloquea por ID", inline: true },
        { name: "`g!block usuario`", value: "Bloquea por nombre", inline: true },
        { name: "`g!block add @usuario`", value: "Bloquea a un usuario", inline: true },
        { name: "`g!block list`", value: "Ver lista de bloqueados", inline: true },
        { name: "`g!unblock @usuario`", value: "Desbloquea a un usuario", inline: true },
      )
      .addFields({
        name: "📝 Métodos de identificación",
        value:
          "• **Mención:** `@usuario`\n• **ID:** `123456789012345678`\n• **Nombre:** `usuario`\n• **Respuesta:** Responde a un mensaje con el comando",
        inline: false,
      })
      .setFooter({ text: "Solo disponible para usuarios VIP, Booster y Staff" })
      .setTimestamp()

    return message.reply({ embeds: [helpEmbed] })
  },

  async handleBlock(message, args) {
    // Obtener el usuario por mención, ID, tag o respuesta
    const user = await this.resolveUser(message, args)
    if (!user) {
      return message.reply(
        "❌ No se pudo encontrar el usuario. Puedes usar:\n• `@usuario` (mención)\n• `123456789012345678` (ID)\n• `usuario` (nombre)\n• Responder a un mensaje con el comando",
      )
    }

    if (user.id === message.author.id) return message.reply("No puedes bloquearte a ti mismo.")
    if (user.bot) return message.reply("No puedes bloquear a un bot.")
    if (isBlocked(message.author.id, user.id)) return message.reply(`Ya has bloqueado a ${user.tag}.`)

    blockUser(message.author.id, user.id)

    const successEmbed = new EmbedBuilder()
      .setColor("#e74c3c")
      .setTitle("✅ Usuario Bloqueado")
      .setDescription(`Has bloqueado a **${user.tag}**`)
      .addFields(
        { name: "Usuario bloqueado", value: `${user.tag} (${user.id})`, inline: true },
        { name: "Bloqueado por", value: `${message.author.tag}`, inline: true },
      )
      .setThumbnail(user.displayAvatarURL({ dynamic: true }))
      .setTimestamp()

    message.reply({ embeds: [successEmbed] })
  },

  async handleList(message) {
    const blockedUsers = getBlockedUsers(message.author.id)

    if (!blockedUsers || blockedUsers.length === 0) {
      const emptyEmbed = new EmbedBuilder()
        .setColor("#95a5a6")
        .setTitle("📋 Lista de Bloqueados")
        .setDescription("No tienes usuarios bloqueados.")
        .setFooter({ text: `Solicitado por ${message.author.tag}` })
        .setTimestamp()

      return message.reply({ embeds: [emptyEmbed] })
    }

    const itemsPerPage = 5
    const totalPages = Math.ceil(blockedUsers.length / itemsPerPage)
    let currentPage = 0

    const generateEmbed = async (page) => {
      const start = page * itemsPerPage
      const end = start + itemsPerPage
      const currentUsers = blockedUsers.slice(start, end)

      const embed = new EmbedBuilder()
        .setColor("#e74c3c")
        .setTitle("🚫 Lista de Usuarios Bloqueados")
        .setDescription(
          `Tienes **${blockedUsers.length}** usuario${blockedUsers.length !== 1 ? "s" : ""} bloqueado${blockedUsers.length !== 1 ? "s" : ""}`,
        )
        .setFooter({
          text: `Página ${page + 1} de ${totalPages} • Solicitado por ${message.author.tag}`,
          iconURL: message.author.displayAvatarURL({ dynamic: true }),
        })
        .setTimestamp()

      // Agregar usuarios a la página actual
      for (let i = 0; i < currentUsers.length; i++) {
        const userId = currentUsers[i]
        try {
          const user = await message.client.users.fetch(userId)
          const userNumber = start + i + 1
          embed.addFields({
            name: `${userNumber}. ${user.tag}`,
            value: `**ID:** \`${user.id}\`\n**Cuenta creada:** <t:${Math.floor(user.createdTimestamp / 1000)}:R>`,
            inline: true,
          })
        } catch (error) {
          // Si no se puede obtener el usuario, mostrar solo el ID
          const userNumber = start + i + 1
          embed.addFields({
            name: `${userNumber}. Usuario Desconocido`,
            value: `**ID:** \`${userId}\`\n*Usuario no encontrado*`,
            inline: true,
          })
        }
      }

      return embed
    }

    const generateButtons = (page) => {
      const row = new ActionRowBuilder()

      // Botón anterior
      row.addComponents(
        new ButtonBuilder()
          .setCustomId("prev")
          .setLabel("◀️ Anterior")
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(page === 0),
      )

      // Botón de información
      row.addComponents(
        new ButtonBuilder()
          .setCustomId("info")
          .setLabel(`${page + 1}/${totalPages}`)
          .setStyle(ButtonStyle.Primary)
          .setDisabled(true),
      )

      // Botón siguiente
      row.addComponents(
        new ButtonBuilder()
          .setCustomId("next")
          .setLabel("Siguiente ▶️")
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(page === totalPages - 1),
      )

      // Botón cerrar
      row.addComponents(new ButtonBuilder().setCustomId("close").setLabel("❌ Cerrar").setStyle(ButtonStyle.Danger))

      return row
    }

    const initialEmbed = await generateEmbed(currentPage)
    const initialButtons = generateButtons(currentPage)

    const response = await message.reply({
      embeds: [initialEmbed],
      components:
        totalPages > 1
          ? [initialButtons]
          : [
              new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId("close").setLabel("❌ Cerrar").setStyle(ButtonStyle.Danger),
              ),
            ],
    })

    // Solo crear collector si hay más de una página
    if (totalPages > 1) {
      const collector = response.createMessageComponentCollector({
        componentType: ComponentType.Button,
        time: 300000, // 5 minutos
      })

      collector.on("collect", async (interaction) => {
        // Verificar que solo el autor pueda usar los botones
        if (interaction.user.id !== message.author.id) {
          return interaction.reply({
            content: "Solo quien ejecutó el comando puede usar estos botones.",
            ephemeral: true,
          })
        }

        if (interaction.customId === "prev") {
          currentPage = Math.max(0, currentPage - 1)
          const newEmbed = await generateEmbed(currentPage)
          const newButtons = generateButtons(currentPage)
          await interaction.update({
            embeds: [newEmbed],
            components: [newButtons],
          })
        } else if (interaction.customId === "next") {
          currentPage = Math.min(totalPages - 1, currentPage + 1)
          const newEmbed = await generateEmbed(currentPage)
          const newButtons = generateButtons(currentPage)
          await interaction.update({
            embeds: [newEmbed],
            components: [newButtons],
          })
        } else if (interaction.customId === "close") {
          // Responder inmediatamente y luego editar
          await interaction.update({
            embeds: [await generateEmbed(currentPage)],
            components: [
              new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                  .setCustomId("closed")
                  .setLabel("❌ Cerrado")
                  .setStyle(ButtonStyle.Danger)
                  .setDisabled(true),
              ),
            ],
          })
          collector.stop("closed")
        }
      })

      collector.on("end", async (collected, reason) => {
        // Deshabilitar todos los botones cuando expire
        const disabledRow = new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId("prev")
            .setLabel("◀️ Anterior")
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(true),
          new ButtonBuilder()
            .setCustomId("info")
            .setLabel(`${currentPage + 1}/${totalPages}`)
            .setStyle(ButtonStyle.Primary)
            .setDisabled(true),
          new ButtonBuilder()
            .setCustomId("next")
            .setLabel("Siguiente ▶️")
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(true),
          new ButtonBuilder()
            .setCustomId("close")
            .setLabel("❌ Cerrado")
            .setStyle(ButtonStyle.Danger)
            .setDisabled(true),
        )

        try {
          await response.edit({
            components: [disabledRow],
          })
        } catch (error) {
          // Ignorar errores si el mensaje ya fue eliminado
        }
      })
    } else {
      // Para una sola página, solo manejar el botón cerrar
      const collector = response.createMessageComponentCollector({
        componentType: ComponentType.Button,
        time: 300000,
      })

      collector.on("collect", async (interaction) => {
        if (interaction.user.id !== message.author.id) {
          return interaction.reply({
            content: "Solo quien ejecutó el comando puede usar este botón.",
            ephemeral: true,
          })
        }

        if (interaction.customId === "close") {
          await interaction.update({
            embeds: [await generateEmbed(0)],
            components: [
              new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                  .setCustomId("closed")
                  .setLabel("❌ Cerrado")
                  .setStyle(ButtonStyle.Danger)
                  .setDisabled(true),
              ),
            ],
          })
          collector.stop("closed")
        }
      })

      collector.on("end", async () => {
        try {
          await response.edit({
            components: [
              new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                  .setCustomId("close")
                  .setLabel("❌ Cerrado")
                  .setStyle(ButtonStyle.Danger)
                  .setDisabled(true),
              ),
            ],
          })
        } catch (error) {
          // Ignorar errores
        }
      })
    }
  },

  async resolveUser(message, args) {
    // PRIORIDAD 1: Si el mensaje es una respuesta, obtener el autor del mensaje respondido
    if (message.reference && message.reference.messageId) {
      try {
        const repliedMsg = await message.channel.messages.fetch(message.reference.messageId)
        if (repliedMsg && repliedMsg.author && !repliedMsg.author.bot) {
          console.log(`Usuario encontrado por respuesta: ${repliedMsg.author.tag}`)
          return repliedMsg.author
        }
      } catch (error) {
        console.error("Error obteniendo mensaje respondido:", error)
        // Continuar con otros métodos si falla
      }
    }

    // Si no hay argumentos, retornar null (ya se maneja en el execute)
    if (!args.length) return null

    // Filtrar argumentos que no sean subcomandos
    const userArgs = args.filter((arg) => !["add", "list"].includes(arg.toLowerCase()))
    if (!userArgs.length) return null

    const input = userArgs.join(" ")

    // PRIORIDAD 2: Intentar obtener usuario por mención
    const mentionedUser = message.mentions.users.first()
    if (mentionedUser) {
      console.log(`Usuario encontrado por mención: ${mentionedUser.tag}`)
      return mentionedUser
    }

    // PRIORIDAD 3: Intentar obtener usuario por ID
    if (/^\d{17,19}$/.test(input)) {
      try {
        const user = await message.client.users.fetch(input)
        console.log(`Usuario encontrado por ID: ${user.tag}`)
        return user
      } catch (error) {
        console.error("Error obteniendo usuario por ID:", error)
        // ID no válido, continuar con otros métodos
      }
    }

    // PRIORIDAD 4: Intentar buscar por nombre de usuario en el servidor
    try {
      const member = message.guild.members.cache.find(
        (member) =>
          member.user.username.toLowerCase() === input.toLowerCase() ||
          member.displayName.toLowerCase() === input.toLowerCase() ||
          member.user.tag.toLowerCase() === input.toLowerCase(),
      )

      if (member) {
        console.log(`Usuario encontrado por nombre: ${member.user.tag}`)
        return member.user
      }
    } catch (error) {
      console.error("Error buscando por nombre:", error)
    }

    return null
  },
}
