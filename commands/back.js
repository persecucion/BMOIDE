const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")

console.log("🎵 [MUSIC] Cargando comando back...")

module.exports = {
  name: "back",
  description: "Reproduce la canción anterior",
  cooldown: 3,

  data: new SlashCommandBuilder()
    .setName("back")
    .setDescription("Reproduce la canción anterior"),

  async execute(interactionOrMessage, args, client) {
    // Obtener la instancia del musicManager que se pasa desde index.js
    const musicManager = this.musicManager
    
    if (!musicManager) {
      console.error("❌ [MUSIC] musicManager no está disponible en el comando back")
      return
    }

    const isInteraction = !!interactionOrMessage.isChatInputCommand
    const context = interactionOrMessage

    console.log(`🎵 [MUSIC] ===== COMANDO BACK EJECUTADO =====`)
    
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

      // Obtener información de la canción actual antes de retroceder
      const currentSong = queueInfo.currentSong

      // Retroceder a la canción anterior
      const success = await musicManager.previous(guildId)

      if (success) {
        console.log(`✅ [MUSIC] Retrocedido exitosamente en servidor ${guildId}`)
        
        const embed = new EmbedBuilder()
          .setColor("#00ff00")
          .setTitle("⏮️ Retrocedido")
          .setDescription("Se ha retrocedido a la canción anterior.")
          .setTimestamp()

        // Solo agregar thumbnail si está disponible
        if (currentSong?.thumbnail) {
          embed.setThumbnail(currentSong.thumbnail)
        }

        embed.addFields(
          { name: "🎵 Canción Anterior", value: currentSong.name, inline: true },
          { name: "👤 Solicitado por", value: `<@${context.user?.id || context.author?.id}>`, inline: true }
        )
        .addFields({
          name: "⏱️ Duración",
          value: currentSong.duration ? musicManager.formatDuration(currentSong.duration) : "Desconocida",
          inline: true
        })
        .addFields({
          name: "💡 Comandos Disponibles",
          value: "`/nowplaying` - Ver canción actual\n`/queue` - Ver cola\n`/skip` - Siguiente canción",
          inline: false
        })

        await reply({ embeds: [embed] })
        console.log(`🎵 [MUSIC] ===== COMANDO BACK COMPLETADO EXITOSAMENTE =====`)
      } else {
        console.log(`❌ [MUSIC] Error al retroceder en servidor ${guildId}`)
        const embed = new EmbedBuilder()
          .setColor("#ff0000")
          .setTitle("❌ Error")
          .setDescription("No se pudo retroceder. No hay canciones anteriores disponibles.")
          .setTimestamp()

        await reply({ embeds: [embed], ephemeral: isInteraction })
      }

    } catch (error) {
      console.error(`❌ [MUSIC] Error en comando back:`, error)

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

console.log("🎵 [MUSIC] Comando back cargado correctamente")
