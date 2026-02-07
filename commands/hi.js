const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const { getRandomGif } = require("../utils/gifLoader");
const { isBlocked } = require('../utils/blockedManager');

// Almacenar usuarios que han respondido
const respondedUsers = new Map();

module.exports = {
  name: "hi",
  description: "¡Saluda!",
  cooldown: 5,
  data: new SlashCommandBuilder()
    .setName("hi")
    .setDescription("¡Saluda!")
    .addUserOption(option =>
      option.setName("usuario").setDescription("Usuario a saludar").setRequired(false)
    ),

  async execute(message, args, client) {
    const target = message.mentions.members?.first();
    const embed = new EmbedBuilder().setColor("#AACCFF").setImage(getRandomGif("hi")).setTimestamp();
    const messageId = Date.now().toString();

    if (target) {
      if (isBlocked(message.author.id, target.id)) return message.reply(`[❌] Has bloqueado al usuario ${target.user.tag}, por lo tanto no puedes saludarlo/a.`);
      if (isBlocked(target.id, message.author.id)) return message.reply(`[❌] No puedes saludar a ${target.user.tag} porque te ha bloqueado.`);
      embed.setDescription(`${message.author} saluda a ${target}! 👋`);

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`respond_hi_${message.author.id}_${target.id}_${messageId}`)
          .setLabel("Devolver saludo")
          .setStyle(ButtonStyle.Primary)
          .setEmoji("👋")
      );

      const sentMessage = await message.channel.send({ embeds: [embed], components: [row] });
      respondedUsers.set(messageId, []);
    } else {
      embed.setDescription(`${message.author} saluda! 👋`);

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`respond_hi_general_${message.author.id}_${messageId}`)
          .setLabel("Responder")
          .setStyle(ButtonStyle.Primary)
          .setEmoji("👋")
      );

      const sentMessage = await message.channel.send({ embeds: [embed], components: [row] });
      respondedUsers.set(messageId, []);
    }
  },

  async slashExecute(interaction) {
    const target = interaction.options.getUser("usuario");
    const embed = new EmbedBuilder().setColor("#AACCFF").setImage(getRandomGif("hi")).setTimestamp();
    const messageId = Date.now().toString();

    if (target) {
      if (isBlocked(interaction.user.id, target.id)) return interaction.reply({ content: `[❌] Has bloqueado al usuario ${target.tag}, por lo tanto no puedes saludarlo/a.`, ephemeral: true });
      if (isBlocked(target.id, interaction.user.id)) return interaction.reply({ content: `[❌] No puedes saludar a ${target.tag} porque te ha bloqueado.`, ephemeral: true });
      embed.setDescription(`${interaction.user} saluda a ${target}! 👋`);

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`respond_hi_${interaction.user.id}_${target.id}_${messageId}`)
          .setLabel("Devolver saludo")
          .setStyle(ButtonStyle.Primary)
          .setEmoji("👋")
      );

      await interaction.reply({ embeds: [embed], components: [row] });
      respondedUsers.set(messageId, []);
    } else {
      embed.setDescription(`${interaction.user} saluda! 👋`);

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`respond_hi_general_${interaction.user.id}_${messageId}`)
          .setLabel("Responder")
          .setStyle(ButtonStyle.Primary)
          .setEmoji("👋")
      );

      await interaction.reply({ embeds: [embed], components: [row] });
      respondedUsers.set(messageId, []);
    }
  },

  async handleButton(interaction) {
    const customId = interaction.customId;
    const isGeneral = customId.includes("_general_");
    const userId = interaction.user.id;
    const { isBlocked } = require('../utils/blockedManager');
    
    if (isGeneral) {
      const parts = customId.split('_');
      const senderId = parts[3];
      const messageId = parts[4];
      
      // Verificar si el usuario es el remitente
      if (userId === senderId) {
        return await interaction.reply({ 
          content: "No puedes autosaludarte.", 
          ephemeral: true
        });
      }

      // Verificar si el usuario ya ha respondido
      const usersResponded = respondedUsers.get(messageId) || [];
      if (usersResponded.includes(userId)) {
        return await interaction.reply({
          content: "Ya has respondido a este saludo.",
          ephemeral: true
        });
      }

      // Añadir usuario a la lista de respondidos
      usersResponded.push(userId);
      respondedUsers.set(messageId, usersResponded);

      const sender = await interaction.guild.members.fetch(senderId).catch(() => null);
      if (!sender) {
        return await interaction.reply({ 
          content: "Usuario desconocido.", 
          ephemeral: true
        });
      }
      if (isBlocked(userId, senderId)) return interaction.reply({ content: `[❌] Has bloqueado al usuario ${sender.user.tag}, por lo tanto no puedes responderle el saludo.`, ephemeral: true });
      if (isBlocked(senderId, userId)) return interaction.reply({ content: `[❌] No puedes responder el saludo de ${sender.user.tag} porque te ha bloqueado.`, ephemeral: true });

      const responseEmbed = new EmbedBuilder()
        .setColor("#AACCFF")
        .setDescription(`${interaction.user} responde al saludo de <@${sender.id}>! 👋`)
        .setImage(getRandomGif("hi"))
        .setTimestamp();

      // Enviar el mensaje de respuesta al canal y usar deferUpdate para no mostrar mensaje de confirmación
      await interaction.channel.send({ embeds: [responseEmbed] });
      await interaction.deferUpdate(); // Esto evita el mensaje de confirmación
      
    } else {
      const parts = customId.split('_');
      const senderId = parts[2];
      const targetId = parts[3];
      const messageId = parts[4];

      if (userId !== targetId) {
        return await interaction.reply({ 
          content: "Este saludo no era para ti.", 
          ephemeral: true
        });
      }

      // Verificar si el usuario ya ha respondido
      const usersResponded = respondedUsers.get(messageId) || [];
      if (usersResponded.includes(userId)) {
        return await interaction.reply({
          content: "Ya has respondido a este saludo.",
          ephemeral: true
        });
      }

      // Añadir usuario a la lista de respondidos
      usersResponded.push(userId);
      respondedUsers.set(messageId, usersResponded);

      const sender = await interaction.guild.members.fetch(senderId).catch(() => null);
      if (!sender) {
        return await interaction.reply({ 
          content: "⚠Usuario desconocido.", 
          ephemeral: true
        });
      }
      if (isBlocked(userId, senderId)) return interaction.reply({ content: `[❌] Has bloqueado al usuario ${sender.user.tag}, por lo tanto no puedes responderle el saludo.`, ephemeral: true });
      if (isBlocked(senderId, userId)) return interaction.reply({ content: `[❌] No puedes responder el saludo de ${sender.user.tag} porque te ha bloqueado.`, ephemeral: true });

      const responseEmbed = new EmbedBuilder()
        .setColor("#AACCFF")
        .setDescription(`${interaction.user} devuelve el saludo a <@${sender.id}>! 👋`)
        .setImage(getRandomGif("hi"))
        .setTimestamp();

      // Para saludos directos, podemos eliminar el botón después de que el objetivo responda
      await interaction.message.edit({ components: [] });
      await interaction.channel.send({ embeds: [responseEmbed] });
      await interaction.deferUpdate(); // Esto evita el mensaje de confirmación
    }
  }
};