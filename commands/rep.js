const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")
const { isBlocked } = require('../utils/blockedManager');
const fs = require("fs")
const path = require("path")

// Ruta al archivo de reputación
const reputationFilePath = path.join(__dirname, "../data/reputation.json")

// Función para cargar los datos de reputación
function loadReputationData() {
  try {
    if (fs.existsSync(reputationFilePath)) {
      const data = fs.readFileSync(reputationFilePath, "utf8")
      return JSON.parse(data)
    }
  } catch (error) {
    console.error("Error al cargar los datos de reputación:", error)
  }
  return { users: {} }
}

// Función para guardar los datos de reputación
function saveReputationData(data) {
  try {
    fs.writeFileSync(reputationFilePath, JSON.stringify(data, null, 2))
    return true
  } catch (error) {
    console.error("Error al guardar los datos de reputación:", error)
    return false
  }
}

// Función para obtener la reputación de un usuario
function getReputation(userId) {
  const data = loadReputationData()
  if (!data.users[userId]) {
    data.users[userId] = {
      points: 0,
      lastGiven: {},
      received: []
    }
    saveReputationData(data)
  }
  return data.users[userId]
}

// Función para dar reputación a un usuario
function giveReputation(fromUserId, toUserId) {
  const data = loadReputationData()
  
  // Inicializar datos del usuario si no existen
  if (!data.users[toUserId]) {
    data.users[toUserId] = {
      points: 0,
      lastGiven: {},
      received: []
    }
  }
  
  // Incrementar puntos de reputación
  data.users[toUserId].points += 1
  
  // Registrar quién dio la reputación y cuándo
  const now = Date.now()
  data.users[toUserId].received.push({
    from: fromUserId,
    timestamp: now
  })
  
  // Registrar cuándo el usuario dio reputación por última vez
  if (!data.users[fromUserId]) {
    data.users[fromUserId] = {
      points: 0,
      lastGiven: {},
      received: []
    }
  }
  data.users[fromUserId].lastGiven[toUserId] = now
  
  return saveReputationData(data)
}

// Función para verificar si un usuario puede dar reputación a otro
function canGiveReputation(fromUserId, toUserId) {
  const data = loadReputationData()
  
  // Inicializar datos del usuario si no existen
  if (!data.users[fromUserId]) {
    data.users[fromUserId] = {
      points: 0,
      lastGiven: {},
      received: []
    }
    saveReputationData(data)
    return { canGive: true }
  }
  
  // Verificar si el usuario ha dado reputación recientemente al mismo usuario
  const lastGiven = data.users[fromUserId].lastGiven[toUserId]
  if (lastGiven) {
    const now = Date.now()
    const hoursSinceLastGiven = (now - lastGiven) / (1000 * 60 * 60)
    
    // Cooldown de 24 horas para dar reputación al mismo usuario
    if (hoursSinceLastGiven < 24) {
      const remainingHours = Math.ceil(24 - hoursSinceLastGiven)
      return {
        canGive: false,
        reason: "cooldown",
        remainingHours: remainingHours
      }
    }
  }
  
  return { canGive: true }
}

module.exports = {
  name: "rep",
  description: "Da un punto de reputación a un usuario",
  cooldown: 5,
  data: new SlashCommandBuilder()
    .setName("rep")
    .setDescription("Da un punto de reputación a un usuario")
    .addUserOption((option) => option.setName("usuario").setDescription("Usuario al que dar reputación").setRequired(true)),

  async execute(message, args, client) {
    const target = message.mentions.members?.first()
    if (!target) {
      return message.reply("¡Por favor menciona a un usuario para darle reputación!")
    }
    
    // Verificar si el usuario se está dando reputación a sí mismo
    if (target.id === message.author.id) {
      return message.reply("¡No puedes darte reputación a ti mismo!")
    }
    
    // Verificar si hay bloqueos entre usuarios
    if (isBlocked(message.author.id, target.id)) {
      return message.reply(`[❌] Has bloqueado al usuario ${target.user.tag}, por lo tanto no puedes darle reputación.`)
    }
    if (isBlocked(target.id, message.author.id)) {
      return message.reply(`[❌] No puedes dar reputación a ${target.user.tag} porque te ha bloqueado.`)
    }
    
    // Verificar si el usuario puede dar reputación
    const repCheck = canGiveReputation(message.author.id, target.id)
    if (!repCheck.canGive) {
      if (repCheck.reason === "cooldown") {
        return message.reply(`[⏱️] Debes esperar ${repCheck.remainingHours} hora(s) más antes de poder dar reputación a ${target.user.tag} nuevamente.`)
      }
    }
    
    // Dar reputación
    const success = giveReputation(message.author.id, target.id)
    
    if (!success) {
      return message.reply("[❌] Ha ocurrido un error al dar reputación. Por favor, inténtalo de nuevo más tarde.")
    }
    
    // Obtener la reputación actualizada
    const targetRep = getReputation(target.id)
    
    // Crear y enviar el mensaje de confirmación
    const embed = new EmbedBuilder()
      .setColor("#FFD700")
      .setDescription(`${message.author} ha dado un punto de reputación a ${target}!`)
      .addFields({
        name: "🏆 Reputación Total",
        value: `${targetRep.points} punto(s)`,
        inline: true
      })
      .setTimestamp()
    
    await message.reply({ embeds: [embed] })
  },

  async slashExecute(interaction, client) {
    const target = interaction.options.getUser("usuario")
    
    // Verificar si el usuario se está dando reputación a sí mismo
    if (target.id === interaction.user.id) {
      return interaction.reply({ content: "¡No puedes darte reputación a ti mismo!", ephemeral: true })
    }
    
    // Verificar si hay bloqueos entre usuarios
    if (isBlocked(interaction.user.id, target.id)) {
      return interaction.reply({ content: `[❌] Has bloqueado al usuario ${target.tag}, por lo tanto no puedes darle reputación.`, ephemeral: true })
    }
    if (isBlocked(target.id, interaction.user.id)) {
      return interaction.reply({ content: `[❌] No puedes dar reputación a ${target.tag} porque te ha bloqueado.`, ephemeral: true })
    }
    
    // Verificar si el usuario puede dar reputación
    const repCheck = canGiveReputation(interaction.user.id, target.id)
    if (!repCheck.canGive) {
      if (repCheck.reason === "cooldown") {
        return interaction.reply({ content: `[⏱️] Debes esperar ${repCheck.remainingHours} hora(s) más antes de poder dar reputación a ${target.tag} nuevamente.`, ephemeral: true })
      }
    }
    
    // Dar reputación
    const success = giveReputation(interaction.user.id, target.id)
    
    if (!success) {
      return interaction.reply({ content: "[❌] Ha ocurrido un error al dar reputación. Por favor, inténtalo de nuevo más tarde.", ephemeral: true })
    }
    
    // Obtener la reputación actualizada
    const targetRep = getReputation(target.id)
    
    // Crear y enviar el mensaje de confirmación
    const embed = new EmbedBuilder()
      .setColor("#FFD700")
      .setDescription(`${interaction.user} ha dado un punto de reputación a ${target}!`)
      .addFields({
        name: "🏆 Reputación Total",
        value: `${targetRep.points} punto(s)`,
        inline: true
      })
      .setTimestamp()
    
    await interaction.reply({ embeds: [embed] })
  }
}