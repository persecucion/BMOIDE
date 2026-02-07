const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js")
const { getRandomGif } = require("../utils/gifLoader")
const { isBlocked } = require('../utils/blockedManager');

module.exports = {
  name: "pat",
  description: "¡Acaricia a alguien!",
  cooldown: 5,
  data: new SlashCommandBuilder()
    .setName("pat")
    .setDescription("¡Acaricia a alguien!")
    .addUserOption((option) => option.setName("usuario").setDescription("Usuario a acariciar").setRequired(true)),

  async execute(message, args, client) {
    const target = message.mentions.members?.first()
    if (!target) {
      return message.reply("¡Por favor menciona a alguien para acariciar!")
    }
    if (isBlocked(message.author.id, target.id)) return message.reply(`[❌] Has bloqueado al usuario ${target.user.tag}, por lo tanto no puedes usar comandos de interacción con él/ella.`);
    if (isBlocked(target.id, message.author.id)) return message.reply(`[❌] No puedes interactuar con ${target.user.tag} porque te ha bloqueado.`);

    const embed = new EmbedBuilder()
      .setColor("#FF69B4")
      .setDescription(`${message.author} acaricia a ${target}! 🤚`)
      .setImage(getRandomGif("pat"))
      .setTimestamp()

    // Añadir botón para devolver la caricia
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`respond_pat_${message.author.id}_${target.id}`)
        .setLabel("Devolver caricia")
        .setStyle(ButtonStyle.Primary)
        .setEmoji("🤚"),
    )

    await message.channel.send({ embeds: [embed], components: [row] })
  },

  async slashExecute(interaction, client) {
    const target = interaction.options.getUser("usuario")

    const embed = new EmbedBuilder()
      .setColor("#FF69B4")
      .setDescription(`${interaction.user} acaricia a ${target}! 🤚`)
      .setImage(getRandomGif("pat"))
      .setTimestamp()

    // Añadir botón para devolver la caricia
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`respond_pat_${interaction.user.id}_${target.id}`)
        .setLabel("Devolver caricia")
        .setStyle(ButtonStyle.Primary)
        .setEmoji("🤚"),
    )

    await interaction.reply({ embeds: [embed], components: [row] })
  },

  async handleButton(interaction, userId, client) {
    const user = await client.users.fetch(userId)

    const embed = new EmbedBuilder()
      .setColor("#FF69B4")
      .setDescription(`${interaction.user} devuelve la caricia a ${user}! 🤚`)
      .setImage(getRandomGif("pat"))
      .setTimestamp()

    await interaction.reply({ embeds: [embed] })
  },
}

