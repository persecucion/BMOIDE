const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js")
const commandHelper = require("../utils/commandHelper")
const { incrementHugReceived, getHugsReceived } = require("../utils/statsManager")
const { isBlocked } = require('../utils/blockedManager');

module.exports = {
  name: "hug",
  description: "¡Abraza a alguien!",
  cooldown: 5,
  data: new SlashCommandBuilder()
    .setName("hug")
    .setDescription("¡Abraza a alguien!")
    .addUserOption((option) => option.setName("usuario").setDescription("Usuario a abrazar").setRequired(true)),

  async execute(message, args, client) {
    const target = message.mentions.members?.first()
    if (!target) {
      return message.reply("¡Por favor menciona a alguien para abrazar!")
    }
    if (isBlocked(message.author.id, target.id)) return message.reply(`[❌] Has bloqueado al usuario ${target.user.tag}, por lo tanto no puedes usar comandos de interacción con él/ella.`);
    if (isBlocked(target.id, message.author.id)) return message.reply(`[❌] No puedes interactuar con ${target.user.tag} porque te ha bloqueado.`);

    // Incrementar el contador de abrazos recibidos y obtener el nuevo valor
    const hugsReceived = incrementHugReceived(target.id);
    
    // Crear mensaje con contador
    const countText = `${target.user.username} ha recibido ${hugsReceived} ${hugsReceived === 1 ? 'abrazo' : 'abrazos'} en total.`;

    // Obtener un GIF de manera segura
    const gifUrl = commandHelper.safeGetGif("hug");
    
    const embed = new EmbedBuilder()
      .setColor("#FF69B4")
      .setDescription(`${message.author} abraza a ${target}! 🤗\n\n*${countText}*`)
      .setTimestamp()
    
    // Añadir la imagen solo si hay un GIF disponible
    if (gifUrl) {
      embed.setImage(gifUrl)
    }

    // Añadir botón para devolver el abrazo
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`respond_hug_${message.author.id}_${target.id}`)
        .setLabel("Devolver abrazo")
        .setStyle(ButtonStyle.Primary)
        .setEmoji("🤗"),
    )

    // Enviar mensaje de manera segura
    await commandHelper.safeSendWithGif(
      message.channel,
      embed,
      { components: [row] },
      `${message.author} abraza a ${target}! 🤗\n\n*${countText}*`,
      "hug",
      false
    );
  },

  async slashExecute(interaction, client) {
    const target = interaction.options.getUser("usuario")

    // Incrementar el contador de abrazos recibidos y obtener el nuevo valor
    const hugsReceived = incrementHugReceived(target.id);
    
    // Crear mensaje con contador
    const countText = `${target.username} ha recibido ${hugsReceived} ${hugsReceived === 1 ? 'abrazo' : 'abrazos'} en total.`;

    // Obtener un GIF de manera segura
    const gifUrl = commandHelper.safeGetGif("hug");
    
    const embed = new EmbedBuilder()
      .setColor("#FF69B4")
      .setDescription(`${interaction.user} abraza a ${target}! 🤗\n\n*${countText}*`)
      .setTimestamp()
    
    // Añadir la imagen solo si hay un GIF disponible
    if (gifUrl) {
      embed.setImage(gifUrl)
    }

    // Añadir botón para devolver el abrazo
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`respond_hug_${interaction.user.id}_${target.id}`)
        .setLabel("Devolver abrazo")
        .setStyle(ButtonStyle.Primary)
        .setEmoji("🤗"),
    )

    // Enviar mensaje de manera segura
    await commandHelper.safeSendWithGif(
      interaction,
      embed,
      { components: [row] },
      `${interaction.user} abraza a ${target}! 🤗\n\n*${countText}*`,
      "hug",
      true
    );
  },

  async handleButton(interaction, userId, client) {
    try {
      const user = await client.users.fetch(userId);
      
      // Deshabilitar el botón
      const disabledRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`responded_hug_${userId}_${interaction.user.id}`)
          .setLabel("Devolver abrazo")
          .setStyle(ButtonStyle.Primary)
          .setEmoji("🤗")
          .setDisabled(true)
      );
      
      // Actualizar la interacción para deshabilitar el botón
      await interaction.update({ components: [disabledRow] });
      
      // Incrementar el contador de abrazos recibidos y obtener el nuevo valor
      const hugsReceived = incrementHugReceived(userId);
      
      // Crear mensaje con contador
      const countText = `${user.username} ha recibido ${hugsReceived} ${hugsReceived === 1 ? 'abrazo' : 'abrazos'} en total.`;

      // Obtener un GIF de manera segura
      const gifUrl = commandHelper.safeGetGif("hug");
      
      const embed = new EmbedBuilder()
        .setColor("#FF69B4")
        .setDescription(`${interaction.user} devuelve el abrazo a ${user}! 🤗\n\n*${countText}*`)
        .setTimestamp()
      
      // Añadir la imagen solo si hay un GIF disponible
      if (gifUrl) {
        embed.setImage(gifUrl)
      }

      // Enviar mensaje de manera segura
      await commandHelper.safeInteractionFollowUp(
        interaction,
        embed,
        `${interaction.user} devuelve el abrazo a ${user}! 🤗\n\n*${countText}*`,
        "hug"
      );
    } catch (error) {
      console.error("❌ [ERROR] Error en handleButton del comando hug:", error);
      await interaction.followUp({ 
        content: "Ocurrió un error al procesar tu respuesta.", 
        ephemeral: true 
      });
    }
  },
}