const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")
const commandHelper = require("../utils/commandHelper")
const { isBlocked } = require('../utils/blockedManager');

module.exports = {
  name: "sad",
  description: "Muestra que estás triste",
  cooldown: 5,
  data: new SlashCommandBuilder()
    .setName("sad")
    .setDescription("Muestra que estás triste"),

  async execute(message, args, client) {
    const target = message.mentions.members?.first();
    if (!target) {
      const gifUrl = commandHelper.safeGetGif("sad");
      
      const embed = new EmbedBuilder()
        .setColor("#6495ED")
        .setDescription(`${message.author} está triste 😢`)
        .setTimestamp()
      
      if (gifUrl) {
        embed.setImage(gifUrl)
      }

      await commandHelper.safeSendWithGif(
        message.channel,
        embed,
        {},
        `${message.author} está triste 😢`,
        "sad",
        false
      );
    } else {
      if (isBlocked(message.author.id, target.id)) return message.reply(`[❌] Has bloqueado al usuario ${target.user.tag}, por lo tanto no puedes usar comandos de interacción con él/ella.`);
      if (isBlocked(target.id, message.author.id)) return message.reply(`[❌] No puedes interactuar con ${target.user.tag} porque te ha bloqueado.`);
      const gifUrl = commandHelper.safeGetGif("sad");
      
      const embed = new EmbedBuilder()
        .setColor("#6495ED")
        .setDescription(`${message.author} está triste 😢`)
        .setTimestamp()
      
      if (gifUrl) {
        embed.setImage(gifUrl)
      }

      await commandHelper.safeSendWithGif(
        message.channel,
        embed,
        {},
        `${message.author} está triste 😢`,
        "sad",
        false
      );
    }
  },

  async slashExecute(interaction, client) {
    const target = interaction.options.getUser("usuario");
    if (!target) {
      const gifUrl = commandHelper.safeGetGif("sad");
      
      const embed = new EmbedBuilder()
        .setColor("#6495ED")
        .setDescription(`${interaction.user} está triste 😢`)
        .setTimestamp()
      
      if (gifUrl) {
        embed.setImage(gifUrl)
      }

      await commandHelper.safeSendWithGif(
        interaction,
        embed,
        {},
        `${interaction.user} está triste 😢`,
        "sad",
        true
      );
    } else {
      if (isBlocked(interaction.user.id, target.id)) return interaction.reply({ content: `[❌] Has bloqueado al usuario ${target.tag}, por lo tanto no puedes usar comandos de interacción con él/ella.`, ephemeral: true });
      if (isBlocked(target.id, interaction.user.id)) return interaction.reply({ content: `[❌] No puedes interactuar con ${target.tag} porque te ha bloqueado.`, ephemeral: true });
      const gifUrl = commandHelper.safeGetGif("sad");
      
      const embed = new EmbedBuilder()
        .setColor("#6495ED")
        .setDescription(`${interaction.user} está triste 😢`)
        .setTimestamp()
      
      if (gifUrl) {
        embed.setImage(gifUrl)
      }

      await commandHelper.safeSendWithGif(
        interaction,
        embed,
        {},
        `${interaction.user} está triste 😢`,
        "sad",
        true
      );
    }
  },

  async handleButton(interaction, userId, client) {
    const user = await client.users.fetch(userId)

    const gifUrl = commandHelper.safeGetGif("hug");
    
    const embed = new EmbedBuilder()
      .setColor("#FF69B4")
      .setDescription(`${interaction.user} consuela a ${user} para animarle 🤗`)
      .setTimestamp()
    
    if (gifUrl) {
      embed.setImage(gifUrl)
    }

    await commandHelper.safeInteractionFollowUp(
      interaction,
      embed,
      `${interaction.user} consuela a ${user} para animarle 🤗`,
      "hug"
    );
  },
}; 