const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js")
const { getRandomGif } = require("../utils/gifLoader")
const { isBlocked } = require('../utils/blockedManager');

module.exports = {
  name: "highfive",
  description: "¡Choca los cinco con alguien!",
  cooldown: 5,
  data: new SlashCommandBuilder()
    .setName("highfive")
    .setDescription("¡Choca los cinco con alguien!")
    .addUserOption((option) =>
      option.setName("usuario").setDescription("Usuario con quien chocar los cinco").setRequired(true),
    ),

  async execute(message, args, client) {
    const target = message.mentions.members?.first()
    if (!target) {
      return message.reply("¡Por favor menciona a alguien para chocar los cinco!")
    }
    if (isBlocked(message.author.id, target.id)) return message.reply(`[❌] Has bloqueado al usuario ${target.user.tag}, por lo tanto no puedes usar comandos de interacción con él/ella.`);
    if (isBlocked(target.id, message.author.id)) return message.reply(`[❌] No puedes interactuar con ${target.user.tag} porque te ha bloqueado.`);

    const embed = new EmbedBuilder()
      .setColor("#AACCFF")
      .setDescription(`${message.author} choca los cinco con ${target}! ✋`)
      .setImage(getRandomGif("highfive"))
      .setTimestamp()

    // Añadir botón para responder
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`respond_highfive_${message.author.id}_${target.id}`)
        .setLabel("Devolver choque")
        .setStyle(ButtonStyle.Primary)
        .setEmoji("✋"),
    )

    await message.channel.send({ embeds: [embed], components: [row] })
  },

  async slashExecute(interaction, client) {
    const target = interaction.options.getUser("usuario")

    const embed = new EmbedBuilder()
      .setColor("#AACCFF")
      .setDescription(`${interaction.user} choca los cinco con ${target}! ✋`)
      .setImage(getRandomGif("highfive"))
      .setTimestamp()

    // Añadir botón para responder
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`respond_highfive_${interaction.user.id}_${target.id}`)
        .setLabel("Devolver choque")
        .setStyle(ButtonStyle.Primary)
        .setEmoji("✋"),
    )

    await interaction.reply({ embeds: [embed], components: [row] })
  },

  async handleButton(interaction, userId, client) {
    const user = await client.users.fetch(userId)

    const embed = new EmbedBuilder()
      .setColor("#AACCFF")
      .setDescription(`${interaction.user} devuelve el choque de cinco a ${user}! ✋`)
      .setImage(getRandomGif("highfive"))
      .setTimestamp()

    await interaction.reply({ embeds: [embed] })
  },
}

