const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")

console.log("🎵 [MUSIC] Cargando comando leave...")

module.exports = {
  name: "leave",
  description: "Desconecta el bot del canal de voz",
  cooldown: 3,

  data: new SlashCommandBuilder()
    .setName("leave")
    .setDescription("Desconecta el bot del canal de voz"),

  async execute(interactionOrMessage, args, client) {
    // Obtener la instancia del musicManager que se pasa desde index.js
    const musicManager = this.musicManager
    
    if (!musicManager) {
      console.error("❌ [MUSIC] musicManager no está disponible en el comando leave")
      return
    }

    const isInteraction = !!interactionOrMessage.isChatInputCommand
    const context = interactionOrMessage

    console.log(`🎵 [MUSIC] ===== COMANDO LEAVE EJECUTADO =====`)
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

      // Obtener información antes de desconectar
      const voiceChannel = queueInfo.voiceChannel
      const currentSong = queueInfo.currentSong

      // Desconectar el bot
      const success = musicManager.leaveVoiceChannel(guildId)

      if (success) {
        console.log(`✅ [MUSIC] Bot desconectado exitosamente del servidor ${guildId}`)
        
        const embed = new EmbedBuilder()
          .setColor("#ff0000")
          .setTitle("👋 Bot Desconectado")
          .setDescription("Me he desconectado del canal de voz.")
          .setTimestamp()

        // Solo agregar thumbnail de desconexión
        embed.setThumbnail("https://cdn.discordapp.com/emojis/🔌.png")

        embed.addFields(
          { name: "🎙️ Canal", value: voiceChannel?.name || "Desconocido", inline: true },
          { name: "⏹️ Estado", value: "❌ Desconectado", inline: true },
          { name: "👤 Desconectado por", value: `<@${context.user?.id || context.author?.id}>`, inline: true }
        )
        .addFields({
          name: "📊 Estadísticas de Sesión",
          value: `• Canciones reproducidas: ${queueInfo.songsPlayed || 0}\n• Duración total: ${queueInfo.totalDuration && queueInfo.totalDuration > 0 ? musicManager.formatDuration(queueInfo.totalDuration) : "No disponible"}`,
          inline: false
        })
        .addFields({
          name: "💡 Comandos Disponibles",
          value: "`/join` - Reconectarme a un canal\n`/play` - Iniciar nueva sesión\n`/queue` - Ver estado actual",
          inline: false
        })

        await reply({ embeds: [embed] })
        console.log(`🎵 [MUSIC] ===== COMANDO LEAVE COMPLETADO EXITOSAMENTE =====`)
      } else {
        console.log(`❌ [MUSIC] Error al desconectar bot del servidor ${guildId}`)
        const embed = new EmbedBuilder()
          .setColor("#ff0000")
          .setTitle("❌ Error")
          .setDescription("No se pudo desconectar el bot. Inténtalo de nuevo.")
          .setTimestamp()

        await reply({ embeds: [embed], ephemeral: isInteraction })
      }

    } catch (error) {
      console.error(`❌ [MUSIC] Error en comando leave:`, error)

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

console.log("🎵 [MUSIC] Comando leave cargado correctamente")