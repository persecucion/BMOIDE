const { SlashCommandBuilder, EmbedBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } = require("discord.js")

console.log("🎵 [MUSIC] Cargando comando save...")

module.exports = {
  name: "save",
  description: "Guarda la canción actual para uso posterior",
  cooldown: 3,

  data: new SlashCommandBuilder()
    .setName("save")
    .setDescription("Guarda la canción actual para uso posterior"),

  async execute(interactionOrMessage, args, client) {
    // Obtener la instancia del musicManager que se pasa desde index.js
    const musicManager = this.musicManager
    
    if (!musicManager) {
      console.error("❌ [MUSIC] musicManager no está disponible en el comando save")
      return
    }

    const isInteraction = !!interactionOrMessage.isChatInputCommand
    const context = interactionOrMessage

    console.log(`🎵 [MUSIC] ===== COMANDO SAVE EJECUTADO =====`)
    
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

    // Solo comandos slash pueden usar modales
    if (!isInteraction) {
      const embed = new EmbedBuilder()
        .setColor("#ff9900")
        .setTitle("⚠️ Comando Solo Slash")
        .setDescription("Este comando solo funciona con comandos slash (`/save`).")
        .addFields({
          name: "💡 Uso",
          value: "Usa `/save` para guardar la canción actual",
          inline: false
        })
        .setTimestamp()

      return await context.reply({ embeds: [embed], ephemeral: true })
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
          .addFields(
            { name: "👤 Solicitado por", value: `<@${context.user?.id || context.author?.id}>`, inline: true }
          )
          .addFields({
            name: "💡 Consejo",
            value: "Usa `/play` para añadir música a la cola",
            inline: false
          })
          .addFields({
            name: "💡 Comandos Disponibles",
            value: "`/play` - Añadir música\n`/queue` - Ver cola actual\n`/nowplaying` - Ver canción actual",
            inline: false
          })
          .setTimestamp()

        return await context.reply({ embeds: [embed], ephemeral: true })
      }

      const currentSong = queueInfo.currentSong
      if (!currentSong) {
        console.log(`❌ [MUSIC] No hay canción actual en servidor ${guildId}`)
        const embed = new EmbedBuilder()
          .setColor("#ff9900")
          .setTitle("📭 Sin Canción")
          .setDescription("No hay canción reproduciéndose actualmente.")
          .setTimestamp()

        return await context.reply({ embeds: [embed], ephemeral: true })
      }

      // Crear modal para guardar la canción
      const modal = new ModalBuilder()
        .setCustomId("saveSongModal")
        .setTitle("💾 Guardar Canción")

      const songNameInput = new TextInputBuilder()
        .setCustomId("songName")
        .setLabel("Nombre de la Canción")
        .setValue(currentSong.name)
        .setRequired(true)
        .setStyle(TextInputStyle.Short)
        .setMaxLength(100)

      const playlistInput = new TextInputBuilder()
        .setCustomId("playlist")
        .setLabel("Nombre de la Playlist (opcional)")
        .setPlaceholder("Mi Playlist Favorita")
        .setRequired(false)
        .setStyle(TextInputStyle.Short)
        .setMaxLength(50)

      const notesInput = new TextInputBuilder()
        .setCustomId("notes")
        .setLabel("Notas (opcional)")
        .setPlaceholder("Canción favorita, para fiestas, etc.")
        .setRequired(false)
        .setStyle(TextInputStyle.Paragraph)
        .setMaxLength(200)

      const firstRow = new ActionRowBuilder().addComponents(songNameInput)
      const secondRow = new ActionRowBuilder().addComponents(playlistInput)
      const thirdRow = new ActionRowBuilder().addComponents(notesInput)

      modal.addComponents(firstRow, secondRow, thirdRow)

      // Mostrar el modal
      await context.showModal(modal)
      console.log(`🎵 [MUSIC] Modal mostrado para guardar canción en servidor ${guildId}`)

    } catch (error) {
      console.error(`❌ [MUSIC] Error en comando save:`, error)

      const embed = new EmbedBuilder()
        .setColor("#ff0000")
        .setTitle("❌ Error")
        .setDescription(`Error inesperado: ${error.message}`)
        .setTimestamp()

      await context.reply({ embeds: [embed], ephemeral: true })
    }
  },

  async slashExecute(interaction, client) {
    await this.execute(interaction, null, client)
  },
}

console.log("🎵 [MUSIC] Comando save cargado correctamente")
