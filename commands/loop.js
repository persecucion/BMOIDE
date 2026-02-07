const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")

console.log("🎵 [MUSIC] Cargando comando loop...")

module.exports = {
  name: "loop",
  description: "Controla el modo de repetición de la música",
  cooldown: 3,

  data: new SlashCommandBuilder()
    .setName("loop")
    .setDescription("Controla el modo de repetición de la música")
    .addStringOption(option =>
      option.setName("modo")
        .setDescription("Modo de repetición")
        .setRequired(false)
        .addChoices(
          { name: "Desactivado", value: "off" },
          { name: "Canción", value: "song" },
          { name: "Cola", value: "queue" }
        )
    ),

  async execute(interactionOrMessage, args, client) {
    // Obtener la instancia del musicManager que se pasa desde index.js
    const musicManager = this.musicManager
    
    if (!musicManager) {
      console.error("❌ [MUSIC] musicManager no está disponible en el comando loop")
      return
    }

    const isInteraction = !!interactionOrMessage.isChatInputCommand
    const context = interactionOrMessage

    console.log(`🎵 [MUSIC] ===== COMANDO LOOP EJECUTADO =====`)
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

      // Obtener el modo de loop
      let loopMode
      if (isInteraction) {
        loopMode = context.options.getString("modo")
      } else {
        // Para comandos de prefijo, usar el primer argumento
        loopMode = args[0] ? args[0].toLowerCase() : null
      }

      // Si no se especifica modo, mostrar el actual
      if (loopMode === null || loopMode === undefined) {
        const currentLoop = queueInfo.loop
        const loopText = currentLoop === 0 ? "Desactivado" : currentLoop === 1 ? "Canción" : "Cola"
        const loopEmoji = currentLoop === 0 ? "❌" : currentLoop === 1 ? "🔁" : "🔁"
        
        console.log(`🎵 [MUSIC] Mostrando modo loop actual: ${loopText}`)
        
        const embed = new EmbedBuilder()
          .setColor("#00ff00")
          .setTitle("🔁 Modo Loop Actual")
          .setDescription(`El modo de repetición actual es: **${loopEmoji} ${loopText}**`)
          .addFields(
            { name: "💡 Modos Disponibles", value: "`off` - Desactivado\n`song` - Repetir canción\n`queue` - Repetir cola", inline: false },
            { name: "💡 Uso", value: "`/loop <off/song/queue>` para cambiar el modo", inline: false }
          )
          .setTimestamp()

        return await reply({ embeds: [embed] })
      }

      // Validar modo de loop
      const validModes = ["off", "song", "queue"]
      if (!validModes.includes(loopMode)) {
        console.log(`❌ [MUSIC] Modo de loop inválido: ${loopMode}`)
        const embed = new EmbedBuilder()
          .setColor("#ff0000")
          .setTitle("❌ Modo Inválido")
          .setDescription("El modo de repetición debe ser uno de los siguientes:")
          .addFields(
            { name: "🔁 Modos Válidos", value: "`off` - Desactivado\n`song` - Repetir canción\n`queue` - Repetir cola", inline: false },
            { name: "💡 Ejemplos", value: "`/loop off` - Desactivar loop\n`/loop song` - Repetir canción\n`/loop queue` - Repetir cola", inline: false }
          )
          .setTimestamp()

        return await reply({ embeds: [embed], ephemeral: isInteraction })
      }

      // Para comandos slash, diferir la respuesta
      if (isInteraction) {
        await context.deferReply()
        console.log(`🎵 [MUSIC] Respuesta diferida, procesando comando...`)
      }

      // Convertir modo a número para el sistema de música
      const loopValue = loopMode === "off" ? 0 : loopMode === "song" ? 1 : 2

      // Cambiar el modo de loop
      const success = musicManager.setLoop(guildId, loopValue)

      if (success) {
        console.log(`✅ [MUSIC] Modo loop cambiado a ${loopMode} en servidor ${guildId}`)
        
        const loopText = loopMode === "off" ? "Desactivado" : loopMode === "song" ? "Canción" : "Cola"
        const loopEmoji = loopMode === "off" ? "❌" : loopMode === "song" ? "🔁" : "🔁"
        
        const embed = new EmbedBuilder()
          .setColor("#00ff00")
          .setTitle("🔁 Modo Loop Cambiado")
          .setDescription(`El modo de repetición se ha cambiado a: **${loopEmoji} ${loopText}**`)
          .setTimestamp()

        // Solo agregar thumbnail de la canción actual
        if (queueInfo.currentSong?.thumbnail) {
          embed.setThumbnail(queueInfo.currentSong.thumbnail)
        }

        embed.addFields(
          { name: "🔁 Nuevo Modo", value: `${loopEmoji} ${loopText}`, inline: true },
          { name: "🎵 Canción", value: queueInfo.currentSong?.name || "Desconocida", inline: true },
          { name: "👤 Cambiado por", value: `<@${context.user?.id || context.author?.id}>`, inline: true }
        )
        .addFields({
          name: "💡 Consejo",
          value: "Usa `/loop` sin argumentos para ver el modo actual",
          inline: false
        })
        .addFields({
          name: "📝 Explicación",
          value: getLoopModeDescription(loopValue),
          inline: false
        })

        await reply({ embeds: [embed] })
        console.log(`🎵 [MUSIC] ===== COMANDO LOOP COMPLETADO EXITOSAMENTE =====`)
      } else {
        console.log(`❌ [MUSIC] Error al cambiar modo loop en servidor ${guildId}`)
        const embed = new EmbedBuilder()
          .setColor("#ff0000")
          .setTitle("❌ Error")
          .setDescription("No se pudo cambiar el modo de repetición. Inténtalo de nuevo.")
          .setTimestamp()

        await reply({ embeds: [embed], ephemeral: isInteraction })
      }

    } catch (error) {
      console.error(`❌ [MUSIC] Error en comando loop:`, error)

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

// Función auxiliar para obtener el texto del modo loop
function getLoopModeText(mode) {
  switch (mode) {
    case 0: return "❌ Desactivado"
    case 1: return "🔁 Canción"
    case 2: return "🔁 Cola"
    default: return "❓ Desconocido"
  }
}

// Función auxiliar para obtener la descripción del modo loop
function getLoopModeDescription(mode) {
  switch (mode) {
    case 0: return "La música se reproduce una sola vez y se detiene al finalizar la cola."
    case 1: return "La canción actual se repite indefinidamente hasta que se cambie el modo."
    case 2: return "Toda la cola se repite indefinidamente, creando un bucle infinito."
    default: return "Modo de repetición desconocido."
  }
}

console.log("🎵 [MUSIC] Comando loop cargado correctamente")