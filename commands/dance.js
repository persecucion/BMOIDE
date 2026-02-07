const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")
const commandHelper = require("../utils/commandHelper")
const { isBlocked } = require('../utils/blockedManager');

module.exports = {
  name: "dance",
  description: "¡Baila!",
  cooldown: 5,
  data: new SlashCommandBuilder()
    .setName("dance")
    .setDescription("¡Baila!"),

  async execute(message, args, client) {
    const target = message.mentions.members?.first();
    if (!target) {
      await message.reply("Por favor, menciona a un usuario para que te baile.");
      return;
    }
    if (isBlocked(message.author.id, target.id)) return message.reply(`[❌] Has bloqueado al usuario ${target.user.tag}, por lo tanto no puedes usar comandos de interacción con él/ella.`);
    if (isBlocked(target.id, message.author.id)) return message.reply(`[❌] No puedes interactuar con ${target.user.tag} porque te ha bloqueado.`);

    const gifUrl = commandHelper.safeGetGif("dance");
    
    const embed = new EmbedBuilder()
      .setColor("#FF69B4")
      .setDescription(`${message.author} está bailando! 💃`)
      .setTimestamp()
    
    if (gifUrl) {
      embed.setImage(gifUrl)
    }

    await commandHelper.safeSendWithGif(
      message.channel,
      embed,
      {},
      `${message.author} está bailando! 💃`,
      "dance",
      false
    );
  },

  async slashExecute(interaction, client) {
    const target = interaction.options.getUser("usuario");
    if (!target) {
      await interaction.reply("Por favor, menciona a un usuario para que te baile.");
      return;
    }
    if (isBlocked(interaction.user.id, target.id)) return interaction.reply({ content: `[❌] Has bloqueado al usuario ${target.tag}, por lo tanto no puedes usar comandos de interacción con él/ella.`, ephemeral: true });
    if (isBlocked(target.id, interaction.user.id)) return interaction.reply({ content: `[❌] No puedes interactuar con ${target.tag} porque te ha bloqueado.`, ephemeral: true });

    const gifUrl = commandHelper.safeGetGif("dance");
    
    const embed = new EmbedBuilder()
      .setColor("#FF69B4")
      .setDescription(`${interaction.user} está bailando! 💃`)
      .setTimestamp()
    
    if (gifUrl) {
      embed.setImage(gifUrl)
    }

    await commandHelper.safeSendWithGif(
      interaction,
      embed,
      {},
      `${interaction.user} está bailando! 💃`,
      "dance",
      true
    );
  },

  async handleButton(interaction, userId, client) {
    const user = await client.users.fetch(userId)

    const gifUrl = commandHelper.safeGetGif("dance");
    
    const embed = new EmbedBuilder()
      .setColor("#FF69B4")
      .setDescription(`${interaction.user} se une al baile con ${user}! 🎵💃🕺`)
      .setTimestamp()
    
    if (gifUrl) {
      embed.setImage(gifUrl)
    }

    await commandHelper.safeInteractionFollowUp(
      interaction,
      embed,
      `${interaction.user} se une al baile con ${user}! 🎵💃🕺`,
      "dance"
    );
  },
}; 