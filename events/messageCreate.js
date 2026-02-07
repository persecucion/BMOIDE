const { EmbedBuilder } = require("discord.js")
const { getAntilinkSettings, shouldBlockLink, updateStats } = require("../utils/antilinkManager")
const config = require("../config")
const { isAfk, getAfkInfo, removeAfk, formatTimeSince } = require("../utils/afkManager")
const { checkAndAwardBadges, sendBadgeNotification } = require("../utils/badgeManager")
const statsManager = require("../utils/statsManager")
const levelSystem = require("../utils/levelSystem")
const profileManager = require("../utils/profileManager")

module.exports = {
  name: "messageCreate",
  async execute(message) {
    // Ignorar bots y eventos fuera de servidores
    if (message.author.bot || !message.guild) return
    
    // Procesando mensaje
    
    // ===== SISTEMA AFK 100% AUTOMÁTICO =====
    
    // 1. Verificar si el usuario está AFK y ha enviado un mensaje
    const userIsAfk = isAfk(message.guild.id, message.author.id)
    
    if (userIsAfk) {
      console.log(`🔄 [AFK] Usuario ${message.author.tag} ha enviado un mensaje, ELIMINANDO AFK AUTOMÁTICAMENTE`)
      
      // Obtener información AFK antes de eliminar el estado
      const afkInfo = getAfkInfo(message.guild.id, message.author.id)
      const timeSince = formatTimeSince(afkInfo.stamp)

      // ELIMINAR ESTADO AFK AUTOMÁTICAMENTE
      const removed = removeAfk(message.guild.id, message.author.id)
      
      if (removed) {
        // Enviar mensaje de bienvenida
        const welcomeEmbed = new EmbedBuilder()
          .setColor("#00FF00")
          .setDescription(`¡Bienvenido de vuelta, ${message.author}! Tu estado AFK ha sido eliminado AUTOMÁTICAMENTE.`)
          .addFields(
            { name: "⏰ Estuviste AFK", value: timeSince, inline: true },
            { name: "📝 Razón", value: afkInfo.message, inline: true }
          )
          .setFooter({ text: "AFK desactivado AUTOMÁTICAMENTE al escribir" })
        
        try {
          await message.reply({ embeds: [welcomeEmbed] })
        } catch (welcomeError) {
          console.error(`❌ [ERROR] Error al enviar mensaje de bienvenida:`, welcomeError)
          // Fallback: mensaje simple
          await message.reply(`¡Bienvenido de vuelta, ${message.author}! Tu AFK ha sido eliminado automáticamente.`)
        }
      } else {
        console.error(`❌ [ERROR] No se pudo eliminar AFK para ${message.author.tag}`)
      }
    } else {
      // Usuario no está AFK
    }
    
    // 2. Verificar si se mencionó a algún usuario AFK
    if (message.content && message.mentions.users.size > 0) {
      // Verificando menciones de usuarios AFK
      const mentionedAfkUsers = []
      
      for (const [id, user] of message.mentions.users) {
        // No notificar si el autor del mensaje es el mismo usuario AFK
        if (id === message.author.id) continue
        
        // Verificando si usuario está AFK
        if (isAfk(message.guild.id, id)) {
          console.log(`🔔 [AFK] Usuario ${user.tag} fue mencionado mientras estaba AFK`)
          const afkInfo = getAfkInfo(message.guild.id, id)
          if (!afkInfo) continue
          
          const timeSince = formatTimeSince(afkInfo.stamp)
          mentionedAfkUsers.push({
            user,
            reason: afkInfo.message,
            timeSince
          })
        }
      }
      
      // Si hay usuarios AFK mencionados, enviar notificación
      if (mentionedAfkUsers.length > 0) {
        // Enviando notificación de usuarios AFK
        const afkEmbed = new EmbedBuilder()
          .setColor("#FFA500")
          .setTitle("🔔 Usuario AFK Mencionado")
          .setDescription(mentionedAfkUsers.map(afk => 
            `**${afk.user.username}** está AFK: **${afk.reason}**\n⏰ Hace: ${afk.timeSince}`
          ).join('\n\n'))
          .setFooter({ text: "El usuario será notificado cuando regrese" })
          .setTimestamp()
        
        try {
          await message.reply({ embeds: [afkEmbed] })
          // Notificación enviada
        } catch (mentionError) {
          console.error(`❌ [ERROR] Error al enviar notificación de usuarios AFK:`, mentionError)
        }
      }
    }

    // ===== SISTEMA DE INSIGNIAS AUTOMÁTICO =====
    
    // Actualizar estadísticas del usuario
    statsManager.updateUserStats(message.author.id, message.guild.id, {
      messages: 1,
      voiceTime: 0
    })
    
    // Obtener estadísticas actualizadas
    const userStats = statsManager.getUserStats(message.author.id)
    const levelInfo = levelSystem.getUserLevelInfo(userStats.allTime.messages, userStats.allTime.voiceTime)
    const repData = profileManager.getReputation(message.author.id)
    const hugsReceived = statsManager.getHugsReceived(message.author.id) || 0
    
    // Contar besos recibidos
    const interactions = profileManager.loadInteractions()
    let kissesReceived = 0
    Object.entries(interactions.kissCount || {}).forEach(([key, count]) => {
      if (key.includes(message.author.id)) {
        kissesReceived += count
      }
    })
    
    const isMarried = profileManager.isMarried(message.author.id)
    
    // Verificar y otorgar insignias
    // COMENTADO: Los anuncios de insignias han sido deshabilitados
    // const newBadges = checkAndAwardBadges(
    //   message.author.id,
    //   userStats,
    //   repData,
    //   hugsReceived,
    //   kissesReceived,
    //   isMarried,
    //   levelInfo.level
    // )
    
    // Enviar notificación si se desbloquearon nuevas insignias
    // COMENTADO: Los anuncios de insignias han sido deshabilitados
    // if (newBadges.length > 0) {
    //   await sendBadgeNotification(message.client, message.channel, message.author, newBadges)
    // }

    // ===== SISTEMA ANTILINK =====
    
    // Si no hay contenido, saltar el resto
    if (!message.content) return

    // Obtener configuración del antilink
    const settings = getAntilinkSettings(message.guild.id)

    // Si el antilink está desactivado, no hacer nada
    if (!settings.enabled) return

    // Verificar si el usuario está en whitelist
    if (settings.whitelistedUsers.includes(message.author.id)) return

    // Verificar si el canal está en whitelist
    if (settings.whitelistedChannels.includes(message.channel.id)) return

    // Verificar si el usuario tiene el rol de staff
    if (message.member.roles.cache.has(config.staffRoleId)) return

    // Buscar enlaces en el mensaje
    const urlRegex = /(https?:\/\/[^\s]+)/gi
    const urls = message.content.match(urlRegex)

    if (!urls) return

    // Verificar cada URL
    for (const url of urls) {
      const linkCheck = shouldBlockLink(url, settings)

      if (linkCheck.blocked) {
        // Eliminar el mensaje si está configurado
        if (settings.autoDelete) {
          try {
            await message.delete()
          } catch (error) {
            console.error("Error deleting message:", error)
          }
        }

        // Actualizar estadísticas
        updateStats(message.guild.id, linkCheck.type, settings.defaultAction)

        // Crear embed de notificación
        const alertEmbed = new EmbedBuilder()
          .setColor("#e74c3c")
          .setTitle("🚫 Enlace Bloqueado")
          .setDescription(`Se ha detectado y bloqueado un enlace no permitido.`)
          .addFields(
            { name: "👤 Usuario", value: `${message.author.tag} (${message.author.id})`, inline: true },
            { name: "📝 Canal", value: `${message.channel}`, inline: true },
            { name: "🔗 Tipo de Enlace", value: this.getLinkTypeName(linkCheck.type), inline: true },
            { name: "⚡ Acción Tomada", value: this.getActionText(settings.defaultAction), inline: true },
            { name: "🕐 Hora", value: `<t:${Math.floor(Date.now() / 1000)}:F>`, inline: true },
            { name: "📊 Enlaces Bloqueados Hoy", value: `${settings.stats?.today || 1}`, inline: true },
          )
          .setThumbnail(message.author.displayAvatarURL({ dynamic: true }))
          .setFooter({
            text: `Sistema Antilink • ${message.guild.name}`,
            iconURL: message.guild.iconURL({ dynamic: true }),
          })
          .setTimestamp()

        // Si el mensaje original tenía contenido adicional, mostrarlo
        if (message.content.replace(urlRegex, "").trim()) {
          alertEmbed.addFields({
            name: "💬 Contenido del Mensaje",
            value: `\`\`\`${message.content.substring(0, 1000)}\`\`\``,
            inline: false,
          })
        }

        // Enviar notificación al canal
        const notificationMessage = await message.channel.send({ embeds: [alertEmbed] })

        // Aplicar acción según configuración
        await this.applyAction(message, settings.defaultAction, linkCheck.type)

        // Notificar al staff si está configurado
        if (settings.notifyStaff) {
          await this.notifyStaff(message, linkCheck.type, settings.defaultAction)
        }

        // Auto-eliminar la notificación después de 30 segundos
        setTimeout(async () => {
          try {
            await notificationMessage.delete()
          } catch (error) {
            // Ignorar errores si el mensaje ya fue eliminado
          }
        }, 30000)

        break // Solo procesar el primer enlace bloqueado
      }
    }
  },

  async applyAction(message, action, linkType) {
    try {
      switch (action) {
        case "warn":
          // Enviar advertencia privada al usuario
          const warnEmbed = new EmbedBuilder()
            .setColor("#f39c12")
            .setTitle("⚠️ Advertencia")
            .setDescription(`Has enviado un enlace no permitido en **${message.guild.name}**.`)
            .addFields(
              { name: "🔗 Tipo de Enlace", value: this.getLinkTypeName(linkType), inline: true },
              { name: "📝 Canal", value: `#${message.channel.name}`, inline: true },
            )
            .setFooter({ text: "Por favor, respeta las reglas del servidor." })
            .setTimestamp()

          await message.author.send({ embeds: [warnEmbed] }).catch(() => {
            // Si no se puede enviar DM, enviar en el canal
            message.channel.send(`${message.author}, has recibido una advertencia por enviar enlaces no permitidos.`)
          })
          break

        case "timeout":
          // Aplicar timeout de 5 minutos (o configurado)
          const timeoutDuration = (message.guild.settings?.timeoutDuration || 5) * 60 * 1000
          await message.member.timeout(timeoutDuration, `Antilink: Envío de enlace ${linkType}`)

          const timeoutEmbed = new EmbedBuilder()
            .setColor("#e67e22")
            .setTitle("⏱️ Usuario en Timeout")
            .setDescription(`${message.author.tag} ha sido puesto en timeout por enviar enlaces no permitidos.`)
            .addFields(
              { name: "⏰ Duración", value: `${Math.floor(timeoutDuration / 60000)} minutos`, inline: true },
              { name: "🔗 Motivo", value: `Enlace ${this.getLinkTypeName(linkType)}`, inline: true },
            )
            .setTimestamp()

          await message.channel.send({ embeds: [timeoutEmbed] })
          break

        case "kick":
          // Expulsar usuario
          await message.member.kick(`Antilink: Envío de enlace ${linkType}`)

          const kickEmbed = new EmbedBuilder()
            .setColor("#e74c3c")
            .setTitle("👢 Usuario Expulsado")
            .setDescription(`${message.author.tag} ha sido expulsado por enviar enlaces no permitidos.`)
            .addFields({
              name: "🔗 Motivo",
              value: `Enlace ${this.getLinkTypeName(linkType)}`,
              inline: true,
            })
            .setTimestamp()

          await message.channel.send({ embeds: [kickEmbed] })
          break

        case "ban":
          // Banear usuario
          await message.member.kick(`Antilink: Envío de enlace ${linkType}`)

          const banEmbed = new EmbedBuilder()
            .setColor("#8b0000")
            .setTitle("🔨 Usuario Baneado")
            .setDescription(`${message.author.tag} ha sido baneado por enviar enlaces no permitidos.`)
            .addFields({
              name: "🔗 Motivo",
              value: `Enlace ${this.getLinkTypeName(linkType)}`,
              inline: true,
            })
            .setTimestamp()

          await message.channel.send({ embeds: [banEmbed] })
          break

        default:
          // Solo eliminar mensaje (ya se hizo arriba)
          break
      }
    } catch (error) {
      console.error(`Error applying antilink action ${action}:`, error)
    }
  },

  async notifyStaff(message, linkType, action) {
    try {
      // Buscar canal de logs o usar canal general
      const logChannel = message.guild.channels.cache.get(config.generalChannelId) || message.channel

      const staffNotificationEmbed = new EmbedBuilder()
        .setColor("#3498db")
        .setTitle("🛡️ Notificación de Staff - Antilink")
        .setDescription("Se ha activado el sistema antilink")
        .addFields(
          { name: "👤 Usuario", value: `${message.author.tag} (${message.author.id})`, inline: true },
          { name: "📝 Canal", value: `${message.channel}`, inline: true },
          { name: "🔗 Tipo", value: this.getLinkTypeName(linkType), inline: true },
          { name: "⚡ Acción", value: this.getActionText(action), inline: true },
          { name: "🕐 Hora", value: `<t:${Math.floor(Date.now() / 1000)}:R>`, inline: true },
          { name: "🔧 Configurar", value: "Usa `g!antilink` para configurar", inline: true },
        )
        .setThumbnail(message.author.displayAvatarURL({ dynamic: true }))
        .setFooter({ text: "Sistema Antilink Profesional" })
        .setTimestamp()

      // Mencionar al rol de staff
      await logChannel.send({
        content: `<@&${config.staffRoleId}>`,
        embeds: [staffNotificationEmbed],
      })
    } catch (error) {
      console.error("Error notifying staff:", error)
    }
  },

  getLinkTypeName(type) {
    const names = {
      whatsapp: "WhatsApp",
      telegram: "Telegram",
      discord: "Discord Invites",
      instagram: "Instagram",
      facebook: "Facebook",
      twitter: "Twitter/X",
      tiktok: "TikTok",
      youtube: "YouTube",
      twitch: "Twitch",
      onlyfans: "OnlyFans",
      shortened: "Enlaces Acortados",
      suspicious: "Enlaces Sospechosos",
      adult: "Contenido Adulto",
      gambling: "Apuestas",
      crypto: "Criptomonedas",
    }
    return names[type] || type
  },

  getActionText(action) {
    const actions = {
      delete: "🗑️ Mensaje eliminado",
      warn: "⚠️ Usuario advertido",
      timeout: "⏱️ Usuario en timeout",
      kick: "👢 Usuario expulsado",
      ban: "🔨 Usuario baneado",
    }
    return actions[action] || "🗑️ Mensaje eliminado"
  },
}