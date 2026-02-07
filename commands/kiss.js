const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js")
const commandHelper = require("../utils/commandHelper")
const { incrementKissCount, getKissCount } = require("../utils/statsManager")
const { isBlocked } = require('../utils/blockedManager');

module.exports = {
  name: "kiss",
  description: "¡Besa a alguien!",
  cooldown: 5,
  data: new SlashCommandBuilder()
    .setName("kiss")
    .setDescription("¡Besa a alguien!")
    .addUserOption((option) => option.setName("usuario").setDescription("Usuario a besar").setRequired(true)),

  async execute(message, args, client) {
    const target = message.mentions.members?.first()
    if (!target) {
      return message.reply("¡Por favor menciona a alguien para besar!")
    }
    if (isBlocked(message.author.id, target.id)) return message.reply(`[❌] Has bloqueado al usuario ${target.user.tag}, por lo tanto no puedes usar comandos de interacción con él/ella.`);
    if (isBlocked(target.id, message.author.id)) return message.reply(`[❌] No puedes interactuar con ${target.user.tag} porque te ha bloqueado.`);

    // Incrementar el contador y obtener el nuevo valor
    const kissCount = incrementKissCount(message.author.id, target.id);
    
    // Crear mensaje con contador
    const countText = `${message.author.username} y ${target.user.username} se han besado ${kissCount} ${kissCount === 1 ? 'vez' : 'veces'}.`;
    
    // Obtener un GIF de manera segura
    const gifUrl = commandHelper.safeGetGif("kiss");
    
    const embed = new EmbedBuilder()
      .setColor("#FF69B4")
      .setDescription(`${message.author} besa a ${target}! 💋\n\n*${countText}*`)
      .setTimestamp()
    
    // Añadir la imagen solo si hay un GIF disponible
    if (gifUrl) {
      embed.setImage(gifUrl)
    }

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`respond_kiss_${message.author.id}_${target.id}`)
        .setLabel("Devolver beso")
        .setStyle(ButtonStyle.Primary)
        .setEmoji("💋"),
      new ButtonBuilder()
        .setCustomId(`respond_slap_${message.author.id}_${target.id}`)
        .setLabel("Abofetear")
        .setStyle(ButtonStyle.Danger)
        .setEmoji("👋")
    )

    // Enviar mensaje de manera segura
    await commandHelper.safeSendWithGif(
      message.channel,
      embed,
      { components: [row] },
      `${message.author} besa a ${target}! 💋\n\n*${countText}*`,
      "kiss",
      false
    );
  },

  async slashExecute(interaction, client) {
    const target = interaction.options.getUser("usuario")

    // Incrementar el contador y obtener el nuevo valor
    const kissCount = incrementKissCount(interaction.user.id, target.id);
    
    // Crear mensaje con contador
    const countText = `${interaction.user.username} y ${target.username} se han besado ${kissCount} ${kissCount === 1 ? 'vez' : 'veces'}.`;

    // Obtener un GIF de manera segura
    const gifUrl = commandHelper.safeGetGif("kiss");

    const embed = new EmbedBuilder()
      .setColor("#FF69B4")
      .setDescription(`${interaction.user} besa a ${target}! 💋\n\n*${countText}*`)
      .setTimestamp()
      
    // Añadir la imagen solo si hay un GIF disponible
    if (gifUrl) {
      embed.setImage(gifUrl)
    }

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`respond_kiss_${interaction.user.id}_${target.id}`)
        .setLabel("Devolver beso")
        .setStyle(ButtonStyle.Primary)
        .setEmoji("💋"),
      new ButtonBuilder()
        .setCustomId(`respond_slap_${interaction.user.id}_${target.id}`)
        .setLabel("Abofetear")
        .setStyle(ButtonStyle.Danger)
        .setEmoji("👋")
    )

    // Enviar mensaje de manera segura
    await commandHelper.safeSendWithGif(
      interaction,
      embed,
      { components: [row] },
      `${interaction.user} besa a ${target}! 💋\n\n*${countText}*`,
      "kiss",
      true
    );
  },

  async handleButton(interaction, senderId, client) {
    try {
      // Determinar qué acción se está realizando (beso o abofeteo)
      const action = interaction.customId.split("_")[1]; // kiss o slap
      
      // Obtener el remitente
      const sender = await client.users.fetch(senderId).catch(() => null);
      if (!sender) {
        return await interaction.reply({
          content: "Usuario desconocido.",
          ephemeral: true
        });
      }
      
      // Deshabilitar ambos botones inmediatamente para evitar clics múltiples
      const disabledRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`responded_kiss_${senderId}_${interaction.user.id}`)
          .setLabel("Devolver beso")
          .setStyle(ButtonStyle.Primary)
          .setEmoji("💋")
          .setDisabled(true),
        new ButtonBuilder()
          .setCustomId(`responded_slap_${senderId}_${interaction.user.id}`)
          .setLabel("Abofetear")
          .setStyle(ButtonStyle.Danger)
          .setEmoji("👋")
          .setDisabled(true)
      );
      
      // Actualizar la interacción para deshabilitar los botones
      await interaction.update({ components: [disabledRow] });
      
      // Crear y enviar el mensaje de respuesta según la acción
      let responseEmbed;
      let fallbackText;
      
      if (action === "kiss") {
        // Incrementar el contador y obtener el nuevo valor solo para besos
        const kissCount = incrementKissCount(interaction.user.id, senderId);
        
        // Crear mensaje con contador
        const countText = `${interaction.user.username} y ${sender.username} se han besado ${kissCount} ${kissCount === 1 ? 'vez' : 'veces'}.`;
        
        // Obtener un GIF de manera segura
        const gifUrl = commandHelper.safeGetGif("kiss");
        
        responseEmbed = new EmbedBuilder()
          .setColor("#FF69B4")
          .setDescription(`${interaction.user} devuelve el beso a ${sender}! 💋\n\n*${countText}*`)
          .setTimestamp();
          
        // Añadir la imagen solo si hay un GIF disponible
        if (gifUrl) {
          responseEmbed.setImage(gifUrl)
        }
          
        fallbackText = `${interaction.user} devuelve el beso a ${sender}! 💋\n\n*${countText}*`;
      } 
      else if (action === "slap") {
        // Para abofeteos no incrementamos el contador
        // Obtener un GIF de manera segura
        const gifUrl = commandHelper.safeGetGif("slap");
        
        responseEmbed = new EmbedBuilder()
          .setColor("#FF4444")
          .setDescription(`${interaction.user} abofetea a ${sender}! 👋`)
          .setTimestamp();
          
        // Añadir la imagen solo si hay un GIF disponible
        if (gifUrl) {
          responseEmbed.setImage(gifUrl)
        }
          
        fallbackText = `${interaction.user} abofetea a ${sender}! 👋`;
      }
      
      // Enviar el mensaje con la respuesta de manera segura
      await commandHelper.safeInteractionFollowUp(
        interaction,
        responseEmbed,
        fallbackText,
        action // "kiss" o "slap"
      );
    } catch (error) {
      console.error("❌ [ERROR] Error en handleButton del comando kiss:", error);
      
      // Intentar responder con un mensaje de error
      try {
        if (!interaction.replied && !interaction.deferred) {
          await interaction.reply({ 
            content: "Ocurrió un error al procesar tu respuesta.", 
            ephemeral: true 
          });
        } else {
          await interaction.followUp({ 
            content: "Ocurrió un error al procesar tu respuesta.", 
            ephemeral: true 
          });
        }
      } catch (replyError) {
        console.error("❌ [ERROR] No se pudo enviar mensaje de error:", replyError);
      }
    }
  }
};