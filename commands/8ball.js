const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")

console.log("🎲 [DIVERSION] Cargando comando 8ball...")

module.exports = {
  name: "8ball",
  description: "Haz una pregunta y la bola mágica te responderá",
  cooldown: 3,

  data: new SlashCommandBuilder()
    .setName("8ball")
    .setDescription("Haz una pregunta y la bola mágica te responderá")
    .addStringOption(option =>
      option.setName("pregunta")
        .setDescription("La pregunta que quieres hacer")
        .setRequired(true)
    ),

  async execute(interactionOrMessage, args) {
    const isInteraction = !!interactionOrMessage.isChatInputCommand
    const context = interactionOrMessage

    console.log(`🎲 [DIVERSION] ===== COMANDO 8BALL EJECUTADO =====`)
    console.log(`🎲 [DIVERSION] Usuario: ${context.user?.tag || context.author?.tag}`)
    console.log(`🎲 [DIVERSION] Servidor: ${context.guild.name}`)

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
      if (isInteraction) {
        await context.deferReply()
        console.log(`🎲 [DIVERSION] Respuesta diferida, procesando...`)
      }

      // Obtener la pregunta
      let pregunta
      if (isInteraction) {
        pregunta = context.options.getString("pregunta")
      } else {
        pregunta = args.join(" ")
      }

      if (!pregunta) {
        const embed = new EmbedBuilder()
          .setColor("#ff0000")
          .setTitle("❌ Error")
          .setDescription("Debes hacer una pregunta para usar el comando 8ball.")
          .setTimestamp()

        return await reply({ embeds: [embed] })
      }

      // Respuestas de la bola mágica
      const respuestas = [
        "🎯 **Definitivamente sí**",
        "✅ **Sí, sin duda**",
        "👍 **Sí, definitivamente**",
        "🤔 **Probablemente sí**",
        "🔮 **Los signos apuntan a que sí**",
        "❓ **No puedo predecirlo ahora**",
        "🤷 **Mejor no decirte ahora**",
        "⏰ **Concéntrate y pregunta de nuevo**",
        "💭 **No cuentes con ello**",
        "❌ **Mi respuesta es no**",
        "🚫 **Mis fuentes dicen que no**",
        "👎 **Muy dudoso**",
        "😔 **No, definitivamente no**",
        "💔 **No cuentes con ello**",
        "🌪️ **Es muy incierto**",
        "🎭 **La respuesta está en tu corazón**",
        "🌟 **Las estrellas están alineadas a favor**",
        "🌙 **La luna sugiere que sí**",
        "☀️ **El sol brilla sobre tu pregunta**",
        "🌈 **Hay un arcoíris de posibilidades**"
      ]

      // Seleccionar respuesta aleatoria
      const respuesta = respuestas[Math.floor(Math.random() * respuestas.length)]

      // Crear embed atractivo
      const embed = new EmbedBuilder()
        .setColor("#9b59b6")
        .setTitle("🎱 **Bola Mágica 8-Ball**")
        .setDescription("La bola mágica ha escuchado tu pregunta...")
        .addFields(
          { 
            name: "❓ **Tu Pregunta**", 
            value: `*"${pregunta}"*`,
            inline: false 
          },
          { 
            name: "🔮 **Respuesta de la Bola**", 
            value: respuesta,
            inline: false 
          }
        )
        .setThumbnail("https://cdn.discordapp.com/emojis/🎱")
        .setFooter({ 
          text: `Preguntado por ${context.user?.tag || context.author?.tag} • BMO` 
        })
        .setTimestamp()

      await reply({ embeds: [embed] })

      console.log(`🎲 [DIVERSION] ===== COMANDO 8BALL COMPLETADO =====`)

    } catch (error) {
      console.error(`❌ [DIVERSION] Error en comando 8ball:`, error)
      
      const embed = new EmbedBuilder()
        .setColor("#ff0000")
        .setTitle("❌ Error")
        .setDescription(`Error: ${error.message}`)
        .setTimestamp()

      if (isInteraction && context.deferred) {
        await context.editReply({ embeds: [embed], ephemeral: true })
      } else {
        await reply({ embeds: [embed], ephemeral: isInteraction })
      }
    }
  },

  async slashExecute(interaction, client) {
    await this.execute(interaction)
  }
}

console.log("🎲 [DIVERSION] Comando 8ball cargado correctamente")
