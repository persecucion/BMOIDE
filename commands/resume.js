const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")

console.log("🎵 [MUSIC] Cargando comando resume...")

module.exports = {
  name: "resume",
  description: "Reanuda la música pausada",
  cooldown: 3,

  data: new SlashCommandBuilder()
    .setName("resume")
    .setDescription("Reanuda la música pausada"),

  async execute(interactionOrMessage, args, client) {
    // Obtener la instancia del musicManager que se pasa desde index.js
    const musicManager = this.musicManager
    
    if (!musicManager) {
      console.error("❌ [MUSIC] musicManager no está disponible en el comando resume")
      return
    }

    const isInteraction = !!interactionOrMessage.isChatInputCommand
    const context = interactionOrMessage

    console.log(`🎵 [MUSIC] ===== COMANDO RESUME EJECUTADO =====`)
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

      if (queueInfo.isPlaying) {
        console.log(`❌ [MUSIC] La música ya está reproduciéndose en servidor ${guildId}`)
        const embed = new EmbedBuilder()
          .setColor("#ff9900")
          .setTitle("▶️ Ya Reproduciendo")
          .setDescription("La música ya está reproduciéndose.")
          .addFields({
            name: "💡 Consejo",
            value: "Usa `/pause` para pausar la música",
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

      // Reanudar la música
      const success = musicManager.resume(guildId)

      if (success) {
        console.log(`✅ [MUSIC] Música reanudada exitosamente en servidor ${guildId}`)
        
        const embed = new EmbedBuilder()
          .setColor("#00ff00")
          .setTitle("▶️ Música Reanudada")
          .setDescription("La música se ha reanudado correctamente.")
          .setTimestamp()

        // Solo agregar thumbnail de la canción reanudada
        if (queueInfo.currentSong?.thumbnail) {
          embed.setThumbnail(queueInfo.currentSong.thumbnail)
        }

        embed.addFields(
          { name: "🎵 Estado", value: "▶️ Reproduciendo", inline: true },
          { name: "🎶 Canción", value: queueInfo.currentSong?.name || "Desconocida", inline: true },
          { name: "👤 Reanudada por", value: `<@${context.user?.id || context.author?.id}>`, inline: true }
        )
        .addFields({
          name: "⏰ Tiempo Transcurrido",
          value: queueInfo.currentTime && queueInfo.currentTime > 0 ? musicManager.formatDuration(queueInfo.currentTime) : "No disponible",
          inline: true
        })
        .addFields({
          name: "💡 Comandos Disponibles",
          value: "`/pause` - Pausar música\n`/stop` - Detener música\n`/skip` - Siguiente canción",
          inline: false
        })

        await reply({ embeds: [embed] })
        console.log(`🎵 [MUSIC] ===== COMANDO RESUME COMPLETADO EXITOSAMENTE =====`)
      } else {
        console.log(`❌ [MUSIC] Error al reanudar música en servidor ${guildId}`)
        const embed = new EmbedBuilder()
          .setColor("#ff0000")
          .setTitle("❌ Error")
          .setDescription("No se pudo reanudar la música. Inténtalo de nuevo.")
          .setTimestamp()

        await reply({ embeds: [embed], ephemeral: isInteraction })
      }

    } catch (error) {
      console.error(`❌ [MUSIC] Error en comando resume:`, error)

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

console.log("🎵 [MUSIC] Comando resume cargado correctamente")