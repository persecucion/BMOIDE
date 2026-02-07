const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const { isBlocked } = require('../utils/blockedManager');

module.exports = {
  name: "avatar",
  description: "Muestra el avatar de un usuario o el icono del servidor",
  aliases: ["av", "pfp"],
  cooldown: 3,
  data: new SlashCommandBuilder()
    .setName("avatar")
    .setDescription("Muestra el avatar de un usuario o el icono del servidor")
    .addSubcommand(subcommand =>
      subcommand
        .setName("user")
        .setDescription("Muestra el avatar de un usuario")
        .addUserOption(option => option.setName("usuario").setDescription("Usuario del que quieres ver el avatar").setRequired(false))
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName("server")
        .setDescription("Muestra el icono del servidor")
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName("id")
        .setDescription("Muestra el avatar de un usuario mediante su ID")
        .addStringOption(option => option.setName("userid").setDescription("ID del usuario").setRequired(true))
    ),

  async execute(message, args, client) {
    try {
      // Comprobar si el mensaje es una respuesta a otro mensaje
      if (message.reference && message.reference.messageId) {
        try {
          const repliedMsg = await message.channel.messages.fetch(message.reference.messageId);
          const target = repliedMsg.author;
          await this.showAvatarEmbed(message, target, client, false);
          return;
        } catch (error) {
          console.error("Error al obtener mensaje respondido:", error);
          await message.reply("❌ No se pudo obtener el mensaje respondido.");
          return;
        }
      }

      // Si el primer argumento es "server", mostrar icono del servidor
      if (args[0] && args[0].toLowerCase() === "server") {
        await this.showServerEmbed(message, client, false);
        return;
      }

      // Si el primer argumento parece ser un ID de usuario
      if (args[0] && /^\d{17,19}$/.test(args[0])) {
        try {
          const user = await client.users.fetch(args[0]);
          await this.showAvatarEmbed(message, user, client, false);
          return;
        } catch (error) {
          console.error("Error al buscar usuario por ID:", error);
          await message.reply("❌ No se encontró ningún usuario con esa ID.");
          return;
        }
      }

      // Obtener el usuario objetivo (mencionado o el autor)
      const target = message.mentions.users.first() || message.author;

      // Verificar bloqueos
      if (target.id !== message.author.id) {
        if (isBlocked(message.author.id, target.id)) {
          return message.reply(`[❌] Has bloqueado al usuario ${target.tag}, por lo tanto no puedes ver su avatar.`);
        }
        if (isBlocked(target.id, message.author.id)) {
          return message.reply(`[❌] No puedes ver el avatar de ${target.tag} porque te ha bloqueado.`);
        }
      }

      await this.showAvatarEmbed(message, target, client, false);
    } catch (error) {
      console.error("Error en execute del comando avatar:", error);
      await message.reply("❌ Ocurrió un error al procesar el comando.");
    }
  },

  async slashExecute(interaction, client) {
    try {
      const subcommand = interaction.options.getSubcommand();

      if (subcommand === "server") {
        await this.showServerEmbed(interaction, client, true);
        return;
      }

      if (subcommand === "id") {
        const userId = interaction.options.getString("userid");

        // Validar formato de ID
        if (!/^\d{17,19}$/.test(userId)) {
          return interaction.reply({
            content: "❌ El ID proporcionado no tiene un formato válido.",
            ephemeral: true
          });
        }

        try {
          const user = await client.users.fetch(userId);

          // Verificar bloqueos
          if (user.id !== interaction.user.id) {
            if (isBlocked(interaction.user.id, user.id)) {
              return interaction.reply({
                content: `[❌] Has bloqueado al usuario ${user.tag}, por lo tanto no puedes ver su avatar.`,
                ephemeral: true
              });
            }
            if (isBlocked(user.id, interaction.user.id)) {
              return interaction.reply({
                content: `[❌] No puedes ver el avatar de ${user.tag} porque te ha bloqueado.`,
                ephemeral: true
              });
            }
          }

          await this.showAvatarEmbed(interaction, user, client, true);
        } catch (error) {
          console.error("Error al buscar usuario por ID en slash:", error);
          await interaction.reply({
            content: "❌ No se encontró ningún usuario con esa ID.",
            ephemeral: true
          });
        }
        return;
      }

      // Obtener el usuario objetivo (mencionado o el autor)
      const target = interaction.options.getUser("usuario") || interaction.user;

      // Verificar bloqueos
      if (target.id !== interaction.user.id) {
        if (isBlocked(interaction.user.id, target.id)) {
          return interaction.reply({
            content: `[❌] Has bloqueado al usuario ${target.tag}, por lo tanto no puedes ver su avatar.`,
            ephemeral: true
          });
        }
        if (isBlocked(target.id, interaction.user.id)) {
          return interaction.reply({
            content: `[❌] No puedes ver el avatar de ${target.tag} porque te ha bloqueado.`,
            ephemeral: true
          });
        }
      }

      await this.showAvatarEmbed(interaction, target, client, true);
    } catch (error) {
      console.error("Error en slashExecute del comando avatar:", error);
      await interaction.reply({
        content: "❌ Ocurrió un error al procesar el comando.",
        ephemeral: true
      });
    }
  },

  // Método para mostrar avatar del usuario
  async showAvatarEmbed(context, user, client, isInteraction = false, showingServerAvatar = false) {
    try {
      // Verificar que el usuario sea válido
      if (!user || !user.id) {
        throw new Error("Usuario inválido");
      }

      // Resolución fija para calidad óptima y velocidad
      const AVATAR_SIZE = 1024;

      // Obtener información del avatar
      let avatarURL, title, description;
      let hasServerAvatar = false;
      let member = null;

      // Verificar si el usuario tiene avatar del servidor (solo si necesitamos verificar)
      if (context.guild && (!showingServerAvatar || showingServerAvatar)) {
        try {
          // Intentar obtener desde cache primero para velocidad
          member = context.guild.members.cache.get(user.id);
          if (!member) {
            member = await context.guild.members.fetch(user.id).catch(() => null);
          }
          hasServerAvatar = member && member.avatar !== null;
        } catch (error) {
          // El usuario no está en el servidor, continuamos sin avatar de servidor
          hasServerAvatar = false;
        }
      }

      // Determinar qué avatar mostrar
      if (showingServerAvatar && hasServerAvatar && member) {
        // Mostrar avatar del servidor
        avatarURL = member.displayAvatarURL({
          size: AVATAR_SIZE,
          extension: 'png',
          forceStatic: false
        });
        title = `🖼️ Avatar del servidor de ${user.username}`;
        description = `Este es el avatar personalizado de ${user.username} en este servidor.`;
      } else {
        // Mostrar avatar global del usuario
        avatarURL = user.displayAvatarURL({
          size: AVATAR_SIZE,
          extension: 'png',
          forceStatic: false
        });
        title = `🖼️ Avatar de ${user.username}`;
        description = `Este es el avatar global de ${user.username}.`;
      }

      // Verificar que la URL del avatar sea válida
      if (!avatarURL || avatarURL.includes('undefined') || avatarURL.includes('null')) {
        throw new Error("URL de avatar inválida");
      }

      // Crear embed con imagen de alta calidad
      const embed = new EmbedBuilder()
        .setColor("#2F3136")
        .setTitle(title)
        .setDescription(description)
        .setImage(avatarURL)
        .setFooter({
          text: `ID: ${user.id} • Solicitado por ${isInteraction ? context.user.username : context.author.username}`,
          iconURL: isInteraction ? context.user.displayAvatarURL({ size: 32 }) : context.author.displayAvatarURL({ size: 32 })
        })
        .setTimestamp();

      // Botones de cambio de avatar (solo si es necesario)
      const row = new ActionRowBuilder();

      if (showingServerAvatar && hasServerAvatar) {
        // Si estamos mostrando el avatar del servidor, mostrar botón para ver el original
        row.addComponents(
          new ButtonBuilder()
            .setCustomId(`avatar_user_${user.id}_${isInteraction ? context.user.id : context.author.id}`)
            .setLabel("Ver avatar original")
            .setStyle(ButtonStyle.Primary)
            .setEmoji("👤")
        );
      } else if (hasServerAvatar && !showingServerAvatar) {
        // Si estamos mostrando el avatar original y hay avatar de servidor, mostrar botón para verlo
        row.addComponents(
          new ButtonBuilder()
            .setCustomId(`avatar_server_${user.id}_${isInteraction ? context.user.id : context.author.id}`)
            .setLabel("Ver avatar del servidor")
            .setStyle(ButtonStyle.Primary)
            .setEmoji("🖼️")
        );
      }

      // Solo mostrar botones si hay alguno
      const components = row.components.length > 0 ? [row] : [];

      // Enviar embed con botones
      if (isInteraction) {
        if (context.deferred || context.replied) {
          await context.editReply({ embeds: [embed], components });
        } else {
          await context.reply({ embeds: [embed], components });
        }
      } else {
        await context.channel.send({ embeds: [embed], components });
      }
    } catch (error) {
      console.error("❌ [ERROR] Error al mostrar avatar:", error);
      const errorMessage = "❌ Ocurrió un error al mostrar el avatar. Por favor, inténtalo de nuevo.";

      if (isInteraction) {
        if (context.deferred) {
          await context.editReply({ content: errorMessage }).catch(() => { });
        } else {
          await context.reply({ content: errorMessage, ephemeral: true }).catch(() => { });
        }
      } else {
        await context.channel.send(errorMessage).catch(() => { });
      }
    }
  },

  // Método para mostrar avatar del servidor
  async showServerEmbed(context, client, isInteraction = false) {
    try {
      const guild = context.guild;

      if (!guild.icon) {
        const noIconMessage = "⚠️ Este servidor no tiene un icono configurado.";

        if (isInteraction) {
          await context.reply({ content: noIconMessage, ephemeral: true });
        } else {
          await context.channel.send(noIconMessage);
        }
        return;
      }

      // Obtener icono con tamaño fijo de alta calidad
      const iconURL = guild.iconURL({
        size: 1024,
        extension: 'png',
        forceStatic: false
      });

      // Verificar que la URL del icono sea válida
      if (!iconURL || iconURL.includes('undefined') || iconURL.includes('null')) {
        throw new Error("URL de icono inválida");
      }

      // Crear embed con imagen grande
      const embed = new EmbedBuilder()
        .setColor("#2F3136")
        .setTitle(`🖼️ Icono del servidor ${guild.name}`)
        .setDescription(`Este es el icono oficial del servidor **${guild.name}**.`)
        .setImage(iconURL) // Usar setImage para mostrar imagen grande y de alta calidad
        .setFooter({
          text: `ID: ${guild.id} • Solicitado por ${isInteraction ? context.user.username : context.author.username}`,
          iconURL: isInteraction ? context.user.displayAvatarURL({ size: 32 }) : context.author.displayAvatarURL({ size: 32 })
        })
        .setTimestamp();

      // Enviar embed sin botones
      if (isInteraction) {
        await context.reply({ embeds: [embed] });
      } else {
        await context.channel.send({ embeds: [embed] });
      }
    } catch (error) {
      console.error("❌ [ERROR] Error al mostrar icono del servidor:", error);
      const errorMessage = "❌ Ocurrió un error al mostrar el icono del servidor. Por favor, inténtalo de nuevo.";

      if (isInteraction) {
        await context.reply({ content: errorMessage, ephemeral: true }).catch(() => { });
      } else {
        await context.channel.send(errorMessage).catch(() => { });
      }
    }
  },

  // Método para manejar interacciones de botones
  async handleButton(interaction, client) {
    try {
      // Verificar que la interacción sea válida
      if (!interaction.customId || !interaction.customId.startsWith("avatar_")) {
        return;
      }

      // Obtener información del botón
      const [action, type, userId, ...params] = interaction.customId.split("_");

      if (action !== "avatar" || !userId) {
        return;
      }

      // Solo el usuario que ejecutó el comando puede usar el botón
      const ownerId = params[params.length - 1];
      if (interaction.user.id !== ownerId) {
        await interaction.reply({
          content: "❌ Solo la persona que ejecutó el comando puede usar este botón.",
          ephemeral: true
        });
        return;
      }

      // Defer la interacción para evitar timeouts
      await interaction.deferUpdate();

      // Obtener usuario
      let user;
      try {
        user = await client.users.fetch(userId);
      } catch (error) {
        console.error("Error al buscar usuario en handleButton:", error);
        await interaction.followUp({
          content: "❌ No se pudo encontrar el usuario.",
          ephemeral: true
        });
        return;
      }

      // Protección de bloqueo para el botón
      if (interaction.user.id !== user.id) {
        if (isBlocked(interaction.user.id, user.id)) {
          return interaction.followUp({
            content: `[❌] Has bloqueado al usuario ${user.tag}, por lo tanto no puedes ver su avatar.`,
            ephemeral: true
          });
        }
        if (isBlocked(user.id, interaction.user.id)) {
          return interaction.followUp({
            content: `[❌] No puedes ver el avatar de ${user.tag} porque te ha bloqueado.`,
            ephemeral: true
          });
        }
      }

      if (type === "server") {
        // Verificar que el usuario tenga avatar de servidor
        let member;
        try {
          member = await interaction.guild.members.fetch(userId);
        } catch (error) {
          await interaction.followUp({
            content: "⚠️ Este usuario no está en el servidor.",
            ephemeral: true
          });
          return;
        }

        if (!member.avatar) {
          await interaction.followUp({
            content: "⚠️ Este usuario no tiene un avatar personalizado en el servidor.",
            ephemeral: true
          });
          return;
        }

        // Mostrar avatar del servidor
        await this.showAvatarEmbed(interaction, user, client, true, true);

      } else if (type === "user") {
        // Mostrar avatar original
        await this.showAvatarEmbed(interaction, user, client, true, false);
      }

    } catch (error) {
      console.error("❌ [ERROR] Error al manejar botón de avatar:", error);

      // Intentar responder con el error
      try {
        if (interaction.deferred) {
          await interaction.editReply({
            content: "❌ Ocurrió un error al procesar esta acción.",
            components: []
          });
        } else {
          await interaction.reply({
            content: "❌ Ocurrió un error al procesar esta acción.",
            ephemeral: true
          });
        }
      } catch (followUpError) {
        console.error("❌ [ERROR] Error al enviar mensaje de error:", followUpError);
      }
    }
  }
};
