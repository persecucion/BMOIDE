const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")
const { getRandomGif } = require("../utils/gifLoader")
const { isBlocked } = require('../utils/blockedManager');

module.exports = {
  name: "cook",
  description: "¡Cocina algo!",
  cooldown: 5,
  data: new SlashCommandBuilder().setName("cook").setDescription("¡Cocina algo!"),

  async execute(message, args, client) {
    const target = message.mentions.members?.first();
    if (!target) {
      const embed = new EmbedBuilder()
        .setColor("#FFCC99")
        .setDescription(`${message.author} está cocinando! 👨‍🍳`)
        .setImage(getRandomGif("cook"))
        .setTimestamp()

      await message.channel.send({ embeds: [embed] })
    }
    if (isBlocked(message.author.id, target.id)) return message.reply(`[❌] Has bloqueado al usuario ${target.user.tag}, por lo tanto no puedes usar comandos de interacción con él/ella.`);
    if (isBlocked(target.id, message.author.id)) return message.reply(`[❌] No puedes interactuar con ${target.user.tag} porque te ha bloqueado.`);

    const embed = new EmbedBuilder()
      .setColor("#FFCC99")
      .setDescription(`${message.author} está cocinando! 👨‍🍳`)
      .setImage(getRandomGif("cook"))
      .setTimestamp()

    await message.channel.send({ embeds: [embed] })
  },

  async slashExecute(interaction, client) {
    const embed = new EmbedBuilder()
      .setColor("#FFCC99")
      .setDescription(`${interaction.user} está cocinando! 👨‍🍳`)
      .setImage(getRandomGif("cook"))
      .setTimestamp()

    await interaction.reply({ embeds: [embed] })
  },
}

