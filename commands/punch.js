const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")
const { getRandomGif } = require("../utils/gifLoader")
const { isBlocked } = require('../utils/blockedManager');

module.exports = {
  name: "punch",
  description: "¡Golpea a alguien!",
  cooldown: 5,
  data: new SlashCommandBuilder()
    .setName("punch")
    .setDescription("¡Golpea a alguien!")
    .addUserOption((option) => option.setName("usuario").setDescription("Usuario a golpear").setRequired(true)),

  async execute(message, args, client) {
    const target = message.mentions.members?.first()
    if (!target) {
      return message.reply("¡Por favor menciona a alguien para golpear!")
    }
    if (isBlocked(message.author.id, target.id)) return message.reply(`[❌] Has bloqueado al usuario ${target.user.tag}, por lo tanto no puedes usar comandos de interacción con él/ella.`);
    if (isBlocked(target.id, message.author.id)) return message.reply(`[❌] No puedes interactuar con ${target.user.tag} porque te ha bloqueado.`);

    const embed = new EmbedBuilder()
      .setColor("#FF5555")
      .setDescription(`${message.author} golpea a ${target}! 👊`)
      .setImage(getRandomGif("punch"))
      .setTimestamp()

    await message.channel.send({ embeds: [embed] })
  },

  async slashExecute(interaction, client) {
    const target = interaction.options.getUser("usuario")

    const embed = new EmbedBuilder()
      .setColor("#FF5555")
      .setDescription(`${interaction.user} golpea a ${target}! 👊`)
      .setImage(getRandomGif("punch"))
      .setTimestamp()

    await interaction.reply({ embeds: [embed] })
  },
}

