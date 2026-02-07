const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")
const { getRandomGif } = require("../utils/gifLoader")

module.exports = {
  name: "scared",
  description: "¡Muestra que estás asustado!",
  cooldown: 5,
  data: new SlashCommandBuilder().setName("scared").setDescription("¡Muestra que estás asustado!"),

  async execute(message, args, client) {
    const embed = new EmbedBuilder()
      .setColor("#AACCFF")
      .setDescription(`${message.author} está asustado! 😱`)
      .setImage(getRandomGif("scared"))
      .setTimestamp()

    await message.channel.send({ embeds: [embed] })
  },

  async slashExecute(interaction, client) {
    const embed = new EmbedBuilder()
      .setColor("#AACCFF")
      .setDescription(`${interaction.user} está asustado! 😱`)
      .setImage(getRandomGif("scared"))
      .setTimestamp()

    await interaction.reply({ embeds: [embed] })
  },
}

