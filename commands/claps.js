const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")
const { getRandomGif } = require("../utils/gifLoader")
const { isBlocked } = require('../utils/blockedManager');

module.exports = {
  name: "claps",
  description: "¡Aplaude!",
  cooldown: 5,
  data: new SlashCommandBuilder().setName("claps").setDescription("¡Aplaude!"),

  async execute(message, args, client) {
    const target = message.mentions.members?.first();
    if (!target) {
      const embed = new EmbedBuilder()
        .setColor("#AACCFF")
        .setDescription(`${message.author} aplaude! 👏`)
        .setImage(getRandomGif("claps"))
        .setTimestamp()

      await message.channel.send({ embeds: [embed] })
    }
    if (isBlocked(message.author.id, target.id)) return message.reply(`[❌] Has bloqueado al usuario ${target.user.tag}, por lo tanto no puedes usar comandos de interacción con él/ella.`);
    if (isBlocked(target.id, message.author.id)) return message.reply(`[❌] No puedes interactuar con ${target.user.tag} porque te ha bloqueado.`);

    const embed = new EmbedBuilder()
      .setColor("#AACCFF")
      .setDescription(`${message.author} aplaude a ${target}! 👏`)
      .setImage(getRandomGif("claps"))
      .setTimestamp()

    await message.channel.send({ embeds: [embed] })
  },

  async slashExecute(interaction, client) {
    const target = interaction.options.getUser("usuario");
    if (!target) {
      const embed = new EmbedBuilder()
        .setColor("#AACCFF")
        .setDescription(`${interaction.user} aplaude! 👏`)
        .setImage(getRandomGif("claps"))
        .setTimestamp()

      await interaction.reply({ embeds: [embed] })
    }
    if (isBlocked(interaction.user.id, target.id)) return interaction.reply({ content: `[❌] Has bloqueado al usuario ${target.tag}, por lo tanto no puedes usar comandos de interacción con él/ella.`, ephemeral: true });
    if (isBlocked(target.id, interaction.user.id)) return interaction.reply({ content: `[❌] No puedes interactuar con ${target.tag} porque te ha bloqueado.`, ephemeral: true });

    const embed = new EmbedBuilder()
      .setColor("#AACCFF")
      .setDescription(`${interaction.user} aplaude a ${target}! 👏`)
      .setImage(getRandomGif("claps"))
      .setTimestamp()

    await interaction.reply({ embeds: [embed] })
  },
}

