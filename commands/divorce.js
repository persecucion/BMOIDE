const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")
const commandHelper = require("../utils/commandHelper")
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

// Función para verificar si un usuario está casado
function isMarried(userId) {
  const data = loadMarriages()
  return data.marriages[userId] !== undefined
}

// Función para obtener el cónyuge de un usuario
function getSpouse(userId) {
  const data = loadMarriages()
  return data.marriages[userId]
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
  name: "divorce",
  description: "Divorciarse de tu pareja actual",
  cooldown: 30,
  data: new SlashCommandBuilder()
    .setName("divorce")
    .setDescription("Divorciarse de tu pareja actual"),

  async execute(message, args, client) {
    // Verificar si el usuario está casado
    if (!isMarried(message.author.id)) {
      return message.reply("[❌] No estás casado/a con nadie.")
    }
    
    // Obtener información del cónyuge
    const spouseData = getSpouse(message.author.id)
    const spouseId = spouseData.spouseId
    const spouse = await client.users.fetch(spouseId).catch(() => null)
    const spouseName = spouse ? spouse.tag : "tu pareja"
    
    // Obtener un GIF de manera segura
    const gifUrl = commandHelper.safeGetGif("divorce") || "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExcDdtY2JkOGx5NnBnaDI5bWJxcnVlcWFxcnl6YnB0ZWFyYnJ1aXFtdCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/xT0BKk9tNiJvrQzxC0/giphy.gif"
    
    // Realizar el divorcio
    const success = divorce(message.author.id, spouseId)
    
    if (!success) {
      return message.reply("[❌] Ha ocurrido un error al procesar el divorcio. Por favor, inténtalo de nuevo más tarde.")
    }
    
    // Crear y enviar el mensaje de divorcio
    const embed = new EmbedBuilder()
      .setColor("#FF6961")
      .setDescription(`💔 ${message.author} se ha divorciado de ${spouse || spouseName}. El matrimonio ha terminado.`)
      .setImage(gifUrl)
      .setTimestamp()
      .setFooter({ text: `Fecha de divorcio: ${new Date().toLocaleDateString()}` })
    
    await message.reply({ embeds: [embed] })
    
    // Notificar al ex-cónyuge si es posible
    if (spouse) {
      try {
        const notificationEmbed = new EmbedBuilder()
          .setColor("#FF6961")
          .setDescription(`💔 ${message.author} se ha divorciado de ti. El matrimonio ha terminado.`)
          .setTimestamp()
          .setFooter({ text: `Fecha de divorcio: ${new Date().toLocaleDateString()}` })
        
        await spouse.send({ embeds: [notificationEmbed] })
      } catch (error) {
        // Si no se puede enviar un mensaje al ex-cónyuge, simplemente continuamos
        console.log(`No se pudo notificar a ${spouseName} sobre el divorcio.`)
      }
    }
  },

  async slashExecute(interaction, client) {
    // Verificar si el usuario está casado
    if (!isMarried(interaction.user.id)) {
      return interaction.reply({ content: "[❌] No estás casado/a con nadie.", ephemeral: true })
    }
    
    // Obtener información del cónyuge
    const spouseData = getSpouse(interaction.user.id)
    const spouseId = spouseData.spouseId
    const spouse = await client.users.fetch(spouseId).catch(() => null)
    const spouseName = spouse ? spouse.tag : "tu pareja"
    
    // Obtener un GIF de manera segura
    const gifUrl = commandHelper.safeGetGif("divorce") || "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExcDdtY2JkOGx5NnBnaDI5bWJxcnVlcWFxcnl6YnB0ZWFyYnJ1aXFtdCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/xT0BKk9tNiJvrQzxC0/giphy.gif"
    
    // Realizar el divorcio
    const success = divorce(interaction.user.id, spouseId)
    
    if (!success) {
      return interaction.reply({ content: "[❌] Ha ocurrido un error al procesar el divorcio. Por favor, inténtalo de nuevo más tarde.", ephemeral: true })
    }
    
    // Crear y enviar el mensaje de divorcio
    const embed = new EmbedBuilder()
      .setColor("#FF6961")
      .setDescription(`💔 ${interaction.user} se ha divorciado de ${spouse || spouseName}. El matrimonio ha terminado.`)
      .setImage(gifUrl)
      .setTimestamp()
      .setFooter({ text: `Fecha de divorcio: ${new Date().toLocaleDateString()}` })
    
    await interaction.reply({ embeds: [embed] })
    
    // Notificar al ex-cónyuge si es posible
    if (spouse) {
      try {
        const notificationEmbed = new EmbedBuilder()
          .setColor("#FF6961")
          .setDescription(`💔 ${interaction.user} se ha divorciado de ti. El matrimonio ha terminado.`)
          .setTimestamp()
          .setFooter({ text: `Fecha de divorcio: ${new Date().toLocaleDateString()}` })
        
        await spouse.send({ embeds: [notificationEmbed] })
      } catch (error) {
        // Si no se puede enviar un mensaje al ex-cónyuge, simplemente continuamos
        console.log(`No se pudo notificar a ${spouseName} sobre el divorcio.`)
      }
    }
  }
}