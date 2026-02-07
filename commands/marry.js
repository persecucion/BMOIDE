const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js")
const commandHelper = require("../utils/commandHelper")
const { isBlocked } = require('../utils/blockedManager');
const fs = require("fs")
const path = require("path")

// Ruta al archivo de matrimonios
const marriagesFilePath = path.join(__dirname, "../data/marriages.json")

// Función para cargar los datos de matrimonios
function loadMarriages() {
  try {
    if (fs.existsSync(marriagesFilePath)) {
      const data = fs.readFileSync(marriagesFilePath, "utf8")
      return JSON.parse(data)
    }
  } catch (error) {
    console.error("Error al cargar los matrimonios:", error)
  }
  return { marriages: {} }
}

// Función para guardar los datos de matrimonios
function saveMarriages(data) {
  try {
    fs.writeFileSync(marriagesFilePath, JSON.stringify(data, null, 2))
    return true
  } catch (error) {
    console.error("Error al guardar los matrimonios:", error)
    return false
  }
}

// Función para verificar si un usuario ya está casado
function isMarried(userId) {
  const data = loadMarriages()
  return data.marriages[userId] !== undefined
}

// Función para obtener el cónyuge de un usuario
function getSpouse(userId) {
  const data = loadMarriages()
  return data.marriages[userId]
}

// Función para crear un matrimonio
function createMarriage(userId1, userId2, date) {
  const data = loadMarriages()
  data.marriages[userId1] = {
    spouseId: userId2,
    date: date
  }
  data.marriages[userId2] = {
    spouseId: userId1,
    date: date
  }
  return saveMarriages(data)
}

// Función para divorciar a una pareja
function divorce(userId1, userId2) {
  const data = loadMarriages()
  if (data.marriages[userId1] && data.marriages[userId2]) {
    delete data.marriages[userId1]
    delete data.marriages[userId2]
    return saveMarriages(data)
  }
  return false
}

module.exports = {
  name: "marry",
  description: "¡Propón matrimonio a alguien!",
  cooldown: 10,
  data: new SlashCommandBuilder()
    .setName("marry")
    .setDescription("¡Propón matrimonio a alguien!")
    .addUserOption((option) => option.setName("usuario").setDescription("Usuario al que proponer matrimonio").setRequired(true)),

  async execute(message, args, client) {
    const target = message.mentions.members?.first()
    if (!target) {
      return message.reply("¡Por favor menciona a alguien para proponer matrimonio!")
    }
    
    // Verificar si el usuario se está proponiendo a sí mismo
    if (target.id === message.author.id) {
      return message.reply("¡No puedes casarte contigo mismo!")
    }
    
    // Verificar si hay bloqueos entre usuarios
    if (isBlocked(message.author.id, target.id)) {
      return message.reply(`[❌] Has bloqueado al usuario ${target.user.tag}, por lo tanto no puedes proponerle matrimonio.`)
    }
    if (isBlocked(target.id, message.author.id)) {
      return message.reply(`[❌] No puedes proponer matrimonio a ${target.user.tag} porque te ha bloqueado.`)
    }
    
    // Verificar si alguno de los usuarios ya está casado
    if (isMarried(message.author.id)) {
      const spouseId = getSpouse(message.author.id).spouseId
      const spouse = await client.users.fetch(spouseId).catch(() => null)
      const spouseName = spouse ? spouse.tag : "alguien"
      return message.reply(`[❌] Ya estás casado/a con ${spouseName}. Debes divorciarte primero.`)
    }
    
    if (isMarried(target.id)) {
      const spouseId = getSpouse(target.id).spouseId
      const spouse = await client.users.fetch(spouseId).catch(() => null)
      const spouseName = spouse ? spouse.tag : "alguien"
      return message.reply(`[❌] ${target.user.tag} ya está casado/a con ${spouseName}.`)
    }
    
    // Obtener un GIF de manera segura
    const gifUrl = commandHelper.safeGetGif("marry") || "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExcDdtY2JkOGx5NnBnaDI5bWJxcnVlcWFxcnl6YnB0ZWFyYnJ1aXFtdCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/xT0BKk9tNiJvrQzxC0/giphy.gif"
    
    const embed = new EmbedBuilder()
      .setColor("#FF69B4")
      .setDescription(`💍 ${message.author} le propone matrimonio a ${target}! ¿Aceptas?`)
      .setImage(gifUrl)
      .setTimestamp()
    
    // Añadir botones para aceptar o rechazar
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`respond_marry_accept_${message.author.id}_${target.id}`)
        .setLabel("Aceptar")
        .setStyle(ButtonStyle.Success)
        .setEmoji("💍"),
      new ButtonBuilder()
        .setCustomId(`respond_marry_reject_${message.author.id}_${target.id}`)
        .setLabel("Rechazar")
        .setStyle(ButtonStyle.Danger)
        .setEmoji("💔")
    )
    
    await message.reply({ embeds: [embed], components: [row] })
  },

  async slashExecute(interaction, client) {
    const target = interaction.options.getUser("usuario")
    
    // Verificar si el usuario se está proponiendo a sí mismo
    if (target.id === interaction.user.id) {
      return interaction.reply({ content: "¡No puedes casarte contigo mismo!", ephemeral: true })
    }
    
    // Verificar si hay bloqueos entre usuarios
    if (isBlocked(interaction.user.id, target.id)) {
      return interaction.reply({ content: `[❌] Has bloqueado al usuario ${target.tag}, por lo tanto no puedes proponerle matrimonio.`, ephemeral: true })
    }
    if (isBlocked(target.id, interaction.user.id)) {
      return interaction.reply({ content: `[❌] No puedes proponer matrimonio a ${target.tag} porque te ha bloqueado.`, ephemeral: true })
    }
    
    // Verificar si alguno de los usuarios ya está casado
    if (isMarried(interaction.user.id)) {
      const spouseId = getSpouse(interaction.user.id).spouseId
      const spouse = await client.users.fetch(spouseId).catch(() => null)
      const spouseName = spouse ? spouse.tag : "alguien"
      return interaction.reply({ content: `[❌] Ya estás casado/a con ${spouseName}. Debes divorciarte primero.`, ephemeral: true })
    }
    
    if (isMarried(target.id)) {
      const spouseId = getSpouse(target.id).spouseId
      const spouse = await client.users.fetch(spouseId).catch(() => null)
      const spouseName = spouse ? spouse.tag : "alguien"
      return interaction.reply({ content: `[❌] ${target.tag} ya está casado/a con ${spouseName}.`, ephemeral: true })
    }
    
    // Obtener un GIF de manera segura
    const gifUrl = commandHelper.safeGetGif("marry") || "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExcDdtY2JkOGx5NnBnaDI5bWJxcnVlcWFxcnl6YnB0ZWFyYnJ1aXFtdCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/xT0BKk9tNiJvrQzxC0/giphy.gif"
    
    const embed = new EmbedBuilder()
      .setColor("#FF69B4")
      .setDescription(`💍 ${interaction.user} le propone matrimonio a ${target}! ¿Aceptas?`)
      .setImage(gifUrl)
      .setTimestamp()
    
    // Añadir botones para aceptar o rechazar
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`respond_marry_accept_${interaction.user.id}_${target.id}`)
        .setLabel("Aceptar")
        .setStyle(ButtonStyle.Success)
        .setEmoji("💍"),
      new ButtonBuilder()
        .setCustomId(`respond_marry_reject_${interaction.user.id}_${target.id}`)
        .setLabel("Rechazar")
        .setStyle(ButtonStyle.Danger)
        .setEmoji("💔")
    )
    
    await interaction.reply({ embeds: [embed], components: [row] })
  },

  async handleButton(interaction, senderId, client) {
    try {
      // Determinar qué acción se está realizando (aceptar o rechazar)
      const customIdParts = interaction.customId.split("_")
      const action = customIdParts[2] // accept o reject
      const targetId = customIdParts[4] // ID del usuario objetivo
      
      // Verificar que el usuario que hace clic es el objetivo de la propuesta
      if (interaction.user.id !== targetId) {
        return interaction.reply({
          content: "Solo la persona a la que se propuso matrimonio puede responder.",
          ephemeral: true
        })
      }
      
      // Obtener el remitente
      const sender = await client.users.fetch(senderId).catch(() => null)
      if (!sender) {
        return interaction.reply({
          content: "Usuario desconocido.",
          ephemeral: true
        })
      }
      
      // Deshabilitar ambos botones inmediatamente para evitar clics múltiples
      const disabledRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`responded_marry_accept_${senderId}_${interaction.user.id}`)
          .setLabel("Aceptar")
          .setStyle(ButtonStyle.Success)
          .setEmoji("💍")
          .setDisabled(true),
        new ButtonBuilder()
          .setCustomId(`responded_marry_reject_${senderId}_${interaction.user.id}`)
          .setLabel("Rechazar")
          .setStyle(ButtonStyle.Danger)
          .setEmoji("💔")
          .setDisabled(true)
      )
      
      // Actualizar la interacción para deshabilitar los botones
      await interaction.update({ components: [disabledRow] })
      
      // Crear y enviar el mensaje de respuesta según la acción
      if (action === "accept") {
        // Verificar nuevamente si alguno de los usuarios ya está casado (por si acaso)
        if (isMarried(senderId)) {
          return interaction.followUp({
            content: `${sender.tag} ya se ha casado con alguien más mientras esperaba tu respuesta.`,
            ephemeral: true
          })
        }
        
        if (isMarried(interaction.user.id)) {
          return interaction.followUp({
            content: `Ya te has casado con alguien más mientras considerabas esta propuesta.`,
            ephemeral: true
          })
        }
        
        // Crear el matrimonio
        const date = new Date().toISOString()
        const success = createMarriage(senderId, interaction.user.id, date)
        
        if (!success) {
          return interaction.followUp({
            content: "Ha ocurrido un error al registrar el matrimonio. Por favor, inténtalo de nuevo más tarde.",
            ephemeral: true
          })
        }
        
        // Obtener un GIF de manera segura
        const gifUrl = commandHelper.safeGetGif("marry_accept") || "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExcDdtY2JkOGx5NnBnaDI5bWJxcnVlcWFxcnl6YnB0ZWFyYnJ1aXFtdCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/xT0BKk9tNiJvrQzxC0/giphy.gif"
        
        const acceptEmbed = new EmbedBuilder()
          .setColor("#FF69B4")
          .setDescription(`💖 ¡${interaction.user} ha aceptado la propuesta de matrimonio de ${sender}! ¡Ahora están casados! 💖`)
          .setImage(gifUrl)
          .setTimestamp()
          .setFooter({ text: `Fecha de matrimonio: ${new Date().toLocaleDateString()}` })
        
        await interaction.followUp({ embeds: [acceptEmbed] })
      } else if (action === "reject") {
        // Obtener un GIF de manera segura
        const gifUrl = commandHelper.safeGetGif("marry_reject") || "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExcDdtY2JkOGx5NnBnaDI5bWJxcnVlcWFxcnl6YnB0ZWFyYnJ1aXFtdCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/xT0BKk9tNiJvrQzxC0/giphy.gif"
        
        const rejectEmbed = new EmbedBuilder()
          .setColor("#FF6961")
          .setDescription(`💔 ${interaction.user} ha rechazado la propuesta de matrimonio de ${sender}. ¡Mejor suerte la próxima vez!`)
          .setImage(gifUrl)
          .setTimestamp()
        
        await interaction.followUp({ embeds: [rejectEmbed] })
      }
    } catch (error) {
      console.error("Error al manejar botón de matrimonio:", error)
      await interaction.followUp({
        content: "Ha ocurrido un error al procesar tu respuesta.",
        ephemeral: true
      })
    }
  },
}