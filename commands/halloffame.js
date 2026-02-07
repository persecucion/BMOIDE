const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const leaderboardManager = require('../utils/leaderboardManager.js');

module.exports = {
  name: "halloffame",
  data: new SlashCommandBuilder()
    .setName('halloffame')
    .setDescription('Gestiona el sistema de Hall of Fame')
    .addSubcommand(subcommand =>
      subcommand
        .setName('setup')
        .setDescription('Configura el Hall of Fame en un canal')
        .addChannelOption(option =>
          option
            .setName('canal')
            .setDescription('Canal donde configurar el Hall of Fame')
            .setRequired(true)
        )
        .addStringOption(option =>
          option
            .setName('tipo')
            .setDescription('Tipo de actividad a mostrar')
            .setRequired(true)
            .addChoices(
              { name: 'Actividad de Texto', value: 'text' },
              { name: 'Actividad de Voz', value: 'voice' }
            )
        )
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName('refresh')
        .setDescription('Actualiza un mensaje del Hall of Fame')
        .addStringOption(option =>
          option
            .setName('mensaje_id')
            .setDescription('ID del mensaje del Hall of Fame a actualizar')
            .setRequired(true)
        )
        .addStringOption(option =>
          option
            .setName('tipo')
            .setDescription('Tipo de actividad a mostrar')
            .setRequired(true)
            .addChoices(
              { name: 'Actividad de Texto', value: 'text' },
              { name: 'Actividad de Voz', value: 'voice' }
            )
        )
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName('clear')
        .setDescription('Elimina un mensaje del Hall of Fame')
        .addStringOption(option =>
          option
            .setName('mensaje_id')
            .setDescription('ID del mensaje del Hall of Fame a eliminar')
            .setRequired(true)
        )
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName('reset')
        .setDescription('Resetea todos los datos del Hall of Fame (Solo Staff)')
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

  // Método execute universal que detecta el tipo de comando
  async execute(messageOrInteraction, argsOrClient, client) {
    // Determinar si es un mensaje (comando de prefijo) o interacción (comando slash)
    const isInteraction = messageOrInteraction.isChatInputCommand !== undefined;
    
    if (isInteraction) {
      // Manejar comando slash
      return this.handleSlashCommand(messageOrInteraction, client);
    } else {
      // Manejar comando de prefijo
      return this.handlePrefixCommand(messageOrInteraction, argsOrClient, client);
    }
  },

  // Manejador para comandos slash
  async handleSlashCommand(interaction, client) {
    const config = require('../config.js');
    
    // Verificar si el usuario tiene el rol requerido
    if (!interaction.member.roles.cache.has(config.leaderboardRoleId)) {
      return interaction.reply({
        content: "No tienes permiso para usar este comando.",
        ephemeral: true
      });
    }
    
    const subcommand = interaction.options.getSubcommand();
    
    switch (subcommand) {
      case 'setup':
        // Verificar si el usuario es staff
        if (!interaction.member.roles.cache.has(config.staffRoleId)) {
          return interaction.reply({
            content: "Solo el staff puede configurar el Hall of Fame.",
            ephemeral: true
          });
        }
        const channel = interaction.options.getChannel('canal');
        const setupType = interaction.options.getString('tipo');
        await this.setupHallOfFame(interaction, channel, setupType);
        break;
      case 'refresh':
        const messageId = interaction.options.getString('mensaje_id');
        const refreshType = interaction.options.getString('tipo');
        await this.refreshHallOfFame(interaction, messageId, refreshType);
        break;
      case 'clear':
        // Verificar si el usuario es staff
        if (!interaction.member.roles.cache.has(config.staffRoleId)) {
          return interaction.reply({
            content: "Solo el staff puede eliminar mensajes del Hall of Fame.",
            ephemeral: true
          });
        }
        const clearMessageId = interaction.options.getString('mensaje_id');
        await this.clearHallOfFame(interaction, clearMessageId);
        break;
      case 'reset':
        // Verificar si el usuario es staff
        if (!interaction.member.roles.cache.has(config.staffRoleId)) {
          return interaction.reply({
            content: "Solo el staff puede resetear el Hall of Fame.",
            ephemeral: true
          });
        }
        await this.resetHallOfFame(interaction);
        break;
    }
  },

  // Manejador para comandos de prefijo
  async handlePrefixCommand(message, args, client) {
    const config = require('../config.js');
    
    // Verificar si el usuario tiene el rol requerido - fallar silenciosamente si no
    if (!message.member.roles.cache.has(config.leaderboardRoleId)) {
      return; // Sin respuesta, sin logs
    }
    
    if (!args || !args.length) {
      const errorEmbed = new EmbedBuilder()
        .setColor('#FFA500')
        .setTitle('⚠️ Subcomando Faltante')
        .setDescription('Por favor, especifica un subcomando: `setup`, `refresh`, `clear` o `reset`')
        .setFooter({ text: 'GW2 • Hall of Fame' })
        .setTimestamp();

      const reply = await message.reply({ embeds: [errorEmbed] });
      
      // Eliminar tanto el comando como la respuesta después de 5 segundos
      setTimeout(() => {
        message.delete().catch(() => {});
        reply.delete().catch(() => {});
      }, 5000);
      
      return;
    }

    const subcommand = args[0].toLowerCase();
    
    switch (subcommand) {
      case 'setup':
        // Verificar si el usuario es staff
        if (!message.member.roles.cache.has(config.staffRoleId)) {
          const errorEmbed = new EmbedBuilder()
            .setColor('#FF0000')
            .setTitle('❌ Permiso Denegado')
            .setDescription('Solo el staff puede configurar el Hall of Fame.')
            .setFooter({ text: 'GW2 • Hall of Fame' })
            .setTimestamp();

          const reply = await message.reply({ embeds: [errorEmbed] });
          
          setTimeout(() => {
            message.delete().catch(() => {});
            reply.delete().catch(() => {});
          }, 5000);
          
          return;
        }

        if (args.length < 3) {
          const errorEmbed = new EmbedBuilder()
            .setColor('#FFA500')
            .setTitle('⚠️ Parámetros Faltantes')
            .setDescription('Por favor, especifica un canal y tipo: `setup #canal text|voice`')
            .setFooter({ text: 'GW2 • Hall of Fame' })
            .setTimestamp();

          const reply = await message.reply({ embeds: [errorEmbed] });
          
          setTimeout(() => {
            message.delete().catch(() => {});
            reply.delete().catch(() => {});
          }, 5000);
          
          return;
        }

        const channelMention = args[1];
        const channelId = channelMention.replace(/[<#>]/g, '');
        const channel = message.guild.channels.cache.get(channelId);
        
        if (!channel) {
          const errorEmbed = new EmbedBuilder()
            .setColor('#FF0000')
            .setTitle('❌ Canal Inválido')
            .setDescription('Por favor, especifica un canal válido.')
            .setFooter({ text: 'GW2 • Hall of Fame' })
            .setTimestamp();

          const reply = await message.reply({ embeds: [errorEmbed] });
          
          setTimeout(() => {
            message.delete().catch(() => {});
            reply.delete().catch(() => {});
          }, 5000);
          
          return;
        }

        const setupType = args[2].toLowerCase();
        if (setupType !== 'text' && setupType !== 'voice') {
          const errorEmbed = new EmbedBuilder()
            .setColor('#FFA500')
            .setTitle('⚠️ Tipo Inválido')
            .setDescription('Por favor, especifica un tipo válido: `text` o `voice`')
            .setFooter({ text: 'GW2 • Hall of Fame' })
            .setTimestamp();

          const reply = await message.reply({ embeds: [errorEmbed] });
          
          setTimeout(() => {
            message.delete().catch(() => {});
            reply.delete().catch(() => {});
          }, 5000);
          
          return;
        }

        await this.setupHallOfFame(message, channel, setupType);
        break;
      case 'refresh':
        if (args.length < 3) {
          const errorEmbed = new EmbedBuilder()
            .setColor('#FFA500')
            .setTitle('⚠️ Parámetros Faltantes')
            .setDescription('Por favor, especifica un ID de mensaje y tipo: `refresh mensaje_id text|voice`')
            .setFooter({ text: 'GW2 • Hall of Fame' })
            .setTimestamp();

          const reply = await message.reply({ embeds: [errorEmbed] });
          
          setTimeout(() => {
            message.delete().catch(() => {});
            reply.delete().catch(() => {});
          }, 5000);
          
          return;
        }

        const messageId = args[1];
        const refreshType = args[2].toLowerCase();
        
        if (refreshType !== 'text' && refreshType !== 'voice') {
          const errorEmbed = new EmbedBuilder()
            .setColor('#FFA500')
            .setTitle('⚠️ Tipo Inválido')
            .setDescription('Por favor, especifica un tipo válido: `text` o `voice`')
            .setFooter({ text: 'GW2 • Hall of Fame' })
            .setTimestamp();

          const reply = await message.reply({ embeds: [errorEmbed] });
          
          setTimeout(() => {
            message.delete().catch(() => {});
            reply.delete().catch(() => {});
          }, 5000);
          
          return;
        }

        await this.refreshHallOfFame(message, messageId, refreshType);
        break;
      case 'clear':
        // Verificar si el usuario es staff
        if (!message.member.roles.cache.has(config.staffRoleId)) {
          const errorEmbed = new EmbedBuilder()
            .setColor('#FF0000')
            .setTitle('❌ Permiso Denegado')
            .setDescription('Solo el staff puede eliminar mensajes del Hall of Fame.')
            .setFooter({ text: 'GW2 • Hall of Fame' })
            .setTimestamp();

          const reply = await message.reply({ embeds: [errorEmbed] });
          
          setTimeout(() => {
            message.delete().catch(() => {});
            reply.delete().catch(() => {});
          }, 5000);
          
          return;
        }

        if (args.length < 2) {
          const errorEmbed = new EmbedBuilder()
            .setColor('#FFA500')
            .setTitle('⚠️ ID Faltante')
            .setDescription('Por favor, proporciona el ID del mensaje del Hall of Fame que deseas eliminar.')
            .setFooter({ text: 'GW2 • Hall of Fame' })
            .setTimestamp();

          const reply = await message.reply({ embeds: [errorEmbed] });
          
          setTimeout(() => {
            message.delete().catch(() => {});
            reply.delete().catch(() => {});
          }, 5000);
          
          return;
        }

        const clearMessageId = args[1];
        await this.clearHallOfFame(message, clearMessageId);
        break;
      case 'reset':
        // Verificar si el usuario es staff
        if (!message.member.roles.cache.has(config.staffRoleId)) {
          const errorEmbed = new EmbedBuilder()
            .setColor('#FF0000')
            .setTitle('❌ Permiso Denegado')
            .setDescription('Solo el staff puede resetear el Hall of Fame.')
            .setFooter({ text: 'GW2 • Hall of Fame' })
            .setTimestamp();

          const reply = await message.reply({ embeds: [errorEmbed] });
          
          setTimeout(() => {
            message.delete().catch(() => {});
            reply.delete().catch(() => {});
          }, 5000);
          
          return;
        }
        await this.resetHallOfFame(message);
        break;
      default:
        const errorEmbed = new EmbedBuilder()
          .setColor('#FFA500')
          .setTitle('⚠️ Subcomando Inválido')
          .setDescription('Por favor, especifica un subcomando válido: `setup`, `refresh`, `clear` o `reset`')
          .setFooter({ text: 'GW2 • Hall of Fame' })
          .setTimestamp();

        const reply = await message.reply({ embeds: [errorEmbed] });
        
        setTimeout(() => {
          message.delete().catch(() => {});
          reply.delete().catch(() => {});
        }, 5000);
    }
  },

  // Método para configurar el Hall of Fame
  async setupHallOfFame(messageOrInteraction, channel, type) {
    try {
      // Crear y enviar el embed del Hall of Fame
      const { embed } = await leaderboardManager.createHallOfFameEmbed(type);
      
      // Añadir una nota sobre actualizaciones manuales
      embed.setFooter({ 
        text: `GW2 • Hall of Fame • Actualizado manualmente • Última actualización: ${new Date().toLocaleString()}` 
      });
      
      const message = await channel.send({ embeds: [embed] });
      
      const successEmbed = new EmbedBuilder()
        .setColor('#00FF00')
        .setTitle('✅ Hall of Fame Configurado')
        .setDescription(`El Hall of Fame ha sido configurado en ${channel} con tipo \`${type}\`.\n\n📌 **ID del Mensaje:** \`${message.id}\`\n\n**Para actualizar este mensaje:**\n\`/halloffame refresh mensaje_id:${message.id} tipo:${type}\`\n\n**Para eliminar este mensaje:**\n\`/halloffame clear mensaje_id:${message.id}\``)
        .setFooter({ text: 'GW2 • Hall of Fame' })
        .setTimestamp();
      
      const isInteraction = messageOrInteraction.isChatInputCommand !== undefined;
      
      if (isInteraction) {
        await messageOrInteraction.reply({ embeds: [successEmbed], ephemeral: true });
      } else {
        const reply = await messageOrInteraction.reply({ embeds: [successEmbed] });
        
        setTimeout(() => {
          messageOrInteraction.delete().catch(() => {});
          reply.delete().catch(() => {});
        }, 10000);
      }
    } catch (error) {
      console.error('Error configurando Hall of Fame:', error);
      
      const errorEmbed = new EmbedBuilder()
        .setColor('#FF0000')
        .setTitle('❌ Error')
        .setDescription('Ocurrió un error al configurar el Hall of Fame. Por favor, inténtalo de nuevo más tarde.')
        .setFooter({ text: 'GW2 • Hall of Fame' })
        .setTimestamp();
      
      const isInteraction = messageOrInteraction.isChatInputCommand !== undefined;
      
      if (isInteraction) {
        await messageOrInteraction.reply({ embeds: [errorEmbed], ephemeral: true });
      } else {
        await messageOrInteraction.reply({ embeds: [errorEmbed] });
      }
    }
  },

  // Método para actualizar el Hall of Fame por ID de mensaje
  async refreshHallOfFame(messageOrInteraction, messageId, type) {
    try {
      // Buscar el mensaje en todos los canales del servidor
      const isInteraction = messageOrInteraction.isChatInputCommand !== undefined;
      const guild = isInteraction ? messageOrInteraction.guild : messageOrInteraction.guild;
      
      let targetMessage = null;
      let targetChannel = null;
      
      // Intentar encontrar el mensaje en los canales accesibles
      const channels = guild.channels.cache.filter(c => c.type === 0); // Solo canales de texto
      
      for (const [_, channel] of channels) {
        try {
          const message = await channel.messages.fetch(messageId).catch(() => null);
          if (message) {
            targetMessage = message;
            targetChannel = channel;
            break;
          }
        } catch (error) {
          // Ignorar errores al buscar en canales sin acceso
          continue;
        }
      }
      
      if (!targetMessage) {
        const errorEmbed = new EmbedBuilder()
          .setColor('#FF0000')
          .setTitle('❌ Mensaje No Encontrado')
          .setDescription('No se pudo encontrar un mensaje con ese ID en ningún canal accesible.')
          .setFooter({ text: 'GW2 • Hall of Fame' })
          .setTimestamp();
        
        if (isInteraction) {
          return messageOrInteraction.reply({ embeds: [errorEmbed], ephemeral: true });
        } else {
          return messageOrInteraction.reply({ embeds: [errorEmbed] });
        }
      }
      
      // Actualizar el mensaje con el nuevo embed
      const { embed } = await leaderboardManager.createHallOfFameEmbed(type);
      
      // Actualizar el footer con la marca de tiempo actual
      embed.setFooter({ 
        text: `GW2 • Hall of Fame • Actualizado manualmente • Última actualización: ${new Date().toLocaleString()}` 
      });
      
      await targetMessage.edit({ embeds: [embed] });
      
      const successEmbed = new EmbedBuilder()
        .setColor('#00FF00')
        .setTitle('🔄 Hall of Fame Actualizado')
        .setDescription(`El mensaje del Hall of Fame ha sido actualizado correctamente en ${targetChannel}.`)
        .setFooter({ text: 'GW2 • Hall of Fame' })
        .setTimestamp();
      
      if (isInteraction) {
        await messageOrInteraction.reply({ embeds: [successEmbed], ephemeral: true });
      } else {
        const reply = await messageOrInteraction.reply({ embeds: [successEmbed] });
        
        setTimeout(() => {
          messageOrInteraction.delete().catch(() => {});
          reply.delete().catch(() => {});
        }, 5000);
      }
    } catch (error) {
      console.error('Error actualizando Hall of Fame:', error);
      
      const errorEmbed = new EmbedBuilder()
        .setColor('#FF0000')
        .setTitle('❌ Error')
        .setDescription('Ocurrió un error al actualizar el Hall of Fame. Por favor, inténtalo de nuevo más tarde.')
        .setFooter({ text: 'GW2 • Hall of Fame' })
        .setTimestamp();
      
      const isInteraction = messageOrInteraction.isChatInputCommand !== undefined;
      
      if (isInteraction) {
        await messageOrInteraction.reply({ embeds: [errorEmbed], ephemeral: true });
      } else {
        await messageOrInteraction.reply({ embeds: [errorEmbed] });
      }
    }
  },

  // Método para eliminar un mensaje del Hall of Fame
  async clearHallOfFame(messageOrInteraction, messageId) {
    try {
      // Buscar el mensaje en todos los canales del servidor
      const isInteraction = messageOrInteraction.isChatInputCommand !== undefined;
      const guild = isInteraction ? messageOrInteraction.guild : messageOrInteraction.guild;
      
      let targetMessage = null;
      let targetChannel = null;
      
      // Intentar encontrar el mensaje en los canales accesibles
      const channels = guild.channels.cache.filter(c => c.type === 0); // Solo canales de texto
      
      for (const [_, channel] of channels) {
        try {
          const message = await channel.messages.fetch(messageId).catch(() => null);
          if (message) {
            targetMessage = message;
            targetChannel = channel;
            break;
          }
        } catch (error) {
          // Ignorar errores al buscar en canales sin acceso
          continue;
        }
      }
      
      if (!targetMessage) {
        const errorEmbed = new EmbedBuilder()
          .setColor('#FF0000')
          .setTitle('❌ Mensaje No Encontrado')
          .setDescription('No se pudo encontrar un mensaje con ese ID en ningún canal accesible.')
          .setFooter({ text: 'GW2 • Hall of Fame' })
          .setTimestamp();
        
        if (isInteraction) {
          return messageOrInteraction.reply({ embeds: [errorEmbed], ephemeral: true });
        } else {
          return messageOrInteraction.reply({ embeds: [errorEmbed] });
        }
      }
      
      // Eliminar el mensaje
      await targetMessage.delete();
      
      const successEmbed = new EmbedBuilder()
        .setColor('#00FF00')
        .setTitle('🗑️ Hall of Fame Eliminado')
        .setDescription(`El mensaje del Hall of Fame ha sido eliminado correctamente de ${targetChannel}.`)
        .setFooter({ text: 'GW2 • Hall of Fame' })
        .setTimestamp();
      
      if (isInteraction) {
        await messageOrInteraction.reply({ embeds: [successEmbed], ephemeral: true });
      } else {
        const reply = await messageOrInteraction.reply({ embeds: [successEmbed] });
        
        setTimeout(() => {
          messageOrInteraction.delete().catch(() => {});
          reply.delete().catch(() => {});
        }, 5000);
      }
    } catch (error) {
      console.error('Error eliminando Hall of Fame:', error);
      
      const errorEmbed = new EmbedBuilder()
        .setColor('#FF0000')
        .setTitle('❌ Error')
        .setDescription('Ocurrió un error al eliminar el Hall of Fame. Por favor, inténtalo de nuevo más tarde.')
        .setFooter({ text: 'GW2 • Hall of Fame' })
        .setTimestamp();
      
      const isInteraction = messageOrInteraction.isChatInputCommand !== undefined;
      
      if (isInteraction) {
        await messageOrInteraction.reply({ embeds: [errorEmbed], ephemeral: true });
      } else {
        await messageOrInteraction.reply({ embeds: [errorEmbed] });
      }
    }
  },

  // Método para resetear el Hall of Fame
  async resetHallOfFame(messageOrInteraction) {
    try {
      // Resetear las estadísticas de todos los tiempos
      await leaderboardManager.resetAllTimeStats();
      
      const successEmbed = new EmbedBuilder()
        .setColor('#00FF00')
        .setTitle('🗑️ Hall of Fame Reseteado')
        .setDescription('Todos los datos del Hall of Fame han sido reseteados correctamente.')
        .setFooter({ text: 'GW2 • Hall of Fame' })
        .setTimestamp();
      
      const isInteraction = messageOrInteraction.isChatInputCommand !== undefined;
      
      if (isInteraction) {
        await messageOrInteraction.reply({ embeds: [successEmbed], ephemeral: true });
      } else {
        const reply = await messageOrInteraction.reply({ embeds: [successEmbed] });
        
        setTimeout(() => {
          messageOrInteraction.delete().catch(() => {});
          reply.delete().catch(() => {});
        }, 5000);
      }
    } catch (error) {
      console.error('Error resetting Hall of Fame:', error);
      
      const errorEmbed = new EmbedBuilder()
        .setColor('#FF0000')
        .setTitle('❌ Error')
        .setDescription('Ocurrió un error al resetear el Hall of Fame. Por favor, inténtalo de nuevo más tarde.')
        .setFooter({ text: 'GW2 • Hall of Fame' })
        .setTimestamp();
      
      const isInteraction = messageOrInteraction.isChatInputCommand !== undefined;
      
      if (isInteraction) {
        await messageOrInteraction.reply({ embeds: [errorEmbed], ephemeral: true });
      } else {
        await messageOrInteraction.reply({ embeds: [errorEmbed] });
      }
    }
  },

  // Método para compatibilidad con comandos slash
  async slashExecute(interaction, client) {
    // Simplemente llamar al método execute original para interacciones
    await this.execute(interaction, null, client);
  }
};