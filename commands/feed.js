const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js")
const { getRandomGif } = require("../utils/gifLoader")
const { isBlocked } = require('../utils/blockedManager');

module.exports = {
  name: "feed",
  description: "¡Alimenta a alguien!",
  cooldown: 5,
  data: new SlashCommandBuilder()
    .setName("feed")
    .setDescription("¡Alimenta a alguien!")
    .addUserOption((option) => option.setName("usuario").setDescription("Usuario a alimentar").setRequired(true)),

  async execute(message, args, client) {
    const target = message.mentions.members?.first()
    if (!target) {
      return message.reply("¡Por favor menciona a alguien para alimentar!")
    }
    if (isBlocked(message.author.id, target.id)) return message.reply(`[❌] Has bloqueado al usuario ${target.user.tag}, por lo tanto no puedes usar comandos de interacción con él/ella.`);
    if (isBlocked(target.id, message.author.id)) return message.reply(`[❌] No puedes interactuar con ${target.user.tag} porque te ha bloqueado.`);

    const embed = new EmbedBuilder()
      .setColor("#FFCC99")
      .setDescription(`${message.author} alimenta a ${target}! 🍔`)
      .setImage(getRandomGif("feed"))
      .setTimestamp()

    // Añadir botón para responder
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`respond_feed_${message.author.id}_${target.id}`)
        .setLabel("Agradecer")
        .setStyle(ButtonStyle.Primary)
        .setEmoji("🙏"),
    )

    await message.channel.send({ embeds: [embed], components: [row] })
  },

  async slashExecute(interaction, client) {
    const target = interaction.options.getUser("usuario")

    const embed = new EmbedBuilder()
      .setColor("#FFCC99")
      .setDescription(`${interaction.user} alimenta a ${target}! 🍔`)
      .setImage(getRandomGif("feed"))
      .setTimestamp()

    // Añadir botón para responder
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`respond_feed_${interaction.user.id}_${target.id}`)
        .setLabel("Agradecer")
        .setStyle(ButtonStyle.Primary)
        .setEmoji("🙏"),
    )

    await interaction.reply({ embeds: [embed], components: [row] })
  },

  async handleButton(interaction, userId, client) {
    const user = await client.users.fetch(userId)

    const embed = new EmbedBuilder()
      .setColor("#FFCC99")
      .setDescription(`${interaction.user} agradece a ${user} por la comida! 🙏`)
      .setImage(getRandomGif("feed"))
      .setTimestamp()

    await interaction.reply({ embeds: [embed] })
  },
}

