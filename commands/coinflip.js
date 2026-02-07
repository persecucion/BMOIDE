const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")

console.log("🪙 [DIVERSION] Cargando comando coinflip...")

module.exports = {
  name: "coinflip",
  description: "Lanza una moneda al aire",
  cooldown: 2,

  data: new SlashCommandBuilder()
    .setName("coinflip")
    .setDescription("Lanza una moneda al aire")
    .addStringOption(option =>
      option.setName("apuesta")
        .setDescription("¿En qué apuestas? (cara o cruz)")
        .setRequired(false)
        .addChoices(
          { name: "🪙 Cara", value: "cara" },
          { name: "🪙 Cruz", value: "cruz" }
        )
    ),

  async execute(interactionOrMessage, args) {
    const isInteraction = !!interactionOrMessage.isChatInputCommand
    const context = interactionOrMessage

    console.log(`🪙 [DIVERSION] ===== COMANDO COINFLIP EJECUTADO =====`)
    console.log(`🪙 [DIVERSION] Usuario: ${context.user?.tag || context.author?.tag}`)
    console.log(`🪙 [DIVERSION] Servidor: ${context.guild.name}`)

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
        console.log(`🪙 [DIVERSION] Respuesta diferida, procesando...`)
      }

      // Obtener la apuesta si existe
      let apuesta = null
      if (isInteraction) {
        apuesta = context.options.getString("apuesta")
      } else if (args.length > 0) {
        const arg = args[0].toLowerCase()
        if (arg === "cara" || arg === "cruz") {
          apuesta = arg
        }
      }

      // Lanzar la moneda
      const resultado = Math.random() < 0.5 ? "cara" : "cruz"
      const emoji = resultado === "cara" ? "🪙" : "🪙"
      
      // Determinar si ganó la apuesta
      let mensajeResultado = ""
      let color = "#ffd700"
      
      if (apuesta) {
        if (apuesta === resultado) {
          mensajeResultado = "🎉 **¡GANASTE!** 🎉"
          color = "#00ff00"
        } else {
          mensajeResultado = "😔 **Perdiste...** 😔"
          color = "#ff6b6b"
        }
      }

      // Crear embed atractivo
      const embed = new EmbedBuilder()
        .setColor(color)
        .setTitle("🪙 **Lanzamiento de Moneda**")
        .setDescription("La moneda gira en el aire...")
        .addFields(
          { 
            name: "🎯 **Resultado**", 
            value: `${emoji} **${resultado.toUpperCase()}**`,
            inline: true 
          }
        )
        .setThumbnail("https://cdn.discordapp.com/emojis/🪙")
        .setFooter({ 
          text: `Lanzado por ${context.user?.tag || context.author?.tag} • BMO` 
        })
        .setTimestamp()

      // Agregar información de la apuesta si existe
      if (apuesta) {
        embed.addFields(
          { 
            name: "💰 **Tu Apuesta**", 
            value: `🪙 **${apuesta.toUpperCase()}`,
            inline: true 
          },
          { 
            name: "📊 **Resultado**", 
            value: mensajeResultado,
            inline: false 
          }
        )
      }

      await reply({ embeds: [embed] })

      console.log(`🪙 [DIVERSION] ===== COMANDO COINFLIP COMPLETADO =====`)

    } catch (error) {
      console.error(`❌ [DIVERSION] Error en comando coinflip:`, error)
      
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

console.log("🪙 [DIVERSION] Comando coinflip cargado correctamente")
