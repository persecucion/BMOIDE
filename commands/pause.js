const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")

console.log("🎵 [MUSIC] Cargando comando pause...")

module.exports = {
  name: "pause",
  description: "Pausa la música que se está reproduciendo",
  cooldown: 3,

  data: new SlashCommandBuilder()
    .setName("pause")
    .setDescription("Pausa la música que se está reproduciendo"),

  async execute(interactionOrMessage, args, client) {
    // Obtener la instancia del musicManager que se pasa desde index.js
    const musicManager = this.musicManager
    
    if (!musicManager) {
      console.error("❌ [MUSIC] musicManager no está disponible en el comando pause")
      return
    }

    const isInteraction = !!interactionOrMessage.isChatInputCommand
    const context = interactionOrMessage

    console.log(`🎵 [MUSIC] ===== COMANDO PAUSE EJECUTADO =====`)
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

      if (!queueInfo.isPlaying) {
        console.log(`❌ [MUSIC] La música no está reproduciéndose en servidor ${guildId}`)
        const embed = new EmbedBuilder()
          .setColor("#ff9900")
          .setTitle("⏸️ Ya Pausado")
          .setDescription("La música ya está pausada.")
          .addFields({
            name: "💡 Consejo",
            value: "Usa `/resume` para reanudar la música",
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

      // Pausar la música
      const success = musicManager.pause(guildId)

      if (success) {
        console.log(`✅ [MUSIC] Música pausada exitosamente en servidor ${guildId}`)
        
        const embed = new EmbedBuilder()
          .setColor("#00ff00")
          .setTitle("⏸️ Música Pausada")
          .setDescription("La música se ha pausado correctamente.")
          .setTimestamp()

        // Solo agregar thumbnail de la canción pausada
        if (queueInfo.currentSong?.thumbnail) {
          embed.setThumbnail(queueInfo.currentSong.thumbnail)
        }

        embed.addFields(
          { name: "🎵 Estado", value: "⏸️ Pausado", inline: true },
          { name: "🎶 Canción", value: queueInfo.currentSong?.name || "Desconocida", inline: true },
          { name: "👤 Pausada por", value: `<@${context.user?.id || context.author?.id}>`, inline: true }
        )
        .addFields({
          name: "⏰ Tiempo Transcurrido",
          value: queueInfo.currentTime && queueInfo.currentTime > 0 ? musicManager.formatDuration(queueInfo.currentTime) : "No disponible",
          inline: true
        })
        .addFields({
          name: "💡 Comandos Disponibles",
          value: "`/resume` - Reanudar música\n`/stop` - Detener música\n`/skip` - Siguiente canción",
          inline: false
        })

        await reply({ embeds: [embed] })
        console.log(`🎵 [MUSIC] ===== COMANDO PAUSE COMPLETADO EXITOSAMENTE =====`)
      } else {
        console.log(`❌ [MUSIC] Error al pausar música en servidor ${guildId}`)
        const embed = new EmbedBuilder()
          .setColor("#ff0000")
          .setTitle("❌ Error")
          .setDescription("No se pudo pausar la música. Inténtalo de nuevo.")
          .setTimestamp()

        await reply({ embeds: [embed], ephemeral: isInteraction })
      }

    } catch (error) {
      console.error(`❌ [MUSIC] Error en comando pause:`, error)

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

console.log("🎵 [MUSIC] Comando pause cargado correctamente")