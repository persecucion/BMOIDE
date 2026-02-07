const { EmbedBuilder, SlashCommandBuilder } = require('discord.js')
const fs = require('fs')
const path = require('path')

// Ruta del archivo de mantenimiento
const maintenanceDataPath = path.join(__dirname, '..', 'data', 'maintenance.json')

// Cargar estado de mantenimiento desde archivo
function loadMaintenanceData() {
  try {
    if (fs.existsSync(maintenanceDataPath)) {
      const data = fs.readFileSync(maintenanceDataPath, 'utf8')
      return JSON.parse(data)
    }
  } catch (error) {
    console.error('Error al cargar datos de mantenimiento:', error)
  }
  
  // Datos por defecto si no existe el archivo
  return {
    active: false,
    reason: "",
    startedBy: "",
    startTime: null
  }
}

// Guardar estado de mantenimiento en archivo
function saveMaintenanceData(data) {
  try {
    fs.writeFileSync(maintenanceDataPath, JSON.stringify(data, null, 2))
  } catch (error) {
    console.error('Error al guardar datos de mantenimiento:', error)
  }
}

// Cargar datos iniciales
let maintenanceData = loadMaintenanceData()

module.exports = {
  name: "maintenance",
  description: "🔧 Comando oculto de mantenimiento (solo admins)",
  hidden: true, // No aparece en help
  adminOnly: true, // Solo para el rol específico
  adminRoleId: "1347657207247798443",
  maintenanceChannelId: "1355570498653786392",
  
  // Sin comando slash - solo de prefijo para mantenerlo oculto
  
  async execute(message, args) {
    const member = message.member
    const channelId = message.channelId
    
    // Verificar que sea el rol correcto
    if (!member.roles.cache.has(this.adminRoleId)) {
      return message.reply({
        content: "❌ No tienes permisos para usar este comando.",
        ephemeral: true
      })
    }
    
    // Verificar que sea en el canal correcto
    if (channelId !== '1355570498653786392') {
      return message.reply({
        content: `❌ Este comando solo puede usarse en el canal de mantenimiento.`,
        ephemeral: true
      })
    }
    
    const action = args[0]?.toLowerCase()
    
    if (!action) {
      return this.showMaintenanceStatus(message)
    }
    
    switch (action) {
      case 'on':
      case 'start':
      case 'enable':
        return this.enableMaintenance(message, args.slice(1).join(' '))
      
      case 'off':
      case 'stop':
      case 'disable':
        return this.disableMaintenance(message)
      
      case 'status':
        return this.showMaintenanceStatus(message)
      
      default:
        return this.showHelp(message)
    }
  },

  
  async enableMaintenance(message, reason = "Mantenimiento programado") {
    if (maintenanceData.active) {
      return message.reply({
        content: "⚠️ El bot ya está en modo mantenimiento.",
        ephemeral: true
      })
    }
    
    // Actualizar datos
    maintenanceData.active = true
    maintenanceData.reason = reason || "Mantenimiento programado"
    maintenanceData.startedBy = message.author.tag
    maintenanceData.startTime = new Date().toISOString()
    
    // Guardar en archivo
    saveMaintenanceData(maintenanceData)
    
    console.log(`🔧 MANTENIMIENTO ACTIVADO por ${maintenanceData.startedBy}`)
    console.log(`📝 Razón: ${maintenanceData.reason}`)
    console.log(`⏰ Iniciado: ${maintenanceData.startTime}`)
    
    // Respuesta privada al admin
    const adminEmbed = new EmbedBuilder()
      .setColor('#FF6B35')
      .setTitle('🔧 MANTENIMIENTO ACTIVADO')
      .setDescription(`**El bot ha sido puesto en modo mantenimiento**\n\n📝 **Razón:** ${maintenanceData.reason}\n👤 **Activado por:** ${maintenanceData.startedBy}\n⏰ **Iniciado:** ${new Date(maintenanceData.startTime).toLocaleString()}`)
      .addFields(
        { name: '🔧 Comando', value: 'g!maintenance off', inline: true }
      )
      .setFooter({ text: 'Sistema de mantenimiento BMO' })
      .setTimestamp()
    
    await message.reply({ embeds: [adminEmbed] })
    
    // Notificación pública en el canal de chat social
    try {
      const config = require('../config')
      const socialChannel = message.client.channels.cache.get(config.generalChannelId)
      
      if (socialChannel) {
        const publicEmbed = new EmbedBuilder()
          .setColor('#FF6B35')
          .setTitle('<:bmo_shocked:1424120882900762674> BMO en mantenimiento')
          .setDescription('*Estamos trabajando en mejoras para ti*')
          .addFields(
            { name: '✅ Disponible', value: 'Help', inline: false }
          )
          .setFooter({ text: 'Gracias por tu paciencia' })
          .setTimestamp()
        
        await socialChannel.send({ embeds: [publicEmbed] })
        console.log(`📢 Notificación de mantenimiento enviada al canal ${config.generalChannelId}`)
      }
    } catch (error) {
      console.error('Error al enviar notificación de mantenimiento:', error)
    }
  },
  
  async disableMaintenance(message) {
    if (!maintenanceData.active) {
      return message.reply({
        content: "ℹ️ El bot no está en modo mantenimiento.",
        ephemeral: true
      })
    }
    
    const duration = maintenanceData.startTime ? 
      Math.floor((new Date() - new Date(maintenanceData.startTime)) / 1000) : 0
    
    // Actualizar datos
    maintenanceData.active = false
    maintenanceData.reason = ""
    maintenanceData.startedBy = ""
    maintenanceData.startTime = null
    
    // Guardar en archivo
    saveMaintenanceData(maintenanceData)
    
    console.log(`✅ MANTENIMIENTO DESACTIVADO por ${message.author.tag}`)
    console.log(`⏱️ Duración: ${duration} segundos`)
    
    // Respuesta privada al admin
    const adminEmbed = new EmbedBuilder()
      .setColor('#00FF00')
      .setTitle('✅ MANTENIMIENTO DESACTIVADO')
      .setDescription(`**El bot ha vuelto a la normalidad**\n\n👤 **Desactivado por:** ${message.author.tag}\n⏱️ **Duración:** ${duration} segundos`)
      .addFields(
        { name: '🔧 Comando', value: 'g!maintenance on', inline: true }
      )
      .setFooter({ text: 'Sistema de mantenimiento BMO' })
      .setTimestamp()
    
    await message.reply({ embeds: [adminEmbed] })
    
    // Notificación pública en el canal de chat social
    try {
      const config = require('../config')
      const socialChannel = message.client.channels.cache.get(config.generalChannelId)
      
      if (socialChannel) {
        const publicEmbed = new EmbedBuilder()
          .setColor('#00FF00')
          .setTitle('<a:bmo_happy:1424120880501493950> BMO está de vuelta!')
          .setDescription('*Todas las funcionalidades están disponibles*')
          .addFields(
            { name: '⏱️ Duración', value: `${Math.floor(duration / 60)} minutos`, inline: true }
          )
          .setFooter({ text: 'Gracias por tu paciencia' })
          .setTimestamp()
        
        await socialChannel.send({ embeds: [publicEmbed] })
        console.log(`📢 Notificación de desmantenimiento enviada al canal ${config.generalChannelId}`)
      }
    } catch (error) {
      console.error('Error al enviar notificación de desmantenimiento:', error)
    }
  },
  
  async showMaintenanceStatus(message) {
    const embed = new EmbedBuilder()
      .setColor(maintenanceData.active ? '#FF6B35' : '#00FF00')
      .setTitle(maintenanceData.active ? '🔧 MODO MANTENIMIENTO ACTIVO' : '✅ BOT NORMAL')
      .setDescription(maintenanceData.active ? 
        `**El bot está en modo mantenimiento**\n\n📝 **Razón:** ${maintenanceData.reason}\n👤 **Activado por:** ${maintenanceData.startedBy}\n⏰ **Iniciado:** ${maintenanceData.startTime ? new Date(maintenanceData.startTime).toLocaleString() : 'N/A'}` :
        '**El bot funciona normalmente**\n\nTodos los comandos están disponibles.'
      )
      .addFields(
        { name: '📋 Estado', value: maintenanceData.active ? 'Bloqueado' : 'Normal', inline: true }
      )
      .setFooter({ text: 'Sistema de mantenimiento BMO' })
      .setTimestamp()
    
    await message.reply({ embeds: [embed] })
  },
  
  async showHelp(message) {
    const embed = new EmbedBuilder()
      .setColor('#3498db')
      .setTitle('🔧 Comando de Mantenimiento')
      .setDescription('Comando oculto para controlar el modo mantenimiento del bot')
      .addFields(
        { name: 'g!maintenance on [razón]', value: 'Activar modo mantenimiento', inline: false },
        { name: 'g!maintenance off', value: 'Desactivar modo mantenimiento', inline: false },
        { name: 'g!maintenance status', value: 'Ver estado actual', inline: false }
      )
      .setFooter({ text: 'Solo para administradores' })
      .setTimestamp()
    
    await message.reply({ embeds: [embed] })
  },
  
  // Funciones estáticas para acceso desde otros archivos
  isMaintenanceMode() {
    // Recargar datos del archivo para obtener el estado más actual
    maintenanceData = loadMaintenanceData()
    return maintenanceData.active
  },
  
  getMaintenanceInfo() {
    // Recargar datos del archivo para obtener el estado más actual
    maintenanceData = loadMaintenanceData()
    return {
      active: maintenanceData.active,
      reason: maintenanceData.reason,
      startedBy: maintenanceData.startedBy,
      startTime: maintenanceData.startTime
    }
  }
}
