const { SlashCommandBuilder, EmbedBuilder, ChannelType, ButtonBuilder, ButtonStyle, ActionRowBuilder } = require('discord.js');
const trendManager = require('../utils/trendManager');
const config = require('../config');

module.exports = {
  name: "trend",
  description: "Gestiona las tendencias de canales de voz",
  cooldown: 5,
  data: new SlashCommandBuilder()
    .setName('trend')
    .setDescription('Gestiona las tendencias de canales de voz')
    .addSubcommand(subcommand =>
      subcommand
        .setName('setup')
        .setDescription('Configura un mensaje de tendencias en un canal de texto')
        .addChannelOption(option =>
          option
            .setName('channel')
            .setDescription('Canal de texto donde mostrar las tendencias')
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(true)
        )
        .addChannelOption(option =>
          option
            .setName('voicechannel')
            .setDescription('Canal de voz a rastrear inicialmente (opcional)')
            .addChannelTypes(ChannelType.GuildVoice)
            .setRequired(false)
        )
        .addStringOption(option =>
          option
            .setName('emoji')
            .setDescription('Emoji personalizado para el canal de voz (opcional)')
            .setRequired(false)
        )
        .addIntegerOption(option =>
          option
            .setName('intervalo')
            .setDescription('Intervalo de actualización en minutos (por defecto: 2)')
            .setRequired(false)
            .setMinValue(1)
            .setMaxValue(60)
        )
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName('add')
        .setDescription('Añade un canal de voz en una posición específica')
        .addChannelOption(option =>
          option
            .setName('channel')
            .setDescription('Canal de voz a añadir')
            .addChannelTypes(ChannelType.GuildVoice)
            .setRequired(true)
        )
        .addIntegerOption(option =>
          option
            .setName('position')
            .setDescription('Posición donde añadir el canal (1-10)')
            .setRequired(true)
            .setMinValue(1)
            .setMaxValue(10)
        )
        .addStringOption(option =>
          option
            .setName('emoji')
            .setDescription('Emoji personalizado para el canal (opcional)')
            .setRequired(false)
        )
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName('clear')
        .setDescription('Elimina un canal de la lista de tendencias')
        .addIntegerOption(option =>
          option
            .setName('position')
            .setDescription('Posición del canal a eliminar (1-10)')
            .setRequired(true)
            .setMinValue(1)
            .setMaxValue(10)
        )
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName('emoji')
        .setDescription('Establece un emoji personalizado para un canal')
        .addIntegerOption(option =>
          option
            .setName('position')
            .setDescription('Posición del canal (1-10)')
            .setRequired(true)
            .setMinValue(1)
            .setMaxValue(10)
        )
        .addStringOption(option =>
          option
            .setName('emoji')
            .setDescription('Emoji personalizado')
            .setRequired(true)
        )
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName('refresh')
        .setDescription('Actualiza manualmente el mensaje de tendencias')
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName('remove')
        .setDescription('Elimina un mensaje de tendencias por su ID')
        .addStringOption(option =>
          option
            .setName('id')
            .setDescription('ID del mensaje a eliminar')
            .setRequired(true)
        )
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName('intervalo')
        .setDescription('Cambia el intervalo de actualización')
        .addIntegerOption(option =>
          option
            .setName('minutos')
            .setDescription('Intervalo en minutos (1-60)')
            .setRequired(true)
            .setMinValue(1)
            .setMaxValue(60)
        )
    ),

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
    // Verificar si el usuario tiene el rol requerido
    if (!interaction.member.roles.cache.has(config.leaderboardRoleId) && !interaction.member.roles.cache.has(config.staffRoleId)) {
      return interaction.reply({
        embeds: [
          new EmbedBuilder()
            .setColor('#FF3A41')
            .setTitle('🔒 Permiso denegado')
            .setDescription(`No tienes permiso para usar este comando.\nNecesitas el rol <@&${config.leaderboardRoleId}> o ser staff.`)
            .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: interaction.guild.iconURL() })
            .setTimestamp()
        ],
        ephemeral: true
      });
    }
    
    const subcommand = interaction.options.getSubcommand();
    
    if (subcommand === 'setup') {
      const textChannel = interaction.options.getChannel('channel');
      const voiceChannel = interaction.options.getChannel('voicechannel');
      const emoji = interaction.options.getString('emoji');
      const updateInterval = interaction.options.getInteger('intervalo') || 2; // Valor por defecto: 2 minutos
      
      await interaction.deferReply();
      
      try {
        console.log('Canal de texto seleccionado:', textChannel ? textChannel.id : 'null');
        
        if (!textChannel) {
          return interaction.editReply({
            embeds: [
              new EmbedBuilder()
                .setColor('#FF3A41')
                .setTitle('❌ Error de configuración')
                .setDescription('Canal de texto no seleccionado o inválido.')
                .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: interaction.guild.iconURL() })
                .setTimestamp()
            ]
          });
        }
        
        // Verificar que el canal es de texto
        if (textChannel.type !== 0) { // 0 es el tipo para canales de texto
          return interaction.editReply({
            embeds: [
              new EmbedBuilder()
                .setColor('#FF3A41')
                .setTitle('❌ Error de configuración')
                .setDescription('El canal seleccionado debe ser un canal de texto.\n\nPor favor, selecciona un canal de texto válido.')
                .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: interaction.guild.iconURL() })
                .setTimestamp()
            ]
          });
        }
        
        // Si se proporcionó un canal de voz, lo configuramos
        if (voiceChannel) {
          console.log('Canal de voz seleccionado:', voiceChannel.id);
          
          // Verificar que el canal es de voz
          if (voiceChannel.type !== 2) { // 2 es el tipo para canales de voz
            return interaction.editReply({
              embeds: [
                new EmbedBuilder()
                  .setColor('#FF3A41')
                  .setTitle('❌ Error de configuración')
                  .setDescription('El canal seleccionado debe ser un canal de voz.\n\nPor favor, selecciona un canal de voz válido.')
                  .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: interaction.guild.iconURL() })
                  .setTimestamp()
              ]
            });
          }
          
          // Configurar el mensaje de tendencias con el canal de voz
          const setupResult = await trendManager.setupTrend(textChannel, voiceChannel.id, emoji, updateInterval);
          
          if (!setupResult.success) {
            return interaction.editReply({
              embeds: [
                new EmbedBuilder()
                  .setColor('#FF3A41')
                  .setTitle('❌ Error de configuración')
                  .setDescription(setupResult.message)
                  .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: interaction.guild.iconURL() })
                  .setTimestamp()
              ]
            });
          }
          
          // Crear un embed para la respuesta
          const embed = new EmbedBuilder()
            .setColor('#43B581')
            .setTitle('✅ Canal de tendencias configurado')
            .setDescription(`### ¡Configuración completada!\n\n${setupResult.message}\n\n⏱️ **Intervalo de actualización:** ${updateInterval} ${updateInterval === 1 ? 'minuto' : 'minutos'}`)
            .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: interaction.guild.iconURL() })
            .setTimestamp();
          
          await interaction.editReply({
            embeds: [embed]
          });
        } else {
          // Si no se proporcionó un canal de voz, creamos un mensaje inicial
          const tempMessage = await textChannel.send({
            embeds: [
              new EmbedBuilder()
                .setColor('#5865F2')
                .setTitle('🎧 Canales de voz populares')
                .setDescription('*Configurando tendencias...*')
                .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: interaction.guild.iconURL() })
                .setTimestamp()
            ]
          });
          
          // Usar el ID del mensaje temporal para configurar las tendencias
          // Necesitamos encontrar un canal de voz para configurar inicialmente
          const guild = interaction.guild;
          const voiceChannels = guild.channels.cache.filter(c => c.type === 2);
          
          if (voiceChannels.size === 0) {
            await tempMessage.delete().catch(err => console.error('Error al eliminar mensaje temporal:', err));
            
            return interaction.editReply({
              embeds: [
                new EmbedBuilder()
                  .setColor('#FF3A41')
                  .setTitle('❌ Error de configuración')
                  .setDescription('No se encontraron canales de voz en el servidor.\n\nPor favor, crea al menos un canal de voz o especifica uno al usar el comando.')
                  .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: interaction.guild.iconURL() })
                  .setTimestamp()
              ]
            });
          }
          
          // Usar el primer canal de voz encontrado
          const firstVoiceChannel = voiceChannels.first();
          
          // Configurar el mensaje de tendencias con el primer canal de voz
          const setupResult = await trendManager.setupTrend(textChannel, firstVoiceChannel.id, null, updateInterval);
          
          // Eliminar el mensaje temporal
          await tempMessage.delete().catch(err => console.error('Error al eliminar mensaje temporal:', err));
          
          if (!setupResult.success) {
            return interaction.editReply({
              embeds: [
                new EmbedBuilder()
                  .setColor('#FF3A41')
                  .setTitle('❌ Error de configuración')
                  .setDescription(setupResult.message)
                  .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: interaction.guild.iconURL() })
                  .setTimestamp()
              ]
            });
          }
          
          // Crear un embed para la respuesta
          const embed = new EmbedBuilder()
            .setColor('#43B581')
            .setTitle('✅ Canal de tendencias configurado')
            .setDescription(`### ¡Configuración completada!\n\n${setupResult.message}\n\n*Se ha utilizado el canal <#${firstVoiceChannel.id}> como canal inicial.*\n\n⏱️ **Intervalo de actualización:** ${updateInterval} ${updateInterval === 1 ? 'minuto' : 'minutos'}`)
            .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: interaction.guild.iconURL() })
            .setTimestamp();
          
          await interaction.editReply({
            embeds: [embed]
          });
        }
      } catch (error) {
        console.error('Error en setup:', error);
        await interaction.editReply({
          embeds: [
            new EmbedBuilder()
              .setColor('#FF3A41')
              .setTitle('❌ Error inesperado')
              .setDescription(`Ocurrió un error al configurar las tendencias.\n\n**Detalles:** ${error.message}`)
              .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: interaction.guild.iconURL() })
              .setTimestamp()
          ]
        });
      }
    } else if (subcommand === 'add') {
      const voiceChannel = interaction.options.getChannel('channel');
      const position = interaction.options.getInteger('position');
      const emoji = interaction.options.getString('emoji');
      
      await interaction.deferReply();
      
      try {
        console.log('Canal de voz seleccionado:', voiceChannel ? voiceChannel.id : 'null');
        
        if (!voiceChannel) {
          return interaction.editReply({
            embeds: [
              new EmbedBuilder()
                .setColor('#FF3A41')
                .setTitle('❌ Error')
                .setDescription('Canal de voz no seleccionado o inválido.')
                .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: interaction.guild.iconURL() })
                .setTimestamp()
            ]
          });
        }
        
        // Verificar que el canal es de voz
        if (voiceChannel.type !== 2) { // 2 es el tipo para canales de voz
          return interaction.editReply({
            embeds: [
              new EmbedBuilder()
                .setColor('#FF3A41')
                .setTitle('❌ Error')
                .setDescription('El canal seleccionado debe ser un canal de voz.\n\nPor favor, selecciona un canal de voz válido.')
                .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: interaction.guild.iconURL() })
                .setTimestamp()
              ]
            });
          }
          
          // Obtener el canal de texto actual para las tendencias
          const trends = trendManager.loadTrends();
          const textChannel = trends.channelId ? await interaction.client.channels.fetch(trends.channelId).catch(() => null) : null;
          
          const result = await trendManager.addTrend(textChannel, voiceChannel.id, position, emoji);
          
          // Crear un embed para la respuesta
          const embed = new EmbedBuilder()
            .setColor(result.success ? '#43B581' : '#FF3A41')
            .setTitle(result.success ? '✅ Canal añadido' : '❌ Error')
            .setDescription(result.message)
            .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: interaction.guild.iconURL() })
            .setTimestamp();
          
          await interaction.editReply({
            embeds: [embed]
          });
        } catch (error) {
          console.error('Error en add:', error);
          await interaction.editReply({
            embeds: [
              new EmbedBuilder()
                .setColor('#FF3A41')
                .setTitle('❌ Error inesperado')
                .setDescription(`Ocurrió un error al añadir el canal.\n\n**Detalles:** ${error.message}`)
                .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: interaction.guild.iconURL() })
                .setTimestamp()
            ]
          });
        }
    } else if (subcommand === 'clear') {
      const position = interaction.options.getInteger('position');
      
      await interaction.deferReply({ ephemeral: true });
      
      try {
        const result = await trendManager.clearTrend(position);
        
        // Crear un embed para la respuesta
        const embed = new EmbedBuilder()
          .setColor(result.success ? '#43B581' : '#FF3A41')
          .setTitle(result.success ? '✅ Canal eliminado' : '❌ Error')
          .setDescription(result.message)
          .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: interaction.guild.iconURL() })
          .setTimestamp();
        
        await interaction.editReply({
          embeds: [embed]
        });
      } catch (error) {
        console.error('Error en clear:', error);
        await interaction.editReply({
          embeds: [
            new EmbedBuilder()
              .setColor('#FF3A41')
              .setTitle('❌ Error inesperado')
              .setDescription(`Ocurrió un error al eliminar el canal.\n\n**Detalles:** ${error.message}`)
              .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: interaction.guild.iconURL() })
              .setTimestamp()
          ]
        });
      }
    } else if (subcommand === 'emoji') {
      const position = interaction.options.getInteger('position');
      const emoji = interaction.options.getString('emoji');
      
      await interaction.deferReply({ ephemeral: true });
      
      try {
        const result = await trendManager.setEmoji(position, emoji);
        
        // Crear un embed para la respuesta
        const embed = new EmbedBuilder()
          .setColor(result.success ? '#43B581' : '#FF3A41')
          .setTitle(result.success ? '✅ Emoji personalizado establecido' : '❌ Error')
          .setDescription(result.message)
          .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: interaction.guild.iconURL() })
          .setTimestamp();
        
        await interaction.editReply({
          embeds: [embed]
        });
      } catch (error) {
        console.error('Error en emoji:', error);
        await interaction.editReply({
          embeds: [
            new EmbedBuilder()
              .setColor('#FF3A41')
              .setTitle('❌ Error inesperado')
              .setDescription(`Ocurrió un error al establecer el emoji.\n\n**Detalles:** ${error.message}`)
              .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: interaction.guild.iconURL() })
              .setTimestamp()
          ]
        });
      }
    } else if (subcommand === 'refresh') {
      await interaction.deferReply({ ephemeral: true });
      
      try {
        const success = await trendManager.updateTrendMessage();
        const trends = trendManager.loadTrends();
        const updateInterval = trends.updateInterval || 2;
        
        // Crear un embed para la respuesta
        const embed = new EmbedBuilder()
          .setColor(success ? '#43B581' : '#FF3A41')
          .setTitle(success ? '✅ Mensaje actualizado' : '❌ Error')
          .setDescription(success 
            ? `### Mensaje de tendencias actualizado correctamente\n\n*Los datos se actualizan automáticamente cada ${updateInterval} ${updateInterval === 1 ? 'minuto' : 'minutos'}.*` 
            : 'No se pudo actualizar el mensaje de tendencias.\n\nAsegúrate de que el mensaje existe y que el bot tiene permisos para editarlo.')
          .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: interaction.guild.iconURL() })
          .setTimestamp();
        
        await interaction.editReply({
          embeds: [embed]
        });
      } catch (error) {
        console.error('Error en refresh:', error);
        await interaction.editReply({
          embeds: [
            new EmbedBuilder()
              .setColor('#FF3A41')
              .setTitle('❌ Error inesperado')
              .setDescription(`Ocurrió un error al actualizar el mensaje.\n\n**Detalles:** ${error.message}`)
              .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: interaction.guild.iconURL() })
              .setTimestamp()
          ]
        });
      }
    } else if (subcommand === 'remove') {
      const messageId = interaction.options.getString('id');
      
      await interaction.deferReply({ ephemeral: true });
      
      try {
        const result = await trendManager.removeTrendByMessageId(messageId);
        
        // Crear un embed para la respuesta
        const embed = new EmbedBuilder()
          .setColor(result.success ? '#43B581' : '#FF3A41')
          .setTitle(result.success ? '✅ Mensaje eliminado' : '❌ Error')
          .setDescription(result.message)
          .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: interaction.guild.iconURL() })
          .setTimestamp();
        
        await interaction.editReply({
          embeds: [embed]
        });
      } catch (error) {
        console.error('Error en remove:', error);
        await interaction.editReply({
          embeds: [
            new EmbedBuilder()
              .setColor('#FF3A41')
              .setTitle('❌ Error inesperado')
              .setDescription(`Ocurrió un error al eliminar el mensaje.\n\n**Detalles:** ${error.message}`)
              .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: interaction.guild.iconURL() })
              .setTimestamp()
          ]
        });
      }
    } else if (subcommand === 'intervalo') {
      const updateInterval = interaction.options.getInteger('minutos');
      
      await interaction.deferReply({ ephemeral: true });
      
      try {
        const result = await trendManager.setUpdateInterval(updateInterval);
        
        // Crear un embed para la respuesta
        const embed = new EmbedBuilder()
          .setColor(result.success ? '#43B581' : '#FF3A41')
          .setTitle(result.success ? '✅ Intervalo actualizado' : '❌ Error')
          .setDescription(result.success 
            ? `### Intervalo de actualización cambiado a ${updateInterval} ${updateInterval === 1 ? 'minuto' : 'minutos'}\n\nLos cambios se aplicarán en la próxima actualización.` 
            : result.message)
          .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: interaction.guild.iconURL() })
          .setTimestamp();
        
        await interaction.editReply({
          embeds: [embed]
        });
      } catch (error) {
        console.error('Error en intervalo:', error);
        await interaction.editReply({
          embeds: [
            new EmbedBuilder()
              .setColor('#FF3A41')
              .setTitle('❌ Error inesperado')
              .setDescription(`Ocurrió un error al cambiar el intervalo.\n\n**Detalles:** ${error.message}`)
              .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: interaction.guild.iconURL() })
              .setTimestamp()
          ]
        });
      }
    }
  },

  // Manejador para comandos de prefijo
  async handlePrefixCommand(message, args, client) {
    // Verificar si el usuario tiene el rol requerido
    if (!message.member.roles.cache.has(config.leaderboardRoleId) && !message.member.roles.cache.has(config.staffRoleId)) {
      // Crear un embed para la respuesta de error
      const errorEmbed = new EmbedBuilder()
        .setColor('#FF3A41')
        .setTitle('🔒 Permiso denegado')
        .setDescription(`No tienes permiso para usar este comando.\nNecesitas el rol <@&${config.leaderboardRoleId}> o ser staff para usar este comando.`)
        .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
        .setTimestamp();
      
      return message.reply({ embeds: [errorEmbed] });
    }
    
    if (!args || !args.length) {
      // Crear un embed para la respuesta de ayuda
      const helpEmbed = new EmbedBuilder()
        .setColor('#5865F2')
        .setTitle('🎧 Sistema de Tendencias - Comandos')
        .setDescription('Gestiona las tendencias de canales de voz en tu servidor')
        .addFields(
          { name: '📋 Configuración', value: '`g!trend setup <#canal-texto> [#canal-voz] [emoji] [intervalo]`\nConfigura un nuevo mensaje de tendencias' },
          { name: '➕ Añadir canal', value: '`g!trend add <#canal-voz> <posición> [emoji]`\nAñade un canal en una posición específica' },
          { name: '🗑️ Eliminar canal', value: '`g!trend clear <posición>`\nElimina un canal de la lista de tendencias' },
          { name: '😀 Cambiar emoji', value: '`g!trend emoji <posición> <emoji>`\nEstablece un emoji personalizado para un canal' },
          { name: '🔄 Actualizar', value: '`g!trend refresh`\nActualiza manualmente el mensaje de tendencias' },
          { name: '❌ Eliminar mensaje', value: '`g!trend remove <id-mensaje>`\nElimina un mensaje de tendencias por su ID' },
          { name: '⏱️ Cambiar intervalo', value: '`g!trend intervalo <minutos>`\nCambia el intervalo de actualización' }
        )
        .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
        .setTimestamp();
      
      return message.reply({ embeds: [helpEmbed] });
    }
    
    const subcommand = args[0].toLowerCase();
    
    if (subcommand === 'setup') {
      if (args.length < 2) {
        return message.reply({
          embeds: [
            new EmbedBuilder()
              .setColor('#FF3A41')
              .setTitle('❌ Error de sintaxis')
              .setDescription('Por favor, menciona un canal de texto.\n\n**Ejemplo:** `g!trend setup #canal-de-texto [#canal-de-voz] [emoji] [intervalo]`')
              .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
              .setTimestamp()
          ]
        });
      }
      
      try {
        // Extraer ID del canal de texto de la mención
        let textChannelMention = args[1];
        let textChannelId = textChannelMention.replace(/[<#>]/g, '');
        
        console.log('ID del canal de texto extraído:', textChannelId);
        
        // Verificar si el ID es válido
        if (!/^\d+$/.test(textChannelId)) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setColor('#FF3A41')
                .setTitle('❌ Error de sintaxis')
                .setDescription('Mención de canal inválida.\n\nAsegúrate de mencionar correctamente el canal con #.')
                .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
                .setTimestamp()
            ]
          });
        }
        
        // Obtener el canal de texto
        const textChannel = await message.guild.channels.fetch(textChannelId).catch(err => {
          console.error('Error al obtener canal de texto:', err);
          return null;
        });
        
        if (!textChannel) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setColor('#FF3A41')
                .setTitle('❌ Error')
                .setDescription('Canal de texto no encontrado.\n\nAsegúrate de que el canal existe y que el bot tiene acceso a él.')
                .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
                .setTimestamp()
            ]
          });
        }
        
        console.log('Canal de texto encontrado:', textChannel.name, textChannel.type);
        
        // Verificar que el canal es de texto
        if (textChannel.type !== 0) { // 0 es el tipo para canales de texto
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setColor('#FF3A41')
                .setTitle('❌ Error')
                .setDescription('El primer canal seleccionado debe ser un canal de texto.\n\nPor favor, selecciona un canal de texto válido.')
                .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
                .setTimestamp()
            ]
          });
        }
        
        // Determinar si hay un canal de voz, emoji o intervalo
        let voiceChannelId = null;
        let emoji = null;
        let updateInterval = 2; // Valor por defecto: 2 minutos
        
        // Procesar argumentos adicionales
        if (args.length >= 3) {
          // Verificar si el tercer argumento es un canal
          if (args[2].startsWith('<#') && args[2].endsWith('>')) {
            let voiceChannelMention = args[2];
            voiceChannelId = voiceChannelMention.replace(/[<#>]/g, '');
            
            // Verificar si hay un emoji o intervalo después del canal
            if (args.length >= 4) {
              // Verificar si el cuarto argumento es un número (intervalo)
              if (!isNaN(parseInt(args[3]))) {
                updateInterval = parseInt(args[3]);
              } else {
                emoji = args[3];
                
                // Verificar si hay un intervalo después del emoji
                if (args.length >= 5 && !isNaN(parseInt(args[4]))) {
                  updateInterval = parseInt(args[4]);
                }
              }
            }
          } else {
            // El tercer argumento no es un canal, podría ser un emoji o intervalo
            if (!isNaN(parseInt(args[2]))) {
              updateInterval = parseInt(args[2]);
            } else {
              emoji = args[2];
              
              // Verificar si hay un intervalo después del emoji
              if (args.length >= 4 && !isNaN(parseInt(args[3]))) {
                updateInterval = parseInt(args[3]);
              }
            }
          }
        }
        
        // Si se proporcionó un canal de voz, lo configuramos
        if (voiceChannelId) {
          console.log('ID del canal de voz extraído:', voiceChannelId);
          
          // Verificar si el ID es válido
          if (!/^\d+$/.test(voiceChannelId)) {
            return message.reply({
              embeds: [
                new EmbedBuilder()
                  .setColor('#FF3A41')
                  .setTitle('❌ Error de sintaxis')
                  .setDescription('Mención de canal de voz inválida.\n\nAsegúrate de mencionar correctamente el canal con #.')
                  .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
                  .setTimestamp()
              ]
            });
          }
          
          // Obtener el canal de voz
          const voiceChannel = await message.guild.channels.fetch(voiceChannelId).catch(err => {
            console.error('Error al obtener canal de voz:', err);
            return null;
          });
          
          if (!voiceChannel) {
            return message.reply({
              embeds: [
                new EmbedBuilder()
                  .setColor('#FF3A41')
                  .setTitle('❌ Error')
                  .setDescription('Canal de voz no encontrado.\n\nAsegúrate de que el canal existe y que el bot tiene acceso a él.')
                  .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
                  .setTimestamp()
              ]
            });
          }
          
          console.log('Canal de voz encontrado:', voiceChannel.name, voiceChannel.type);
          
          // Verificar que el canal es de voz
          if (voiceChannel.type !== 2) { // 2 es el tipo para canales de voz
            return message.reply({
              embeds: [
                new EmbedBuilder()
                  .setColor('#FF3A41')
                  .setTitle('❌ Error')
                  .setDescription('El segundo canal seleccionado debe ser un canal de voz.\n\nPor favor, selecciona un canal de voz válido.')
                  .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
                  .setTimestamp()
              ]
            });
          }
          
          // Configurar el mensaje de tendencias con el canal de voz
          const setupResult = await trendManager.setupTrend(textChannel, voiceChannel.id, emoji, updateInterval);
          
          if (!setupResult.success) {
            return message.reply({
              embeds: [
                new EmbedBuilder()
                  .setColor('#FF3A41')
                  .setTitle('❌ Error')
                  .setDescription(setupResult.message)
                  .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
                  .setTimestamp()
              ]
            });
          }
          
          // Crear un embed para la respuesta
          const embed = new EmbedBuilder()
            .setColor('#43B581')
            .setTitle('✅ Canal de tendencias configurado')
            .setDescription(`### ¡Configuración completada!\n\n${setupResult.message}\n\n⏱️ **Intervalo de actualización:** ${updateInterval} ${updateInterval === 1 ? 'minuto' : 'minutos'}`)
            .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
            .setTimestamp();
          
          message.reply({ embeds: [embed] });
        } else {
          // Si no se proporcionó un canal de voz, creamos un mensaje temporal
          const tempMessage = await textChannel.send({
            embeds: [
              new EmbedBuilder()
                .setColor('#5865F2')
                .setTitle('🎧 Canales de voz populares')
                .setDescription('*Configurando tendencias...*')
                .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
                .setTimestamp()
            ]
          });
          
          // Usar el ID del mensaje temporal para configurar las tendencias
          // Necesitamos encontrar un canal de voz para configurar inicialmente
          const guild = message.guild;
          const voiceChannels = guild.channels.cache.filter(c => c.type === 2);
          
          if (voiceChannels.size === 0) {
            await tempMessage.delete().catch(err => console.error('Error al eliminar mensaje temporal:', err));
            
            return message.reply({
              embeds: [
                new EmbedBuilder()
                  .setColor('#FF3A41')
                  .setTitle('❌ Error')
                  .setDescription('No se encontraron canales de voz en el servidor.\n\nPor favor, crea al menos un canal de voz o especifica uno al usar el comando.')
                  .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
                  .setTimestamp()
              ]
            });
          }
          
          // Usar el primer canal de voz encontrado
          const firstVoiceChannel = voiceChannels.first();
          
          // Configurar el mensaje de tendencias con el primer canal de voz
          const setupResult = await trendManager.setupTrend(textChannel, firstVoiceChannel.id, emoji, updateInterval);
          
          // Eliminar el mensaje temporal
          await tempMessage.delete().catch(err => console.error('Error al eliminar mensaje temporal:', err));
          
          if (!setupResult.success) {
            return message.reply({
              embeds: [
                new EmbedBuilder()
                  .setColor('#FF3A41')
                  .setTitle('❌ Error')
                  .setDescription(setupResult.message)
                  .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
                  .setTimestamp()
              ]
            });
          }
          
          // Crear un embed para la respuesta
          const embed = new EmbedBuilder()
            .setColor('#43B581')
            .setTitle('✅ Canal de tendencias configurado')
            .setDescription(`### ¡Configuración completada!\n\n${setupResult.message}\n\n*Se ha utilizado el canal <#${firstVoiceChannel.id}> como canal inicial.*\n\n⏱️ **Intervalo de actualización:** ${updateInterval} ${updateInterval === 1 ? 'minuto' : 'minutos'}`)
            .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
            .setTimestamp();
          
          message.reply({ embeds: [embed] });
        }
      } catch (error) {
        console.error('Error general en setup:', error);
        message.reply({
          embeds: [
            new EmbedBuilder()
              .setColor('#FF3A41')
              .setTitle('❌ Error inesperado')
              .setDescription(`Ocurrió un error al configurar las tendencias.\n\n**Detalles:** ${error.message}`)
              .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
              .setTimestamp()
          ]
        });
      }
    } else if (subcommand === 'add') {
      if (args.length < 3) {
        return message.reply({
          embeds: [
            new EmbedBuilder()
              .setColor('#FF3A41')
              .setTitle('❌ Error de sintaxis')
              .setDescription('Por favor, menciona un canal de voz y especifica la posición.\n\n**Ejemplo:** `g!trend add #canal-de-voz 1 [emoji]`')
              .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
              .setTimestamp()
          ]
        });
      }
      
      try {
        // Extraer ID del canal de la mención
        let channelMention = args[1];
        let channelId = channelMention.replace(/[<#>]/g, '');
        
        console.log('ID del canal de voz extraído:', channelId);
        
        // Verificar si el ID es válido
        if (!/^\d+$/.test(channelId)) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setColor('#FF3A41')
                .setTitle('❌ Error de sintaxis')
                .setDescription('Mención de canal inválida.\n\nAsegúrate de mencionar correctamente el canal con #.')
                .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
                .setTimestamp()
            ]
          });
        }
        
        // Obtener posición
        const position = parseInt(args[2]);
        
        if (isNaN(position) || position < 1 || position > 10) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setColor('#FF3A41')
                .setTitle('❌ Error de sintaxis')
                .setDescription('La posición debe ser un número entre 1 y 10.\n\n**Ejemplo:** `g!trend add #canal-de-voz 1 [emoji]`')
                .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
                .setTimestamp()
            ]
          });
        }
        
        // Obtener emoji personalizado si se proporciona
        const emoji = args.length > 3 ? args[3] : null;
        
        // Obtener el canal
        const channel = await message.guild.channels.fetch(channelId).catch(err => {
          console.error('Error al obtener canal:', err);
          return null;
        });
        
        if (!channel) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setColor('#FF3A41')
                .setTitle('❌ Error')
                .setDescription('Canal no encontrado.\n\nAsegúrate de que el canal existe y que el bot tiene acceso a él.')
                .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
                .setTimestamp()
            ]
          });
        }
        
        console.log('Canal de voz encontrado:', channel.name, channel.type);
        
        // Verificar que el canal es de voz
        if (channel.type !== 2) { // 2 es el tipo para canales de voz
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setColor('#FF3A41')
                .setTitle('❌ Error')
                .setDescription('El canal seleccionado debe ser un canal de voz.\n\nPor favor, selecciona un canal de voz válido.')
                .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
                .setTimestamp()
            ]
          });
        }
        
        // Obtener el canal de texto actual para las tendencias
        const trends = trendManager.loadTrends();
        const textChannel = trends.channelId ? await message.client.channels.fetch(trends.channelId).catch(() => null) : null;
        
        const result = await trendManager.addTrend(textChannel, channelId, position, emoji);
        
        // Crear un embed para la respuesta
        const embed = new EmbedBuilder()
          .setColor(result.success ? '#43B581' : '#FF3A41')
          .setTitle(result.success ? '✅ Canal añadido correctamente' : '❌ Error')
          .setDescription(result.message)
          .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
          .setTimestamp();
        
        message.reply({ embeds: [embed] });
      } catch (error) {
        console.error('Error general en add:', error);
        message.reply({
          embeds: [
            new EmbedBuilder()
              .setColor('#FF3A41')
              .setTitle('❌ Error inesperado')
              .setDescription(`Ocurrió un error al añadir el canal.\n\n**Detalles:** ${error.message}`)
              .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
              .setTimestamp()
          ]
        });
      }
    } else if (subcommand === 'clear') {
      if (args.length < 2) {
        return message.reply({
          embeds: [
            new EmbedBuilder()
              .setColor('#FF3A41')
              .setTitle('❌ Error de sintaxis')
              .setDescription('Por favor, especifica la posición del canal a eliminar (1-10).\n\n**Ejemplo:** `g!trend clear 1`')
              .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
              .setTimestamp()
          ]
        });
      }
      
      try {
        const position = parseInt(args[1]);
        
        if (isNaN(position) || position < 1 || position > 10) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setColor('#FF3A41')
                .setTitle('❌ Error de sintaxis')
                .setDescription('La posición debe ser un número entre 1 y 10.\n\n**Ejemplo:** `g!trend clear 1`')
                .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
                .setTimestamp()
            ]
          });
        }
        
        const result = await trendManager.clearTrend(position);
        
        // Crear un embed para la respuesta
        const embed = new EmbedBuilder()
          .setColor(result.success ? '#43B581' : '#FF3A41')
          .setTitle(result.success ? '✅ Canal eliminado' : '❌ Error')
          .setDescription(result.message)
          .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
          .setTimestamp();
        
        message.reply({ embeds: [embed] });
      } catch (error) {
        console.error('Error general en clear:', error);
        message.reply({
          embeds: [
            new EmbedBuilder()
              .setColor('#FF3A41')
              .setTitle('❌ Error inesperado')
              .setDescription(`Ocurrió un error al eliminar el canal.\n\n**Detalles:** ${error.message}`)
              .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
              .setTimestamp()
          ]
        });
      }
    } else if (subcommand === 'emoji') {
      if (args.length < 3) {
        return message.reply({
          embeds: [
            new EmbedBuilder()
              .setColor('#FF3A41')
              .setTitle('❌ Error de sintaxis')
              .setDescription('Por favor, especifica la posición del canal (1-10) y el emoji personalizado.\n\n**Ejemplo:** `g!trend emoji 1 🎮`')
              .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
              .setTimestamp()
          ]
        });
      }
      
      try {
        const position = parseInt(args[1]);
        
        if (isNaN(position) || position < 1 || position > 10) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setColor('#FF3A41')
                .setTitle('❌ Error de sintaxis')
                .setDescription('La posición debe ser un número entre 1 y 10.\n\n**Ejemplo:** `g!trend emoji 1 🎮`')
                .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
                .setTimestamp()
            ]
          });
        }
        
        const emoji = args[2];
        
        const result = await trendManager.setEmoji(position, emoji);
        
        // Crear un embed para la respuesta
        const embed = new EmbedBuilder()
          .setColor(result.success ? '#43B581' : '#FF3A41')
          .setTitle(result.success ? '✅ Emoji personalizado establecido' : '❌ Error')
          .setDescription(result.message)
          .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
          .setTimestamp();
        
        message.reply({ embeds: [embed] });
      } catch (error) {
        console.error('Error general en emoji:', error);
        message.reply({
          embeds: [
            new EmbedBuilder()
              .setColor('#FF3A41')
              .setTitle('❌ Error inesperado')
              .setDescription(`Ocurrió un error al establecer el emoji.\n\n**Detalles:** ${error.message}`)
              .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
              .setTimestamp()
          ]
        });
      }
    } else if (subcommand === 'refresh') {
      try {
        const success = await trendManager.updateTrendMessage();
        const trends = trendManager.loadTrends();
        const updateInterval = trends.updateInterval || 2;
        
        // Crear un embed para la respuesta
        const embed = new EmbedBuilder()
          .setColor(success ? '#43B581' : '#FF3A41')
          .setTitle(success ? '✅ Mensaje actualizado' : '❌ Error')
          .setDescription(success 
            ? `### Mensaje de tendencias actualizado correctamente\n\n*Los datos se actualizan automáticamente cada ${updateInterval} ${updateInterval === 1 ? 'minuto' : 'minutos'}.*` 
            : 'No se pudo actualizar el mensaje de tendencias.\n\nAsegúrate de que el mensaje existe y que el bot tiene permisos para editarlo.')
          .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
          .setTimestamp();
        
        message.reply({ embeds: [embed] });
      } catch (error) {
        console.error('Error general en refresh:', error);
        message.reply({
          embeds: [
            new EmbedBuilder()
              .setColor('#FF3A41')
              .setTitle('❌ Error inesperado')
              .setDescription(`Ocurrió un error al actualizar el mensaje.\n\n**Detalles:** ${error.message}`)
              .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
              .setTimestamp()
          ]
        });
      }
    } else if (subcommand === 'remove') {
      if (args.length < 2) {
        return message.reply({
          embeds: [
            new EmbedBuilder()
              .setColor('#FF3A41')
              .setTitle('❌ Error de sintaxis')
              .setDescription('Por favor, especifica el ID del mensaje a eliminar.\n\n**Ejemplo:** `g!trend remove 123456789012345678`')
              .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
              .setTimestamp()
          ]
        });
      }
      
      try {
        const messageId = args[1];
        
        // Verificar si el ID es válido
        if (!/^\d+$/.test(messageId)) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setColor('#FF3A41')
                .setTitle('❌ Error de sintaxis')
                .setDescription('ID de mensaje inválido.\n\nEl ID debe ser un número.')
                .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
                .setTimestamp()
            ]
          });
        }
        
        const result = await trendManager.removeTrendByMessageId(messageId);
        
        // Crear un embed para la respuesta
        const embed = new EmbedBuilder()
          .setColor(result.success ? '#43B581' : '#FF3A41')
          .setTitle(result.success ? '✅ Mensaje eliminado' : '❌ Error')
          .setDescription(result.message)
          .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
          .setTimestamp();
        
        message.reply({ embeds: [embed] });
      } catch (error) {
        console.error('Error general en remove:', error);
        message.reply({
          embeds: [
            new EmbedBuilder()
              .setColor('#FF3A41')
              .setTitle('❌ Error inesperado')
              .setDescription(`Ocurrió un error al eliminar el mensaje.\n\n**Detalles:** ${error.message}`)
              .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
              .setTimestamp()
          ]
        });
      }
    } else if (subcommand === 'intervalo') {
      if (args.length < 2) {
        return message.reply({
          embeds: [
            new EmbedBuilder()
              .setColor('#FF3A41')
              .setTitle('❌ Error de sintaxis')
              .setDescription('Por favor, especifica el intervalo en minutos (1-60).\n\n**Ejemplo:** `g!trend intervalo 5`')
              .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
              .setTimestamp()
          ]
        });
      }
      
      try {
        const updateInterval = parseInt(args[1]);
        
        if (isNaN(updateInterval) || updateInterval < 1 || updateInterval > 60) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setColor('#FF3A41')
                .setTitle('❌ Error de sintaxis')
                .setDescription('El intervalo debe ser un número entre 1 y 60 minutos.\n\n**Ejemplo:** `g!trend intervalo 5`')
                .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
                .setTimestamp()
            ]
          });
        }
        
        const result = await trendManager.setUpdateInterval(updateInterval);
        
        // Crear un embed para la respuesta
        const embed = new EmbedBuilder()
          .setColor(result.success ? '#43B581' : '#FF3A41')
          .setTitle(result.success ? '✅ Intervalo actualizado' : '❌ Error')
          .setDescription(result.success 
            ? `### Intervalo de actualización cambiado a ${updateInterval} ${updateInterval === 1 ? 'minuto' : 'minutos'}\n\nLos cambios se aplicarán en la próxima actualización.` 
            : result.message)
          .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
          .setTimestamp();
        
        message.reply({ embeds: [embed] });
      } catch (error) {
        console.error('Error general en intervalo:', error);
        message.reply({
          embeds: [
            new EmbedBuilder()
              .setColor('#FF3A41')
              .setTitle('❌ Error inesperado')
              .setDescription(`Ocurrió un error al cambiar el intervalo.\n\n**Detalles:** ${error.message}`)
              .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
              .setTimestamp()
          ]
        });
      }
    } else {
      // Comando inválido - mostrar ayuda
      const helpEmbed = new EmbedBuilder()
        .setColor('#5865F2')
        .setTitle('🎧 Sistema de Tendencias - Comandos')
        .setDescription('Gestiona las tendencias de canales de voz en tu servidor')
        .addFields(
          { name: '📋 Configuración', value: '`g!trend setup <#canal-texto> [#canal-voz] [emoji] [intervalo]`\nConfigura un nuevo mensaje de tendencias' },
          { name: '➕ Añadir canal', value: '`g!trend add <#canal-voz> <posición> [emoji]`\nAñade un canal en una posición específica' },
          { name: '🗑️ Eliminar canal', value: '`g!trend clear <posición>`\nElimina un canal de la lista de tendencias' },
          { name: '😀 Cambiar emoji', value: '`g!trend emoji <posición> <emoji>`\nEstablece un emoji personalizado para un canal' },
          { name: '🔄 Actualizar', value: '`g!trend refresh`\nActualiza manualmente el mensaje de tendencias' },
          { name: '❌ Eliminar mensaje', value: '`g!trend remove <id-mensaje>`\nElimina un mensaje de tendencias por su ID' },
          { name: '⏱️ Cambiar intervalo', value: '`g!trend intervalo <minutos>`\nCambia el intervalo de actualización' }
        )
        .setFooter({ text: '🎮 GW2 • Sistema de Tendencias', iconURL: message.guild.iconURL() })
        .setTimestamp();
      
      message.reply({ embeds: [helpEmbed] });
    }
  },

  // Método para manejar interacciones de botones
  async handleButtonInteraction(interaction) {
    const customId = interaction.customId;
    
    // Botón de actualización
    if (customId === 'trend_refresh') {
      await interaction.deferUpdate();
      
      try {
        const success = await trendManager.updateTrendMessage();
        
        if (!success) {
          await interaction.followUp({
            content: '**No se pudo actualizar el mensaje de tendencias.**',
            ephemeral: true
          });
        }
      } catch (error) {
        console.error('Error al manejar botón de actualización:', error);
        await interaction.followUp({
          content: `**Error al actualizar tendencias:** ${error.message}`,
          ephemeral: true
        });
      }
    }
    
    // Botones para unirse a canales de voz
    if (customId.startsWith('join_vc_')) {
      const channelId = customId.replace('join_vc_', '');
      
      try {
        // Verificar si el canal existe
        const voiceChannel = await interaction.client.channels.fetch(channelId).catch(() => null);
        
        if (!voiceChannel) {
          return interaction.reply({
            content: '**El canal de voz ya no existe.**',
            ephemeral: true
          });
        }
        
        // Verificar si el usuario ya está en un canal de voz
        const member = interaction.member;
        
        if (member.voice.channelId === channelId) {
          return interaction.reply({
            content: `**Ya estás conectado a <#${channelId}>.**`,
            ephemeral: true
          });
        }
        
        // No podemos mover al usuario directamente, así que le damos instrucciones
        await interaction.reply({
          content: `**Haz clic para unirte a <#${channelId}>**`,
          ephemeral: true
        });
        
        // Actualizar el mensaje de tendencias
        await trendManager.updateTrendMessage();
      } catch (error) {
        console.error('Error al manejar botón de unirse a canal:', error);
        await interaction.reply({
          content: `**Error al unirse al canal:** ${error.message}`,
          ephemeral: true
        });
      }
    }
  },

  // Método para compatibilidad con comandos slash
  async slashExecute(interaction, client) {
    // Simplemente llamar al método execute original para interacciones
    await this.execute(interaction, null, client);
  }
};