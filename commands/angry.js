const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")
const commandHelper = require("../utils/commandHelper")
const { isBlocked } = require('../utils/blockedManager');

module.exports = {
  name: "angry",
  description: "¡Muestra que estás enojado!",
  cooldown: 5,
  data: new SlashCommandBuilder().setName("angry").setDescription("¡Muestra que estás enojado!"),

  async execute(message, args, client) {
    const target = message.mentions.members?.first();
    if (!target) {
      await message.reply("Por favor, menciona a un usuario para mostrar que estás enojado.");
      return;
    }
    if (isBlocked(message.author.id, target.id)) return message.reply(`[❌] Has bloqueado al usuario ${target.user.tag}, por lo tanto no puedes usar comandos de interacción con él/ella.`);
    if (isBlocked(target.id, message.author.id)) return message.reply(`[❌] No puedes interactuar con ${target.user.tag} porque te ha bloqueado.`);

    // Obtener un GIF de manera segura
    const gifUrl = commandHelper.safeGetGif("angry");
    
    const embed = new EmbedBuilder()
      .setColor("#FF5555")
      .setDescription(`${message.author} está enojado! 😠`)
      .setTimestamp()
    
    // Añadir la imagen solo si hay un GIF disponible
    if (gifUrl) {
      embed.setImage(gifUrl)
    }

    // Enviar mensaje de manera segura
    await commandHelper.safeSendWithGif(
      message.channel,
      embed,
      {},
      `${message.author} está enojado! 😠`,
      "angry",
      false
    );
  },

  async slashExecute(interaction, client) {
    // Obtener un GIF de manera segura
    const gifUrl = commandHelper.safeGetGif("angry");
    
    const embed = new EmbedBuilder()
      .setColor("#FF5555")
      .setDescription(`${interaction.user} está enojado! 😠`)
      .setTimestamp()
    
    // Añadir la imagen solo si hay un GIF disponible
    if (gifUrl) {
      embed.setImage(gifUrl)
    }

    // Enviar mensaje de manera segura
    await commandHelper.safeSendWithGif(
      interaction,
      embed,
      {},
      `${interaction.user} está enojado! 😠`,
      "angry",
      true
    );
  }
}

