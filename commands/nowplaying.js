const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js")

console.log("🎵 [MUSIC] Cargando comando nowplaying...")

module.exports = {
  name: "nowplaying",
  description: "Muestra la canción que se está reproduciendo actualmente",
  cooldown: 3,

  data: new SlashCommandBuilder()
    .setName("nowplaying")
    .setDescription("Muestra la canción que se está reproduciendo actualmente"),

  async execute(interactionOrMessage, args, client) {
    // Obtener la instancia del musicManager que se pasa desde index.js
    const musicManager = this.musicManager
    
    if (!musicManager) {
      console.error("❌ [MUSIC] musicManager no está disponible en el comando nowplaying")
      return
    }

    const isInteraction = !!interactionOrMessage.isChatInputCommand
    const context = interactionOrMessage

    console.log(`🎵 [MUSIC] ===== COMANDO NOWPLAYING EJECUTADO =====`)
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

      const currentSong = queueInfo.currentSong
      if (!currentSong) {
        console.log(`❌ [MUSIC] No hay canción actual en servidor ${guildId}`)
        const embed = new EmbedBuilder()
          .setColor("#ff9900")
          .setTitle("📭 Sin Canción")
          .setDescription("No hay canción reproduciéndose actualmente.")
          .setTimestamp()

        return await reply({ embeds: [embed], ephemeral: isInteraction })
      }

      // Para comandos slash, diferir la respuesta
      if (isInteraction) {
        await context.deferReply()
        console.log(`🎵 [MUSIC] Respuesta diferida, procesando comando...`)
      }

      // Crear embed de now playing con foto hermosa
      const embed = new EmbedBuilder()
        .setColor("#00ff00")
        .setTitle("🎵 Reproduciendo Ahora")
        .setDescription(`**${currentSong.name}**`)
        .setTimestamp()

      // Solo agregar thumbnail si está disponible
      if (currentSong.thumbnail) {
        embed.setThumbnail(currentSong.thumbnail)
      }

      // Información completa de la canción (como el bot original)
      const fields = []

      // Volumen
      fields.push({
        name: "🔊 Volumen",
        value: `\`${queueInfo.volume}%\``,
        inline: true
      })

      // Duración
      if (currentSong.duration) {
        fields.push({
          name: "⏱️ Duración",
          value: `\`${musicManager.formatDuration(currentSong.duration)}\``,
          inline: true
        })
      }

      // URL
      if (currentSong.url) {
        fields.push({
          name: "🔗 Enlace",
          value: `[Ver Original](${currentSong.url})`,
          inline: false
        })
      }

      // Modo de loop
      const loopMode = queueInfo.loop === 0 ? "Desactivado" : 
                      queueInfo.loop === 1 ? "Esta Canción" : 
                      queueInfo.loop === 2 ? "Toda la Cola" : "Desconocido"
      
      fields.push({
        name: "🔁 Modo Loop",
        value: `\`${loopMode}\``,
        inline: true
      })

      // Filtros (si están disponibles)
      if (queueInfo.filters && queueInfo.filters.length > 0) {
        fields.push({
          name: "🎛️ Filtros",
          value: `\`${queueInfo.filters.join(', ')}\``,
          inline: true
        })
      } else {
        fields.push({
          name: "🎛️ Filtros",
          value: "`Desactivados`",
          inline: true
        })
      }

      // Usuario que añadió la canción
      if (currentSong.user) {
        fields.push({
          name: "👤 Añadido por",
          value: `<@${currentSong.user.id}>`,
          inline: true
        })
      }

      if (currentSong.uploader?.name) {
        fields.push({
          name: "👤 Canal",
          value: currentSong.uploader.name,
          inline: true
        })
      }

      if (queueInfo.isPlaying !== undefined) {
        fields.push({
          name: "🎵 Estado",
          value: queueInfo.isPlaying ? "▶️ Reproduciendo" : "⏸️ Pausado",
          inline: true
        })
      }

      if (queueInfo.volume !== undefined) {
        fields.push({
          name: "🔊 Volumen",
          value: `${queueInfo.volume}%`,
          inline: true
        })
      }

      if (queueInfo.loop !== undefined) {
        const loopText = queueInfo.loop === 0 ? "❌ Desactivado" : 
                        queueInfo.loop === 1 ? "🔁 Canción" : "🔁 Cola"
        fields.push({
          name: "🔁 Loop",
          value: loopText,
          inline: true
        })
      }

      if (queueInfo.queueLength > 1) {
        fields.push({
          name: "📊 Cola",
          value: `${queueInfo.queueLength - 1} canción${queueInfo.queueLength - 1 !== 1 ? "es" : ""} en espera`,
          inline: true
        })
      }

      embed.addFields(fields)

      // Agregar URL si está disponible
      if (currentSong.url) {
        embed.addFields({
          name: "🔗 Enlaces",
          value: `[Ver en YouTube](${currentSong.url})`,
          inline: false
        })
      }

      // Botones de control
      const controlRow = new ActionRowBuilder()
        .addComponents(
          new ButtonBuilder()
            .setCustomId(`pause_${guildId}`)
            .setLabel(queueInfo.isPlaying ? "⏸️ Pausar" : "▶️ Reanudar")
            .setStyle(queueInfo.isPlaying ? ButtonStyle.Primary : ButtonStyle.Success),
          new ButtonBuilder()
            .setCustomId(`skip_${guildId}`)
            .setLabel("⏭️ Siguiente")
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(queueInfo.queueLength <= 1),
          new ButtonBuilder()
            .setCustomId(`stop_${guildId}`)
            .setLabel("⏹️ Detener")
            .setStyle(ButtonStyle.Danger),
          new ButtonBuilder()
            .setCustomId(`queue_${guildId}`)
            .setLabel("📋 Ver Cola")
            .setStyle(ButtonStyle.Secondary)
        )

      await reply({ 
        embeds: [embed],
        components: [controlRow]
      })

      console.log(`✅ [MUSIC] Now playing mostrado exitosamente para servidor ${guildId}`)
      console.log(`🎵 [MUSIC] ===== COMANDO NOWPLAYING COMPLETADO EXITOSAMENTE =====`)

    } catch (error) {
      console.error(`❌ [MUSIC] Error en comando nowplaying:`, error)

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

// Función auxiliar para crear barra de progreso visual
function createProgressBar(percent) {
  const filled = Math.round(percent / 10)
  const empty = 10 - filled
  
  const filledBar = "█".repeat(filled)
  const emptyBar = "░".repeat(empty)
  
  return `${filledBar}${emptyBar} ${percent}%`
}

console.log("🎵 [MUSIC] Comando nowplaying cargado correctamente")
