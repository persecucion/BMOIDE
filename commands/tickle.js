const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js")
const { getRandomGif } = require("../utils/gifLoader")
const { isBlocked } = require('../utils/blockedManager');

module.exports = {
  name: "tickle",
  description: "¡Haz cosquillas a alguien!",
  cooldown: 5,
  data: new SlashCommandBuilder()
    .setName("tickle")
    .setDescription("¡Haz cosquillas a alguien!")
    .addUserOption((option) =>
      option.setName("usuario").setDescription("Usuario a hacer cosquillas").setRequired(true),
    ),

  async execute(message, args, client) {
    const target = message.mentions.members?.first()
    if (!target) {
      return message.reply("¡Por favor menciona a alguien para hacerle cosquillas!")
    }
    if (isBlocked(message.author.id, target.id)) return message.reply(`[❌] Has bloqueado al usuario ${target.user.tag}, por lo tanto no puedes usar comandos de interacción con él/ella.`);
    if (isBlocked(target.id, message.author.id)) return message.reply(`[❌] No puedes interactuar con ${target.user.tag} porque te ha bloqueado.`);

    const embed = new EmbedBuilder()
      .setColor("#AAFFAA")
      .setDescription(`${message.author} hace cosquillas a ${target}! 😆`)
      .setImage(getRandomGif("tickle"))
      .setTimestamp()

    // Añadir botones para responder
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`respond_tickle_${message.author.id}_${target.id}`)
        .setLabel("Devolver cosquillas")
        .setStyle(ButtonStyle.Primary)
        .setEmoji("😆"),
      new ButtonBuilder()
        .setCustomId(`respond_slap_${message.author.id}_${target.id}`)
        .setLabel("Abofetear")
        .setStyle(ButtonStyle.Danger)
        .setEmoji("👋"),
    )

    await message.channel.send({ embeds: [embed], components: [row] })
  },

  async slashExecute(interaction, client) {
    const target = interaction.options.getUser("usuario")

    const embed = new EmbedBuilder()
      .setColor("#AAFFAA")
      .setDescription(`${interaction.user} hace cosquillas a ${target}! 😆`)
      .setImage(getRandomGif("tickle"))
      .setTimestamp()

    // Añadir botones para responder
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`respond_tickle_${interaction.user.id}_${target.id}`)
        .setLabel("Devolver cosquillas")
        .setStyle(ButtonStyle.Primary)
        .setEmoji("😆"),
      new ButtonBuilder()
        .setCustomId(`respond_slap_${interaction.user.id}_${target.id}`)
        .setLabel("Abofetear")
        .setStyle(ButtonStyle.Danger)
        .setEmoji("👋"),
    )

    await interaction.reply({ embeds: [embed], components: [row] })
  },

  async handleButton(interaction, userId, client) {
    const user = await client.users.fetch(userId)

    const embed = new EmbedBuilder()
      .setColor("#AAFFAA")
      .setDescription(`${interaction.user} devuelve las cosquillas a ${user}! 😆`)
      .setImage(getRandomGif("tickle"))
      .setTimestamp()

    await interaction.reply({ embeds: [embed] })
  },
}

