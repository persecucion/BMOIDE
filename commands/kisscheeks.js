const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js")
const commandHelper = require("../utils/commandHelper")
const { isBlocked } = require('../utils/blockedManager');

module.exports = {
  name: "kisscheeks",
  aliases: ["kc"],
  description: "¡Besa las mejillas de alguien!",
  cooldown: 5,
  data: new SlashCommandBuilder()
    .setName("kisscheeks")
    .setDescription("¡Besa las mejillas de alguien!")
    .addUserOption((option) =>
      option.setName("usuario").setDescription("Usuario a besar en las mejillas").setRequired(true),
    ),

  async execute(message, args, client) {
    const target = message.mentions.members?.first()
    if (!target) {
      return message.reply("¡Por favor menciona a alguien para besar sus mejillas!")
    }
    if (isBlocked(message.author.id, target.id)) return message.reply(`[❌] Has bloqueado al usuario ${target.user.tag}, por lo tanto no puedes usar comandos de interacción con él/ella.`);
    if (isBlocked(target.id, message.author.id)) return message.reply(`[❌] No puedes interactuar con ${target.user.tag} porque te ha bloqueado.`);

    const gifUrl = commandHelper.safeGetGif("kisscheeks");
    
    const embed = new EmbedBuilder()
      .setColor("#FFAACC")
      .setDescription(`${message.author} besa las mejillas de ${target}! 😘`)
      .setTimestamp()
    
    if (gifUrl) {
      embed.setImage(gifUrl)
    }

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`respond_kisscheeks_${message.author.id}_${target.id}`)
        .setLabel("Devolver beso")
        .setStyle(ButtonStyle.Primary)
        .setEmoji("😘"),
    )

    await commandHelper.safeSendWithGif(
      message.channel,
      embed,
      { components: [row] },
      `${message.author} besa las mejillas de ${target}! 😘`,
      "kisscheeks",
      false
    );
  },

  async slashExecute(interaction, client) {
    const target = interaction.options.getUser("usuario")
    if (!target) {
      return interaction.reply("¡Por favor menciona a alguien para besar sus mejillas!")
    }
    if (isBlocked(interaction.user.id, target.id)) return interaction.reply({ content: `[❌] Has bloqueado al usuario ${target.tag}, por lo tanto no puedes usar comandos de interacción con él/ella.`, ephemeral: true });
    if (isBlocked(target.id, interaction.user.id)) return interaction.reply({ content: `[❌] No puedes interactuar con ${target.tag} porque te ha bloqueado.`, ephemeral: true });

    const gifUrl = commandHelper.safeGetGif("kisscheeks");
    
    const embed = new EmbedBuilder()
      .setColor("#FFAACC")
      .setDescription(`${interaction.user} besa las mejillas de ${target}! 😘`)
      .setTimestamp()
    
    if (gifUrl) {
      embed.setImage(gifUrl)
    }

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`respond_kisscheeks_${interaction.user.id}_${target.id}`)
        .setLabel("Devolver beso")
        .setStyle(ButtonStyle.Primary)
        .setEmoji("😘"),
    )

    await commandHelper.safeSendWithGif(
      interaction,
      embed,
      { components: [row] },
      `${interaction.user} besa las mejillas de ${target}! 😘`,
      "kisscheeks",
      true
    );
  },

  async handleButton(interaction, userId, client) {
    const user = await client.users.fetch(userId)

    const gifUrl = commandHelper.safeGetGif("kisscheeks");
    
    const embed = new EmbedBuilder()
      .setColor("#FFAACC")
      .setDescription(`${interaction.user} devuelve el beso en las mejillas a ${user}! 😘`)
      .setTimestamp()
    
    if (gifUrl) {
      embed.setImage(gifUrl)
    }

    await commandHelper.safeInteractionFollowUp(
      interaction,
      embed,
      `${interaction.user} devuelve el beso en las mejillas a ${user}! 😘`,
      "kisscheeks"
    );
  },
}

