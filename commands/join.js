const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")

console.log("🎵 [MUSIC] Cargando comando join...")

module.exports = {
  name: "join",
  description: "Une el bot a tu canal de voz actual",
  cooldown: 3,

  data: new SlashCommandBuilder()
    .setName("join")
    .setDescription("Une el bot a tu canal de voz actual"),

  async execute(interactionOrMessage, args, client) {
    // Obtener la instancia del musicManager que se pasa desde index.js
    const musicManager = this.musicManager
    
    if (!musicManager) {
      console.error("❌ [MUSIC] musicManager no está disponible en el comando join")
      return
    }

    const isInteraction = !!interactionOrMessage.isChatInputCommand
    const context = interactionOrMessage

    console.log(`🎵 [MUSIC] ===== COMANDO JOIN EJECUTADO =====`)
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
      // Verificar si el usuario está en un canal de voz
      const member = context.member
      const voiceChannel = member.voice.channel

      if (!voiceChannel) {
        console.log(`❌ [MUSIC] Usuario no está en un canal de voz`)
        const embed = new EmbedBuilder()
          .setColor("#ff9900")
          .setTitle("📭 No Estás en Voz")
          .setDescription(musicManager.getMessage('notInVoice') || "Debes estar en un canal de voz para usar este comando.")
          .addFields({
            name: "💡 Pasos",
            value: "1. Únete a un canal de voz\n2. Ejecuta `/join` nuevamente",
            inline: false
          })
          .setTimestamp()

        return await reply({ embeds: [embed], ephemeral: isInteraction })
      }

      const guildId = context.guild.id
      const queueInfo = musicManager.getQueueInfo(guildId)

      // Verificar si ya está en un canal de voz
      if (queueInfo && queueInfo.voiceChannel) {
        const currentVoiceChannel = queueInfo.voiceChannel
        if (currentVoiceChannel.id === voiceChannel.id) {
          console.log(`❌ [MUSIC] Bot ya está en el mismo canal de voz`)
          const embed = new EmbedBuilder()
            .setColor("#ff9900")
            .setTitle("🎙️ Ya Estoy Aquí")
            .setDescription(`Ya estoy conectado al canal **${voiceChannel.name}**.`)
            .addFields({
              name: "💡 Consejo",
              value: "Usa `/play` para reproducir música",
              inline: false
            })
            .setTimestamp()

          return await reply({ embeds: [embed], ephemeral: isInteraction })
        } else {
          console.log(`❌ [MUSIC] Bot ya está en otro canal de voz`)
          const embed = new EmbedBuilder()
            .setColor("#ff9900")
            .setTitle("🎙️ Ya Estoy Conectado")
            .setDescription(`Ya estoy conectado al canal **${currentVoiceChannel.name}**.`)
            .addFields({
              name: "💡 Opciones",
              value: "• Usa `/leave` para desconectarme\n• Únete al canal donde estoy\n• Usa `/play` para reproducir música",
              inline: false
            })
            .setTimestamp()

          return await reply({ embeds: [embed], ephemeral: isInteraction })
        }
      }

      // Para comandos slash, diferir la respuesta
      if (isInteraction) {
        await context.deferReply()
        console.log(`🎵 [MUSIC] Respuesta diferida, procesando comando...`)
      }

      // Intentar unirse al canal de voz
      console.log(`🎵 [MUSIC] Intentando unirse al canal: ${voiceChannel.name}`)
      
      // Verificar que el musicManager esté funcionando
      if (!musicManager.isWorking()) {
        throw new Error("MusicManager no está inicializado")
      }

      // Crear una cola vacía para que el bot se una
      const result = await musicManager.play(voiceChannel, "https://www.youtube.com/watch?v=dQw4w9WgXcQ", {
        member: member,
        textChannel: context.channel,
        interaction: isInteraction ? context : null
      })

      if (result.success) {
        console.log(`✅ [MUSIC] Bot unido exitosamente al canal ${voiceChannel.name}`)
        
        const embed = new EmbedBuilder()
          .setColor("#00ff00")
          .setTitle("🎙️ Conectado al Canal de Voz")
          .setDescription(`Me he unido exitosamente al canal **${voiceChannel.name}**.`)
          .setTimestamp()

        // Solo agregar thumbnail de música
        embed.setThumbnail("https://cdn.discordapp.com/emojis/🎵.png")

        embed.addFields(
          { name: "🎙️ Canal", value: voiceChannel.name, inline: true },
          { name: "👥 Usuarios", value: `${voiceChannel.members.size}`, inline: true },
          { name: "👤 Conectado por", value: `<@${context.user?.id || context.author?.id}>`, inline: true }
        )
        .addFields({
          name: "🔊 Estado de Conexión",
          value: "✅ Conectado y listo para música",
          inline: false
        })
        .addFields({
          name: "💡 Comandos Disponibles",
          value: "`/play <música>` - Añadir música\n`/queue` - Ver cola actual\n`/volume` - Ajustar volumen",
          inline: false
        })

        await reply({ embeds: [embed] })
        console.log(`🎵 [MUSIC] ===== COMANDO JOIN COMPLETADO EXITOSAMENTE =====`)
      } else {
        console.log(`❌ [MUSIC] Error al unirse al canal: ${result.error}`)
        const embed = new EmbedBuilder()
          .setColor("#ff0000")
          .setTitle("❌ Error de Conexión")
          .setDescription("No se pudo conectar al canal de voz.")
          .addFields({
            name: "🔍 Posibles Causas",
            value: "• Permisos insuficientes\n• Canal lleno\n• Problemas de conexión",
            inline: false
          })
          .addFields({
            name: "💡 Solución",
            value: "Verifica los permisos e inténtalo de nuevo",
            inline: false
          })
          .setTimestamp()

        await reply({ embeds: [embed], ephemeral: isInteraction })
      }

    } catch (error) {
      console.error(`❌ [MUSIC] Error en comando join:`, error)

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

console.log("🎵 [MUSIC] Comando join cargado correctamente")