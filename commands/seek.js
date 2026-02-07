const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")

console.log("🎵 [MUSIC] Cargando comando seek...")

module.exports = {
  name: "seek",
  description: "Adelanta o retrocede en la canción actual",
  cooldown: 3,

  data: new SlashCommandBuilder()
    .setName("seek")
    .setDescription("Adelanta o retrocede en la canción actual")
    .addStringOption(option =>
      option.setName("tiempo")
        .setDescription("Tiempo en formato MM:SS o HH:MM:SS (ej: 1:30, 2:45:10)")
        .setRequired(true)
    ),

  async execute(interactionOrMessage, args, client) {
    // Obtener la instancia del musicManager que se pasa desde index.js
    const musicManager = this.musicManager
    
    if (!musicManager) {
      console.error("❌ [MUSIC] musicManager no está disponible en el comando seek")
      return
    }

    const isInteraction = !!interactionOrMessage.isChatInputCommand
    const context = interactionOrMessage

    console.log(`🎵 [MUSIC] ===== COMANDO SEEK EJECUTADO =====`)
    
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

      // Obtener el tiempo especificado
      let timeString
      if (isInteraction) {
        timeString = context.options.getString("tiempo")
      } else {
        timeString = args[0]
      }

      if (!timeString) {
        const embed = new EmbedBuilder()
          .setColor("#ff0000")
          .setTitle("❌ Falta Tiempo")
          .setDescription("Debes especificar el tiempo al que quieres ir.")
          .addFields({
            name: "💡 Formato",
            value: "MM:SS (ej: 1:30) o HH:MM:SS (ej: 2:45:10)",
            inline: false
          })
          .setTimestamp()

        return await reply({ embeds: [embed], ephemeral: isInteraction })
      }

      // Convertir tiempo a segundos
      const seconds = getSeconds(timeString)
      if (isNaN(seconds)) {
        const embed = new EmbedBuilder()
          .setColor("#ff0000")
          .setTitle("❌ Formato Inválido")
          .setDescription("El formato del tiempo no es válido.")
          .addFields({
            name: "💡 Formato Correcto",
            value: "MM:SS (ej: 1:30) o HH:MM:SS (ej: 2:45:10)",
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

      // Obtener información de la canción actual
      const currentSong = queueInfo.currentSong
      const currentDuration = currentSong.duration || 0

      // Verificar que el tiempo no exceda la duración
      if (seconds > currentDuration) {
        const embed = new EmbedBuilder()
          .setColor("#ff0000")
          .setTitle("❌ Tiempo Excede Duración")
          .setDescription(`El tiempo especificado excede la duración de la canción.`)
          .addFields({
            name: "⏱️ Duración de la Canción",
            value: musicManager.formatDuration(currentDuration),
            inline: true
          })
          .addFields({
            name: "⏰ Tiempo Solicitado",
            value: musicManager.formatDuration(seconds),
            inline: true
          })
          .setTimestamp()

        return await reply({ embeds: [embed], ephemeral: isInteraction })
      }

      // Ejecutar seek
      const success = await musicManager.seek(guildId, seconds)

      if (success) {
        console.log(`✅ [MUSIC] Seek ejecutado exitosamente en servidor ${guildId} a ${seconds}s`)
        
        const embed = new EmbedBuilder()
          .setColor("#00ff00")
          .setTitle("⏰ Posición Cambiada")
          .setDescription(`Se ha movido la posición de la canción.`)
          .addFields(
            { name: "🎵 Canción", value: currentSong.name, inline: true },
            { name: "⏰ Nueva Posición", value: musicManager.formatDuration(seconds), inline: true },
            { name: "👤 Solicitado por", value: `<@${context.user?.id || context.author?.id}>`, inline: true }
          )
          .addFields({
            name: "⏱️ Duración Total",
            value: musicManager.formatDuration(currentSong.duration),
            inline: true
          })
          .addFields({
            name: "📊 Progreso",
            value: `${Math.round((seconds / currentSong.duration) * 100)}%`,
            inline: true
          })
          .addFields({
            name: "💡 Comandos Disponibles",
            value: "`/time` - Ver tiempo actual\n`/pause` - Pausar música\n`/resume` - Reanudar música",
            inline: false
          })
          .setTimestamp()

        // Solo agregar thumbnail si está disponible
        if (currentSong?.thumbnail) {
          embed.setThumbnail(currentSong.thumbnail)
        }

        embed.addFields(
          { name: "🎵 Canción", value: currentSong.name, inline: false },
          { name: "⏰ Nueva Posición", value: musicManager.formatDuration(seconds), inline: true },
          { name: "⏱️ Duración Total", value: musicManager.formatDuration(currentDuration), inline: true }
        )

        await reply({ embeds: [embed] })
        console.log(`🎵 [MUSIC] ===== COMANDO SEEK COMPLETADO EXITOSAMENTE =====`)
      } else {
        console.log(`❌ [MUSIC] Error al ejecutar seek en servidor ${guildId}`)
        const embed = new EmbedBuilder()
          .setColor("#ff0000")
          .setTitle("❌ Error")
          .setDescription("No se pudo cambiar la posición de la canción. Inténtalo de nuevo.")
          .setTimestamp()

        await reply({ embeds: [embed], ephemeral: isInteraction })
      }

    } catch (error) {
      console.error(`❌ [MUSIC] Error en comando seek:`, error)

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

// Función auxiliar para convertir tiempo a segundos
function getSeconds(str) {
  var p = str.split(':')
  var s = 0
  var m = 1
  while (p.length > 0) {
    s += m * parseInt(p.pop(), 10)
    m *= 60
  }
  return s
}

console.log("🎵 [MUSIC] Comando seek cargado correctamente")
