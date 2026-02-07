const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")

console.log("🎵 [MUSIC] Cargando comando volume...")

module.exports = {
  name: "volume",
  description: "Ajusta el volumen de la música",
  cooldown: 3,

  data: new SlashCommandBuilder()
    .setName("volume")
    .setDescription("Ajusta el volumen de la música")
    .addIntegerOption(option =>
      option.setName("nivel")
        .setDescription("Nivel de volumen (0-100)")
        .setRequired(false)
        .setMinValue(0)
        .setMaxValue(100)
    ),

  async execute(interactionOrMessage, args, client) {
    // Obtener la instancia del musicManager que se pasa desde index.js
    const musicManager = this.musicManager
    
    if (!musicManager) {
      console.error("❌ [MUSIC] musicManager no está disponible en el comando volume")
      return
    }

    const isInteraction = !!interactionOrMessage.isChatInputCommand
    const context = interactionOrMessage

    console.log(`🎵 [MUSIC] ===== COMANDO VOLUME EJECUTADO =====`)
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

      // Obtener el nivel de volumen
      let volumeLevel
      if (isInteraction) {
        volumeLevel = context.options.getInteger("nivel")
      } else {
        // Para comandos de prefijo, usar el primer argumento
        volumeLevel = args[0] ? parseInt(args[0]) : null
      }

      // Si no se especifica volumen, mostrar el actual
      if (volumeLevel === null || volumeLevel === undefined) {
        const currentVolume = queueInfo.volume
        console.log(`🎵 [MUSIC] Mostrando volumen actual: ${currentVolume}%`)
        
        const embed = new EmbedBuilder()
          .setColor("#00ff00")
          .setTitle("🔊 Volumen Actual")
          .setDescription(`El volumen actual es: **${currentVolume}%**`)
          .addFields({
            name: "💡 Uso",
            value: "`/volume <0-100>` para cambiar el volumen",
            inline: false
          })
          .setTimestamp()

        return await reply({ embeds: [embed] })
      }

      // Validar rango de volumen
      if (volumeLevel < 0 || volumeLevel > 100) {
        console.log(`❌ [MUSIC] Nivel de volumen inválido: ${volumeLevel}`)
        const embed = new EmbedBuilder()
          .setColor("#ff0000")
          .setTitle("❌ Volumen Inválido")
          .setDescription("El volumen debe estar entre **0** y **100**.")
          .addFields({
            name: "💡 Ejemplos",
            value: "`/volume 50` - Volumen al 50%\n`/volume 100` - Volumen máximo\n`/volume 0` - Silencio",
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

      // Cambiar el volumen
      const success = musicManager.setVolume(guildId, volumeLevel)

      if (success) {
        console.log(`✅ [MUSIC] Volumen cambiado a ${volumeLevel}% en servidor ${guildId}`)
        
        const embed = new EmbedBuilder()
          .setColor("#00ff00")
          .setTitle("🔊 Volumen Cambiado")
          .setDescription(`El volumen se ha cambiado a **${volumeLevel}%**`)
          .setTimestamp()

        // Solo agregar thumbnail de la canción actual
        if (queueInfo.currentSong?.thumbnail) {
          embed.setThumbnail(queueInfo.currentSong.thumbnail)
        }

        embed.addFields(
          { name: "🔊 Nuevo Volumen", value: `${volumeLevel}%`, inline: true },
          { name: "🎵 Canción", value: queueInfo.currentSong?.name || "Desconocida", inline: true },
          { name: "👤 Ajustado por", value: `<@${context.user?.id || context.author?.id}>`, inline: true }
        )
        .addFields({
          name: "💡 Consejo",
          value: "Usa `/volume` sin argumentos para ver el volumen actual",
          inline: false
        })
        .addFields({
          name: "📊 Estado del Volumen",
          value: getVolumeStatus(volumeLevel),
          inline: false
        })

        await reply({ embeds: [embed] })
        console.log(`🎵 [MUSIC] ===== COMANDO VOLUME COMPLETADO EXITOSAMENTE =====`)
      } else {
        console.log(`❌ [MUSIC] Error al cambiar volumen en servidor ${guildId}`)
        const embed = new EmbedBuilder()
          .setColor("#ff0000")
          .setTitle("❌ Error")
          .setDescription("No se pudo cambiar el volumen. Inténtalo de nuevo.")
          .setTimestamp()

        await reply({ embeds: [embed], ephemeral: isInteraction })
      }

    } catch (error) {
      console.error(`❌ [MUSIC] Error en comando volume:`, error)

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

// Función auxiliar para obtener el estado del volumen
function getVolumeStatus(volume) {
  if (volume === 0) return "🔇 Silencio"
  if (volume <= 20) return "🔈 Muy Bajo"
  if (volume <= 40) return "🔉 Bajo"
  if (volume <= 60) return "🔊 Normal"
  if (volume <= 80) return "🔊 Alto"
  if (volume <= 100) return "🔊 Muy Alto"
  return "🔊 Desconocido"
}

console.log("🎵 [MUSIC] Comando volume cargado correctamente")