const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")
const commandHelper = require("../utils/commandHelper")
const { isBlocked } = require('../utils/blockedManager');

module.exports = {
  name: "slap",
  description: "¡Abofetea a alguien!",
  cooldown: 5,
  data: new SlashCommandBuilder()
    .setName("slap")
    .setDescription("¡Abofetea a alguien!")
    .addUserOption((option) => option.setName("usuario").setDescription("Usuario a abofetear").setRequired(true)),

  async execute(message, args, client) {
    const target = message.mentions.members?.first()
    if (!target) {
      return message.reply("¡Por favor menciona a alguien para abofetear!")
    }
    if (isBlocked(message.author.id, target.id)) return message.reply(`[❌] Has bloqueado al usuario ${target.user.tag}, por lo tanto no puedes usar comandos de interacción con él/ella.`);
    if (isBlocked(target.id, message.author.id)) return message.reply(`[❌] No puedes interactuar con ${target.user.tag} porque te ha bloqueado.`);

    // Obtener un GIF de manera segura
    const gifUrl = commandHelper.safeGetGif("slap");
    
    const embed = new EmbedBuilder()
      .setColor("#FF5555")
      .setDescription(`${message.author} abofetea a ${target}! 👋`)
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
      `${message.author} abofetea a ${target}! 👋`,
      "slap",
      false
    );
  },

  async slashExecute(interaction, client) {
    const target = interaction.options.getUser("usuario")

    // Obtener un GIF de manera segura
    const gifUrl = commandHelper.safeGetGif("slap");
    
    const embed = new EmbedBuilder()
      .setColor("#FF5555")
      .setDescription(`${interaction.user} abofetea a ${target}! 👋`)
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
      `${interaction.user} abofetea a ${target}! 👋`,
      "slap",
      true
    );
  },

  async handleButton(interaction, userId, client) {
    try {
      // Defer la respuesta inmediatamente
      await interaction.deferReply();
      
      const user = await client.users.fetch(userId)

      // Obtener un GIF de manera segura
      const gifUrl = commandHelper.safeGetGif("slap");
      
      const embed = new EmbedBuilder()
        .setColor("#FF5555")
        .setDescription(`${interaction.user} abofetea a ${user}! 👋`)
        .setTimestamp()
      
      // Añadir la imagen solo si hay un GIF disponible
      if (gifUrl) {
        embed.setImage(gifUrl)
      }

      // Enviar mensaje de manera segura
      await commandHelper.safeInteractionFollowUp(
        interaction,
        embed,
        `${interaction.user} abofetea a ${user}! 👋`,
        "slap"
      );
    } catch (error) {
      console.error('Error en handleButton de slap:', error);
      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({ content: '❌ Ocurrió un error al procesar la interacción.', ephemeral: true });
      }
    }
  },
}