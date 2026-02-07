const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")
const { getRandomGif } = require("../utils/gifLoader")
const { isBlocked } = require('../utils/blockedManager');

module.exports = {
  name: "baka",
  description: "¡Llama a alguien baka!",
  cooldown: 5,
  data: new SlashCommandBuilder()
    .setName("baka")
    .setDescription("¡Llama a alguien baka!")
    .addUserOption((option) => option.setName("usuario").setDescription("Usuario a llamar baka").setRequired(false)),

  async execute(message, args, client) {
    const target = message.mentions.members?.first();
    if (!target) {
      const embed = new EmbedBuilder().setColor("#FF9999").setImage(getRandomGif("baka")).setTimestamp()
      embed.setDescription(`${message.author} dice baka! 🤪`)
      await message.channel.send({ embeds: [embed] })
      return;
    }
    if (isBlocked(message.author.id, target.id)) return message.reply(`[❌] Has bloqueado al usuario ${target.user.tag}, por lo tanto no puedes usar comandos de interacción con él/ella.`);
    if (isBlocked(target.id, message.author.id)) return message.reply(`[❌] No puedes interactuar con ${target.user.tag} porque te ha bloqueado.`);

    const embed = new EmbedBuilder().setColor("#FF9999").setImage(getRandomGif("baka")).setTimestamp()

    if (target) {
      embed.setDescription(`${message.author} llama baka a ${target}! 🤪`)
    } else {
      embed.setDescription(`${message.author} dice baka! 🤪`)
    }

    await message.channel.send({ embeds: [embed] })
  },

  async slashExecute(interaction, client) {
    const target = interaction.options.getUser("usuario");
    if (!target) {
      const embed = new EmbedBuilder().setColor("#FF9999").setImage(getRandomGif("baka")).setTimestamp()
      embed.setDescription(`${interaction.user} dice baka! 🤪`)
      await interaction.reply({ embeds: [embed] })
      return;
    }
    if (isBlocked(interaction.user.id, target.id)) return interaction.reply({ content: `[❌] Has bloqueado al usuario ${target.tag}, por lo tanto no puedes usar comandos de interacción con él/ella.`, ephemeral: true });
    if (isBlocked(target.id, interaction.user.id)) return interaction.reply({ content: `[❌] No puedes interactuar con ${target.tag} porque te ha bloqueado.`, ephemeral: true });

    const embed = new EmbedBuilder().setColor("#FF9999").setImage(getRandomGif("baka")).setTimestamp()

    if (target) {
      embed.setDescription(`${interaction.user} llama baka a ${target}! 🤪`)
    } else {
      embed.setDescription(`${interaction.user} dice baka! 🤪`)
    }

    await interaction.reply({ embeds: [embed] })
  },
}

