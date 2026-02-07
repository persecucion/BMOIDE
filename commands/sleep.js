const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")
const { getRandomGif } = require("../utils/gifLoader")
const { isBlocked } = require('../utils/blockedManager');

module.exports = {
  name: "sleep",
  description: "¡Muestra que estás durmiendo solo o con alguien!",
  cooldown: 5,
  data: new SlashCommandBuilder().setName("sleep").setDescription("¡Muestra que estás durmiendo solo o con alguien!"),

  async execute(message, args, client) {
    const target = message.mentions.members?.first();
    if (target) {
      if (isBlocked(message.author.id, target.id)) return message.reply(`[❌] Has bloqueado al usuario ${target.user.tag}, por lo tanto no puedes usar comandos de interacción con él/ella.`);
      if (isBlocked(target.id, message.author.id)) return message.reply(`[❌] No puedes interactuar con ${target.user.tag} porque te ha bloqueado.`);
      const embed = new EmbedBuilder()
        .setColor("#9999FF")
        .setDescription(`${message.author} está durmiendo con ${target}! 😴`)
        .setImage(getRandomGif("sleep"))
        .setTimestamp()
      await message.channel.send({ embeds: [embed] })
    } else {
      const embed = new EmbedBuilder()
        .setColor("#9999FF")
        .setDescription(`${message.author} está durmiendo! 😴`)
        .setImage(getRandomGif("sleep"))
        .setTimestamp()
      await message.channel.send({ embeds: [embed] })
    }
  },

  async slashExecute(interaction, client) {
    const target = interaction.options.getUser("usuario");
    if (target && target.id !== interaction.user.id) {
      if (isBlocked(interaction.user.id, target.id)) return interaction.reply({ content: `[❌] Has bloqueado al usuario ${target.tag}, por lo tanto no puedes usar comandos de interacción con él/ella.`, ephemeral: true });
      if (isBlocked(target.id, interaction.user.id)) return interaction.reply({ content: `[❌] No puedes interactuar con ${target.tag} porque te ha bloqueado.`, ephemeral: true });
      const embed = new EmbedBuilder()
        .setColor("#9999FF")
        .setDescription(`${interaction.user} está durmiendo con ${target}! 😴`)
        .setImage(getRandomGif("sleep"))
        .setTimestamp()
      await interaction.reply({ embeds: [embed] })
    } else {
      const embed = new EmbedBuilder()
        .setColor("#9999FF")
        .setDescription(`${interaction.user} está durmiendo! 😴`)
        .setImage(getRandomGif("sleep"))
        .setTimestamp()
      await interaction.reply({ embeds: [embed] })
    }
  },
}

