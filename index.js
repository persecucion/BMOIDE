require('dotenv').config();
const {
  Client,
  GatewayIntentBits,
  Collection,
  EmbedBuilder,
  REST,
  Routes,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  Partials,
} = require("discord.js")
const fs = require("fs")
const path = require("path")
const config = require("./config")

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildPresences,
    GatewayIntentBits.DirectMessages,
  ],
  partials: [Partials.Channel, Partials.Message, Partials.User, Partials.GuildMember],
})

// Manejo de errores global
process.on("unhandledRejection", (error) => {
  console.error("🚨 Error no manejado:", error)
  if (client && !client.isReady()) {
    console.log("🔄 Intentando reconectar el bot...")
    client.login(config.token).catch(console.error)
  }
})

process.on("uncaughtException", (error) => {
  console.error("🚨 Excepción no capturada:", error)
  if (client && !client.isReady()) {
    console.log("🔄 Intentando reconectar el bot...")
    client.login(config.token).catch(console.error)
  }
})

client.on("error", (error) => {
  console.error("🚨 Error del cliente de Discord:", error)
  if (!client.isReady()) {
    console.log("🔄 Intentando reconectar el bot...")
    client.login(config.token).catch(console.error)
  }
})

client.on("disconnect", () => {
  console.log("❌ Bot desconectado")
  setTimeout(() => {
    console.log("🔄 Intentando reconectar...")
    client.login(config.token).catch(console.error)
  }, 5000)
})

client.on("reconnecting", () => {
  console.log("🔄 Reconectando...")
})

client.on("resume", (replayed) => {
  console.log(`✅ Conexión restablecida, ${replayed} eventos reproducidos.`)
})

// CRÍTICO: Importar statsManager ANTES de los otros managers
const statsManager = require("./utils/statsManager")

// Inicializar managers
const leaderboardManager = require("./utils/leaderboardManager")
const cronManager = require("./utils/cronManager")
const trendManager = require("./utils/trendManager")
const vanityManager = require("./utils/vanityManager")
const privateRoomsManager = require("./utils/privateRoomsManager")
const MaintenanceCommand = require("./commands/maintenance")

// Inicializar servidor web
const webServer = require("./web/server")
const WEB_HOST = process.env.WEB_HOST || config.web?.host || "0.0.0.0"
const WEB_PORT = process.env.WEB_PORT || config.web?.port || 3000
const WEB_DOMAIN = process.env.WEB_DOMAIN || config.web?.domain || "localhost"

// Importar MusicManager (pero no inicializarlo aún)
const MusicManager = require("./utils/musicManager")
let musicManager = null

// Configurar clientes en los managers
leaderboardManager.setClient(client)
trendManager.setClient(client)
vanityManager.setClient(client)
privateRoomsManager.setClient(client)


client.commands = new Collection()
client.cooldowns = new Collection()
client.buttonResponses = new Set()

// Mapa para trackear tiempo en voz - CRÍTICO para el funcionamiento
const voiceTimeTracker = new Map()

// Cargar comandos
const commandsPath = path.join(__dirname, "commands")
const commandFiles = fs.readdirSync(commandsPath).filter((file) => file.endsWith(".js"))
const slashCommands = []

for (const file of commandFiles) {
  const filePath = path.join(commandsPath, file)
  const command = require(filePath)

  // Los comandos de música se configurarán cuando el bot esté listo
  if (command.name && ['play', 'pause', 'resume', 'skip', 'stop', 'volume', 'loop', 'shuffle', 'clear', 'queue', 'nowplaying', 'lyrics', 'remove', 'join', 'leave', 'search'].includes(command.name)) {
    // Se configurará después cuando el bot esté listo
  }

  if (!command.name && file !== "leaderboard.js") {
    console.warn(`El comando en ${file} no tiene un nombre definido y será ignorado.`)
    continue
  }

  if (!command.execute) {
    console.warn(`El comando ${command.name} no tiene un método execute definido.`)
  }

  client.commands.set(command.name, command)

  if (command.aliases && Array.isArray(command.aliases)) {
    for (const alias of command.aliases) {
      client.commands.set(alias, command)
    }
  }

  if (command.data) {
    slashCommands.push(command.data.toJSON())
  }
}

// Registrar comandos slash cuando el bot esté listo
client.once("ready", async () => {
  console.log("¡GW2 BOT LISTO PARA FUNCIONAR!")

  // Inicializar MusicManager cuando el cliente esté listo
  try {
    musicManager = new MusicManager(client)
    console.log("✅ MusicManager inicializado correctamente")

    // Configurar musicManager en todos los comandos de música
    const musicCommands = ['play', 'pause', 'resume', 'skip', 'stop', 'volume', 'loop', 'shuffle', 'clear', 'queue', 'nowplaying', 'lyrics', 'remove', 'join', 'leave', 'search', 'seek', 'back', 'time', 'save', 'filter']
    musicCommands.forEach(cmdName => {
      const command = client.commands.get(cmdName)
      if (command) {
        command.musicManager = musicManager
        console.log(`✅ ${cmdName} configurado con musicManager`)
      }
    })
  } catch (error) {
    console.error("❌ Error al inicializar MusicManager:", error)
    musicManager = null
  }

  try {
    await client.user.setPresence({
      activities: [
        {
          name: "¡Usa g!help! - GW2",
          type: 0,
          url: "https://discord.gg/gatitos2",
        },
      ],
      status: "online",
    })

    // Registrar comandos slash
    try {
      const rest = new REST({ version: "10" }).setToken(config.token)
      console.log("Comenzando a actualizar comandos de aplicación (/)...")
      await rest.put(Routes.applicationGuildCommands(client.user.id, config.guildId), { body: slashCommands })
      console.log("Comandos de aplicación (/) actualizados correctamente.")
    } catch (error) {
      console.error("Error al registrar comandos slash:", error)
    }

    // Inicializar sistemas
    try {
      await vanityManager.init()
      console.log("✅ Sistema de vanity roles inicializado")
    } catch (error) {
      console.error("Error al inicializar vanity manager:", error)
    }

    // CRÍTICO: Restaurar estado del leaderboard DESPUÉS de que el cliente esté listo
    try {
      await leaderboardManager.restartAllLeaderboards()
      console.log("✅ Sistema de leaderboard restaurado")
    } catch (error) {
      console.error("Error al restaurar leaderboard:", error)
    }

    // Inicializar sistema de tareas programadas
    try {
      cronManager.initialize()
      console.log("✅ Sistema de cron jobs inicializado")
    } catch (error) {
      console.error("Error al inicializar cron jobs:", error)
    }

    // Inicializar servidor web
    try {
      // Pasar el cliente de Discord al servidor web
      webServer.setDiscordClient(client)
      
      webServer.listen(WEB_PORT, WEB_HOST, () => {
        const protocol = process.env.NODE_ENV === 'production' ? 'https' : 'http'
        const fullUrl = `${protocol}://${WEB_DOMAIN}:${WEB_PORT}`
        console.log(`🌐 Servidor web iniciado en ${WEB_HOST}:${WEB_PORT}`)
        console.log(`📊 Dashboard disponible en ${fullUrl}`)
        console.log(`🔐 Login disponible en ${fullUrl}/login`)
      })
    } catch (error) {
      console.error("❌ Error al iniciar servidor web:", error)
    }

    // Configurar intervalo de guardado automático
    setInterval(
      () => {
        try {
          leaderboardManager.saveState()
          console.log("💾 Estado del leaderboard guardado")
        } catch (error) {
          console.error("Error al guardar estado del leaderboard:", error)
        }
      },
      5 * 60 * 1000,
    )

  } catch (error) {
    console.error("Error durante la inicialización del bot:", error)
  }
})

// Función para verificar permisos
function hasPermission(member) {
  return (
    member?.roles.cache.has(config.boosterRoleId) ||
    member?.roles.cache.has(config.staffRoleId) ||
    member?.roles.cache.has(config.vipRoleId)
  )
}

function isStaff(member) {
  return member?.roles.cache.has(config.staffRoleId)
}

const selfTargetExemptCommands = [
  "help",
  "gaming",
  "cook",
  "sleep",
  "laugh",
  "scared",
  "angry",
  "tsundere",
  "wink",
  "bye",
  "claps",
  "stare",
  "glare",
  "baka",
  "avatar",
  "banner",
  "quienestucreador",
  "maintenance",
  "magik",
]

const leaderboardRoleCommands = [
  "leaderboard",
  "halloffame",
  "trend",
  "vanity",
  "check-badges",
  "privaterooms",
  "privaterooms-stats",
]
const staffOnlyCommands = ["postulaciones", "privaterooms-config"]

const musicCommands = [
  "play",
  "pause",
  "resume",
  "stop",
  "skip",
  "queue",
  "nowplaying",
  "clear",
  "loop",
  "shuffle",
  "volume",
  "join",
  "leave",
  "remove",
  "search",
  "lyrics",
]

// CRÍTICO: Manejar comandos de prefijo Y registrar estadísticas
client.on("messageCreate", async (message) => {
  if (message.author.bot) return

  // CRÍTICO: Incrementar contador de mensajes para TODOS los mensajes (no solo comandos)
  if (message.guild?.id === config.guildId) {
    try {
      statsManager.incrementMessageCount(message.author.id, message.channelId, message.guildId)
      console.log(
        `📝 Mensaje registrado para ${message.author.tag} (Total: ${statsManager.getStats().messageCount[message.author.id] || 1})`,
      )
    } catch (error) {
      console.error("Error al registrar mensaje:", error)
    }
  }

  // Actualizar actividad en salas privadas
  if (message.channel.isThread()) {
    try {
      await privateRoomsManager.updateRoomActivity(message.channel.id, message.author.id)
    } catch (error) {
      console.error("Error actualizando actividad de sala privada:", error)
    }
  }

  // ===== SISTEMA DE CHAT AI =====
  if (message.guild) {
    try {
      const aiManager = require("./utils/aiManager")

      // Verificar si el canal tiene AI activa
      if (aiManager.isAIEnabled(message.guild.id, message.channel.id)) {
        const settings = aiManager.getAISettings(message.guild.id)

        // Verificar cooldown del usuario
        if (!aiManager.checkCooldown(message.author.id, settings?.cooldownSeconds || 3)) {
          return; // Usuario en cooldown, no responder
        }

        // Obtener contexto de conversación
        const context = await aiManager.getConversationContext(message.channel, settings?.maxContextMessages || 10)

        // Sanitizar mensaje (ahora pasa el objeto mensaje completo y es async)
        const sanitizedMessage = await aiManager.sanitizeMessage(message)

        // Si el mensaje está vacío (ej. solo imagen/sticker), no llamar a la IA
        if (!sanitizedMessage || sanitizedMessage.trim().length === 0) return;

        // Generar respuesta con AI
        const aiResponse = await aiManager.generateAIResponse(sanitizedMessage, context)

        // Sanitizar respuesta para evitar menciones no deseadas
        const sanitizedResponse = aiManager.sanitizeAIResponse(aiResponse)

        // Responder citando el mensaje original
        // Solo permitir mención del usuario que escribió el mensaje
        await message.reply({
          content: sanitizedResponse,
          allowedMentions: {
            parse: [], // 🛡️ BLOQUEO TOTAL: No parsear @everyone, @here ni roles automáticamente
            users: [message.author.id], // Solo permitir mencionar explícitamente al autor
            roles: [], // Redundante con parse:[] pero buena práctica
            repliedUser: false // No notificar al usuario con ping
          }
        })

        console.log(`🤖 AI respondió a ${message.author.tag} en #${message.channel.name}`)
      }
    } catch (error) {
      console.error("Error en sistema de chat AI:", error)
      // No enviar mensaje de error al usuario para mantener la experiencia fluida
    }
  }

  // ===== SISTEMA AFK AUTOMÁTICO =====
  try {
    const { isAfk, getAfkInfo, removeAfk, formatTimeSince } = require("./utils/afkManager")

    // Verificar si el usuario está AFK y ha enviado un mensaje (solo si hay guild)
    if (message.guild && isAfk(message.guild.id, message.author.id)) {
      console.log(`🔄 [AFK] Usuario ${message.author.tag} ha enviado un mensaje, ELIMINANDO AFK AUTOMÁTICAMENTE`)

      // Obtener información AFK antes de eliminar el estado
      const afkInfo = getAfkInfo(message.guild.id, message.author.id)
      const timeSince = formatTimeSince(afkInfo.stamp)

      // ELIMINAR ESTADO AFK AUTOMÁTICAMENTE
      const removed = removeAfk(message.guild.id, message.author.id)

      if (removed) {
        // RESTAURAR NICKNAME ORIGINAL
        try {
          const member = await message.guild.members.fetch(message.author.id)
          if (member.nickname && member.nickname.startsWith('[AFK] ')) {
            const originalNickname = member.nickname.replace('[AFK] ', '')
            await member.setNickname(originalNickname, 'AFK desactivado')
            console.log(`✅ [AFK] Nickname restaurado para ${message.author.tag}: ${originalNickname}`)
          }
        } catch (nickError) {
          console.error(`❌ [ERROR] No se pudo restaurar nickname de ${message.author.tag}:`, nickError)
        }

        // Enviar mensaje de bienvenida
        const welcomeEmbed = new EmbedBuilder()
          .setColor("#00FF00")
          .setDescription(`¡Bienvenido de vuelta, ${message.author}! Tu estado AFK ha sido eliminado`)
          .addFields(
            { name: "⏰ Estuviste AFK", value: timeSince, inline: true },
            { name: "📝 Razón", value: afkInfo.message, inline: true }
          )
          .setFooter({ text: "AFK desactivado al escribir" })

        await message.reply({ embeds: [welcomeEmbed] })
      }
    }

    // Verificar si se mencionó a algún usuario AFK (solo si hay guild)
    if (message.guild && message.content && message.mentions.users.size > 0) {
      const mentionedAfkUsers = []

      for (const [id, user] of message.mentions.users) {
        // No notificar si el autor del mensaje es el mismo usuario AFK
        if (id === message.author.id) continue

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
        const afkEmbed = new EmbedBuilder()
          .setColor("#FFA500")
          .setTitle("🔔 Usuario AFK Mencionado")
          .setDescription(mentionedAfkUsers.map(afk =>
            `**${afk.user.username}** está AFK: **${afk.reason}**\n⏰ Hace: ${afk.timeSince}`
          ).join('\n\n'))
          .setFooter({ text: "El usuario será notificado cuando regrese" })
          .setTimestamp()

        await message.reply({ embeds: [afkEmbed] })
      }
    }
  } catch (afkError) {
    console.error("❌ [ERROR] Error en sistema AFK:", afkError)
  }

  if (!message.content.startsWith(config.prefix)) return

  const args = message.content.slice(config.prefix.length).trim().split(/ +/)
  const commandName = args.shift()?.toLowerCase()

  if (!commandName) return

  const command = client.commands.get(commandName)
  if (!command) return

  // Resto del código de manejo de comandos permanece igual...
  if (commandName === "help") {
    const { cooldowns } = client

    if (!cooldowns.has(command.name)) {
      cooldowns.set(command.name, new Collection())
    }

    const now = Date.now()
    const timestamps = cooldowns.get(command.name)
    const cooldownAmount = (command.cooldown || 3) * 1000

    if (timestamps.has(message.author.id)) {
      const expirationTime = timestamps.get(message.author.id) + cooldownAmount

      if (now < expirationTime) {
        const timeLeft = (expirationTime - now) / 1000
        return message.reply(
          `Por favor espera ${timeLeft.toFixed(1)} segundos más antes de usar el comando \`${command.name}\` nuevamente.`,
        )
      }
    }

    timestamps.set(message.author.id, now)
    setTimeout(() => timestamps.delete(message.author.id), cooldownAmount)

    try {
      await command.execute(message, args, client)
    } catch (error) {
      console.error(error)
      message.reply("¡Hubo un error al ejecutar ese comando!")
    }
    return
  }

  if (leaderboardRoleCommands.includes(commandName)) {
    console.log(`Comando ${commandName} detectado con prefijo`)

    if (!message.member.roles.cache.has(config.leaderboardRoleId) && !isStaff(message.member)) {
      return message.reply("No tienes permiso para usar este comando.")
    }

    const { cooldowns } = client

    if (!cooldowns.has(command.name)) {
      cooldowns.set(command.name, new Collection())
    }

    const now = Date.now()
    const timestamps = cooldowns.get(command.name)
    const cooldownAmount = (command.cooldown || 3) * 1000

    if (timestamps.has(message.author.id)) {
      const expirationTime = timestamps.get(message.author.id) + cooldownAmount

      if (now < expirationTime) {
        const timeLeft = (expirationTime - now) / 1000
        return message.reply(
          `Por favor espera ${timeLeft.toFixed(1)} segundos más antes de usar el comando \`${command.name}\` nuevamente.`,
        )
      }
    }

    timestamps.set(message.author.id, now)
    setTimeout(() => timestamps.delete(message.author.id), cooldownAmount)

    try {
      await command.execute(message, args, client)
    } catch (error) {
      console.error(`Error al ejecutar el comando ${commandName}:`, error)
      message.reply("¡Hubo un error al ejecutar ese comando!")
    }
    return
  }

  if (staffOnlyCommands.includes(commandName)) {
    const member = message.member
    if (!isStaff(member)) {
      return message.reply("Solo el staff puede usar este comando.")
    }

    const { cooldowns } = client

    if (!cooldowns.has(command.name)) {
      cooldowns.set(command.name, new Collection())
    }

    const now = Date.now()
    const timestamps = cooldowns.get(command.name)
    const cooldownAmount = (command.cooldown || 3) * 1000

    if (timestamps.has(message.author.id)) {
      const expirationTime = timestamps.get(message.author.id) + cooldownAmount

      if (now < expirationTime) {
        const timeLeft = (expirationTime - now) / 1000
        return message.reply(
          `Por favor espera ${timeLeft.toFixed(1)} segundos más antes de usar el comando \`${command.name}\` nuevamente.`,
        )
      }
    }

    timestamps.set(message.author.id, now)
    setTimeout(() => timestamps.delete(message.author.id), cooldownAmount)

    try {
      await command.execute(message, args, client)
    } catch (error) {
      console.error(error)
      message.reply("¡Hubo un error al ejecutar ese comando!")
    }
    return
  }

  // ===== SISTEMA DE MANTENIMIENTO =====
  // Verificar si el bot está en modo mantenimiento
  if (MaintenanceCommand.isMaintenanceMode()) {
    // Comandos permitidos durante mantenimiento
    const allowedCommands = ['maintenance', 'help']

    if (!allowedCommands.includes(commandName)) {
      console.log(`🔧 [MANTENIMIENTO] Comando ${commandName} bloqueado para ${message.author.tag}`)

      const embed = new EmbedBuilder()
        .setColor('#FF6B35')
        .setTitle('<:bmo_shocked:1424120882900762674> BMO en mantenimiento')
        .setDescription('*Estamos trabajando en mejoras para ti*')
        .addFields(
          { name: '✅ Disponible', value: 'Help', inline: false }
        )
        .setFooter({ text: 'Gracias por tu paciencia' })
        .setTimestamp()

      return message.reply({ embeds: [embed] })
    }
  }

  if (musicCommands.includes(commandName)) {
    // Music commands can ONLY be used in music channel
    console.log(`🎵 [CHANNEL CHECK] Comando de música detectado: ${commandName}`)
    console.log(`🎵 [CHANNEL CHECK] Canal actual: ${message.channelId}`)
    console.log(`🎵 [CHANNEL CHECK] Canal música permitido: ${config.musicChannelId}`)
    console.log(`🎵 [CHANNEL CHECK] ¿Es canal música? ${message.channelId === config.musicChannelId}`)

    if (message.channelId !== '1355570498653786392') {
      console.log(`❌ [CHANNEL CHECK] Comando de música bloqueado en canal ${message.channelId}`)
      return message.reply(
        "Los comandos de música solo pueden usarse en el canal de test.",
      )
    }
    console.log(`✅ [CHANNEL CHECK] Comando de música permitido en canal ${message.channelId}`)
  } else {
    // Non-music commands can only be used in general channel
    // EXCEPCIÓN: Comando maintenance solo en canal de test
    // EXCEPCIÓN: Comando say puede usarse en cualquier canal
    if (commandName === 'maintenance') {
      if (message.channelId !== '1355570498653786392') {
        return message.reply("Este comando solo puede usarse en el canal de mantenimiento.")
      }
    } else if (commandName === 'say' || commandName === 'ia') {
      // Comandos say e ia pueden usarse en cualquier canal (sin restricciones)
      // La verificación de permisos se hace en el propio comando

    } else if (message.channelId !== config.generalChannelId) {
      return message.reply("Este comando solo puede usarse en el canal general.")
    }
  }

  const member = message.member

  // Excepción para say - verificación de permisos se hace en el propio comando
  if (commandName === "say") {
    // La verificación de permisos (solo staffRoleId) se hace en el propio comando say.js
    // No verificar permisos aquí para permitir que el comando maneje su propia verificación
  } else if (commandName === "maintenance") {
    // Comando de mantenimiento - verificar rol específico
    if (!member.roles.cache.has("1347657207247798443")) {
      return message.reply("❌ No tienes permisos para usar este comando.")
    }
    if (message.channelId !== "1355570498653786392") {
      return message.reply("❌ Este comando solo puede usarse en el canal de mantenimiento.")
    }
  } else if (!hasPermission(member)) {
    return message.reply("Solo los boosters, VIPs o staff pueden usar este comando.")
  }

  if (!selfTargetExemptCommands.includes(commandName)) {
    const mentionedUser = message.mentions.users.first()
    if (mentionedUser && mentionedUser.id === message.author.id) {
      return message.reply("¡No puedes usar este comando en ti mismo! Usa el comando con otros usuarios.")
    }

    if (mentionedUser && mentionedUser.id === client.user.id) {
      return message.reply("¡No puedes interactuar conmigo! Usa el comando con los demás usuarios.")
    }
  }

  const { cooldowns } = client

  if (!cooldowns.has(command.name)) {
    cooldowns.set(command.name, new Collection())
  }

  const now = Date.now()
  const timestamps = cooldowns.get(command.name)
  const cooldownAmount = (command.cooldown || 3) * 1000

  if (timestamps.has(message.author.id)) {
    const expirationTime = timestamps.get(message.author.id) + cooldownAmount

    if (now < expirationTime) {
      const timeLeft = (expirationTime - now) / 1000
      return message.reply(
        `Por favor espera ${timeLeft.toFixed(1)} segundos más antes de usar el comando \`${command.name}\` nuevamente.`,
      )
    }
  }

  timestamps.set(message.author.id, now)
  setTimeout(() => timestamps.delete(message.author.id), cooldownAmount)

  try {
    await command.execute(message, args, client)
  } catch (error) {
    console.error(error)
    message.reply("¡Hubo un error al ejecutar ese comando!")
  }
})

// Manejar interacciones de comandos slash (código permanece igual)
client.on("interactionCreate", async (interaction) => {
  if (!interaction.isChatInputCommand() && !interaction.isButton() && !interaction.isStringSelectMenu()) return

  if (interaction.isChatInputCommand()) {
    const command = client.commands.get(interaction.commandName)
    if (!command) return

    // ===== SISTEMA DE MANTENIMIENTO PARA SLASH =====
    // Verificar si el bot está en modo mantenimiento
    if (MaintenanceCommand.isMaintenanceMode()) {
      // Comandos permitidos durante mantenimiento
      const allowedCommands = ['maintenance', 'help']

      if (!allowedCommands.includes(interaction.commandName)) {
        console.log(`🔧 [MANTENIMIENTO] Comando slash ${interaction.commandName} bloqueado para ${interaction.user.tag}`)

        const embed = new EmbedBuilder()
          .setColor('#FF6B35')
          .setTitle('<:bmo_shocked:1424120882900762674> BMO en mantenimiento')
          .setDescription('*Estamos trabajando en mejoras para ti*')
          .addFields(
            { name: '✅ Disponible', value: 'Help', inline: false }
          )
          .setFooter({ text: 'Gracias por tu paciencia' })
          .setTimestamp()

        return interaction.reply({ embeds: [embed], ephemeral: true })
      }
    }

    if (interaction.commandName === "help") {
      const { cooldowns } = client

      if (!cooldowns.has(command.name)) {
        cooldowns.set(command.name, new Collection())
      }

      const now = Date.now()
      const timestamps = cooldowns.get(command.name)
      const cooldownAmount = (command.cooldown || 3) * 1000

      if (timestamps.has(interaction.user.id)) {
        const expirationTime = timestamps.get(interaction.user.id) + cooldownAmount

        if (now < expirationTime) {
          const timeLeft = (expirationTime - now) / 1000
          return interaction.reply({
            content: `Por favor espera ${timeLeft.toFixed(1)} segundos más antes de usar el comando \`${command.name}\` nuevamente.`,
            ephemeral: true,
          })
        }
      }

      timestamps.set(interaction.user.id, now)
      setTimeout(() => timestamps.delete(interaction.user.id), cooldownAmount)

      try {
        if (command.slashExecute) {
          await command.slashExecute(interaction, client)
        } else {
          await command.execute(interaction, client)
        }
      } catch (error) {
        console.error(error)
        await interaction.reply({
          content: "¡Hubo un error al ejecutar este comando!",
          ephemeral: true,
        })
      }
      return
    }

    if (leaderboardRoleCommands.includes(interaction.commandName)) {
      if (!interaction.member.roles.cache.has(config.leaderboardRoleId) && !isStaff(interaction.member)) {
        return interaction.reply({
          content: "No tienes permiso para usar este comando.",
          ephemeral: true,
        })
      }

      const { cooldowns } = client

      if (!cooldowns.has(command.name)) {
        cooldowns.set(command.name, new Collection())
      }

      const now = Date.now()
      const timestamps = cooldowns.get(command.name)
      const cooldownAmount = (command.cooldown || 3) * 1000

      if (timestamps.has(interaction.user.id)) {
        const expirationTime = timestamps.get(interaction.user.id) + cooldownAmount

        if (now < expirationTime) {
          const timeLeft = (expirationTime - now) / 1000
          return interaction.reply({
            content: `Por favor espera ${timeLeft.toFixed(1)} segundos más antes de usar el comando \`${command.name}\` nuevamente.`,
            ephemeral: true,
          })
        }
      }

      timestamps.set(interaction.user.id, now)
      setTimeout(() => timestamps.delete(interaction.user.id), cooldownAmount)

      try {
        if (command.slashExecute) {
          await command.slashExecute(interaction, client)
        } else {
          await command.execute(interaction, client)
        }
      } catch (error) {
        console.error(error)
        await interaction.reply({
          content: "¡Hubo un error al ejecutar este comando!",
          ephemeral: true,
        })
      }
      return
    }

    if (staffOnlyCommands.includes(interaction.commandName)) {
      const member = interaction.member
      if (!isStaff(member)) {
        return interaction.reply({
          content: "Solo el staff puede usar este comando.",
          ephemeral: true,
        })
      }

      const { cooldowns } = client

      if (!cooldowns.has(command.name)) {
        cooldowns.set(command.name, new Collection())
      }

      const now = Date.now()
      const timestamps = cooldowns.get(command.name)
      const cooldownAmount = (command.cooldown || 3) * 1000

      if (timestamps.has(interaction.user.id)) {
        const expirationTime = timestamps.get(interaction.user.id) + cooldownAmount

        if (now < expirationTime) {
          const timeLeft = (expirationTime - now) / 1000
          return interaction.reply({
            content: `Por favor espera ${timeLeft.toFixed(1)} segundos más antes de usar el comando \`${command.name}\` nuevamente.`,
            ephemeral: true,
          })
        }
      }

      timestamps.set(interaction.user.id, now)
      setTimeout(() => timestamps.delete(interaction.user.id), cooldownAmount)

      try {
        if (command.slashExecute) {
          await command.slashExecute(interaction, client)
        } else {
          await command.execute(interaction, client)
        }
      } catch (error) {
        console.error(error)
        await interaction.reply({
          content: "¡Hubo un error al ejecutar este comando!",
          ephemeral: true,
        })
      }
      return
    }

    if (musicCommands.includes(interaction.commandName)) {
      // Music commands can ONLY be used in music channel
      console.log(`🎵 [SLASH CHANNEL CHECK] Comando de música detectado: ${interaction.commandName}`)
      console.log(`🎵 [SLASH CHANNEL CHECK] Canal actual: ${interaction.channelId}`)
      console.log(`🎵 [SLASH CHANNEL CHECK] Canal música permitido: ${config.musicChannelId}`)
      console.log(`🎵 [SLASH CHANNEL CHECK] ¿Es canal música? ${interaction.channelId === config.musicChannelId}`)

      if (interaction.channelId !== '1355570498653786392') {
        console.log(`❌ [SLASH CHANNEL CHECK] Comando de música bloqueado en canal ${interaction.channelId}`)
        return interaction.reply({
          content: "Los comandos de música solo pueden usarse en el canal de test.",
          ephemeral: true,
        })
      }
      console.log(`✅ [SLASH CHANNEL CHECK] Comando de música permitido en canal ${interaction.channelId}`)
    } else {
      // Non-music commands can only be used in general channel
      // EXCEPCIÓN: Comando maintenance solo en canal de test
      // EXCEPCIÓN: Comando say puede usarse en cualquier canal
      if (interaction.commandName === 'maintenance') {
        if (interaction.channelId !== '1355570498653786392') {
          return interaction.reply({
            content: "Este comando solo puede usarse en el canal de mantenimiento.",
            ephemeral: true,
          })
        }
      } else if (interaction.commandName === 'say' || interaction.commandName === 'ia') {
        // Comandos say e ia pueden usarse en cualquier canal (sin restricciones)
        // La verificación de permisos se hace en el propio comando

      } else if (interaction.channelId !== config.generalChannelId) {
        return interaction.reply({
          content: "Este comando solo puede usarse en el canal general.",
          ephemeral: true,
        })
      }
    }

    const member = interaction.member

    // Excepción para say - verificación de permisos se hace en el propio comando
    if (interaction.commandName === "say") {
      // La verificación de permisos (solo staffRoleId) se hace en el propio comando say.js
      // No verificar permisos aquí para permitir que el comando maneje su propia verificación
    } else if (interaction.commandName === "maintenance") {
      // Comando de mantenimiento - verificar rol específico
      if (!member.roles.cache.has("1347657207247798443")) {
        return interaction.reply({
          content: "❌ No tienes permisos para usar este comando.",
          ephemeral: true,
        })
      }
      if (interaction.channelId !== "1355570498653786392") {
        return interaction.reply({
          content: "❌ Este comando solo puede usarse en el canal de mantenimiento.",
          ephemeral: true,
        })
      }
    } else if (!hasPermission(member)) {
      return interaction.reply({
        content: "Solo los boosters, VIPs o staff pueden usar este comando.",
        ephemeral: true,
      })
    }

    if (!selfTargetExemptCommands.includes(interaction.commandName)) {
      const targetUser = interaction.options.getUser("usuario")
      if (targetUser && targetUser.id === interaction.user.id) {
        return interaction.reply({
          content: "¡No puedes usar este comando en ti mismo! Usa el comando con otros usuarios.",
          ephemeral: true,
        })
      }

      if (targetUser && targetUser.id === client.user.id) {
        return interaction.reply({
          content: "¡No puedes interactuar conmigo! Usa el comando con los demás usuarios.",
          ephemeral: true,
        })
      }
    }

    const { cooldowns } = client

    if (!cooldowns.has(command.name)) {
      cooldowns.set(command.name, new Collection())
    }

    const now = Date.now()
    const timestamps = cooldowns.get(command.name)
    const cooldownAmount = (command.cooldown || 3) * 1000

    if (timestamps.has(interaction.user.id)) {
      const expirationTime = timestamps.get(interaction.user.id) + cooldownAmount

      if (now < expirationTime) {
        const timeLeft = (expirationTime - now) / 1000
        return interaction.reply({
          content: `Por favor espera ${timeLeft.toFixed(1)} segundos más antes de usar el comando \`${command.name}\` nuevamente.`,
          ephemeral: true,
        })
      }
    }

    timestamps.set(interaction.user.id, now)
    setTimeout(() => timestamps.delete(interaction.user.id), cooldownAmount)

    try {
      if (command.slashExecute) {
        await command.slashExecute(interaction, client)
      } else {
        await command.execute(interaction, client)
      }
    } catch (error) {
      console.error(error)
      await interaction.reply({
        content: "¡Hubo un error al ejecutar este comando!",
        ephemeral: true,
      })
    }
  }

  // Resto del código de manejo de interacciones permanece igual...
  // Manejar interacciones de botones
  if (interaction.isButton()) {
    // ===== SISTEMA DE MANTENIMIENTO PARA BOTONES =====
    // Verificar si el bot está en modo mantenimiento
    if (MaintenanceCommand.isMaintenanceMode()) {
      const customIdParts = interaction.customId.split("_")
      const action = customIdParts[0]

      // Botones permitidos durante mantenimiento
      const allowedButtonActions = ['help']

      if (!allowedButtonActions.includes(action)) {
        console.log(`🔧 [MANTENIMIENTO] Botón ${action} bloqueado para ${interaction.user.tag}`)

        const embed = new EmbedBuilder()
          .setColor('#FF6B35')
          .setTitle('<:bmo_shocked:1424120882900762674> BMO en mantenimiento')
          .setDescription('*Estamos trabajando en mejoras para ti*')
          .addFields(
            { name: '✅ Disponible', value: 'Help', inline: false }
          )
          .setFooter({ text: 'Gracias por tu paciencia' })
          .setTimestamp()

        return interaction.reply({ embeds: [embed], ephemeral: true })
      }
    }

    const customIdParts = interaction.customId.split("_")
    const action = customIdParts[0]



    // Manejar botones del Hall of Fame
    if (action === "halloffame") {
      const command = client.commands.get("halloffame")
      if (command) {
        try {
          // Ejecutar el comando con la interacción
          await command.execute(interaction, null, client)
        } catch (error) {
          console.error("Error al manejar botón de Hall of Fame:", error)
          if (!interaction.replied && !interaction.deferred) {
            await interaction
              .reply({
                content: "Hubo un error al procesar esta interacción.",
                ephemeral: true,
              })
              .catch(() => { })
          }
        }
      }
      return
    }

    // Manejar botones de Trend
    if (action === "trend") {
      const command = client.commands.get("trend")
      if (command) {
        try {
          // Ejecutar el comando con la interacción
          await command.execute(interaction, null, client)
        } catch (error) {
          console.error("Error al manejar botón de Trend:", error)
          if (!interaction.replied && !interaction.deferred) {
            await interaction
              .reply({
                content: "Hubo un error al procesar esta interacción.",
                ephemeral: true,
              })
              .catch(() => { })
          }
        }
      }
      return
    }

    // Manejar botones para unirse a canales de voz
    if (action === "join") {
      const channelId = customIdParts[2]

      try {
        // Verificar si el canal existe
        const voiceChannel = await client.channels.fetch(channelId).catch(() => null)

        if (!voiceChannel || voiceChannel.type !== 2) {
          // 2 es el tipo para canales de voz
          return interaction.reply({
            content: "❌ **Error:** El canal de voz ya no existe o ha sido modificado.",
            ephemeral: true,
          })
        }

        // Crear un enlace para unirse al canal de voz
        const inviteLink = `https://discord.com/channels/${interaction.guild.id}/${channelId}`

        // Responder con un mensaje que contiene el enlace
        await interaction.reply({
          content: `🎧 **¡Haz clic para unirte a [${voiceChannel.name}](${inviteLink})!**\n> Hay **${voiceChannel.members.size}** usuarios conectados.`,
          ephemeral: true,
        })
      } catch (error) {
        console.error("Error al manejar botón de unirse a canal de voz:", error)
        await interaction.reply({
          content: "❌ **Error:** No se pudo procesar la solicitud para unirse al canal de voz.",
          ephemeral: true,
        })
      }
      return
    }

    // Manejar botón de actualización de tendencias
    if (action === "trend_refresh") {
      try {
        await interaction.deferUpdate()
        await trendManager.queueUpdate()

        // Opcional: enviar un mensaje efímero confirmando la actualización
        await interaction.followUp({
          content: "✅ Mensaje de tendencias actualizado correctamente.",
          ephemeral: true,
        })
      } catch (error) {
        console.error("Error al actualizar tendencias:", error)
        if (!interaction.replied && !interaction.deferred) {
          await interaction.reply({
            content: "❌ Error al actualizar tendencias.",
            ephemeral: true,
          })
        }
      }
      return
    }

    // Manejar botón de información de tendencias
    if (action === "trend_info") {
      try {
        const embed = new EmbedBuilder()
          .setColor("#5865F2")
          .setTitle("ℹ️ Información sobre Trending Voice Channels")
          .setDescription(
            "**¿Qué es esto?**\n" +
            "Este panel muestra los canales de voz más populares en tiempo real.\n\n" +
            "**¿Cómo funciona?**\n" +
            "- Los canales se ordenan por número de usuarios conectados\n" +
            "- Se actualiza automáticamente cada 60 segundos\n" +
            "- Puedes hacer clic en los botones para unirte a un canal\n\n" +
            "**Comandos disponibles:**\n" +
            "`/trend setup` - Configura un nuevo canal\n" +
            "`/trend emoji` - Personaliza los emojis\n" +
            "`/trend clear` - Elimina un canal de la lista\n" +
            "`/trend refresh` - Actualiza manualmente",
          )
          .setFooter({
            text: "GW2 • Trending Voice Channels",
            iconURL: "https://cdn.discordapp.com/attachments/123456789/123456789/gw2_icon.png", // Reemplaza con tu URL de imagen
          })

        await interaction.reply({
          embeds: [embed],
          ephemeral: true,
        })
      } catch (error) {
        console.error("Error al mostrar información de tendencias:", error)
        await interaction.reply({
          content: "❌ Error al mostrar información.",
          ephemeral: true,
        })
      }
      return
    }

    // Manejar botones para unirse a canales de voz desde el mensaje de tendencias
    if (interaction.customId.startsWith("join_vc_")) {
      const channelId = interaction.customId.replace("join_vc_", "")

      try {
        // Verificar si el canal existe
        const voiceChannel = await interaction.client.channels.fetch(channelId).catch(() => null)

        if (!voiceChannel) {
          return interaction.reply({
            content: "**El canal de voz ya no existe.**",
            ephemeral: true,
          })
        }

        // Verificar si el usuario ya está en un canal de voz
        const member = interaction.member

        if (member.voice.channelId === channelId) {
          return interaction.reply({
            content: `**Ya estás conectado a <#${channelId}>.**`,
            ephemeral: true,
          })
        }

        // No podemos mover al usuario directamente, así que le damos instrucciones
        await interaction.reply({
          content: `**Haz clic para unirte a <#${channelId}>**`,
          ephemeral: true,
        })

        // Actualizar el mensaje de tendencias usando queueUpdate en lugar de updateTrendMessage
        await trendManager.queueUpdate()
      } catch (error) {
        console.error("Error al manejar botón de unirse a canal:", error)
        await interaction.reply({
          content: `**Error al unirse al canal:** ${error.message}`,
          ephemeral: true,
        })
      }
      return
    }

    if (action === "respond") {
      const commandName = customIdParts[1]
      // Ajuste para soportar IDs con token extra (accept/reject) en comandos como marry
      let senderId
      let targetId
      if (customIdParts.length >= 5 && (customIdParts[2] === "accept" || customIdParts[2] === "reject")) {
        senderId = customIdParts[3]
        targetId = customIdParts[4]
      } else {
        senderId = customIdParts[2]
        targetId = customIdParts[3]
      }

      // Verificar si el usuario que hace clic es el objetivo del comando original
      // Excepción para el comando "hi" que puede ser respondido por cualquiera
      if (commandName !== "hi" && interaction.user.id !== targetId) {
        return interaction.reply({
          content: "Solo la persona a la que se dirigió este comando puede responder.",
          ephemeral: true,
        })
      }

      // Obtener el comando correcto basado en el nombre del comando en el customId
      const command = client.commands.get(commandName)
      if (!command || !command.handleButton) return

      try {
        // CAMBIO IMPORTANTE: Solo desactivar botones para comandos que NO sean "hi"
        if (commandName !== "hi" && interaction.message) {
          // Obtener los componentes actuales
          const currentComponents = interaction.message.components
          if (currentComponents && currentComponents.length > 0) {
            // Crear nuevos componentes con botones desactivados
            const disabledComponents = currentComponents.map((row) => {
              // Crear una nueva fila de acción
              const newRow = new ActionRowBuilder()

              // Obtener los botones de la fila actual y desactivarlos
              row.components.forEach((button) => {
                newRow.addComponents(ButtonBuilder.from(button).setDisabled(true))
              })

              return newRow
            })

            // Actualizar el mensaje con los botones desactivados
            await interaction.message.edit({ components: disabledComponents })
          }
        }

        // Ejecutar el manejador de botones del comando
        await command.handleButton(interaction, senderId, client)
      } catch (error) {
        console.error("❌ [ERROR] Error en handleButton:", error)

        // Intentar responder con un mensaje de error
        try {
          if (!interaction.replied && !interaction.deferred) {
            await interaction.reply({
              content: "¡Hubo un error al procesar esta interacción!",
              ephemeral: true,
            })
          } else {
            await interaction.followUp({
              content: "¡Hubo un error al procesar esta interacción!",
              ephemeral: true,
            })
          }
        } catch (replyError) {
          console.error("❌ [ERROR] No se pudo enviar mensaje de error:", replyError)
        }
      }
    }

    // Manejar interacciones de botones para salas privadas
    if (interaction.customId.startsWith("private_rooms_")) {
      try {
        const command = client.commands.get("privaterooms")
        if (command) {
          if (interaction.customId === "private_rooms_start") {
            await command.handleStartChat(interaction)
          } else if (interaction.customId === "private_rooms_leave") {
            await command.handleLeaveQueue(interaction)
          }
        }
        return
      } catch (error) {
        console.error("Error al procesar botón de salas privadas:", error)
        await interaction.reply({
          content: "❌ Error al procesar la acción.",
          ephemeral: true,
        })
        return
      }
    }

    // Procesar botones de postulaciones
    if (interaction.customId.startsWith("postulacion_")) {
      // Verificar que el usuario tiene el rol de staff
      if (!interaction.member.roles.cache.has(config.staffRoleId)) {
        return interaction.reply({
          content: "❌ Solo el personal del staff puede gestionar postulaciones.",
          ephemeral: true,
        })
      }

      const parts = interaction.customId.split("_")
      const accion = parts[1] // aceptar, rechazar, perfil
      const userId = parts[2]
      const puesto = parts[3] // opcional, presente en aceptar/rechazar

      try {
        // Buscar al usuario que se postuló
        const usuario = await interaction.guild.members.fetch(userId).catch(() => null)

        // Cargar la configuración de postulaciones
        const postulacionesConfigPath = path.join(__dirname, "data", "postulaciones.json")
        let postulacionesConfig = {}

        try {
          if (fs.existsSync(postulacionesConfigPath)) {
            const data = fs.readFileSync(postulacionesConfigPath, "utf8")
            postulacionesConfig = JSON.parse(data)
          }
        } catch (configError) {
          console.error("Error al cargar la configuración de postulaciones:", configError)
        }

        if (accion === "aceptar") {
          await interaction.deferReply({ ephemeral: true })

          // Crear un embed para la notificación de aceptación usando la configuración
          const mensajeAceptado = postulacionesConfig.mensajes?.aceptado || {
            titulo: "✅ Postulación Aceptada",
            descripcion: "La postulación de {usuario} ha sido **ACEPTADA** por {staff}.",
            color: "#2ECC71",
          }

          const embedAceptado = new EmbedBuilder()
            .setColor(mensajeAceptado.color)
            .setTitle(mensajeAceptado.titulo)
            .setDescription(
              mensajeAceptado.descripcion
                .replace("{usuario}", usuario ? usuario : `<@${userId}>`)
                .replace("{staff}", interaction.user),
            )
            .addFields(
              { name: "Puesto", value: puesto || "No especificado" },
              {
                name: "Acción requerida",
                value: "Contacta al usuario por MD para informarle y programar una entrevista.",
              },
            )
            .setTimestamp()
            .setFooter({
              text: "Sistema de Postulaciones • GW2",
              iconURL: interaction.guild.iconURL({ dynamic: true }),
            })

          // Actualizar el mensaje original con la información de aceptación
          await interaction.message.edit({
            embeds: [interaction.message.embeds[0], embedAceptado],
            components: [], // Quitar los botones
          })

          await interaction.editReply({
            content: `✅ Has aceptado la postulación de ${usuario ? usuario.user.tag : userId}.`,
          })

          // Si tenemos acceso al usuario, intentar enviarle un DM
          if (usuario) {
            try {
              const mensajeDM = postulacionesConfig.mensajes?.aceptadoDM || {
                titulo: "✅ ¡Felicidades! Tu postulación ha sido aceptada",
                descripcion:
                  "Tu postulación para el puesto de **{puesto}** ha sido aceptada.\n\nNos pondremos en contacto contigo pronto para coordinar los siguientes pasos.\n\n¡Bienvenido al equipo!",
                color: "#2ECC71",
              }

              const embedDM = new EmbedBuilder()
                .setColor(mensajeDM.color)
                .setTitle(mensajeDM.titulo)
                .setDescription(mensajeDM.descripcion.replace("{puesto}", puesto || "Staff"))
                .setTimestamp()
                .setFooter({
                  text: `${interaction.guild.name} • Equipo de Staff`,
                  iconURL: interaction.guild.iconURL({ dynamic: true }),
                })

              await usuario.send({ embeds: [embedDM] })
            } catch (dmError) {
              console.error(`No se pudo enviar DM a ${usuario.user.tag}:`, dmError)
              await interaction.followUp({
                content: "⚠️ No se pudo enviar un mensaje directo al usuario. Es posible que tenga los DMs cerrados.",
                ephemeral: true,
              })
            }
          }
        } else if (accion === "rechazar") {
          await interaction.deferReply({ ephemeral: true })

          // Crear un embed para la notificación de rechazo usando la configuración
          const mensajeRechazado = postulacionesConfig.mensajes?.rechazado || {
            titulo: "❌ Postulación Rechazada",
            descripcion: "La postulación de {usuario} ha sido **RECHAZADA** por {staff}.",
            color: "#E74C3C",
          }

          const embedRechazado = new EmbedBuilder()
            .setColor(mensajeRechazado.color)
            .setTitle(mensajeRechazado.titulo)
            .setDescription(
              mensajeRechazado.descripcion
                .replace("{usuario}", usuario ? usuario : `<@${userId}>`)
                .replace("{staff}", interaction.user),
            )
            .addFields({ name: "Puesto", value: puesto || "No especificado" })
            .setTimestamp()
            .setFooter({
              text: "Sistema de Postulaciones • GW2",
              iconURL: interaction.guild.iconURL({ dynamic: true }),
            })

          // Actualizar el mensaje original
          await interaction.message.edit({
            embeds: [interaction.message.embeds[0], embedRechazado],
            components: [], // Quitar los botones
          })

          await interaction.editReply({
            content: `✅ Has rechazado la postulación de ${usuario ? usuario.user.tag : userId}.`,
          })

          // Si tenemos acceso al usuario, intentar enviarle un DM
          if (usuario) {
            try {
              const mensajeDM = postulacionesConfig.mensajes?.rechazadoDM || {
                titulo: "❌ Información sobre tu postulación",
                descripcion:
                  "Agradecemos tu interés en formar parte del equipo de **{guild}** como **{puesto}**.\n\nLamentablemente, en esta ocasión no hemos podido aceptar tu postulación. Te animamos a seguir participando activamente en la comunidad.\n\n¡Gracias por tu interés!",
                color: "#E74C3C",
              }

              const embedDM = new EmbedBuilder()
                .setColor(mensajeDM.color)
                .setTitle(mensajeDM.titulo)
                .setDescription(
                  mensajeDM.descripcion
                    .replace("{guild}", interaction.guild.name)
                    .replace("{puesto}", puesto || "Staff"),
                )
                .setTimestamp()
                .setFooter({
                  text: `${interaction.guild.name} • Equipo de Staff`,
                  iconURL: interaction.guild.iconURL({ dynamic: true }),
                })

              await usuario.send({ embeds: [embedDM] })
            } catch (dmError) {
              console.error(`No se pudo enviar DM a ${usuario.user.tag}:`, dmError)
              await interaction.followUp({
                content: "⚠️ No se pudo enviar un mensaje directo al usuario. Es posible que tenga los DMs cerrados.",
                ephemeral: true,
              })
            }
          }
        } else if (accion === "perfil") {
          if (!usuario) {
            return interaction.reply({
              content: "❌ No se pudo encontrar al usuario.",
              ephemeral: true,
            })
          }

          const embedPerfil = new EmbedBuilder()
            .setColor("#3498DB")
            .setTitle(`Perfil de ${usuario.user.tag}`)
            .setThumbnail(usuario.user.displayAvatarURL({ dynamic: true }))
            .addFields(
              { name: "ID", value: usuario.id, inline: true },
              { name: "Se unió", value: `<t:${Math.floor(usuario.joinedTimestamp / 1000)}:R>`, inline: true },
              {
                name: "Cuenta creada",
                value: `<t:${Math.floor(usuario.user.createdTimestamp / 1000)}:R>`,
                inline: true,
              },
            )
            .setFooter({
              text: "Sistema de Postulaciones • GW2",
              iconURL: interaction.guild.iconURL({ dynamic: true }),
            })

          await interaction.reply({
            embeds: [embedPerfil],
            ephemeral: true,
          })
        }
      } catch (error) {
        console.error("Error al procesar interacción de postulación:", error)
        await interaction.reply({
          content: "❌ Ha ocurrido un error al procesar esta acción.",
          ephemeral: true,
        })
      }
    } else if (interaction.customId.startsWith("postulaciones_")) {
      try {
        // Obtener el comando de postulaciones
        const command = client.commands.get("postulaciones")
        if (!command || !command.handleMenuSelection) {
          return interaction.reply({
            content: "❌ Error: El sistema de postulaciones no está disponible.",
            ephemeral: true,
          })
        }

        // Cargar la configuración de postulaciones
        const postulacionesConfigPath = path.join(__dirname, "data", "postulaciones.json")
        let postulacionesConfig = {}

        try {
          if (fs.existsSync(postulacionesConfigPath)) {
            const data = fs.readFileSync(postulacionesConfigPath, "utf8")
            postulacionesConfig = JSON.parse(data)
          }
        } catch (configError) {
          console.error("Error al cargar la configuración de postulaciones:", configError)
          return interaction.reply({
            content: "❌ Error al cargar la configuración del sistema.",
            ephemeral: true,
          })
        }

        // Procesar la selección usando el manejador del comando
        await command.handleMenuSelection(interaction, postulacionesConfig)
      } catch (error) {
        console.error("Error al procesar selección de postulaciones:", error)
        await interaction.reply({
          content: "❌ Ha ocurrido un error al procesar tu selección.",
          ephemeral: true,
        })
      }
    }

    // Manejar botones de avatar
    if (action === "avatar") {
      const command = client.commands.get("avatar")
      if (command && command.handleButton) {
        try {
          await command.handleButton(interaction, client)
        } catch (error) {
          console.error("Error al manejar botón de avatar:", error)
          if (!interaction.replied && !interaction.deferred) {
            await interaction
              .reply({
                content: "❌ Ocurrió un error al procesar esta acción.",
                ephemeral: true,
              })
              .catch(() => { })
          }
        }
      }
      return
    }

    // Manejar botones de banner
    if (action === "banner") {
      const command = client.commands.get("banner")
      if (command && command.handleButton) {
        try {
          await command.handleButton(interaction, client)
        } catch (error) {
          console.error("Error al manejar botón de banner:", error)
          if (!interaction.replied && !interaction.deferred) {
            await interaction
              .reply({
                content: "❌ Ocurrió un error al procesar esta acción.",
                ephemeral: true,
              })
              .catch(() => { })
          }
        }
      }
      return
    }
  }

  // Manejar interacciones de menú desplegable (StringSelectMenu)
  if (interaction.isStringSelectMenu()) {
    const customId = interaction.customId
    const values = interaction.values

    // Registrar respuesta en consola para depuración
    console.log(`Menú seleccionado: ${customId}, valores seleccionados: ${values}`)

    // ⭐ COMENTADO: Este manejador duplicado causa conflictos con el collector del comando help
    // El comando help.js ahora maneja sus propias interacciones internamente
    /*
    if (customId.startsWith("help_category_")) {
      // Verificar que solo el usuario que ejecutó el comando pueda usar el menú
      const userId = customId.split("_")[2]
      if (userId !== interaction.user.id) {
        await interaction.reply({
          content: "❌ Solo puedes usar este menú si ejecutaste el comando `/help`",
          ephemeral: true,
        })
        return
      }

      // Llamar al método handleCategorySelection del comando help
      const helpCommand = client.commands.get("help")
      if (helpCommand && helpCommand.handleCategorySelection) {
        await helpCommand.handleCategorySelection(interaction, values[0])
      } else {
        console.log(`📋 Categoría de help seleccionada: ${values[0]} por ${interaction.user.tag}`)
      }
      return // Importante: return para que no continúe procesando otros casos
    }
    */

    // ⭐ COMENTADO: Este manejador también causa conflictos con el collector del comando help
    /*
    // Manejar menú de navegación del help
    if (customId.startsWith("help_main_")) {
      // ... (código comentado)
      return
    }
    */

    // Diferentes comportamientos basados en el customId
    if (customId.startsWith("menu_")) {
      // Menú genérico creado con el comando embedmenu
      const seleccionesTexto = values.map((value) => `\`${value}\``).join(", ")

      await interaction.reply({
        content: `✅ Has seleccionado: ${seleccionesTexto}`,
        ephemeral: true,
      })
    } else if (customId.startsWith("roles_")) {
      try {
        // Primero, indicar al usuario que estamos procesando su solicitud
        await interaction.deferReply({ ephemeral: true })

        // Extraer información del customId
        const parts = customId.split("_")
        const mode = parts[1] // toggle o fixed
        const guildId = parts[2]

        // Obtener el miembro que interactuó
        const member = interaction.member
        if (!member) {
          return interaction.editReply({ content: "❌ No se pudo encontrar tu información de usuario." })
        }

        // Obtener todos los roles disponibles en el menú
        const selectMenu = interaction.component
        const allRoleIds = selectMenu.options.map((option) => option.value)

        // Acciones según el modo
        if (mode === "toggle") {
          // En modo toggle, añadimos roles seleccionados que el usuario no tiene,
          // y quitamos roles que el usuario tiene pero ya no selecciona

          // Roles para añadir (seleccionados y no tiene)
          const rolesToAdd = values.filter((roleId) => !member.roles.cache.has(roleId))

          // Roles para quitar (no seleccionados pero los tiene)
          const rolesToRemove = allRoleIds.filter(
            (roleId) => !values.includes(roleId) && member.roles.cache.has(roleId),
          )

          // Aplicar cambios
          const addPromises = rolesToAdd.map((roleId) =>
            member.roles.add(roleId).catch((err) => console.error(`Error al añadir rol ${roleId}:`, err)),
          )

          const removePromises = rolesToRemove.map((roleId) =>
            member.roles.remove(roleId).catch((err) => console.error(`Error al quitar rol ${roleId}:`, err)),
          )

          await Promise.all([...addPromises, ...removePromises])

          // Mensajes para el usuario
          let mensaje = "✅ Tus roles han sido actualizados:\n"

          if (rolesToAdd.length > 0) {
            const rolesAñadidos = rolesToAdd.map((id) => `<@&${id}>`).join(", ")
            mensaje += `\n➕ Roles añadidos: ${rolesAñadidos}`
          }

          if (rolesToRemove.length > 0) {
            const rolesQuitados = rolesToRemove.map((id) => `<@&${id}>`).join(", ")
            mensaje += `\n➖ Roles quitados: ${rolesQuitados}`
          }

          if (rolesToAdd.length === 0 && rolesToRemove.length === 0) {
            mensaje = "ℹ️ No se han realizado cambios en tus roles."
          }

          await interaction.editReply({ content: mensaje })
        } else {
          // En modo fixed, simplemente asignamos los roles seleccionados
          const rolesToAdd = values

          // Aplicar cambios
          const addPromises = rolesToAdd.map((roleId) =>
            member.roles.add(roleId).catch((err) => console.error(`Error al añadir rol ${roleId}:`, err)),
          )

          await Promise.all(addPromises)

          // Mensaje para el usuario
          if (rolesToAdd.length > 0) {
            const rolesAñadidos = rolesToAdd.map((id) => `<@&${id}>`).join(", ")
            await interaction.editReply({
              content: `✅ Se te han asignado los siguientes roles: ${rolesAñadidos}`,
            })
          } else {
            await interaction.editReply({
              content: "ℹ️ No has seleccionado ningún rol para asignar.",
            })
          }
        }
      } catch (error) {
        console.error("Error al procesar selección de roles:", error)

        // Si ya se envió una respuesta diferida, usamos editReply
        if (interaction.deferred) {
          await interaction.editReply({
            content: `❌ Error al procesar los roles: ${error.message}`,
          })
        } else {
          // De lo contrario, usamos reply regular
          await interaction.reply({
            content: `❌ Error al procesar los roles: ${error.message}`,
            ephemeral: true,
          })
        }
      }
    } else if (customId.startsWith("postulaciones_")) {
      try {
        // Obtener el comando de postulaciones
        const command = client.commands.get("postulaciones")
        if (!command || !command.handleMenuSelection) {
          return interaction.reply({
            content: "❌ Error: El sistema de postulaciones no está disponible.",
            ephemeral: true,
          })
        }

        // Cargar la configuración de postulaciones
        const postulacionesConfigPath = path.join(__dirname, "data", "postulaciones.json")
        let postulacionesConfig = {}

        try {
          if (fs.existsSync(postulacionesConfigPath)) {
            const data = fs.readFileSync(postulacionesConfigPath, "utf8")
            postulacionesConfig = JSON.parse(data)
          }
        } catch (configError) {
          console.error("Error al cargar la configuración de postulaciones:", configError)
          return interaction.reply({
            content: "❌ Error al cargar la configuración del sistema.",
            ephemeral: true,
          })
        }

        // Procesar la selección usando el manejador del comando
        await command.handleMenuSelection(interaction, postulacionesConfig)
      } catch (error) {
        console.error("Error al procesar selección de postulaciones:", error)
        await interaction.reply({
          content: "❌ Ha ocurrido un error al procesar tu selección.",
          ephemeral: true,
        })
      }
    } else {
      // EXCEPCIÓN: No procesar interacciones del comando help (manejadas por el collector)
      if (customId.startsWith("help_category_") || customId.startsWith("help_back_")) {
        return; // Dejar que el collector del comando help lo maneje
      }

      // Comportamiento por defecto para otros menús
      await interaction.reply({
        content: `✅ Selección recibida: ${values.join(", ")}`,
        ephemeral: true,
      })
    }

    return
  }
})

// CRÍTICO: Eventos para rastrear tiempo en voz - CORREGIDO
client.on("voiceStateUpdate", async (oldState, newState) => {
  // Verificar que sea el servidor correcto
  if (oldState.guild?.id !== config.guildId && newState.guild?.id !== config.guildId) {
    return
  }

  const userId = oldState.member?.id || newState.member?.id
  if (!userId) return

  // IGNORAR BOTS - Fix para que no cuenten en el leaderboard
  const member = oldState.member || newState.member
  if (member?.user?.bot) {
    return
  }

  const now = Date.now()

  // Usuario se une a un canal de voz
  if (!oldState.channelId && newState.channelId) {
    voiceTimeTracker.set(userId, now)
    console.log(`🎙️ ${newState.member.user.tag} se unió a canal de voz`)

    // Actualizar tendencias
    trendManager.queueUpdate().catch((err) => console.error("Error updating trends on join:", err))
  }
  // Usuario sale de un canal de voz
  else if (oldState.channelId && !newState.channelId) {
    const joinTime = voiceTimeTracker.get(userId)
    if (joinTime) {
      const timeSpent = Math.floor((now - joinTime) / 60000) // minutos
      if (timeSpent > 0) {
        try {
          // CRÍTICO: Usar el método correcto de statsManager
          statsManager.incrementVoiceTime(userId, timeSpent, oldState.guild.id)
          console.log(
            `🎙️ ${oldState.member.user.tag} estuvo ${timeSpent} minutos en voz (Total: ${statsManager.getStats().voiceTime[userId] || timeSpent})`,
          )

          // ===== VERIFICAR INSIGNIAS DE VOZ =====
          const { checkAndAwardBadges, sendBadgeNotification } = require("./utils/badgeManager")
          const levelSystem = require("./utils/levelSystem")
          const profileManager = require("./utils/profileManager")

          // Obtener estadísticas actualizadas
          const userStats = statsManager.getUserStats(userId)
          const levelInfo = levelSystem.getUserLevelInfo(userStats.allTime.messages, userStats.allTime.voiceTime)

          // Obtener reputación del usuario
          let repData = 0
          try {
            const repPath = path.join(__dirname, 'data', 'reputation.json')
            if (fs.existsSync(repPath)) {
              const reputation = JSON.parse(fs.readFileSync(repPath, 'utf8'))
              repData = reputation.users && reputation.users[userId] ? reputation.users[userId].points : 0
            }
          } catch (error) {
            console.log("⚠️ No se pudo cargar reputación para insignias")
          }

          const hugsReceived = statsManager.getHugsReceived(userId) || 0

          // Contar besos recibidos
          let kissesReceived = 0
          try {
            const interactionsPath = path.join(__dirname, 'data', 'interactions.json')
            if (fs.existsSync(interactionsPath)) {
              const interactions = JSON.parse(fs.readFileSync(interactionsPath, 'utf8'))
              Object.entries(interactions.kissCount || {}).forEach(([key, count]) => {
                if (key.includes(userId)) {
                  kissesReceived += count
                }
              })
            }
          } catch (error) {
            console.log("⚠️ No se pudo cargar interacciones para insignias")
          }

          // Verificar si está casado
          let isMarried = false
          try {
            const marriagesPath = path.join(__dirname, 'data', 'marriages.json')
            if (fs.existsSync(marriagesPath)) {
              const marriages = JSON.parse(fs.readFileSync(marriagesPath, 'utf8'))
              isMarried = marriages.marriages && marriages.marriages[userId] ? true : false
            }
          } catch (error) {
            console.log("⚠️ No se pudo cargar matrimonios para insignias")
          }

          // Verificar y otorgar insignias
          // COMENTADO: Los anuncios de insignias han sido deshabilitados
          // const newBadges = checkAndAwardBadges(
          //   userId,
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
          //   await sendBadgeNotification(oldState.client, oldState.channel, oldState.member.user, newBadges)
          // }

        } catch (error) {
          console.error("Error al registrar tiempo de voz:", error)
        }
      }
      voiceTimeTracker.delete(userId)
    }

    // Actualizar tendencias
    trendManager.queueUpdate().catch((err) => console.error("Error updating trends on leave:", err))
  }
  // Usuario se mueve entre canales
  else if (oldState.channelId && newState.channelId && oldState.channelId !== newState.channelId) {
    // Registrar tiempo en el canal anterior
    const joinTime = voiceTimeTracker.get(userId)
    if (joinTime) {
      const timeSpent = Math.floor((now - joinTime) / 60000)
      if (timeSpent > 0) {
        try {
          statsManager.incrementVoiceTime(userId, timeSpent, oldState.guild.id)
          console.log(`🎙️ ${oldState.member.user.tag} estuvo ${timeSpent} minutos en voz (movimiento entre canales)`)
        } catch (error) {
          console.error("Error al registrar tiempo de voz:", error)
        }
      }
    }

    // Actualizar timestamp para el nuevo canal
    voiceTimeTracker.set(userId, now)

    // Actualizar tendencias
    trendManager.queueUpdate().catch((err) => console.error("Error updating trends on move:", err))
  }

  // Sistema de desmuteo automático
  if (newState.channelId === config.unmuteVoiceChannelId) {
    try {
      const member = newState.member

      if (member.voice.serverMute) {
        await member.voice.setMute(false)
      }

      if (member.voice.serverDeaf) {
        await member.voice.setDeaf(false)
      }
    } catch (error) {
      console.error("Error al desmutar/desensordecer usuario:", error)
    }
  }
})

// Actualizar el mensaje de tendencias cada 60 segundos
setInterval(() => {
  trendManager.queueUpdate().catch((err) => console.error("Error updating trend message:", err))
}, 60000)

// CRÍTICO: Limpiar trackers de voz al cerrar para evitar pérdida de datos
function gracefulShutdown() {
  console.log("🔄 Iniciando apagado controlado...")

  // Procesar tiempo de voz pendiente antes de cerrar
  const now = Date.now()
  for (const [userId, joinTime] of voiceTimeTracker.entries()) {
    const timeSpent = Math.floor((now - joinTime) / 60000)
    if (timeSpent > 0) {
      try {
        statsManager.incrementVoiceTime(userId, timeSpent, config.guildId)
        console.log(`🎙️ Tiempo de voz final registrado para usuario ${userId}: ${timeSpent} minutos`)
      } catch (error) {
        console.error("Error al registrar tiempo de voz final:", error)
      }
    }
  }
  voiceTimeTracker.clear()

  // Guardar estado del leaderboard
  try {
    leaderboardManager.saveState()
    console.log("💾 Estado del leaderboard guardado")
  } catch (error) {
    console.error("Error al guardar estado del leaderboard:", error)
  }

  // Limpiar recursos
  try {
    trendManager.cleanup()
    cronManager.stopAllJobs()
    leaderboardManager.cleanupAllIntervals()
    privateRoomsManager.cleanup()
    console.log("🧹 Recursos limpiados correctamente")
  } catch (error) {
    console.error("Error al limpiar recursos:", error)
  }

  client.destroy()
  console.log("👋 Bot desconectado correctamente")
  process.exit(0)
}

process.on("SIGINT", gracefulShutdown)
process.on("SIGTERM", gracefulShutdown)

client.login(config.token)