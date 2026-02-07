const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")

console.log("🎵 [MUSIC] Cargando comando stop...")

module.exports = {
  name: "stop",
  description: "Detiene la música y limpia la cola",
  cooldown: 3,

  data: new SlashCommandBuilder()
    .setName("stop")
    .setDescription("Detiene la música y limpia la cola"),

  async execute(interactionOrMessage, args, client) {
    // Obtener la instancia del musicManager que se pasa desde index.js
    const musicManager = this.musicManager
    
    if (!musicManager) {
      console.error("❌ [MUSIC] musicManager no está disponible en el comando stop")
      return
    }

    const isInteraction = !!interactionOrMessage.isChatInputCommand
    const context = interactionOrMessage

    console.log(`🎵 [MUSIC] ===== COMANDO STOP EJECUTADO =====`)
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

      // Para comandos slash, diferir la respuesta
      if (isInteraction) {
        await context.deferReply()
        console.log(`🎵 [MUSIC] Respuesta diferida, procesando comando...`)
      }

      // Obtener información antes de detener
      const currentSong = queueInfo.currentSong
      const queueLength = queueInfo.queueLength

      // Detener la música
      const success = musicManager.stop(guildId)

      if (success) {
        console.log(`✅ [MUSIC] Música detenida exitosamente en servidor ${guildId}`)
        
        const embed = new EmbedBuilder()
          .setColor("#ff0000")
          .setTitle("⏹️ Música Detenida")
          .setDescription("La música se ha detenido y la cola ha sido limpiada.")
          .setTimestamp()

        // Solo agregar thumbnail de la última canción detenida
        if (currentSong?.thumbnail) {
          embed.setThumbnail(currentSong.thumbnail)
        }

        embed.addFields(
          { name: "⏹️ Estado", value: "⏹️ Detenido", inline: true },
          { name: "🗑️ Cola", value: "Limpiada", inline: true },
          { name: "👤 Detenida por", value: `<@${context.user?.id || context.author?.id}>`, inline: true }
        )
        .addFields({
          name: "📊 Resumen",
          value: `Se detuvieron ${queueLength} canción${queueLength !== 1 ? "es" : ""}`,
          inline: false
        })
        .addFields({
          name: "⏰ Tiempo Transcurrido",
          value: queueInfo.currentTime && queueInfo.currentTime > 0 ? musicManager.formatDuration(queueInfo.currentTime) : "No disponible",
          inline: true
        })
        .addFields({
          name: "💡 Comandos Disponibles",
          value: "`/play` - Añadir nueva música\n`/join` - Unirse a canal de voz\n`/queue` - Ver cola actual",
          inline: false
        })

        await reply({ embeds: [embed] })
        console.log(`🎵 [MUSIC] ===== COMANDO STOP COMPLETADO EXITOSAMENTE =====`)
      } else {
        console.log(`❌ [MUSIC] Error al detener música en servidor ${guildId}`)
        const embed = new EmbedBuilder()
          .setColor("#ff0000")
          .setTitle("❌ Error")
          .setDescription("No se pudo detener la música. Inténtalo de nuevo.")
          .setTimestamp()

        await reply({ embeds: [embed], ephemeral: isInteraction })
      }

    } catch (error) {
      console.error(`❌ [MUSIC] Error en comando stop:`, error)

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

console.log("🎵 [MUSIC] Comando stop cargado correctamente")