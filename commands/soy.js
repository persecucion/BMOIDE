const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")

console.log("🎲 [DIVERSION] Cargando comando soy...")

module.exports = {
  name: "soy",
  description: "Descubre qué tipo de persona eres o es alguien más",
  cooldown: 3,

  data: new SlashCommandBuilder()
    .setName("soy")
    .setDescription("Descubre qué tipo de persona eres o es alguien más")
    .addUserOption(option =>
      option.setName("usuario")
        .setDescription("El usuario del que quieres saber cómo es")
        .setRequired(false)
    ),

  async execute(interactionOrMessage, args) {
    const isInteraction = !!interactionOrMessage.isChatInputCommand
    const context = interactionOrMessage

    console.log(`🎲 [DIVERSION] ===== COMANDO SOY EJECUTADO =====`)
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

      // Obtener el usuario objetivo
      let targetUser
      if (isInteraction) {
        targetUser = context.options.getUser("usuario") || context.user
      } else {
        const mentionedUser = context.mentions.users.first()
        targetUser = mentionedUser || context.author
      }

      // Array de primeras características (antes del "pero")
      const primerasCaracteristicas = [
        "Un pelón de closet",
        "Un nerd sin remedio",
        "Un antisocial profesional",
        "Un dramático nivel telenovela",
        "Un pesimista certificado",
        "Un adicto al trabajo",
        "Un introvertido extremo",
        "Un adicto al café",
        "Un búho nocturno",
        "Un perfeccionista enfermizo",
        "Un controlador de primera",
        "Un complaciente crónico",
        "Un ansioso de tiempo completo",
        "Un romántico perdido",
        "Un obsesivo de la comida",
        "Un adicto a las redes",
        "Un perezoso nivel experto",
        "Un teórico de conspiraciones",
        "Un caos andante",
        "Un desastre con patas",
        "Un meme viviente",
        "Un tornado emocional",
        "Un extraterrestre social",
        "Un cachorro adulto",
        "Un alma sensible",
        "Un generador de problemas",
        "Un imán de situaciones raras",
        "Un coleccionista de traumas",
        "Un maestro de la procrastinación",
        "Un especialista en sobrepensar",
        "Un experto en meter la pata",
        "Un desorganizado por naturaleza",
        "Un impulsivo sin filtros",
        "Un tímido profesional",
        "Un raro certificado",
        "Un intenso nivel máximo",
        "Un loco funcional",
        "Un bipolar emocional",
        "Un básico sin personalidad",
        "Un amargado de corazón",
        "Un sarcástico profesional",
        "Un chismoso empedernido",
        "Un quejoso de tiempo completo",
        "Un mamón de primera",
        "Un celoso patológico",
        "Un mentiroso compulsivo",
        "Un flojo nivel dios",
        "Un despistado crónico",
        "Un torpe con todo",
        "Un miedoso profesional"
      ]

      // Array de segundas características (después del "pero")
      const segundasCaracteristicas = [
        "buena onda siempre",
        "con mucho estilo",
        "adorable en el fondo",
        "que vale oro",
        "con buen corazón",
        "súper divertido",
        "leal hasta morir",
        "con buenas intenciones",
        "que todos quieren",
        "increíblemente dulce",
        "con sonrisa hermosa",
        "que abraza padrísimo",
        "con humor genial",
        "súper confiable",
        "siempre presente",
        "con energía bonita",
        "genuinamente cariñoso",
        "de corazón dorado",
        "súper talentoso",
        "que hace reír",
        "que ilumina todo",
        "con personalidad única",
        "que mejora todo",
        "súper solidario",
        "con vibra increíble",
        "que todos necesitan",
        "genuinamente amazing",
        "de alma hermosa",
        "que divierte mucho",
        "súper wholesome",
        "que siempre cumple",
        "increíblemente fuerte",
        "que nunca se rinde",
        "con pasión bonita",
        "súper creativo",
        "que inspira bonito",
        "genuinamente bueno",
        "con energía positiva",
        "que todo mejora",
        "súper auténtico",
        "increíblemente fiel",
        "que siempre apoya",
        "con humor perfecto",
        "súper comprensivo",
        "que saca lo mejor",
        "genuinamente tierno",
        "con vibra especial",
        "que atrae bonito",
        "increíblemente real",
        "súper buen amigo"
      ]

      // Seleccionar características aleatorias
      const primera = primerasCaracteristicas[Math.floor(Math.random() * primerasCaracteristicas.length)]
      const segunda = segundasCaracteristicas[Math.floor(Math.random() * segundasCaracteristicas.length)]
      
      const respuestaCompleta = `${primera} **pero** ${segunda}`

      // Crear embed
      const embed = new EmbedBuilder()
        .setColor("#e74c3c")
        .setTitle("🎭 **¿Quién Soy?**")
        .setDescription(`**${targetUser.username}** es...`)
        .addFields(
          { 
            name: "🔮 **Resultado**", 
            value: `*${respuestaCompleta}*`,
            inline: false 
          }
        )
        .setThumbnail(targetUser.displayAvatarURL({ dynamic: true }))
        .setFooter({ 
          text: `Analizado por BMO • ${context.user?.tag || context.author?.tag}` 
        })
        .setTimestamp()

      await reply({ embeds: [embed] })

      console.log(`🎲 [DIVERSION] ===== COMANDO SOY COMPLETADO =====`)

    } catch (error) {
      console.error(`❌ [DIVERSION] Error en comando soy:`, error)
      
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

console.log("🎲 [DIVERSION] Comando soy cargado correctamente")