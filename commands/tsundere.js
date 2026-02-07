const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")
const { getRandomGif } = require("../utils/gifLoader")
const { isBlocked } = require('../utils/blockedManager');

module.exports = {
  name: "tsundere",
  description: "¡Actúa como un tsundere!",
  cooldown: 5,
  data: new SlashCommandBuilder()
    .setName("tsundere")
    .setDescription("¡Actúa como un tsundere!")
    .addUserOption((option) =>
      option.setName("usuario").setDescription("Usuario con quien actuar tsundere").setRequired(false),
    ),

  async execute(message, args, client) {
    const target = message.mentions.members?.first()

    if (!target) {
      const embed = new EmbedBuilder().setColor("#FF9999").setImage(getRandomGif("tsundere")).setTimestamp()
      embed.setDescription(`${message.author} actúa como tsundere! "¡B-Baka!" 😤`)
      await message.channel.send({ embeds: [embed] })
      return
    }

    if (isBlocked(message.author.id, target.id)) return message.reply(`[❌] Has bloqueado al usuario ${target.user.tag}, por lo tanto no puedes usar comandos de interacción con él/ella.`);
    if (isBlocked(target.id, message.author.id)) return message.reply(`[❌] No puedes interactuar con ${target.user.tag} porque te ha bloqueado.`);

    const embed = new EmbedBuilder().setColor("#FF9999").setImage(getRandomGif("tsundere")).setTimestamp()

    if (target) {
      embed.setDescription(
        `${message.author} actúa como tsundere con ${target}! "¡B-Baka! ¡No es como si me gustaras o algo así!" 😤`,
      )
    } else {
      embed.setDescription(`${message.author} actúa como tsundere! "¡B-Baka!" 😤`)
    }

    await message.channel.send({ embeds: [embed] })
  },

  async slashExecute(interaction, client) {
    const target = interaction.options.getUser("usuario")

    if (!target) {
      const embed = new EmbedBuilder().setColor("#FF9999").setImage(getRandomGif("tsundere")).setTimestamp()
      embed.setDescription(`${interaction.user} actúa como tsundere! "¡B-Baka!" 😤`)
      await interaction.reply({ embeds: [embed] })
      return
    }

    if (isBlocked(interaction.user.id, target.id)) return interaction.reply({ content: `[❌] Has bloqueado al usuario ${target.tag}, por lo tanto no puedes usar comandos de interacción con él/ella.`, ephemeral: true });
    if (isBlocked(target.id, interaction.user.id)) return interaction.reply({ content: `[❌] No puedes interactuar con ${target.tag} porque te ha bloqueado.`, ephemeral: true });

    const embed = new EmbedBuilder().setColor("#FF9999").setImage(getRandomGif("tsundere")).setTimestamp()

    if (target) {
      embed.setDescription(
        `${interaction.user} actúa como tsundere con ${target}! "¡B-Baka! ¡No es como si me gustaras o algo así!" 😤`,
      )
    } else {
      embed.setDescription(`${interaction.user} actúa como tsundere! "¡B-Baka!" 😤`)
    }

    await interaction.reply({ embeds: [embed] })
  },
}

