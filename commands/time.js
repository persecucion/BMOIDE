const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")

console.log("🎵 [MUSIC] Cargando comando time...")

module.exports = {
  name: "time",
  description: "Muestra el tiempo actual de la canción que se está reproduciendo",
  cooldown: 3,

  data: new SlashCommandBuilder()
    .setName("time")
    .setDescription("Muestra el tiempo actual de la canción que se está reproduciendo"),

  async execute(interactionOrMessage, args, client) {
    // Obtener la instancia del musicManager que se pasa desde index.js
    const musicManager = this.musicManager
    
    if (!musicManager) {
      console.error("❌ [MUSIC] musicManager no está disponible en el comando time")
      return
    }

    const isInteraction = !!interactionOrMessage.isChatInputCommand
    const context = interactionOrMessage

    console.log(`🎵 [MUSIC] ===== COMANDO TIME EJECUTADO =====`)
    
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

        return await reply({ embeds: [embed], ephemeral: isInteraction })
      }

      // Para comandos slash, diferir la respuesta
      if (isInteraction) {
        await context.deferReply()
        console.log(`🎵 [MUSIC] Respuesta diferida, procesando comando...`)
      }

      // Obtener información detallada de la cola
      const queue = musicManager.getGuildQueue(guildId)
      const currentSong = queueInfo.currentSong

      if (!queue || !currentSong) {
        const embed = new EmbedBuilder()
          .setColor("#ff9900")
          .setTitle("📭 Sin Canción")
          .setDescription("No hay canción reproduciéndose actualmente.")
          .setTimestamp()

        return await reply({ embeds: [embed], ephemeral: isInteraction })
      }

      // Calcular porcentaje de progreso
      let musicPercent = 0
      if (queue.duration && queue.currentTime) {
        const musicPercentBase = queue.duration / 100
        const musicPercentCalc = queue.currentTime / musicPercentBase
        musicPercent = Math.round(musicPercentCalc)
      }

      // Crear embed con información del tiempo
      const embed = new EmbedBuilder()
        .setColor("#00ff00")
        .setTitle("⏰ Tiempo de Reproducción")
        .setDescription(`**${queue.formattedCurrentTime || "0:00"} / ${queue.formattedDuration || musicManager.formatDuration(currentSong.duration)} (${musicPercent}%)**`)
        .setTimestamp()

      // Solo agregar thumbnail si está disponible
      if (currentSong?.thumbnail) {
        embed.setThumbnail(currentSong.thumbnail)
      }

      // Información adicional
              embed.addFields(
          { name: "🎵 Canción", value: currentSong.name, inline: false },
          { name: "⏱️ Tiempo Transcurrido", value: queue.formattedCurrentTime || "0:00", inline: true },
          { name: "⏱️ Duración Total", value: queue.formattedDuration || musicManager.formatDuration(currentSong.duration), inline: true },
          { name: "📊 Progreso", value: `${musicPercent}%`, inline: true }
        )
        .addFields(
          { name: "👤 Solicitado por", value: `<@${context.user?.id || context.author?.id}>`, inline: true },
          { name: "🔊 Volumen", value: `${queueInfo.volume || 100}%`, inline: true }
        )
        .addFields({
          name: "💡 Comandos Disponibles",
          value: "`/seek <tiempo>` - Ir a tiempo específico\n`/pause` - Pausar música\n`/resume` - Reanudar música",
          inline: false
        })

      // Crear barra de progreso visual
      if (musicPercent > 0 && musicPercent <= 100) {
        const progressBar = createProgressBar(musicPercent)
        embed.addFields({
          name: "📈 Progreso Visual",
          value: progressBar,
          inline: false
        })
      }

      await reply({ embeds: [embed] })
      console.log(`🎵 [MUSIC] ===== COMANDO TIME COMPLETADO EXITOSAMENTE =====`)

    } catch (error) {
      console.error(`❌ [MUSIC] Error en comando time:`, error)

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

// Función auxiliar para crear barra de progreso visual
function createProgressBar(percent) {
  const filled = Math.round(percent / 10)
  const empty = 10 - filled
  
  const filledBar = "█".repeat(filled)
  const emptyBar = "░".repeat(empty)
  
  return `${filledBar}${emptyBar} ${percent}%`
}

console.log("🎵 [MUSIC] Comando time cargado correctamente")
