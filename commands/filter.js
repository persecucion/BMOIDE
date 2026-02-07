const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js")

console.log("🎵 [MUSIC] Cargando comando filter...")

module.exports = {
  name: "filter",
  description: "Aplica filtros de audio a la música en reproducción",
  cooldown: 3,

  data: new SlashCommandBuilder()
    .setName("filter")
    .setDescription("Aplica filtros de audio a la música en reproducción"),

  async execute(interactionOrMessage, args, client) {
    // Obtener la instancia del musicManager que se pasa desde index.js
    const musicManager = this.musicManager
    
    if (!musicManager) {
      console.error("❌ [MUSIC] musicManager no está disponible en el comando filter")
      return
    }

    const isInteraction = !!interactionOrMessage.isChatInputCommand
    const context = interactionOrMessage

    console.log(`🎵 [MUSIC] ===== COMANDO FILTER EJECUTADO =====`)
    
    // Obtener información del usuario de forma segura
    let userInfo = "Unknown"
    let guildName = "Unknown"
    
    try {
      if (isInteraction) {
        userInfo = context.user?.tag || context.user?.username || "Unknown"
        guildName = context.guild?.name || "Unknown"
      } else {
        userInfo = context.author?.tag || context.author?.username || "Unknown"
        guildName = context.guild?.name || "Unknown"
      }
    } catch (error) {
      console.log(`⚠️ [MUSIC] Error al obtener información del contexto:`, error.message)
    }
    
    console.log(`🎵 [MUSIC] Usuario: ${userInfo}`)
    console.log(`🎵 [MUSIC] Servidor: ${guildName}`)

    // Solo comandos slash pueden usar botones
    if (!isInteraction) {
      const embed = new EmbedBuilder()
        .setColor("#ff9900")
        .setTitle("⚠️ Comando Solo Slash")
        .setDescription("Este comando solo funciona con comandos slash (`/filter`).")
        .addFields({
          name: "💡 Uso",
          value: "Usa `/filter` para aplicar filtros de audio",
          inline: false
        })
        .setTimestamp()

      return await context.reply({ embeds: [embed], ephemeral: true })
    }

    try {
      const guildId = context.guild.id
      const queueInfo = musicManager.getQueueInfo(guildId)

      if (!queueInfo) {
        console.log(`❌ [MUSIC] No hay cola activa en servidor ${guildId}`)
        const embed = new EmbedBuilder()
          .setColor("#ff9900")
          .setTitle("📭 Sin Música")
          .setDescription("No hay música reproduciéndose actualmente.")
          .addFields({
            name: "💡 Consejo",
            value: "Usa `/play` para añadir música a la cola",
            inline: false
          })
          .setTimestamp()

        return await context.reply({ embeds: [embed], ephemeral: true })
      }

      // Obtener filtros activos
      const activeFilters = musicManager.getActiveFilters(guildId)
      const currentSong = queueInfo.currentSong

      // Crear botones para filtros
      const buttons1 = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setLabel("3D")
          .setCustomId('3d')
          .setStyle(activeFilters.includes('3d') ? ButtonStyle.Success : ButtonStyle.Secondary),
        new ButtonBuilder()
          .setLabel("Bassboost")
          .setCustomId('bassboost')
          .setStyle(activeFilters.includes('bassboost') ? ButtonStyle.Success : ButtonStyle.Secondary),
        new ButtonBuilder()
          .setLabel("Echo")
          .setCustomId('echo')
          .setStyle(activeFilters.includes('echo') ? ButtonStyle.Success : ButtonStyle.Secondary),
        new ButtonBuilder()
          .setLabel("Karaoke")
          .setCustomId('karaoke')
          .setStyle(activeFilters.includes('karaoke') ? ButtonStyle.Success : ButtonStyle.Secondary),
        new ButtonBuilder()
          .setLabel("Nightcore")
          .setCustomId('nightcore')
          .setStyle(activeFilters.includes('nightcore') ? ButtonStyle.Success : ButtonStyle.Secondary)
      )

      const buttons2 = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setLabel("Vaporwave")
          .setCustomId('vaporwave')
          .setStyle(activeFilters.includes('vaporwave') ? ButtonStyle.Success : ButtonStyle.Secondary),
        new ButtonBuilder()
          .setLabel("Flanger")
          .setCustomId('flanger')
          .setStyle(activeFilters.includes('flanger') ? ButtonStyle.Success : ButtonStyle.Secondary),
        new ButtonBuilder()
          .setLabel("Gate")
          .setCustomId('gate')
          .setStyle(activeFilters.includes('gate') ? ButtonStyle.Success : ButtonStyle.Secondary),
        new ButtonBuilder()
          .setLabel("Haas")
          .setCustomId('haas')
          .setStyle(activeFilters.includes('haas') ? ButtonStyle.Success : ButtonStyle.Secondary),
        new ButtonBuilder()
          .setLabel("Reverse")
          .setCustomId('reverse')
          .setStyle(activeFilters.includes('reverse') ? ButtonStyle.Success : ButtonStyle.Secondary)
      )

      const buttons3 = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setLabel("Surround")
          .setCustomId('surround')
          .setStyle(activeFilters.includes('surround') ? ButtonStyle.Success : ButtonStyle.Secondary),
        new ButtonBuilder()
          .setLabel("Mcompand")
          .setCustomId('mcompand')
          .setStyle(activeFilters.includes('mcompand') ? ButtonStyle.Success : ButtonStyle.Secondary),
        new ButtonBuilder()
          .setLabel("Phaser")
          .setCustomId('phaser')
          .setStyle(activeFilters.includes('phaser') ? ButtonStyle.Success : ButtonStyle.Secondary),
        new ButtonBuilder()
          .setLabel("Tremolo")
          .setCustomId('tremolo')
          .setStyle(activeFilters.includes('tremolo') ? ButtonStyle.Success : ButtonStyle.Secondary),
        new ButtonBuilder()
          .setLabel("Earwax")
          .setCustomId('earwax')
          .setStyle(activeFilters.includes('earwax') ? ButtonStyle.Success : ButtonStyle.Secondary)
      )

      // Botón para limpiar filtros
      const clearButton = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setLabel("🧹 Limpiar Filtros")
          .setCustomId('clear_filters')
          .setStyle(ButtonStyle.Danger)
      )

      const embed = new EmbedBuilder()
        .setColor("#00ff00")
        .setTitle("🎛️ Filtros de Audio")
        .setDescription("Selecciona un filtro para aplicarlo o removerlo de la música actual.")
        .addFields(
          { name: "🎵 Canción", value: currentSong.name, inline: false },
          { name: "✅ Filtros Activos", value: activeFilters.length > 0 ? activeFilters.map(f => `\`${f}\``).join(", ") : "Ninguno", inline: false }
        )
        .setTimestamp()

      // Solo agregar thumbnail si está disponible
      if (currentSong?.thumbnail) {
        embed.setThumbnail(currentSong.thumbnail)
      }

      // Enviar embed con botones
      const message = await context.reply({ 
        embeds: [embed], 
        components: [buttons1, buttons2, buttons3, clearButton] 
      })

      console.log(`🎵 [MUSIC] Panel de filtros enviado en servidor ${guildId}`)

      // Crear colector de botones
      const filter = i => i.user.id === context.user.id
      const collector = message.createMessageComponentCollector({ filter, time: 60000 })

      collector.on('collect', async (button) => {
        if (button.user.id !== context.user.id) return
        
        await button.deferUpdate().catch(e => {})
        
        const filterName = button.customId
        
        if (filterName === 'clear_filters') {
          // Limpiar todos los filtros
          const queue = musicManager.getGuildQueue(guildId)
          if (queue && queue.filters) {
            queue.filters.clear()
            console.log(`🧹 [MUSIC] Todos los filtros removidos en servidor ${guildId}`)
            
            const clearEmbed = new EmbedBuilder()
              .setColor("#00ff00")
              .setTitle("🧹 Filtros Limpiados")
              .setDescription("Todos los filtros han sido removidos de la música.")
              .setTimestamp()
            
            await context.editReply({ embeds: [clearEmbed], components: [] })
          }
          return
        }

        // Aplicar/remover filtro específico
        const result = await musicManager.setFilter(guildId, filterName)
        
        if (result.success) {
          // Actualizar botones
          const newActiveFilters = musicManager.getActiveFilters(guildId)
          
          // Recrear botones con estados actualizados
          const newButtons1 = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
              .setLabel("3D")
              .setCustomId('3d')
              .setStyle(newActiveFilters.includes('3d') ? ButtonStyle.Success : ButtonStyle.Secondary),
            new ButtonBuilder()
              .setLabel("Bassboost")
              .setCustomId('bassboost')
              .setStyle(newActiveFilters.includes('bassboost') ? ButtonStyle.Success : ButtonStyle.Secondary),
            new ButtonBuilder()
              .setLabel("Echo")
              .setCustomId('echo')
              .setStyle(newActiveFilters.includes('echo') ? ButtonStyle.Success : ButtonStyle.Secondary),
            new ButtonBuilder()
              .setLabel("Karaoke")
              .setCustomId('karaoke')
              .setStyle(newActiveFilters.includes('karaoke') ? ButtonStyle.Success : ButtonStyle.Secondary),
            new ButtonBuilder()
              .setLabel("Nightcore")
              .setCustomId('nightcore')
              .setStyle(newActiveFilters.includes('nightcore') ? ButtonStyle.Success : ButtonStyle.Secondary)
          )

          const newButtons2 = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
              .setLabel("Vaporwave")
              .setCustomId('vaporwave')
              .setStyle(newActiveFilters.includes('vaporwave') ? ButtonStyle.Success : ButtonStyle.Secondary),
            new ButtonBuilder()
              .setLabel("Flanger")
              .setCustomId('flanger')
              .setStyle(newActiveFilters.includes('flanger') ? ButtonStyle.Success : ButtonStyle.Secondary),
            new ButtonBuilder()
              .setLabel("Gate")
              .setCustomId('gate')
              .setStyle(newActiveFilters.includes('gate') ? ButtonStyle.Success : ButtonStyle.Secondary),
            new ButtonBuilder()
              .setLabel("Haas")
              .setCustomId('haas')
              .setStyle(newActiveFilters.includes('haas') ? ButtonStyle.Success : ButtonStyle.Secondary),
            new ButtonBuilder()
              .setLabel("Reverse")
              .setCustomId('reverse')
              .setStyle(newActiveFilters.includes('reverse') ? ButtonStyle.Success : ButtonStyle.Secondary)
          )

          const newButtons3 = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
              .setLabel("Surround")
              .setCustomId('surround')
              .setStyle(newActiveFilters.includes('surround') ? ButtonStyle.Success : ButtonStyle.Secondary),
            new ButtonBuilder()
              .setLabel("Mcompand")
              .setCustomId('mcompand')
              .setStyle(newActiveFilters.includes('mcompand') ? ButtonStyle.Success : ButtonStyle.Secondary),
            new ButtonBuilder()
              .setLabel("Phaser")
              .setCustomId('phaser')
              .setStyle(newActiveFilters.includes('phaser') ? ButtonStyle.Success : ButtonStyle.Secondary),
            new ButtonBuilder()
              .setLabel("Tremolo")
              .setCustomId('tremolo')
              .setStyle(newActiveFilters.includes('tremolo') ? ButtonStyle.Success : ButtonStyle.Secondary),
            new ButtonBuilder()
              .setLabel("Earwax")
              .setCustomId('earwax')
              .setStyle(newActiveFilters.includes('earwax') ? ButtonStyle.Success : ButtonStyle.Secondary)
          )

          const newClearButton = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
              .setLabel("🧹 Limpiar Filtros")
              .setCustomId('clear_filters')
              .setStyle(ButtonStyle.Danger)
          )

          const updatedEmbed = new EmbedBuilder()
            .setColor("#00ff00")
            .setTitle("🎛️ Filtros de Audio")
            .setDescription(`**${result.message}**`)
            .addFields(
              { name: "🎵 Canción", value: currentSong.name, inline: false },
              { name: "✅ Filtros Activos", value: newActiveFilters.length > 0 ? newActiveFilters.map(f => `\`${f}\``).join(", ") : "Ninguno", inline: false }
            )
            .setTimestamp()

          if (currentSong?.thumbnail) {
            updatedEmbed.setThumbnail(currentSong.thumbnail)
          }

          await context.editReply({ 
            embeds: [updatedEmbed], 
            components: [newButtons1, newButtons2, newButtons3, newClearButton] 
          })

          console.log(`✅ [MUSIC] Filtro ${filterName} ${result.action} en servidor ${guildId}`)
        } else {
          console.log(`❌ [MUSIC] Error al aplicar filtro ${filterName}: ${result.message}`)
        }
      })

      collector.on('end', async (collected, reason) => {
        if (reason === 'time') {
          const timeoutEmbed = new EmbedBuilder()
            .setColor("#ff9900")
            .setTitle("⏰ Tiempo Expirado")
            .setDescription("El panel de filtros ha expirado. Usa `/filter` nuevamente si quieres aplicar filtros.")
            .setTimestamp()

          await context.editReply({ embeds: [timeoutEmbed], components: [] }).catch(e => {})
          console.log(`⏰ [MUSIC] Panel de filtros expirado en servidor ${guildId}`)
        }
      })

    } catch (error) {
      console.error(`❌ [MUSIC] Error en comando filter:`, error)

      const embed = new EmbedBuilder()
        .setColor("#ff0000")
        .setTitle("❌ Error")
        .setDescription(`Error inesperado: ${error.message}`)
        .setTimestamp()

      await context.reply({ embeds: [embed], ephemeral: true })
    }
  },

  async slashExecute(interaction, client) {
    await this.execute(interaction, null, client)
  },
}

console.log("🎵 [MUSIC] Comando filter cargado correctamente")