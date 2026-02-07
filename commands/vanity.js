const fs = require("fs")
const path = require("path")
const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")
const config = require("../config")
const vanityManager = require("../utils/vanityManager")

module.exports = {
  name: "vanity",
  description: "Gestiona las vanity URLs del servidor",
  cooldown: 5,
  data: new SlashCommandBuilder()
    .setName("vanity")
    .setDescription("Gestiona las vanity URLs del servidor")
    .addSubcommand((subcommand) =>
      subcommand
        .setName("setchannel")
        .setDescription("Configura el canal para enviar el embed de vanity URL")
        .addChannelOption((option) =>
          option
            .setName("canal")
            .setDescription("El canal donde se publicará el embed de vanity URL")
            .setRequired(true),
        ),
    )
    .addSubcommand((subcommand) =>
      subcommand.setName("removechannel").setDescription("Elimina el canal configurado para el embed de vanity URL"),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName("add")
        .setDescription("Añade una nueva frase de vanity")
        .addStringOption((option) =>
          option.setName("frase").setDescription("La frase que activará el rol").setRequired(true),
        )
        .addRoleOption((option) => option.setName("rol").setDescription("El rol que se otorgará").setRequired(true)),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName("remove")
        .setDescription("Elimina una frase de vanity")
        .addStringOption((option) =>
          option.setName("frase").setDescription("La frase que quieres eliminar").setRequired(true),
        ),
    )
    .addSubcommand((subcommand) =>
      subcommand.setName("list").setDescription("Lista todas las frases de vanity configuradas"),
    ),

  async execute(message, args, client) {
    if (!message.member.roles.cache.has(config.staffRoleId)) {
      return message.reply("Solo el staff puede usar este comando.")
    }

    if (!args.length) {
      return message.reply("Por favor, especifica una acción: `setchannel`, `removechannel`, `add`, `remove` o `list`.")
    }

    const action = args[0].toLowerCase()

    if (action === "setchannel") {
      const channel = message.mentions.channels.first()
      if (!channel) {
        return message.reply("Por favor, menciona un canal donde quieres configurar el embed de vanity URL.")
      }

      const currentConfig = vanityManager.readConfig()
      currentConfig.vanityAnnouncementChannelId = channel.id
      vanityManager.saveConfig(currentConfig)

      return message.reply(`✅ Canal para anuncios de vanity configurado en ${channel}.`)
    } else if (action === "removechannel") {
      const currentConfig = vanityManager.readConfig()
      currentConfig.vanityAnnouncementChannelId = null
      vanityManager.saveConfig(currentConfig)

      return message.reply("✅ Canal de anuncios de vanity eliminado.")
    } else if (action === "add") {
      if (args.length < 3) {
        return message.reply(
          'Por favor, especifica una frase y menciona un rol. Ejemplo: `g!vanity add "discord.gg/gatitos2" @VIP`',
        )
      }

      // Extract phrase (might be in quotes)
      let phrase = ""
      let roleIndex = 2

      if (args[1].startsWith('"') && args[1].endsWith('"')) {
        phrase = args[1].slice(1, -1)
      } else if (args[1].startsWith('"')) {
        // Find the closing quote
        for (let i = 2; i < args.length; i++) {
          if (args[i].endsWith('"')) {
            phrase = args.slice(1, i + 1).join(" ")
            phrase = phrase.slice(1, -1) // Remove quotes
            roleIndex = i + 1
            break
          }
        }

        if (!phrase) {
          return message.reply("Por favor, asegúrate de cerrar las comillas en la frase.")
        }
      } else {
        phrase = args[1]
      }

      const role = message.mentions.roles.first()
      if (!role) {
        return message.reply("Por favor, menciona un rol válido.")
      }

      const success = vanityManager.addVanityPhrase(phrase, role.id)
      if (success) {
        return message.reply(`✅ Frase de vanity "${phrase}" añadida con el rol ${role}.`)
      } else {
        return message.reply("❌ Error al añadir la frase de vanity.")
      }
    } else if (action === "remove") {
      if (args.length < 2) {
        return message.reply("Por favor, especifica la frase que quieres eliminar.")
      }

      // Extract phrase (might be in quotes)
      let phrase = ""

      if (args[1].startsWith('"') && args[1].endsWith('"')) {
        phrase = args[1].slice(1, -1)
      } else if (args[1].startsWith('"')) {
        // Find the closing quote
        for (let i = 2; i < args.length; i++) {
          if (args[i].endsWith('"')) {
            phrase = args.slice(1, i + 1).join(" ")
            phrase = phrase.slice(1, -1) // Remove quotes
            break
          }
        }

        if (!phrase) {
          return message.reply("Por favor, asegúrate de cerrar las comillas en la frase.")
        }
      } else {
        phrase = args[1]
      }

      const success = vanityManager.removeVanityPhrase(phrase)
      if (success) {
        return message.reply(`✅ Frase de vanity "${phrase}" eliminada.`)
      } else {
        return message.reply(`❌ No se encontró la frase de vanity "${phrase}".`)
      }
    } else if (action === "list") {
      const phrases = vanityManager.listVanityPhrases()

      if (!phrases || phrases.length === 0) {
        return message.reply("No hay frases de vanity configuradas.")
      }

      const embed = new EmbedBuilder()
        .setColor("#FFD700")
        .setTitle("🔍 Frases de Vanity Configuradas")
        .setDescription(
          "Estas son las frases que otorgan roles especiales cuando se incluyen en el estado personalizado:",
        )
        .setFooter({
          text: "GW2 • Sistema de Vanity",
          iconURL: client?.user.displayAvatarURL(),
        })
        .setTimestamp()

      phrases.forEach((item, index) => {
        embed.addFields({
          name: `${index + 1}. "${item.phrase}"`,
          value: `Otorga el rol: <@&${item.roleId}>`,
          inline: false,
        })
      })

      return message.reply({ embeds: [embed] })
    } else {
      return message.reply("Acción no válida. Usa `setchannel`, `removechannel`, `add`, `remove` o `list`.")
    }
  },

  async slashExecute(interaction, client) {
    if (!interaction.member.roles.cache.has(config.staffRoleId)) {
      return interaction.reply({
        content: "Solo el staff puede usar este comando.",
        ephemeral: true,
      })
    }

    const subcommand = interaction.options.getSubcommand()

    if (subcommand === "setchannel") {
      const channel = interaction.options.getChannel("canal")

      const currentConfig = vanityManager.readConfig()
      currentConfig.vanityAnnouncementChannelId = channel.id
      vanityManager.saveConfig(currentConfig)

      return interaction.reply({
        content: `✅ Canal de anuncios de vanity configurado en ${channel}.`,
        ephemeral: true,
      })
    } else if (subcommand === "removechannel") {
      const currentConfig = vanityManager.readConfig()
      currentConfig.vanityAnnouncementChannelId = null
      vanityManager.saveConfig(currentConfig)

      return interaction.reply({
        content: "✅ Canal de anuncios de vanity eliminado.",
        ephemeral: true,
      })
    } else if (subcommand === "add") {
      const phrase = interaction.options.getString("frase")
      const role = interaction.options.getRole("rol")

      const success = vanityManager.addVanityPhrase(phrase, role.id)
      if (success) {
        return interaction.reply({
          content: `✅ Frase de vanity "${phrase}" añadida con el rol ${role}.`,
          ephemeral: true,
        })
      } else {
        return interaction.reply({
          content: "❌ Error al añadir la frase de vanity.",
          ephemeral: true,
        })
      }
    } else if (subcommand === "remove") {
      const phrase = interaction.options.getString("frase")

      const success = vanityManager.removeVanityPhrase(phrase)
      if (success) {
        return interaction.reply({
          content: `✅ Frase de vanity "${phrase}" eliminada.`,
          ephemeral: true,
        })
      } else {
        return interaction.reply({
          content: `❌ No se encontró la frase de vanity "${phrase}".`,
          ephemeral: true,
        })
      }
    } else if (subcommand === "list") {
      const phrases = vanityManager.listVanityPhrases()

      if (!phrases || phrases.length === 0) {
        return interaction.reply({
          content: "No hay frases de vanity configuradas.",
          ephemeral: true,
        })
      }

      const embed = new EmbedBuilder()
        .setColor("#FFD700")
        .setTitle("🔍 Frases de Vanity Configuradas")
        .setDescription(
          "Estas son las frases que otorgan roles especiales cuando se incluyen en el estado personalizado:",
        )
        .setFooter({
          text: "GW2 • Sistema de Vanity",
          iconURL: client?.user.displayAvatarURL(),
        })
        .setTimestamp()

      phrases.forEach((item, index) => {
        embed.addFields({
          name: `${index + 1}. "${item.phrase}"`,
          value: `Otorga el rol: <@&${item.roleId}>`,
          inline: false,
        })
      })

      return interaction.reply({ embeds: [embed], ephemeral: true })
    }
  },
}

