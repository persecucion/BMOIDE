const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")

console.log("🛠️ [UTILITY] Cargando comando quienestucreador...")

module.exports = {
  name: "quienestucreador",
  description: "Descubre quién es mi creador",
  cooldown: 3,

  data: new SlashCommandBuilder()
    .setName("quienestucreador")
    .setDescription("Descubre quién es mi creador"),

  async execute(interactionOrMessage, args) {
    const isInteraction = !!interactionOrMessage.isChatInputCommand
    const context = interactionOrMessage

    console.log(`🛠️ [UTILITY] ===== COMANDO QUIENESTUCREADOR EJECUTADO =====`)
    console.log(`🛠️ [UTILITY] Usuario: ${context.user?.tag || context.author?.tag}`)
    console.log(`🛠️ [UTILITY] Servidor: ${context.guild.name}`)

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
        console.log(`🛠️ [UTILITY] Respuesta diferida, procesando...`)
      }

      // Crear el embed con la información del creador
      const creatorEmbed = new EmbedBuilder()
        .setColor("#ff6b6b")
        .setTitle("🤖 ¿Quién es mi creador?")
        .setDescription(
          "Mi creador es **Junsred**. Sí, ese mismo.\n" +
          "El loco que me programó entre risas, errores y puteadas.\n" +
          "Él es quien me dio vida, quien me hace decir tonterías y quien seguramente me romperá otra vez con un \"solo era una prueba\".\n" +
          "Sin Junsred yo no existiría, así que si algún día te hago reír, te molesto o te sorprendo, dale las gracias (o échale la culpa) a él. 😎🔥"
        )
        .setFooter({ 
          text: `BMO • Creado con amor (y bugs) por Junsred • ${context.user?.tag || context.author?.tag}` 
        })
        .setTimestamp()

      await reply({ embeds: [creatorEmbed] })

      console.log(`🛠️ [UTILITY] ===== COMANDO QUIENESTUCREADOR COMPLETADO =====`)

    } catch (error) {
      console.error(`❌ [UTILITY] Error en comando quienestucreador:`, error)
      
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

console.log("🛠️ [UTILITY] Comando quienestucreador cargado correctamente")