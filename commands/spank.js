const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")
const { getRandomGif } = require("../utils/gifLoader")
const { isBlocked } = require('../utils/blockedManager');

module.exports = {
  name: "spank",
  description: "¡Nalgea a alguien!",
  cooldown: 5,
  data: new SlashCommandBuilder()
    .setName("spank")
    .setDescription("¡Nalgea a alguien!")
    .addUserOption((option) => option.setName("usuario").setDescription("Usuario a nalguear").setRequired(true)),

  async execute(message, args, client) {
    const target = message.mentions.members?.first()
    if (!target) {
      return message.reply("¡Por favor menciona a alguien para nalguear!")
    }
    if (isBlocked(message.author.id, target.id)) return message.reply(`[❌] Has bloqueado al usuario ${target.user.tag}, por lo tanto no puedes usar comandos de interacción con él/ella.`);
    if (isBlocked(target.id, message.author.id)) return message.reply(`[❌] No puedes interactuar con ${target.user.tag} porque te ha bloqueado.`);

    const embed = new EmbedBuilder()
      .setColor("#FF5555")
      .setDescription(`${message.author} nalgea a ${target}! 👋`)
      .setImage(getRandomGif("spank"))
      .setTimestamp()

    await message.channel.send({ embeds: [embed] })
  },

  async slashExecute(interaction, client) {
    const target = interaction.options.getUser("usuario")
    if (!target) {
      return interaction.reply("¡Por favor menciona a alguien para nalguear!")
    }
    if (isBlocked(interaction.user.id, target.id)) return interaction.reply({ content: `[❌] Has bloqueado al usuario ${target.tag}, por lo tanto no puedes usar comandos de interacción con él/ella.`, ephemeral: true });
    if (isBlocked(target.id, interaction.user.id)) return interaction.reply({ content: `[❌] No puedes interactuar con ${target.tag} porque te ha bloqueado.`, ephemeral: true });

    const embed = new EmbedBuilder()
      .setColor("#FF5555")
      .setDescription(`${interaction.user} nalgea a ${target}! 👋`)
      .setImage(getRandomGif("spank"))
      .setTimestamp()

    await interaction.reply({ embeds: [embed] })
  },
}

