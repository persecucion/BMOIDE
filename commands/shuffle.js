const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")

console.log("🎵 [MUSIC] Cargando comando shuffle...")

module.exports = {
  name: "shuffle",
  description: "Mezcla aleatoriamente la cola de música",
  cooldown: 3,

  data: new SlashCommandBuilder()
    .setName("shuffle")
    .setDescription("Mezcla aleatoriamente la cola de música"),

  async execute(interactionOrMessage, args, client) {
    // Obtener la instancia del musicManager que se pasa desde index.js
    const musicManager = this.musicManager
    
    if (!musicManager) {
      console.error("❌ [MUSIC] musicManager no está disponible en el comando shuffle")
      return
    }

    const isInteraction = !!interactionOrMessage.isChatInputCommand
    const context = interactionOrMessage

    console.log(`🎵 [MUSIC] ===== COMANDO SHUFFLE EJECUTADO =====`)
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
        console.log(`❌ [MUSIC] No hay suficientes canciones para mezclar en servidor ${guildId}`)
        const embed = new EmbedBuilder()
          .setColor("#ff9900")
          .setTitle("📭 Sin Suficientes Canciones")
          .setDescription("Se necesitan al menos 2 canciones para mezclar la cola.")
          .addFields({
            name: "💡 Consejo",
            value: "Usa `/play` para añadir más música a la cola",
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

      // Obtener información antes de mezclar
      const currentSong = queueInfo.currentSong
      const queueLength = queueInfo.queueLength

      // Mezclar la cola
      const success = musicManager.shuffle(guildId)

      if (success) {
        console.log(`✅ [MUSIC] Cola mezclada exitosamente en servidor ${guildId}`)
        
        const embed = new EmbedBuilder()
          .setColor("#00ff00")
          .setTitle("🔀 Cola Mezclada")
          .setDescription("La cola de música se ha mezclado aleatoriamente.")
          .setTimestamp()

        // Solo agregar thumbnail de la canción actual
        if (currentSong?.thumbnail) {
          embed.setThumbnail(currentSong.thumbnail)
        }

        embed.addFields(
          { name: "🔀 Estado", value: "✅ Mezclada", inline: true },
          { name: "🎵 Canción Actual", value: currentSong?.name || "Desconocida", inline: true },
          { name: "👤 Mezclada por", value: `<@${context.user?.id || context.author?.id}>`, inline: true }
        )
        .addFields({
          name: "📊 Cola",
          value: `${queueLength} canción${queueLength !== 1 ? "es" : ""} mezclada${queueLength !== 1 ? "s" : ""}`,
          inline: false
        })
        .addFields({
          name: "🎵 Próximas 3 Canciones",
          value: getNextSongsPreview(queueInfo.songs),
          inline: false
        })
        .addFields({
          name: "💡 Consejo",
          value: "Usa `/queue` para ver el nuevo orden de la cola",
          inline: false
        })

        await reply({ embeds: [embed] })
        console.log(`🎵 [MUSIC] ===== COMANDO SHUFFLE COMPLETADO EXITOSAMENTE =====`)
      } else {
        console.log(`❌ [MUSIC] Error al mezclar cola en servidor ${guildId}`)
        const embed = new EmbedBuilder()
          .setColor("#ff0000")
          .setTitle("❌ Error")
          .setDescription("No se pudo mezclar la cola. Inténtalo de nuevo.")
          .setTimestamp()

        await reply({ embeds: [embed], ephemeral: isInteraction })
      }

    } catch (error) {
      console.error(`❌ [MUSIC] Error en comando shuffle:`, error)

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

// Función auxiliar para mostrar las próximas canciones
function getNextSongsPreview(songs) {
  if (!songs || songs.length <= 1) return "No hay más canciones en la cola."
  
  const upcomingSongs = songs.slice(1, 4) // Excluir la actual, mostrar máximo 3
  return upcomingSongs.map((song, index) => 
    `**${index + 1}.** ${song.name}`
  ).join('\n')
}

console.log("🎵 [MUSIC] Comando shuffle cargado correctamente")
