const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js")
const { getRandomGif } = require("../utils/gifLoader")
const { isBlocked } = require('../utils/blockedManager');

module.exports = {
  name: "poke",
  description: "¡Toca a alguien!",
  cooldown: 5,
  data: new SlashCommandBuilder()
    .setName("poke")
    .setDescription("¡Toca a alguien!")
    .addUserOption((option) => option.setName("usuario").setDescription("Usuario a tocar").setRequired(true)),

  async execute(message, args, client) {
    const target = message.mentions.members?.first()
    if (!target) {
      return message.reply("¡Por favor menciona a alguien para tocar!")
    }
    if (isBlocked(message.author.id, target.id)) return message.reply(`[❌] Has bloqueado al usuario ${target.user.tag}, por lo tanto no puedes usar comandos de interacción con él/ella.`);
    if (isBlocked(target.id, message.author.id)) return message.reply(`[❌] No puedes interactuar con ${target.user.tag} porque te ha bloqueado.`);

    const embed = new EmbedBuilder()
      .setColor("#AACCFF")
      .setDescription(`${message.author} toca a ${target}! 👉`)
      .setImage(getRandomGif("poke"))
      .setTimestamp()

    // Añadir botones para responder
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`respond_poke_${message.author.id}_${target.id}`)
        .setLabel("Devolver toque")
        .setStyle(ButtonStyle.Primary)
        .setEmoji("👉"),
      new ButtonBuilder()
        .setCustomId(`respond_slap_${message.author.id}_${target.id}`)
        .setLabel("Abofetear")
        .setStyle(ButtonStyle.Danger)
        .setEmoji("👋"),
    )

    await message.channel.send({ embeds: [embed], components: [row] })
  },

  async slashExecute(interaction, client) {
    const target = interaction.options.getUser("usuario")

    const embed = new EmbedBuilder()
      .setColor("#AACCFF")
      .setDescription(`${interaction.user} toca a ${target}! 👉`)
      .setImage(getRandomGif("poke"))
      .setTimestamp()

    // Añadir botones para responder
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`respond_poke_${interaction.user.id}_${target.id}`)
        .setLabel("Devolver toque")
        .setStyle(ButtonStyle.Primary)
        .setEmoji("👉"),
      new ButtonBuilder()
        .setCustomId(`respond_slap_${interaction.user.id}_${target.id}`)
        .setLabel("Abofetear")
        .setStyle(ButtonStyle.Danger)
        .setEmoji("👋"),
    )

    await interaction.reply({ embeds: [embed], components: [row] })
  },

  async handleButton(interaction, userId, client) {
    const user = await client.users.fetch(userId)

    const embed = new EmbedBuilder()
      .setColor("#AACCFF")
      .setDescription(`${interaction.user} devuelve el toque a ${user}! 👉`)
      .setImage(getRandomGif("poke"))
      .setTimestamp()

    await interaction.reply({ embeds: [embed] })
  },
}

