const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js")
const { getRandomGif } = require("../utils/gifLoader")
const { isBlocked } = require('../utils/blockedManager');

module.exports = {
  name: "bite",
  description: "¡Muerde a alguien!",
  cooldown: 5,
  data: new SlashCommandBuilder()
    .setName("bite")
    .setDescription("¡Muerde a alguien!")
    .addUserOption((option) => option.setName("usuario").setDescription("Usuario a morder").setRequired(true)),

  async execute(message, args, client) {
    const target = message.mentions.members?.first()
    if (!target) {
      return message.reply("¡Por favor menciona a alguien para morder!")
    }
    if (isBlocked(message.author.id, target.id)) return message.reply(`[❌] Has bloqueado al usuario ${target.user.tag}, por lo tanto no puedes usar comandos de interacción con él/ella.`);
    if (isBlocked(target.id, message.author.id)) return message.reply(`[❌] No puedes interactuar con ${target.user.tag} porque te ha bloqueado.`);

    const embed = new EmbedBuilder()
      .setColor("#FF9966")
      .setDescription(`${message.author} muerde a ${target}! 😬`)
      .setImage(getRandomGif("bite"))
      .setTimestamp()

    // Añadir botón para responder (eliminado el botón de abofetear)
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`respond_bite_${message.author.id}_${target.id}`)
        .setLabel("Devolver mordida")
        .setStyle(ButtonStyle.Primary)
        .setEmoji("😬"),
    )

    await message.channel.send({ embeds: [embed], components: [row] })
  },

  async slashExecute(interaction, client) {
    const target = interaction.options.getUser("usuario")

    const embed = new EmbedBuilder()
      .setColor("#FF9966")
      .setDescription(`${interaction.user} muerde a ${target}! 😬`)
      .setImage(getRandomGif("bite"))
      .setTimestamp()

    // Añadir botón para responder (eliminado el botón de abofetear)
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`respond_bite_${interaction.user.id}_${target.id}`)
        .setLabel("Devolver mordida")
        .setStyle(ButtonStyle.Primary)
        .setEmoji("😬"),
    )

    await interaction.reply({ embeds: [embed], components: [row] })
  },

  async handleButton(interaction, userId, client) {
    const user = await client.users.fetch(userId)

    const embed = new EmbedBuilder()
      .setColor("#FF9966")
      .setDescription(`${interaction.user} devuelve la mordida a ${user}! 😬`)
      .setImage(getRandomGif("bite"))
      .setTimestamp()

    await interaction.reply({ embeds: [embed] })
  },
}

