const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")
const { getRandomGif } = require("../utils/gifLoader")
const { isBlocked } = require('../utils/blockedManager');

module.exports = {
  name: "bang",
  description: "¡Bang bang!",
  cooldown: 5,
  data: new SlashCommandBuilder()
    .setName("bang")
    .setDescription("¡Bang bang!")
    .addUserOption((option) => option.setName("usuario").setDescription("Usuario a disparar").setRequired(false)),

  async execute(message, args, client) {
    const target = message.mentions.members?.first()

    if (!target) {
      const embed = new EmbedBuilder().setColor("#FF5555").setImage(getRandomGif("bang")).setTimestamp()
      embed.setDescription(`${message.author} hace ¡bang! 💥`)
      await message.channel.send({ embeds: [embed] })
      return;
    }

    if (isBlocked(message.author.id, target.id)) return message.reply(`[❌] Has bloqueado al usuario ${target.user.tag}, por lo tanto no puedes usar comandos de interacción con él/ella.`);
    if (isBlocked(target.id, message.author.id)) return message.reply(`[❌] No puedes interactuar con ${target.user.tag} porque te ha bloqueado.`);

    const embed = new EmbedBuilder().setColor("#FF5555").setImage(getRandomGif("bang")).setTimestamp()

    if (target) {
      embed.setDescription(`${message.author} dispara a ${target}! 💥`)
    } else {
      embed.setDescription(`${message.author} hace ¡bang! 💥`)
    }

    await message.channel.send({ embeds: [embed] })
  },

  async slashExecute(interaction, client) {
    const target = interaction.options.getUser("usuario")

    const embed = new EmbedBuilder().setColor("#FF5555").setImage(getRandomGif("bang")).setTimestamp()

    if (target) {
      embed.setDescription(`${interaction.user} dispara a ${target}! 💥`)
    } else {
      embed.setDescription(`${interaction.user} hace ¡bang! 💥`)
    }

    await interaction.reply({ embeds: [embed] })
  },
}

