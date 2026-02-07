const { EmbedBuilder } = require("discord.js")
const { unblockUser, isBlocked } = require("../utils/blockedManager")
const config = require("../config")

module.exports = {
  name: "unblock",
  description: "Desbloquea a un usuario para que puedas volver a interactuar con él/ella.",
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
        // Obtener el usuario por respuesta y ejecutar el desbloqueo
        const user = await this.resolveUser(message, args)
        if (!user) {
          return message.reply(
            "❌ No se pudo encontrar el usuario en el mensaje respondido."
          )
        }
        
        if (user.id === message.author.id) return message.reply("No puedes desbloquearte a ti mismo.")
        if (user.bot) return message.reply("No puedes desbloquear a un bot.")
        if (!isBlocked(message.author.id, user.id)) return message.reply(`No tienes bloqueado a ${user.tag}.`)

        unblockUser(message.author.id, user.id)

        const successEmbed = new EmbedBuilder()
          .setColor("#2ecc71")
          .setTitle("✅ Usuario Desbloqueado")
          .setDescription(`Has desbloqueado a **${user.tag}**`)
          .addFields(
            { name: "Usuario desbloqueado", value: `${user.tag} (${user.id})`, inline: true },
            { name: "Desbloqueado por", value: `${message.author.tag}`, inline: true },
            { name: "Estado", value: "Ahora puedes volver a interactuar", inline: false },
          )
          .setThumbnail(user.displayAvatarURL({ dynamic: true }))
          .setTimestamp()

        return message.reply({ embeds: [successEmbed] })
      }
      // Si no es una respuesta y no hay argumentos, mostrar ayuda
      return this.showHelp(message)
    }

    // Obtener el usuario por mención, ID, nombre o respuesta
    const user = await this.resolveUser(message, args)
    if (!user) {
      return message.reply(
        "❌ No se pudo encontrar el usuario. Puedes usar:\n• `@usuario` (mención)\n• `123456789012345678` (ID)\n• `usuario` (nombre)\n• Responder a un mensaje con el comando",
      )
    }

    if (user.id === message.author.id) return message.reply("No puedes desbloquearte a ti mismo.")
    if (user.bot) return message.reply("No puedes desbloquear a un bot.")
    if (!isBlocked(message.author.id, user.id)) return message.reply(`No tienes bloqueado a ${user.tag}.`)

    unblockUser(message.author.id, user.id)

    const successEmbed = new EmbedBuilder()
      .setColor("#2ecc71")
      .setTitle("✅ Usuario Desbloqueado")
      .setDescription(`Has desbloqueado a **${user.tag}**`)
      .addFields(
        { name: "Usuario desbloqueado", value: `${user.tag} (${user.id})`, inline: true },
        { name: "Desbloqueado por", value: `${message.author.tag}`, inline: true },
        { name: "Estado", value: "Ahora puedes volver a interactuar", inline: false },
      )
      .setThumbnail(user.displayAvatarURL({ dynamic: true }))
      .setTimestamp()

    message.reply({ embeds: [successEmbed] })
  },

  async showHelp(message) {
    const helpEmbed = new EmbedBuilder()
      .setColor("#2ecc71")
      .setTitle("🔓 Comando Unblock")
      .setDescription("Desbloquea a un usuario para volver a interactuar con él/ella.")
      .addFields(
        { name: "`g!unblock @usuario`", value: "Desbloquea por mención", inline: true },
        { name: "`g!unblock 123456789`", value: "Desbloquea por ID", inline: true },
        { name: "`g!unblock usuario`", value: "Desbloquea por nombre", inline: true },
      )
      .addFields({
        name: "📝 Métodos de identificación",
        value:
          "• **Mención:** `@usuario`\n• **ID:** `123456789012345678`\n• **Nombre:** `usuario`\n• **Respuesta:** Responde a un mensaje con el comando",
        inline: false,
      })
      .addFields({
        name: "💡 Comandos relacionados",
        value: "• `g!block list` - Ver tu lista de bloqueados\n• `g!block @usuario` - Bloquear un usuario",
        inline: false,
      })
      .setFooter({ text: "Solo disponible para usuarios VIP, Booster y Staff" })
      .setTimestamp()

    return message.reply({ embeds: [helpEmbed] })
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

    // Si no hay argumentos y no es una respuesta, retornar null
    if (!args.length) return null

    const input = args.join(" ")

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
