const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")

console.log("🎵 [MUSIC] Cargando comando skip...")

module.exports = {
  name: "skip",
  description: "Salta a la siguiente canción en la cola",
  cooldown: 3,

  data: new SlashCommandBuilder()
    .setName("skip")
    .setDescription("Salta la canción actual o múltiples canciones")
    .addIntegerOption(option =>
      option.setName("cantidad")
        .setDescription("Número de canciones a saltar (opcional)")
        .setRequired(false)
        .setMinValue(1)
    ),

  async execute(interactionOrMessage, args, client) {
    // Obtener la instancia del musicManager que se pasa desde index.js
    const musicManager = this.musicManager
    
    if (!musicManager) {
      console.error("❌ [MUSIC] musicManager no está disponible en el comando skip")
      return
    }

    const isInteraction = !!interactionOrMessage.isChatInputCommand
    const context = interactionOrMessage

    console.log(`🎵 [MUSIC] ===== COMANDO SKIP EJECUTADO =====`)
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
        console.log(`❌ [MUSIC] No hay más canciones en la cola en servidor ${guildId}`)
        const embed = new EmbedBuilder()
          .setColor("#ff9900")
          .setTitle("📭 Sin Más Canciones")
          .setDescription("No hay más canciones en la cola para saltar.")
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

      // Obtener cantidad de canciones a saltar
      let skipAmount = 1
      
      if (isInteraction) {
        skipAmount = context.options.getInteger("cantidad") || 1
      } else if (args.length > 0) {
        const arg = parseInt(args[0])
        if (!isNaN(arg) && arg > 0) {
          skipAmount = arg
        }
      }

      // Validar que no se salten más canciones de las disponibles
      if (skipAmount >= queueInfo.songs.length) {
        console.log(`❌ [MUSIC] No se pueden saltar ${skipAmount} canciones, solo hay ${queueInfo.songs.length} en la cola`)
        const embed = new EmbedBuilder()
          .setColor("#ff0000")
          .setTitle("❌ Cantidad Inválida")
          .setDescription(`No se pueden saltar ${skipAmount} canciones.`)
          .addFields({
            name: "📊 Cola Actual",
            value: `Total: ${queueInfo.songs.length} canción${queueInfo.songs.length !== 1 ? "es" : ""}`,
            inline: false
          })
          .setTimestamp()

        return await reply({ embeds: [embed], ephemeral: isInteraction })
      }

      // Obtener información de la canción actual antes de saltar
      const currentSong = queueInfo.currentSong
      const nextSong = queueInfo.songs[skipAmount] // La canción después de saltar

      // Saltar canciones
      let success
      if (skipAmount === 1) {
        success = musicManager.skip(guildId)
      } else {
        // Para saltar múltiples canciones, usar el método jump
        success = await musicManager.jump(guildId, skipAmount)
      }

      if (success) {
        console.log(`✅ [MUSIC] Canción saltada exitosamente en servidor ${guildId}`)
        
        const embed = new EmbedBuilder()
          .setColor("#00ff00")
          .setTitle("⏭️ Canción Saltada")
          .setDescription(skipAmount === 1 
            ? "Se ha saltado a la siguiente canción." 
            : `Se han saltado ${skipAmount} canciones.`)
          .setTimestamp()

        // Solo agregar thumbnail de la siguiente canción
        if (nextSong?.thumbnail) {
          embed.setThumbnail(nextSong.thumbnail)
        }

        embed.addFields(
          { name: "⏭️ Saltada", value: currentSong?.name || "Desconocida", inline: true },
          { name: "🎵 Siguiente", value: nextSong?.name || "Desconocida", inline: true },
          { name: "👤 Solicitado por", value: `<@${context.user?.id || context.author?.id}>`, inline: true }
        )
        .addFields({
          name: "📊 Cola",
          value: `${queueInfo.songs.length - 1} canción${queueInfo.songs.length - 1 !== 1 ? "es" : ""} restante${queueInfo.songs.length - 1 !== 1 ? "s" : ""}`,
          inline: false
        })
        .addFields({
          name: "⏰ Hora de Skip",
          value: new Date().toLocaleTimeString(),
          inline: true
        })

        await reply({ embeds: [embed] })
        console.log(`🎵 [MUSIC] ===== COMANDO SKIP COMPLETADO EXITOSAMENTE =====`)
      } else {
        console.log(`❌ [MUSIC] Error al saltar canción en servidor ${guildId}`)
        const embed = new EmbedBuilder()
          .setColor("#ff0000")
          .setTitle("❌ Error")
          .setDescription("No se pudo saltar la canción. Inténtalo de nuevo.")
          .setTimestamp()

        await reply({ embeds: [embed], ephemeral: isInteraction })
      }

    } catch (error) {
      console.error(`❌ [MUSIC] Error en comando skip:`, error)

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

console.log("🎵 [MUSIC] Comando skip cargado correctamente")