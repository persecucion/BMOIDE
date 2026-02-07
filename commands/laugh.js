const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")
const { getRandomGif } = require("../utils/gifLoader")

module.exports = {
  name: "laugh",
  description: "¡Ríete!",
  cooldown: 5,
  data: new SlashCommandBuilder().setName("laugh").setDescription("¡Ríete!"),

  async execute(message, args, client) {
    const embed = new EmbedBuilder()
      .setColor("#AAFFAA")
      .setDescription(`${message.author} se ríe! 😂`)
      .setImage(getRandomGif("laugh"))
      .setTimestamp()

    await message.channel.send({ embeds: [embed] })
  },

  async slashExecute(interaction, client) {
    const embed = new EmbedBuilder()
      .setColor("#AAFFAA")
      .setDescription(`${interaction.user} se ríe! 😂`)
      .setImage(getRandomGif("laugh"))
      .setTimestamp()

    await interaction.reply({ embeds: [embed] })
  },
}

