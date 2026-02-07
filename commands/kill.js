const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js")
const { getRandomGif } = require("../utils/gifLoader")
const { isBlocked } = require('../utils/blockedManager');

module.exports = {
  name: "kill",
  description: "¡Mata a alguien (de forma virtual)!",
  cooldown: 5,
  data: new SlashCommandBuilder()
    .setName("kill")
    .setDescription("¡Mata a alguien (de forma virtual)!")
    .addUserOption((option) =>
      option.setName("usuario").setDescription("Usuario a matar (virtualmente)").setRequired(true),
    ),

  async execute(message, args, client) {
    const target = message.mentions.members?.first()
    if (!target) {
      return message.reply("¡Por favor menciona a alguien para matar (virtualmente)!")
    }
    if (isBlocked(message.author.id, target.id)) return message.reply(`[❌] Has bloqueado al usuario ${target.user.tag}, por lo tanto no puedes usar comandos de interacción con él/ella.`);
    if (isBlocked(target.id, message.author.id)) return message.reply(`[❌] No puedes interactuar con ${target.user.tag} porque te ha bloqueado.`);

    const embed = new EmbedBuilder()
      .setColor("#FF0000")
      .setDescription(`${message.author} mata a ${target}! ☠️`)
      .setImage(getRandomGif("kill"))
      .setTimestamp()

    // Crear botón de reacción
    const row = new ActionRowBuilder()
      .addComponents(
        new ButtonBuilder()
          .setCustomId(`respond_kill_${message.author.id}_${target.id}`)
          .setLabel("Reaccionar")
          .setStyle(ButtonStyle.Danger)
          .setEmoji("⚔️")
      )

    await message.channel.send({ embeds: [embed], components: [row] })
  },

  async slashExecute(interaction, client) {
    const target = interaction.options.getUser("usuario")
    if (isBlocked(interaction.user.id, target.id)) return interaction.reply({ content: `[❌] Has bloqueado al usuario ${target.tag}, por lo tanto no puedes usar comandos de interacción con él/ella.`, ephemeral: true });
    if (isBlocked(target.id, interaction.user.id)) return interaction.reply({ content: `[❌] No puedes interactuar con ${target.tag} porque te ha bloqueado.`, ephemeral: true });

    const embed = new EmbedBuilder()
      .setColor("#FF0000")
      .setDescription(`${interaction.user} mata a ${target}! ☠️`)
      .setImage(getRandomGif("kill"))
      .setTimestamp()

    // Crear botón de reacción
    const row = new ActionRowBuilder()
      .addComponents(
        new ButtonBuilder()
          .setCustomId(`respond_kill_${interaction.user.id}_${target.id}`)
          .setLabel("Reaccionar")
          .setStyle(ButtonStyle.Danger)
          .setEmoji("⚔️")
      )

    await interaction.reply({ embeds: [embed], components: [row] })
  },

  // Manejador para el botón de reacción
  async handleButton(interaction, senderId, client) {
    const sender = await client.users.fetch(senderId)
    // Protección de bloqueo para el botón
    if (isBlocked(interaction.user.id, senderId)) return interaction.reply({ content: `[❌] Has bloqueado al usuario ${sender.tag}, por lo tanto no puedes interactuar con él/ella.`, ephemeral: true });
    if (isBlocked(senderId, interaction.user.id)) return interaction.reply({ content: `[❌] No puedes interactuar con ${sender.tag} porque te ha bloqueado.`, ephemeral: true });
    // Crear embed de respuesta
    const responseEmbed = new EmbedBuilder()
      .setColor("#FF0000")
      .setDescription(`¡${interaction.user} respondió al ataque de ${sender} y comenzó una batalla!`)
      .setImage(getRandomGif("kill"))
      .setTimestamp()

    // Responder a la interacción
    await interaction.update({ components: [] }) // Eliminar el botón original
    await interaction.followUp({ embeds: [responseEmbed] })
  }
}