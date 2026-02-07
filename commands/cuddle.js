const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js")
const { getRandomGif } = require("../utils/gifLoader")
const { isBlocked } = require('../utils/blockedManager');

module.exports = {
  name: "cuddle",
  description: "¡Acurrúcate con alguien!",
  cooldown: 5,
  data: new SlashCommandBuilder()
    .setName("cuddle")
    .setDescription("¡Acurrúcate con alguien!")
    .addUserOption((option) =>
      option.setName("usuario").setDescription("Usuario con quien acurrucarte").setRequired(true),
    ),

  async execute(message, args, client) {
    const target = message.mentions.members?.first()
    if (!target) {
      return message.reply("¡Por favor menciona a alguien para acurrucarte!")
    }
    if (isBlocked(message.author.id, target.id)) return message.reply(`[❌] Has bloqueado al usuario ${target.user.tag}, por lo tanto no puedes usar comandos de interacción con él/ella.`);
    if (isBlocked(target.id, message.author.id)) return message.reply(`[❌] No puedes interactuar con ${target.user.tag} porque te ha bloqueado.`);

    const embed = new EmbedBuilder()
      .setColor("#FFAACC")
      .setDescription(`${message.author} se acurruca con ${target}! 🥰`)
      .setImage(getRandomGif("cuddle"))
      .setTimestamp()

    // Añadir botón para devolver el acurruco
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`respond_cuddle_${message.author.id}_${target.id}`)
        .setLabel("Devolver acurruco")
        .setStyle(ButtonStyle.Primary)
        .setEmoji("🥰"),
    )

    await message.channel.send({ embeds: [embed], components: [row] })
  },

  async slashExecute(interaction, client) {
    const target = interaction.options.getUser("usuario")

    const embed = new EmbedBuilder()
      .setColor("#FFAACC")
      .setDescription(`${interaction.user} se acurruca con ${target}! 🥰`)
      .setImage(getRandomGif("cuddle"))
      .setTimestamp()

    // Añadir botón para devolver el acurruco
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`respond_cuddle_${interaction.user.id}_${target.id}`)
        .setLabel("Devolver acurruco")
        .setStyle(ButtonStyle.Primary)
        .setEmoji("🥰"),
    )

    await interaction.reply({ embeds: [embed], components: [row] })
  },

  async handleButton(interaction, userId, client) {
    const user = await client.users.fetch(userId)

    const embed = new EmbedBuilder()
      .setColor("#FFAACC")
      .setDescription(`${interaction.user} devuelve el acurruco a ${user}! 🥰`)
      .setImage(getRandomGif("cuddle"))
      .setTimestamp()

    await interaction.reply({ embeds: [embed] })
  },
}

