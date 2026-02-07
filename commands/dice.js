const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")

console.log("🎲 [DIVERSION] Cargando comando dice...")

module.exports = {
  name: "dice",
  description: "Lanza uno o varios dados",
  cooldown: 2,

  data: new SlashCommandBuilder()
    .setName("dice")
    .setDescription("Lanza uno o varios dados")
    .addIntegerOption(option =>
      option.setName("cantidad")
        .setDescription("Cantidad de dados a lanzar (1-10)")
        .setRequired(false)
        .setMinValue(1)
        .setMaxValue(10)
    )
    .addIntegerOption(option =>
      option.setName("caras")
        .setDescription("Número de caras del dado (4, 6, 8, 10, 12, 20, 100)")
        .setRequired(false)
        .addChoices(
          { name: "4 caras", value: 4 },
          { name: "6 caras", value: 6 },
          { name: "8 caras", value: 8 },
          { name: "10 caras", value: 10 },
          { name: "12 caras", value: 12 },
          { name: "20 caras", value: 20 },
          { name: "100 caras", value: 100 }
        )
    ),

  async execute(interactionOrMessage, args) {
    const isInteraction = !!interactionOrMessage.isChatInputCommand
    const context = interactionOrMessage

    console.log(`🎲 [DIVERSION] ===== COMANDO DICE EJECUTADO =====`)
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

      // Obtener parámetros
      let cantidad = 1
      let caras = 6
      
      if (isInteraction) {
        cantidad = context.options.getInteger("cantidad") || 1
        caras = context.options.getInteger("caras") || 6
      } else if (args.length > 0) {
        const cantidadArg = parseInt(args[0])
        if (!isNaN(cantidadArg) && cantidadArg >= 1 && cantidadArg <= 10) {
          cantidad = cantidadArg
        }
        
        if (args.length > 1) {
          const carasArg = parseInt(args[1])
          if (!isNaN(carasArg) && [4, 6, 8, 10, 12, 20, 100].includes(carasArg)) {
            caras = carasArg
          }
        }
      }

      // Lanzar los dados
      const resultados = []
      let total = 0
      
      for (let i = 0; i < cantidad; i++) {
        const resultado = Math.floor(Math.random() * caras) + 1
        resultados.push(resultado)
        total += resultado
      }

      // Crear embed atractivo
      const embed = new EmbedBuilder()
        .setColor("#3498db")
        .setTitle("🎲 **Lanzamiento de Dados**")
        .setDescription(`Lanzando ${cantidad} dado${cantidad > 1 ? 's' : ''} de ${caras} caras...`)
        .addFields(
          { 
            name: "🎯 **Resultados**", 
            value: resultados.map((r, i) => `**Dado ${i + 1}:** ${r}`).join("\n"),
            inline: true 
          }
        )
        .setThumbnail("https://cdn.discordapp.com/emojis/🎲")
        .setFooter({ 
          text: `Lanzado por ${context.user?.tag || context.author?.tag} • BMO` 
        })
        .setTimestamp()

      // Agregar total si hay más de un dado
      if (cantidad > 1) {
        embed.addFields(
          { 
            name: "📊 **Total**", 
            value: `**${total}**`,
            inline: true 
          }
        )
      }

      // Agregar estadísticas especiales
      if (caras === 20) {
        const critico = resultados.some(r => r === 20)
        const fallo = resultados.some(r => r === 1)
        
        if (critico) {
          embed.addFields({
            name: "⚡ **¡CRÍTICO!**",
            value: "🎉 ¡Has sacado un 20!",
            inline: false
          })
        }
        
        if (fallo) {
          embed.addFields({
            name: "💥 **¡FALLO CRÍTICO!**",
            value: "😵 ¡Has sacado un 1!",
            inline: false
          })
        }
      }

      await reply({ embeds: [embed] })

      console.log(`🎲 [DIVERSION] ===== COMANDO DICE COMPLETADO =====`)

    } catch (error) {
      console.error(`❌ [DIVERSION] Error en comando dice:`, error)
      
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

console.log("🎲 [DIVERSION] Comando dice cargado correctamente")
