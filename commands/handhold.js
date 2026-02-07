const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js")
const { getRandomGif } = require("../utils/gifLoader")
const { isBlocked } = require('../utils/blockedManager');

module.exports = {
  name: "handhold",
  description: "¡Toma la mano de alguien!",
  cooldown: 5,
  data: new SlashCommandBuilder()
    .setName("handhold")
    .setDescription("¡Toma la mano de alguien!")
    .addUserOption((option) =>
      option.setName("usuario").setDescription("Usuario a quien tomar de la mano").setRequired(true),
    ),

  async execute(message, args, client) {
    const target = message.mentions.members?.first()
    if (!target) {
      return message.reply("¡Por favor menciona a alguien para tomar su mano!")
    }
    if (isBlocked(message.author.id, target.id)) return message.reply(`[❌] Has bloqueado al usuario ${target.user.tag}, por lo tanto no puedes usar comandos de interacción con él/ella.`);
    if (isBlocked(target.id, message.author.id)) return message.reply(`[❌] No puedes interactuar con ${target.user.tag} porque te ha bloqueado.`);

    const embed = new EmbedBuilder()
      .setColor("#FFAACC")
      .setDescription(`${message.author} toma la mano de ${target}! 🤝`)
      .setImage(getRandomGif("handhold"))
      .setTimestamp()

    // Añadir botón para responder
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`respond_handhold_${message.author.id}_${target.id}`)
        .setLabel("Aceptar")
        .setStyle(ButtonStyle.Primary)
        .setEmoji("🤝"),
    )

    await message.channel.send({ embeds: [embed], components: [row] })
  },

  async slashExecute(interaction, client) {
    const target = interaction.options.getUser("usuario")

    const embed = new EmbedBuilder()
      .setColor("#FFAACC")
      .setDescription(`${interaction.user} toma la mano de ${target}! 🤝`)
      .setImage(getRandomGif("handhold"))
      .setTimestamp()

    // Añadir botón para responder
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`respond_handhold_${interaction.user.id}_${target.id}`)
        .setLabel("Aceptar")
        .setStyle(ButtonStyle.Primary)
        .setEmoji("🤝"),
    )

    await interaction.reply({ embeds: [embed], components: [row] })
  },

  async handleButton(interaction, userId, client) {
    const user = await client.users.fetch(userId)

    const embed = new EmbedBuilder()
      .setColor("#FFAACC")
      .setDescription(`${interaction.user} acepta tomar la mano de ${user}! 🤝`)
      .setImage(getRandomGif("handhold"))
      .setTimestamp()

    await interaction.reply({ embeds: [embed] })
  },
}

