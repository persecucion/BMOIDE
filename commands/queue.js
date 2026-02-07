const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle } = require("discord.js")

console.log("🎵 [MUSIC] Cargando comando queue...")

module.exports = {
  name: "queue",
  description: "Muestra la cola de música actual",
  cooldown: 3,

  data: new SlashCommandBuilder()
    .setName("queue")
    .setDescription("Muestra la cola de música actual"),

  async execute(interactionOrMessage, args, client) {
    // Obtener la instancia del musicManager que se pasa desde index.js
    const musicManager = this.musicManager
    
    if (!musicManager) {
      console.error("❌ [MUSIC] musicManager no está disponible en el comando queue")
      return
    }

    const isInteraction = !!interactionOrMessage.isChatInputCommand
    const context = interactionOrMessage

    console.log(`🎵 [MUSIC] ===== COMANDO QUEUE EJECUTADO =====`)
    console.log(`🎵 [MUSIC] Usuario: ${context.user?.tag || context.author?.tag || "Unknown"}`)
    console.log(`🎵 [MUSIC] Servidor: ${context.guild.name}`)

    const reply = async (options) => {
      if (isInteraction) {
        if (context.deferred || context.replied) {
          return context.editReply(options)
        }
        return context.reply(options)
      }
      return context.reply(options)
    }

    try {
      const guildId = context.guild.id
      const queueInfo = musicManager.getQueueInfo(guildId)

      if (!queueInfo) {
        console.log(`❌ [MUSIC] No hay cola activa en servidor ${guildId}`)
        const embed = new EmbedBuilder()
          .setColor("#ff9900")
          .setTitle("📭 Cola Vacía")
          .setDescription("No hay música reproduciéndose actualmente.")
          .addFields({
            name: "💡 Consejo",
            value: "Usa `/play` para añadir música a la cola",
            inline: false
          })
          .setTimestamp()

        return await reply({ embeds: [embed], ephemeral: isInteraction })
      }

      // Para comandos slash, diferir la respuesta
      if (isInteraction) {
        await context.deferReply()
        console.log(`🎵 [MUSIC] Respuesta diferida, procesando comando...`)
      }

      const { currentSong, songs, isPlaying, isPaused, loop, volume, queueLength } = queueInfo

      // Crear embed principal de la cola con foto hermosa
      const embed = new EmbedBuilder()
        .setColor("#00ff00")
        .setTitle("🎵 Cola de Música")
        .setTimestamp()

      // Información de la canción actual con foto
      if (currentSong) {
        // Solo agregar thumbnail de la canción actual
        if (currentSong.thumbnail) {
          embed.setThumbnail(currentSong.thumbnail)
        }

        embed.addFields({
          name: "🎶 Reproduciendo ahora",
          value: `**${currentSong.name}**`,
          inline: false
        })

        if (currentSong.duration) {
          embed.addFields({
            name: "⏱️ Duración",
            value: musicManager.formatDuration(currentSong.duration),
            inline: true
          })
        }

        if (currentSong.uploader) {
          embed.addFields({
            name: "👤 Artista",
            value: currentSong.uploader.name,
            inline: true
          })
        }

        if (currentSong.url) {
          embed.addFields({
            name: "🔗 Enlace",
            value: `[Ver en ${getPlatformFromUrl(currentSong.url)}](${currentSong.url})`,
            inline: false
          })
        }
      }

      // Información del estado
      embed.addFields(
        {
          name: "🎵 Estado",
          value: isPlaying ? "▶️ Reproduciendo" : isPaused ? "⏸️ Pausado" : "⏹️ Detenido",
          inline: true
        },
        {
          name: "🔁 Loop",
          value: loop === 0 ? "Desactivado" : loop === 1 ? "Canción" : "Cola",
          inline: true
        },
        {
          name: "🔊 Volumen",
          value: `${volume}%`,
          inline: true
        },
        {
          name: "📊 Total en cola",
          value: `${queueLength} canción${queueLength !== 1 ? "es" : ""}`,
          inline: false
        }
      )

              // Mostrar próximas canciones (máximo 10)
        if (songs.length > 1) {
          const upcomingSongs = songs.slice(1, 11) // Excluir la actual, mostrar máximo 10
          const songsList = upcomingSongs.map((song, index) => {
            const position = index + 1 // +1 porque index 0 es la actual
            const duration = song.duration ? musicManager.formatDuration(song.duration) : "Desconocida"
            return `**${position}.** ${song.name} \`[${duration}]\``
          }).join('\n')

                  embed.addFields({
          name: "📋 Próximas canciones",
          value: songsList + (songs.length > 11 ? `\n... y ${songs.length - 11} más` : ""),
          inline: false
        })
        }

        // Información adicional avanzada
        if (queueInfo.filters && queueInfo.filters.length > 0) {
          embed.addFields({
            name: "🎛️ Filtros Activos",
            value: queueInfo.filters.map(f => `\`${f}\``).join(", "),
            inline: false
          })
        }

        // Información de tiempo y progreso
        if (queueInfo.currentTime && currentSong.duration) {
          const progress = Math.round((queueInfo.currentTime / currentSong.duration) * 100)
          embed.addFields({
            name: "⏰ Tiempo Transcurrido",
            value: `${musicManager.formatDuration(queueInfo.currentTime)} / ${musicManager.formatDuration(currentSong.duration)} (${progress}%)`,
            inline: false
          })
        }

      // Crear menú desplegable para remover canciones
      const components = []
      
      if (songs.length > 1) {
        const removeMenu = new StringSelectMenuBuilder()
          .setCustomId(`remove_song_${guildId}`)
          .setPlaceholder("🗑️ Selecciona una canción para remover")
          .setMinValues(1)
          .setMaxValues(1)

        // Agregar opciones para cada canción (excluyendo la actual)
        songs.slice(1).forEach((song, index) => {
          const position = index + 1
          const songName = song.name.length > 50 ? song.name.substring(0, 47) + "..." : song.name
          removeMenu.addOptions({
            label: `#${position} - ${songName}`,
            value: position.toString(),
            description: `Remover ${songName}`
          })
        })

        const removeRow = new ActionRowBuilder().addComponents(removeMenu)
        components.push(removeRow)
      }

      // Botones de control
      const controlRow = new ActionRowBuilder()
        .addComponents(
          new ButtonBuilder()
            .setCustomId(`pause_${guildId}`)
            .setLabel(isPlaying ? "⏸️ Pausar" : "▶️ Reanudar")
            .setStyle(isPlaying ? ButtonStyle.Primary : ButtonStyle.Success),
          new ButtonBuilder()
            .setCustomId(`skip_${guildId}`)
            .setLabel("⏭️ Siguiente")
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId(`stop_${guildId}`)
            .setLabel("⏹️ Detener")
            .setStyle(ButtonStyle.Danger),
          new ButtonBuilder()
            .setCustomId(`shuffle_${guildId}`)
            .setLabel("🔀 Mezclar")
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId(`clear_${guildId}`)
            .setLabel("🗑️ Limpiar")
            .setStyle(ButtonStyle.Danger)
        )

      components.push(controlRow)

      await reply({ 
        embeds: [embed],
        components: components
      })

      console.log(`✅ [MUSIC] Cola mostrada exitosamente para servidor ${guildId}`)

    } catch (error) {
      console.error(`❌ [MUSIC] Error en comando queue:`, error)

      const embed = new EmbedBuilder()
        .setColor("#ff0000")
        .setTitle("❌ Error")
        .setDescription(`Error inesperado: ${error.message}`)
        .setTimestamp()

      await reply({ embeds: [embed], ephemeral: isInteraction })
    }
  },

  async slashExecute(interaction, client) {
    await this.execute(interaction, null, client)
  },
}

// Función auxiliar para detectar plataforma desde URL
function getPlatformFromUrl(url) {
  if (!url) return "YouTube"
  
  if (url.includes("youtube.com") || url.includes("youtu.be")) {
    return "YouTube"
  } else if (url.includes("spotify.com")) {
    return "Spotify"
  } else if (url.includes("soundcloud.com")) {
    return "SoundCloud"
  } else {
    return "YouTube"
  }
}

console.log("🎵 [MUSIC] Comando queue cargado correctamente")