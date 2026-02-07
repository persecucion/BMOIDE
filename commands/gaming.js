const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")
const { getRandomGif } = require("../utils/gifLoader")

module.exports = {
  name: "gaming",
  description: "¡Muestra que estás jugando!",
  cooldown: 5,
  data: new SlashCommandBuilder().setName("gaming").setDescription("¡Muestra que estás jugando!"),

  async execute(message, args, client) {
    const embed = new EmbedBuilder()
      .setColor("#AACCFF")
      .setDescription(`${message.author} está jugando! 🎮`)
      .setImage(getRandomGif("gaming"))
      .setTimestamp()

    await message.channel.send({ embeds: [embed] })
  },

  async slashExecute(interaction, client) {
    const embed = new EmbedBuilder()
      .setColor("#AACCFF")
      .setDescription(`${interaction.user} está jugando! 🎮`)
      .setImage(getRandomGif("gaming"))
      .setTimestamp()

    await interaction.reply({ embeds: [embed] })
  },
}

