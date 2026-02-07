const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")

console.log("🎵 [MUSIC] Cargando comando remove...")

module.exports = {
  name: "remove",
  description: "Remueve una canción específica de la cola",
  cooldown: 3,

  data: new SlashCommandBuilder()
    .setName("remove")
    .setDescription("Remueve una canción específica de la cola")
    .addIntegerOption(option =>
      option.setName("posicion")
        .setDescription("Posición de la canción a remover (1, 2, 3...)")
        .setRequired(true)
        .setMinValue(1)
    ),

  async execute(interactionOrMessage, args, client) {
    // Obtener la instancia del musicManager que se pasa desde index.js
    const musicManager = this.musicManager
    
    if (!musicManager) {
      console.error("❌ [MUSIC] musicManager no está disponible en el comando remove")
      return
    }

    const isInteraction = !!interactionOrMessage.isChatInputCommand
    const context = interactionOrMessage

    console.log(`🎵 [MUSIC] ===== COMANDO REMOVE EJECUTADO =====`)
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

      // Obtener la posición de la canción a remover
      let position
      if (isInteraction) {
        position = context.options.getInteger("posicion")
      } else {
        // Para comandos de prefijo, usar el primer argumento
        position = args[0] ? parseInt(args[0]) : null
      }

      if (!position || isNaN(position)) {
        console.log(`❌ [MUSIC] Posición inválida: ${position}`)
        const embed = new EmbedBuilder()
          .setColor("#ff0000")
          .setTitle("❌ Posición Inválida")
          .setDescription("Debes especificar una posición válida.")
          .addFields({
            name: "💡 Uso",
            value: "`/remove <posición>` donde posición es un número (1, 2, 3...)",
            inline: false
          })
          .addFields({
            name: "💡 Ejemplos",
            value: "`/remove 2` - Remover la segunda canción\n`/remove 5` - Remover la quinta canción",
            inline: false
          })
          .setTimestamp()

        return await reply({ embeds: [embed], ephemeral: isInteraction })
      }

      // Validar que la posición sea válida
      if (position < 1 || position >= queueInfo.songs.length) {
        console.log(`❌ [MUSIC] Posición fuera de rango: ${position}`)
        const embed = new EmbedBuilder()
          .setColor("#ff0000")
          .setTitle("❌ Posición Fuera de Rango")
          .setDescription(`La posición debe estar entre **1** y **${queueInfo.songs.length - 1}**.`)
          .addFields({
            name: "📊 Cola Actual",
            value: `Total: ${queueInfo.songs.length} canción${queueInfo.songs.length !== 1 ? "es" : ""}`,
            inline: false
          })
          .addFields({
            name: "💡 Nota",
            value: "La posición 1 es la canción actual (no se puede remover)",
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

      // Obtener información de la canción antes de removerla
      const songToRemove = queueInfo.songs[position]
      const songName = songToRemove?.name || "Desconocida"

      // Remover la canción
      const success = musicManager.removeSong(guildId, position)

      if (success) {
        console.log(`✅ [MUSIC] Canción removida exitosamente en servidor ${guildId}`)
        
        const embed = new EmbedBuilder()
          .setColor("#00ff00")
          .setTitle("🗑️ Canción Removida")
          .setDescription(`La canción se ha removido de la cola.`)
          .setTimestamp()

        // Solo agregar thumbnail de la canción removida
        if (songToRemove?.thumbnail) {
          embed.setThumbnail(songToRemove.thumbnail)
        }

        embed.addFields(
          { name: "🗑️ Removida", value: songName, inline: true },
          { name: "📊 Posición", value: `#${position}`, inline: true },
          { name: "👤 Removida por", value: `<@${context.user?.id || context.author?.id}>`, inline: true }
        )
        .addFields({
          name: "⏱️ Duración",
          value: songToRemove.duration ? musicManager.formatDuration(songToRemove.duration) : "Desconocida",
          inline: true
        })
        .addFields({
          name: "📋 Cola Restante",
          value: `${queueInfo.songs.length - 2} canción${queueInfo.songs.length - 2 !== 1 ? "es" : ""}`,
          inline: false
        })
        .addFields({
          name: "💡 Comandos Disponibles",
          value: "`/queue` - Ver cola actualizada\n`/play` - Añadir más música\n`/skip` - Siguiente canción",
          inline: false
        })

        await reply({ embeds: [embed] })
        console.log(`🎵 [MUSIC] ===== COMANDO REMOVE COMPLETADO EXITOSAMENTE =====`)
      } else {
        console.log(`❌ [MUSIC] Error al remover canción en servidor ${guildId}`)
        const embed = new EmbedBuilder()
          .setColor("#ff0000")
          .setTitle("❌ Error")
          .setDescription("No se pudo remover la canción. Inténtalo de nuevo.")
          .setTimestamp()

        await reply({ embeds: [embed], ephemeral: isInteraction })
      }

    } catch (error) {
      console.error(`❌ [MUSIC] Error en comando remove:`, error)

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

console.log("🎵 [MUSIC] Comando remove cargado correctamente")