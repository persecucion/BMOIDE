const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")

console.log("🎵 [MUSIC] Cargando comando clear...")

module.exports = {
  name: "clear",
  description: "Limpia la cola de música (mantiene la canción actual)",
  cooldown: 3,

  data: new SlashCommandBuilder()
    .setName("clear")
    .setDescription("Limpia la cola de música (mantiene la canción actual)"),

  async execute(interactionOrMessage, args, client) {
    // Obtener la instancia del musicManager que se pasa desde index.js
    const musicManager = this.musicManager
    
    if (!musicManager) {
      console.error("❌ [MUSIC] musicManager no está disponible en el comando clear")
      return
    }

    const isInteraction = !!interactionOrMessage.isChatInputCommand
    const context = interactionOrMessage

    console.log(`🎵 [MUSIC] ===== COMANDO CLEAR EJECUTADO =====`)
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

      if (queueInfo.songs.length <= 1) {
        console.log(`❌ [MUSIC] No hay canciones en la cola para limpiar en servidor ${guildId}`)
        const embed = new EmbedBuilder()
          .setColor("#ff9900")
          .setTitle("📭 Cola Ya Vacía")
          .setDescription("Solo hay una canción reproduciéndose, no hay cola para limpiar.")
          .addFields({
            name: "💡 Consejo",
            value: "Usa `/stop` si quieres detener completamente la música",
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

      // Obtener información antes de limpiar
      const currentSong = queueInfo.currentSong
      const songsToRemove = queueInfo.songs.length - 1 // Excluir la canción actual

      // Limpiar la cola
      const success = musicManager.clearQueue(guildId)

      if (success) {
        console.log(`✅ [MUSIC] Cola limpiada exitosamente en servidor ${guildId}`)
        
        const embed = new EmbedBuilder()
          .setColor("#00ff00")
          .setTitle("🗑️ Cola Limpiada")
          .setDescription("La cola de música se ha limpiado correctamente.")
          .setTimestamp()

        // Solo agregar thumbnail de la canción actual
        if (currentSong?.thumbnail) {
          embed.setThumbnail(currentSong.thumbnail)
        }

        embed.addFields(
          { name: "🎵 Canción Actual", value: currentSong?.name || "Desconocida", inline: true },
          { name: "🗑️ Canciones Removidas", value: `${songsToRemove}`, inline: true },
          { name: "👤 Limpiada por", value: `<@${context.user?.id || context.author?.id}>`, inline: true }
        )
        .addFields({
          name: "📊 Estado",
          value: "Solo queda la canción actual reproduciéndose",
          inline: false
        })
        .addFields({
          name: "⏰ Tiempo Transcurrido",
          value: queueInfo.currentTime && queueInfo.currentTime > 0 ? musicManager.formatDuration(queueInfo.currentTime) : "No disponible",
          inline: true
        })
        .addFields({
          name: "💡 Comandos Disponibles",
          value: "`/play` - Añadir más música\n`/stop` - Detener música actual\n`/skip` - Siguiente canción",
          inline: false
        })

        await reply({ embeds: [embed] })
        console.log(`🎵 [MUSIC] ===== COMANDO CLEAR COMPLETADO EXITOSAMENTE =====`)
      } else {
        console.log(`❌ [MUSIC] Error al limpiar cola en servidor ${guildId}`)
        const embed = new EmbedBuilder()
          .setColor("#ff0000")
          .setTitle("❌ Error")
          .setDescription("No se pudo limpiar la cola. Inténtalo de nuevo.")
          .setTimestamp()

        await reply({ embeds: [embed], ephemeral: isInteraction })
      }

    } catch (error) {
      console.error(`❌ [MUSIC] Error en comando clear:`, error)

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

console.log("🎵 [MUSIC] Comando clear cargado correctamente")