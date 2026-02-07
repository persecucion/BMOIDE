const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js")

console.log("🎵 [MUSIC] Cargando comando play...")

module.exports = {
  name: "play",
  description: "Reproduce música (por defecto YouTube) o especifica plataforma",
  cooldown: 3,

  data: new SlashCommandBuilder()
    .setName("play")
    .setDescription("Reproduce música desde YouTube, Spotify o SoundCloud")
    .addSubcommand(subcommand =>
      subcommand
        .setName("normal")
        .setDescription("Reproduce música desde otras plataformas")
        .addStringOption(option =>
          option.setName("query")
            .setDescription("Nombre de la canción o URL")
            .setRequired(true)
        )
        .addStringOption(option =>
          option.setName("platform")
            .setDescription("Plataforma de música")
            .setRequired(false)
            .addChoices(
              { name: "🎥 YouTube", value: "youtube" },
              { name: "🎵 Spotify", value: "spotify" },
              { name: "🎧 SoundCloud", value: "soundcloud" }
            )
        )
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName("playlist")
        .setDescription("Reproduce una playlist guardada")
        .addStringOption(option =>
          option.setName("name")
            .setDescription("Nombre de la playlist")
            .setRequired(true)
        )
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName("search")
        .setDescription("Busca y selecciona música")
        .addStringOption(option =>
          option.setName("query")
            .setDescription("Término de búsqueda")
            .setRequired(true)
        )
        .addStringOption(option =>
          option.setName("platform")
            .setDescription("Plataforma de música")
            .setRequired(false)
            .addChoices(
              { name: "🎥 YouTube", value: "youtube" },
              { name: "🎵 Spotify", value: "spotify" },
              { name: "🎧 SoundCloud", value: "soundcloud" }
            )
        )
    ),

  async execute(interactionOrMessage, args, client) {
    // Obtener la instancia del musicManager que se pasa desde index.js
    const musicManager = this.musicManager
    
    if (!musicManager) {
      console.error("❌ [MUSIC] musicManager no está disponible en el comando play")
      return
    }

    const isInteraction = !!interactionOrMessage.isChatInputCommand
    const context = interactionOrMessage

    console.log(`🎵 [MUSIC] ===== COMANDO PLAY EJECUTADO =====`)
    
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
    console.log(`🎵 [MUSIC] Tipo de comando: ${isInteraction ? 'Slash' : 'Prefijo'}`)

    const reply = async (options) => {
      try {
        if (isInteraction) {
          if (context.deferred || context.replied) {
            return context.editReply(options)
          }
          return context.reply(options)
        }
        return context.reply(options)
      } catch (error) {
        console.error(`❌ [MUSIC] Error al enviar respuesta:`, error)
        // Intentar enviar como mensaje normal si falla
        try {
          if (context.channel) {
            return context.channel.send(options)
          }
        } catch (fallbackError) {
          console.error(`❌ [MUSIC] Error en fallback:`, fallbackError)
        }
      }
    }

    try {
      // Verificar si el usuario está en un canal de voz
      const member = context.member
      
      if (!member) {
        console.log(`❌ [MUSIC] No se pudo obtener información del miembro`)
        const embed = new EmbedBuilder()
          .setColor("#ff0000")
          .setTitle("❌ Error")
          .setDescription("No se pudo obtener información del usuario.")
          .setTimestamp()
        return await reply({ embeds: [embed], ephemeral: isInteraction })
      }
      
      const voiceChannel = member.voice?.channel

      if (!voiceChannel) {
        console.log(`❌ [MUSIC] Usuario no está en un canal de voz`)
        const embed = new EmbedBuilder()
          .setColor("#ff9900")
          .setTitle("📭 No Estás en Voz")
          .setDescription(musicManager.getMessage('notInVoice') || "Debes estar en un canal de voz para reproducir música.")
          .addFields({
            name: "💡 Pasos",
            value: "1. Únete a un canal de voz\n2. Ejecuta `/play` nuevamente",
            inline: false
          })
          .setTimestamp()

        return await reply({ embeds: [embed], ephemeral: isInteraction })
      }

      // Obtener subcomando y parámetros
      let subcommand, query, platform
      
      if (isInteraction) {
        subcommand = context.options.getSubcommand()
        
        if (subcommand === "normal") {
          query = context.options.getString("query")
          platform = context.options.getString("platform") || "youtube" // YouTube como predeterminado
          console.log(`🎵 [MUSIC] Subcomando normal - Query: ${query}, Plataforma: ${platform}`)
        } else if (subcommand === "playlist") {
          const playlistName = context.options.getString("name")
          return await handlePlaylist(context, musicManager, voiceChannel, playlistName, reply, isInteraction)
        } else if (subcommand === "search") {
          const searchQuery = context.options.getString("query")
          platform = context.options.getString("platform") || "youtube" // YouTube como predeterminado
          return await handleSearch(context, musicManager, voiceChannel, searchQuery, platform, reply, isInteraction)
        }
      } else {
        // Para comandos de prefijo, detectar plataforma automáticamente
        if (args.length === 0) {
          const embed = new EmbedBuilder()
            .setColor("#ff0000")
            .setTitle("❌ Falta Argumento")
            .setDescription("Debes especificar qué música reproducir.")
            .addFields({
              name: "💡 Uso",
              value: "`/play <música>` - Por defecto YouTube\n`/play <música> <plataforma>` - Plataforma específica",
              inline: false
            })
            .addFields({
              name: "💡 Ejemplos",
              value: "`/play despacito` - YouTube\n`/play despacito spotify` - Spotify\n`/play despacito soundcloud` - SoundCloud",
              inline: false
            })
            .setTimestamp()

          return await reply({ embeds: [embed], ephemeral: isInteraction })
        }
        
        // Detectar plataforma automáticamente para comandos de prefijo
        const lastArg = args[args.length - 1].toLowerCase()
        
        console.log(`🎵 [MUSIC] Argumentos recibidos: ${args.join(', ')}`)
        console.log(`🎵 [MUSIC] Último argumento: ${lastArg}`)
        
        // Primero verificar si es una URL para detectar plataforma automáticamente
        const isUrl = args.some(arg => arg.startsWith('http'))
        if (isUrl) {
          const url = args.find(arg => arg.startsWith('http'))
          console.log(`🎵 [MUSIC] URL detectada: ${url}`)
          
          if (url.includes('spotify.com')) {
            platform = "spotify"
            query = url
            console.log(`🎵 [MUSIC] Plataforma detectada por URL: Spotify`)
          } else if (url.includes('soundcloud.com')) {
            platform = "soundcloud"
            query = url
            console.log(`🎵 [MUSIC] Plataforma detectada por URL: SoundCloud`)
          } else if (url.includes('youtube.com') || url.includes('youtu.be')) {
            platform = "youtube"
            query = url
            console.log(`🎵 [MUSIC] Plataforma detectada por URL: YouTube`)
          } else {
            platform = "youtube"
            query = args.join(" ")
            console.log(`🎵 [MUSIC] URL no reconocida, usando YouTube por defecto`)
          }
        } else {
          // Si no es URL, usar el último argumento como plataforma
          if (lastArg === "spotify" || lastArg === "sp") {
            platform = "spotify"
            query = args.slice(0, -1).join(" ")
            console.log(`🎵 [MUSIC] Plataforma especificada: Spotify`)
          } else if (lastArg === "soundcloud" || lastArg === "sc") {
            platform = "soundcloud"
            query = args.slice(0, -1).join(" ")
            console.log(`🎵 [MUSIC] Plataforma especificada: SoundCloud`)
          } else if (lastArg === "youtube" || lastArg === "yt") {
            platform = "youtube"
            query = args.slice(0, -1).join(" ")
            console.log(`🎵 [MUSIC] Plataforma especificada: YouTube`)
          } else {
            // Por defecto YouTube
            platform = "youtube"
            query = args.join(" ")
            console.log(`🎵 [MUSIC] Usando YouTube por defecto`)
          }
        }
        
        console.log(`🎵 [MUSIC] Query final: ${query}`)
        console.log(`🎵 [MUSIC] Plataforma final: ${platform}`)
      }

      if (!query || query.trim() === "") {
        const embed = new EmbedBuilder()
          .setColor("#ff0000")
          .setTitle("❌ Consulta Vacía")
          .setDescription("Debes especificar qué música buscar.")
          .addFields({
            name: "💡 Ejemplos",
            value: "`/play despacito` - YouTube\n`/play despacito spotify` - Spotify\n`/play despacito soundcloud` - SoundCloud",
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

      // Verificar si ya hay música reproduciéndose
      const queue = musicManager.getQueue(context.guild.id)
      const isFirstSong = !queue || !queue.currentSong

      // Usar play-dl para reproducir música
      try {
        console.log(`🎵 [MUSIC] ===== CONFIGURACIÓN DE PLATAFORMA =====`)
        console.log(`🎵 [MUSIC] Query: ${query}`)
        console.log(`🎵 [MUSIC] Plataforma seleccionada: ${platform}`)
        console.log(`🎵 [MUSIC] Tipo de comando: ${isInteraction ? 'Slash' : 'Prefijo'}`)
        console.log(`🎵 [MUSIC] ==========================================`)
        
        const result = await musicManager.play(voiceChannel, query, {
          member: context.member,
          textChannel: context.channel,
          interaction: isInteraction ? context : null,
          platform: platform // ✅ PASAR LA PLATAFORMA AL MUSICMANAGER
        })

        if (result.success) {
          console.log(`✅ [MUSIC] Música iniciada exitosamente con play-dl`)
          
          // Crear embed apropiado según si es primera canción o se añade a la cola
          const embed = new EmbedBuilder()
            .setColor("#00ff00")
            .setTimestamp()

          if (isFirstSong) {
            embed.setTitle("🎵 Reproduciendo ahora")
            embed.setDescription(`**${query}**`)
            embed.addFields(
              { name: "🎵 Estado", value: "Iniciando reproducción...", inline: true },
              { name: "🔊 Canal", value: voiceChannel.name, inline: true },
              { name: "🌐 Plataforma", value: getPlatformName(platform), inline: true }
            )
          } else {
            embed.setTitle("✅ Añadida a la cola")
            embed.setDescription(`**${query}**`)
            embed.addFields(
              { name: "🎵 Estado", value: "En cola", inline: true },
              { name: "🔊 Canal", value: voiceChannel.name, inline: true },
              { name: "📊 Posición", value: `#${queue.songs.length}`, inline: true },
              { name: "🌐 Plataforma", value: getPlatformName(platform), inline: true }
            )
          }

          return await reply({ 
            embeds: [embed]
          })
        } else {
          console.log(`❌ [MUSIC] Error al reproducir con play-dl: ${result.error}`)
          const embed = new EmbedBuilder()
            .setColor("#ff0000")
            .setTitle("❌ Error de Reproducción")
            .setDescription(`Error al reproducir la música: ${result.error}`)
            .addFields({
              name: "💡 Soluciones",
              value: "• Verifica que la URL sea válida\n• Intenta con una búsqueda diferente\n• Asegúrate de que el contenido esté disponible",
              inline: false
            })
            .setTimestamp()

          return await reply({ embeds: [embed], ephemeral: isInteraction })
        }
      } catch (error) {
        console.error(`❌ [MUSIC] Error inesperado al reproducir:`, error)
        const embed = new EmbedBuilder()
          .setColor("#ff0000")
          .setTitle("❌ Error Inesperado")
          .setDescription(`Error inesperado al reproducir la música: ${error.message}`)
          .setTimestamp()

        return await reply({ embeds: [embed], ephemeral: isInteraction })
      }

    } catch (error) {
      console.error(`❌ [MUSIC] Error en comando play:`, error)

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

// Función auxiliar para obtener el nombre de la plataforma
function getPlatformName(platform) {
  switch (platform) {
    case "youtube":
      return "🎥 YouTube"
    case "spotify":
      return "🎵 Spotify"
    case "soundcloud":
      return "🎧 SoundCloud"
    default:
      return "🎥 YouTube"
  }
}

// Función auxiliar para detectar plataforma desde URL
function detectPlatformFromUrl(url) {
  if (url.includes('spotify.com')) return "spotify"
  if (url.includes('soundcloud.com')) return "soundcloud"
  if (url.includes('youtube.com') || url.includes('youtu.be')) return "youtube"
  return "youtube"
}


// Método para manejar playlists
async function handlePlaylist(context, musicManager, voiceChannel, playlistName, reply, isInteraction) {
  try {
    // Por ahora, mostrar mensaje de que las playlists están en desarrollo
    const embed = new EmbedBuilder()
      .setColor("#ff9900")
      .setTitle("📋 Sistema de Playlists")
      .setDescription("El sistema de playlists está en desarrollo.")
      .addFields({
        name: "💡 Funcionalidades Próximas",
        value: "• Crear playlists personalizadas\n• Guardar canciones favoritas\n• Compartir playlists\n• Reproducir playlists guardadas",
        inline: false
      })
      .setTimestamp()

    return await reply({ embeds: [embed], ephemeral: isInteraction })
  } catch (error) {
    console.error(`❌ [MUSIC] Error al manejar playlist:`, error)
    const embed = new EmbedBuilder()
      .setColor("#ff0000")
      .setTitle("❌ Error")
      .setDescription(`Error al procesar playlist: ${error.message}`)
      .setTimestamp()

    return await reply({ embeds: [embed], ephemeral: isInteraction })
  }
}

// Método para manejar búsquedas avanzadas
async function handleSearch(context, musicManager, voiceChannel, searchQuery, platform, reply, isInteraction) {
  try {
    // Por ahora, usar la búsqueda normal
    const embed = new EmbedBuilder()
      .setColor("#ff9900")
      .setTitle("🔍 Búsqueda Avanzada")
      .setDescription("Búsqueda avanzada en desarrollo. Usando búsqueda normal...")
      .addFields({
        name: "💡 Funcionalidades Próximas",
        value: "• Selección de resultados\n• Filtros de búsqueda\n• Búsqueda por artista/álbum\n• Historial de búsquedas",
        inline: false
      })
      .setTimestamp()

    await reply({ embeds: [embed], ephemeral: isInteraction })

    // Continuar con la búsqueda normal
    const result = await musicManager.play(voiceChannel, searchQuery, {
      member: context.member,
      textChannel: context.channel,
      interaction: isInteraction ? context : null,
      platform: platform
    })

    if (result.success) {
      const successEmbed = new EmbedBuilder()
        .setColor("#00ff00")
        .setTitle("✅ Búsqueda Completada")
        .setDescription(`**${searchQuery}** añadida desde ${getPlatformName(platform)}`)
        .setTimestamp()

      return await reply({ embeds: [successEmbed] })
    } else {
      const errorEmbed = new EmbedBuilder()
        .setColor("#ff0000")
        .setTitle("❌ Error en Búsqueda")
        .setDescription(`Error al buscar: ${result.error}`)
        .setTimestamp()

      return await reply({ embeds: [errorEmbed], ephemeral: isInteraction })
    }
  } catch (error) {
    console.error(`❌ [MUSIC] Error al manejar búsqueda:`, error)
    const embed = new EmbedBuilder()
      .setColor("#ff0000")
      .setTitle("❌ Error")
      .setDescription(`Error al procesar búsqueda: ${error.message}`)
      .setTimestamp()

    return await reply({ embeds: [embed], ephemeral: isInteraction })
  }
}

console.log("🎵 [MUSIC] Comando play cargado correctamente")