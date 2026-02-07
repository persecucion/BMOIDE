const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js")
const { getRandomGif } = require("../utils/gifLoader")
const { isBlocked } = require('../utils/blockedManager');

module.exports = {
  name: "cheeks",
  description: "¡Aprieta las mejillas de alguien!",
  cooldown: 5,
  data: new SlashCommandBuilder()
    .setName("cheeks")
    .setDescription("¡Aprieta las mejillas de alguien!")
    .addUserOption((option) =>
      option.setName("usuario").setDescription("Usuario a quien apretar las mejillas").setRequired(true),
    ),

  async execute(message, args, client) {
    const target = message.mentions.members?.first()
    if (!target) {
      return message.reply("¡Por favor menciona a alguien para apretar sus mejillas!")
    }
    if (isBlocked(message.author.id, target.id)) return message.reply(`[❌] Has bloqueado al usuario ${target.user.tag}, por lo tanto no puedes usar comandos de interacción con él/ella.`);
    if (isBlocked(target.id, message.author.id)) return message.reply(`[❌] No puedes interactuar con ${target.user.tag} porque te ha bloqueado.`);

    const embed = new EmbedBuilder()
      .setColor("#FFAACC")
      .setDescription(`${message.author} aprieta las mejillas de ${target}! 😊`)
      .setImage(getRandomGif("cheeks"))
      .setTimestamp()

    // Añadir botón para responder
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`respond_cheeks_${message.author.id}_${target.id}`)
        .setLabel("Devolver apretón")
        .setStyle(ButtonStyle.Primary)
        .setEmoji("😊"),
    )

    await message.channel.send({ embeds: [embed], components: [row] })
  },

  async slashExecute(interaction, client) {
    const target = interaction.options.getUser("usuario")

    const embed = new EmbedBuilder()
      .setColor("#FFAACC")
      .setDescription(`${interaction.user} aprieta las mejillas de ${target}! 😊`)
      .setImage(getRandomGif("cheeks"))
      .setTimestamp()

    // Añadir botón para responder
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`respond_cheeks_${interaction.user.id}_${target.id}`)
        .setLabel("Devolver apretón")
        .setStyle(ButtonStyle.Primary)
        .setEmoji("😊"),
    )

    await interaction.reply({ embeds: [embed], components: [row] })
  },

  async handleButton(interaction, userId, client) {
    const user = await client.users.fetch(userId)

    const embed = new EmbedBuilder()
      .setColor("#FFAACC")
      .setDescription(`${interaction.user} devuelve el apretón de mejillas a ${user}! 😊`)
      .setImage(getRandomGif("cheeks"))
      .setTimestamp()

    await interaction.reply({ embeds: [embed] })
  },
}

