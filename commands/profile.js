const {
  SlashCommandBuilder,
  EmbedBuilder,
  AttachmentBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
} = require("discord.js")
const fs = require("fs")
const path = require("path")
const statsManager = require("../utils/statsManager")
const levelSystem = require("../utils/levelSystem")
const { isBlocked } = require("../utils/blockedManager")
const profileManager = require("../utils/profileManager")
// Intentar cargar canvas, si falla usar @napi-rs/canvas
let createCanvas, loadImage, registerFont
try {
  const canvas = require("canvas")
  createCanvas = canvas.createCanvas
  loadImage = canvas.loadImage
  registerFont = canvas.registerFont
  console.log("✅ Canvas cargado correctamente")
} catch (error) {
  console.log("⚠️ Canvas no disponible, intentando @napi-rs/canvas")
  try {
    const canvas = require("@napi-rs/canvas")
    createCanvas = canvas.createCanvas
    loadImage = canvas.loadImage
    registerFont = canvas.registerFont
    console.log("✅ @napi-rs/canvas cargado correctamente")
  } catch (error2) {
    console.log("⚠️ Ningún canvas disponible, usando fallback")
    // Fallback para cuando canvas no esté disponible
    createCanvas = () => null
    loadImage = () => null
    registerFont = () => null
  }
}
const { fillTextWithTwemoji } = require("node-canvas-with-twemoji-and-discord-emoji")
const { checkAndAwardBadges, getBadgeDisplayInfo, BADGES } = require("../utils/badgeManager")

// Función auxiliar para obtener texto de requisitos
function getRequirementText(badge) {
  const req = badge.requirement
  switch (req.type) {
    case "messages":
      return `${req.value.toLocaleString()} mensajes`
    case "voice":
      return `${req.value} minutos en voz`
    case "reputation":
      return `${req.value} puntos de reputación`
    case "hugs":
      return `${req.value} abrazos recibidos`
    case "kisses":
      return `${req.value} besos recibidos`
    case "married":
      return "Casarse con alguien"
    case "level":
      return `Nivel ${req.value}`
    default:
      return "Requisito especial"
  }
}

// Rutas a los archivos de datos
const marriagesFilePath = path.join(__dirname, "../data/marriages.json")
const reputationFilePath = path.join(__dirname, "../data/reputation.json")
const interactionsFilePath = path.join(__dirname, "../data/interactions.json")

const backgroundImagePath = path.join(__dirname, "../profile_card.png")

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

// Función para formatear la fecha
function formatDate(dateString) {
  const date = new Date(dateString)
  return date.toLocaleDateString()
}

// Función para cargar los datos de reputación
function loadReputation() {
  try {
    if (fs.existsSync(reputationFilePath)) {
      const data = fs.readFileSync(reputationFilePath, "utf8")
      return JSON.parse(data)
    }
  } catch (error) {
    console.error("Error al cargar la reputación:", error)
  }
  return { users: {} }
}

// Función para obtener la reputación de un usuario
function getReputation(userId) {
  const data = loadReputation()
  return data.users[userId] || { points: 0, received: [] }
}

// Función para cargar los datos de interacciones
function loadInteractions() {
  try {
    if (fs.existsSync(interactionsFilePath)) {
      const data = fs.readFileSync(interactionsFilePath, "utf8")
      return JSON.parse(data)
    }
  } catch (error) {
    console.error("Error al cargar las interacciones:", error)
  }
  return { hugCount: {}, kissCount: {} }
}

// Función para formatear el tiempo de voz
function formatVoiceTime(minutes) {
  if (!minutes || minutes < 0) return "0 minutos"

  if (minutes < 60) {
    return `${minutes} minutos`
  }

  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60

  if (remainingMinutes === 0) {
    return `${hours} hora${hours !== 1 ? "s" : ""}`
  }

  return `${hours} hora${hours !== 1 ? "s" : ""} y ${remainingMinutes} minuto${remainingMinutes !== 1 ? "s" : ""}`
}

// Función para obtener el ranking del usuario en niveles
function getUserRankInLevels(userId) {
  try {
    // Obtener estadísticas de todos los usuarios
    const allTimeStats = statsManager.getAllTimeStats()

    if (!allTimeStats || !allTimeStats.messageCount) {
      return null
    }

    // Obtener todos los usuarios únicos
    const allUsers = new Set([
      ...Object.keys(allTimeStats.messageCount || {}),
      ...Object.keys(allTimeStats.voiceTime || {}),
    ])

    // Calcular niveles para todos los usuarios
    const usersWithLevels = []
    for (const user of allUsers) {
      try {
        const messages = allTimeStats.messageCount?.[user] || 0
        const voiceTime = allTimeStats.voiceTime?.[user] || 0
        const levelInfo = levelSystem.getUserLevelInfo(messages, voiceTime)

        if (levelInfo.level > 0) {
          usersWithLevels.push({
            userId: user,
            level: levelInfo.level,
            totalPoints: levelInfo.totalPoints,
          })
        }
      } catch (error) {
        console.error(`Error calculando nivel para usuario ${user}:`, error)
        continue
      }
    }

    // Ordenar por nivel y puntos totales
    usersWithLevels.sort((a, b) => {
      if (b.level !== a.level) {
        return b.level - a.level
      }
      return b.totalPoints - a.totalPoints
    })

    // Encontrar el ranking del usuario
    const userIndex = usersWithLevels.findIndex((user) => user.userId === userId)

    return userIndex >= 0 ? userIndex + 1 : null
  } catch (error) {
    console.error("Error al obtener ranking del usuario:", error)
    return null
  }
}

async function generateBadgesImage(user) {
  try {
    // Verificar si canvas está disponible
    if (!createCanvas) {
      console.log("⚠️ Canvas no disponible, generando insignias sin imagen")
      return null
    }

    // Obtener insignias del usuario
    const userBadges = getBadgeDisplayInfo(user.id)
    const allBadges = Object.values(BADGES)

    // Canvas más alto para acomodar nombres completos y requisitos con mayor resolución
    const canvas = createCanvas(1800, 3600) // Resolución base 2x más alta
    const ctx = canvas.getContext("2d")
    
    // Configurar calidad de renderizado
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'

    // Fondo con gradiente más elegante
    const bgGradient = ctx.createLinearGradient(0, 0, 0, 3600)
    bgGradient.addColorStop(0, "#1e3a8a")
    bgGradient.addColorStop(0.5, "#1e40af")
    bgGradient.addColorStop(1, "#1d4ed8")

    ctx.fillStyle = bgGradient
    ctx.fillRect(0, 0, 1800, 3600)

    // Header con mejor diseño
    const headerHeight = 240
    const headerGradient = ctx.createLinearGradient(0, 0, 1800, headerHeight)
    headerGradient.addColorStop(0, "#3b82f6")
    headerGradient.addColorStop(1, "#2563eb")

    ctx.fillStyle = headerGradient
    ctx.fillRect(0, 0, 1800, headerHeight)

    // Título principal con emoji Unicode
    ctx.fillStyle = "#ffffff"
    ctx.font = 'bold 64px "Segoe UI", "Noto Color Emoji", Arial, sans-serif'
    ctx.textAlign = "center"
    ctx.shadowColor = "rgba(0,0,0,0.5)"
    ctx.shadowBlur = 8
    ctx.shadowOffsetY = 4
    ctx.fillText("🏆 INSIGNIAS DISPONIBLES", 900, 90)

    // Subtítulo
    ctx.fillStyle = "#e2e8f0"
    ctx.font = 'bold 36px "Segoe UI", Arial, sans-serif'
    ctx.fillText(`Insignias de ${user.username}`, 900, 150)

    // Estadísticas
    const statsText = `${userBadges.length}/${allBadges.length} desbloqueadas`
    ctx.fillStyle = "#cbd5e1"
    ctx.font = '28px "Segoe UI", Arial, sans-serif'
    ctx.fillText(statsText, 900, 200)

    // Resetear sombra
    ctx.shadowColor = "transparent"
    ctx.shadowBlur = 0
    ctx.shadowOffsetY = 0

    const categories = {
      "💬 Mensajes": allBadges.filter((b) => b.id.includes("messages")),
      "🎤 Voz": allBadges.filter((b) => b.id.includes("voice")),
      "⭐ Reputación": allBadges.filter((b) => b.id.includes("rep")),
      "🤗 Abrazos": allBadges.filter((b) => b.id.includes("hugs")),
      "💋 Besos": allBadges.filter((b) => b.id.includes("kisses")),
      "💍 Matrimonio": allBadges.filter((b) => b.id.includes("married")),
      "🎯 Niveles": allBadges.filter((b) => b.id.includes("level")),
    }

    let currentY = 160
    const badgeSize = 80
    const badgeSpacing = 40
    const badgesPerRow = 3 // Reducido para dar más espacio a texto
    const categorySpacing = 100
    const textHeight = 60 // Espacio para nombre y requisitos

    for (const [categoryName, badges] of Object.entries(categories)) {
      if (badges.length === 0) continue

      // Título de categoría con emoji Unicode
      ctx.fillStyle = "#60a5fa"
      ctx.font = 'bold 24px "Segoe UI", "Noto Color Emoji", Arial, sans-serif'
      ctx.textAlign = "left"
      ctx.fillText(categoryName, 50, currentY)

      currentY += 50

      const rows = Math.ceil(badges.length / badgesPerRow)
      const totalWidth = badgesPerRow * badgeSize + (badgesPerRow - 1) * badgeSpacing
      const startX = (900 - totalWidth) / 2

      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < badgesPerRow; col++) {
          const badgeIndex = row * badgesPerRow + col
          if (badgeIndex >= badges.length) break

          const badge = badges[badgeIndex]
          const hasBadge = userBadges.some((ub) => ub.id === badge.id)
          const x = startX + col * (badgeSize + badgeSpacing)
          const y = currentY + row * (badgeSize + badgeSpacing + textHeight)

          const badgeFileName = getBadgeFileName(badge.id)
          let badgeImage = null

          if (badgeFileName) {
            try {
              badgeImage = await loadBadgeImage(badgeFileName)
            } catch (error) {
              console.log(`[v0] Error loading badge image ${badgeFileName} for ${badge.id}:`, error)
            }
          }

          if (badgeImage) {
            ctx.save()
            if (!hasBadge) {
              ctx.globalAlpha = 0.3
            }
            ctx.imageSmoothingEnabled = true
            ctx.imageSmoothingQuality = 'high'
            ctx.drawImage(badgeImage, x, y, badgeSize, badgeSize)
            ctx.globalAlpha = 1.0
            ctx.restore()
          } else {
            // Fallback: círculo con color
            if (hasBadge) {
              ctx.fillStyle = badge.color || "#3b82f6"
              ctx.shadowColor = badge.color || "#3b82f6"
              ctx.shadowBlur = 10
            } else {
              ctx.fillStyle = "#374151"
              ctx.shadowColor = "transparent"
              ctx.shadowBlur = 0
            }

            ctx.beginPath()
            ctx.arc(x + badgeSize / 2, y + badgeSize / 2, badgeSize / 2, 0, 2 * Math.PI)
            ctx.fill()

            // Borde
            ctx.strokeStyle = hasBadge ? "#ffffff" : "#6b7280"
            ctx.lineWidth = 2
            ctx.stroke()

            // Resetear sombra
            ctx.shadowColor = "transparent"
            ctx.shadowBlur = 0

            // Emoji con mejor soporte Unicode
            ctx.fillStyle = hasBadge ? "#ffffff" : "#9ca3af"
            ctx.font = 'bold 20px "Segoe UI", "Noto Color Emoji", "Apple Color Emoji", Arial, sans-serif'
            ctx.textAlign = "center"
            ctx.textBaseline = "middle"

            const emoji = getBadgeEmoji(badge.id)
            ctx.fillText(emoji, x + badgeSize / 2, y + badgeSize / 2)
          }

          // Nombre completo de la insignia (con wrap si es necesario)
          ctx.fillStyle = hasBadge ? "#ffffff" : "#9ca3af"
          ctx.font = 'bold 11px "Segoe UI", Arial, sans-serif'
          ctx.textAlign = "center"
          ctx.textBaseline = "top"

          const badgeName = badge.name
          const maxWidth = badgeSize + 20
          const words = badgeName.split(" ")
          let line1 = ""
          let line2 = ""

          // Dividir el nombre en dos líneas si es necesario
          if (words.length > 1 && ctx.measureText(badgeName).width > maxWidth) {
            const midPoint = Math.ceil(words.length / 2)
            line1 = words.slice(0, midPoint).join(" ")
            line2 = words.slice(midPoint).join(" ")
          } else if (ctx.measureText(badgeName).width > maxWidth) {
            // Si es una palabra muy larga, cortarla
            const chars = badgeName.split("")
            const midPoint = Math.ceil(chars.length / 2)
            line1 = chars.slice(0, midPoint).join("")
            line2 = chars.slice(midPoint).join("")
          } else {
            line1 = badgeName
          }

          ctx.fillText(line1, x + badgeSize / 2, y + badgeSize + 8)
          if (line2) {
            ctx.fillText(line2, x + badgeSize / 2, y + badgeSize + 22)
          }

          // Requisitos de la insignia
          ctx.fillStyle = hasBadge ? "#cbd5e1" : "#6b7280"
          ctx.font = '9px "Segoe UI", Arial, sans-serif'

          const requirementText = getRequirementText(badge)
          const reqWords = requirementText.split(" ")
          let reqLine1 = ""
          let reqLine2 = ""

          // Dividir requisitos en dos líneas si es necesario
          if (ctx.measureText(requirementText).width > maxWidth) {
            const midPoint = Math.ceil(reqWords.length / 2)
            reqLine1 = reqWords.slice(0, midPoint).join(" ")
            reqLine2 = reqWords.slice(midPoint).join(" ")
          } else {
            reqLine1 = requirementText
          }

          const reqStartY = line2 ? y + badgeSize + 38 : y + badgeSize + 28
          ctx.fillText(reqLine1, x + badgeSize / 2, reqStartY)
          if (reqLine2) {
            ctx.fillText(reqLine2, x + badgeSize / 2, reqStartY + 12)
          }
        }
      }

      currentY += rows * (badgeSize + badgeSpacing + textHeight) + categorySpacing
    }

    // Footer
    ctx.fillStyle = "#94a3b8"
    ctx.font = '12px "Segoe UI", Arial, sans-serif'
    ctx.textAlign = "center"
    ctx.fillText("Usa /profile para ver tu perfil completo", 450, currentY + 20)
    ctx.fillText(`Generado el ${new Date().toLocaleDateString("es-ES")}`, 450, currentY + 40)

    // Mantener la resolución alta en la imagen final
    return canvas.toBuffer("image/png")
  } catch (error) {
    console.error("Error generando imagen de insignias:", error)
    return null
  }
}

// Función auxiliar para obtener emoji de insignia
function getBadgeEmoji(badgeId) {
  if (badgeId.includes("messages")) return "💬"
  else if (badgeId.includes("voice")) return "🎤"
  else if (badgeId.includes("rep")) return "⭐"
  else if (badgeId.includes("hugs")) return "🤗"
  else if (badgeId.includes("kisses")) return "💋"
  else if (badgeId.includes("married")) return "💍"
  else if (badgeId.includes("level")) return "🎯"
  else return "🏆"
}

async function loadBadgeImage(badgeName) {
  try {
    console.log(`[v0] Attempting to load badge: ${badgeName}`)

    // In Node.js environment with canvas, we need to use loadImage from canvas
    const { loadImage } = require("canvas")

    // Try multiple paths including root and badges directory
    const possiblePaths = [
      `./badges/${badgeName}`, // badges folder relative
      `badges/${badgeName}`, // badges folder
      badgeName, // root directory
      `./${badgeName}`, // root directory relative
      `/badges/${badgeName}`, // absolute badges path
      `/home/container/badges/${badgeName}`, // container badges path
      `/home/container/${badgeName}`, // container root path
    ]

    for (const imagePath of possiblePaths) {
      try {
        console.log(`[v0] Trying path: ${imagePath}`)
        const img = await loadImage(imagePath)
        console.log(`[v0] ✅ Badge loaded successfully from: ${imagePath}`)
        return img
      } catch (pathError) {
        console.log(`[v0] ❌ Failed to load from: ${imagePath}`)
        continue
      }
    }

    console.log(`[v0] ⚠️ All paths failed for badge: ${badgeName}`)
    return null
  } catch (error) {
    console.log(`[v0] Error in loadBadgeImage for ${badgeName}:`, error)
    return null
  }
}

// Mapear IDs de badges a nombres de archivos PNG exactos
function getBadgeFileName(badgeId) {
  console.log(`[v0] Getting filename for badge ID: ${badgeId}`)

  const badgeMap = {
    // Level badges
    level_25: "badge_level_25.png",
    level_50: "badge_level_50.png",
    level_100: "badge_level_100.png",

    // Messages badges
    messages_1k: "badge_messages_1k.png",
    messages_10k: "badge_messages_10k.png",
    messages_100k: "badge_messages_100k.png",

    // Voice badges
    voice_1h: "badge_voice_1h.png",
    voice_10h: "badge_voice_10h.png",
    voice_100h: "badge_voice_100h.png",

    // Reputation badges
    rep_10: "badge_rep_10.png",
    rep_50: "badge_rep_50.png",
    rep_100: "badge_rep_100.png",

    // Hugs badges
    hugs_100: "badge_hugs_100.png",
    hugs_500: "badge_hugs_500.png",

    // Kisses badges
    kisses_100: "badge_kisses_100.png",
    kisses_500: "badge_kisses_500.png",

    // Marriage badges (added missing mappings)
    married: "badge_married.png",
    marriage: "badge_married.png",

    // Additional possible badge variations
    rep_1: "badge_rep_1.png",
    rep_5: "badge_rep_5.png",
    messages_100: "badge_messages_100.png",
    messages_500: "badge_messages_500.png",
    voice_30m: "badge_voice_30m.png",
    hugs_10: "badge_hugs_10.png",
    hugs_50: "badge_hugs_50.png",
    kisses_10: "badge_kisses_10.png",
    kisses_50: "badge_kisses_50.png",
  }

  const fileName = badgeMap[badgeId] || null
  console.log(`[v0] Badge ID "${badgeId}" mapped to filename: ${fileName}`)
  return fileName
}

async function drawBadges(ctx, badges, startY) {
  if (!badges || badges.length === 0) return startY

  console.log(
    `[v0] Drawing ${badges.length} badges:`,
    badges.map((b) => b.id),
  )

  ctx.fillStyle = "#00d4ff"
  ctx.font = 'bold 18px "SystemFont", Arial, sans-serif'
  ctx.textAlign = "left"
  ctx.fillText("Insignias Desbloqueadas", 50, startY)

  const badgeStartY = startY + 30
  const badgeSize = 60
  const badgeSpacing = 20
  const badgesPerRow = 6
  const startX = 50

  const badgePromises = badges.map(async (badge, index) => {
    console.log(`[v0] Processing badge ${index + 1}/${badges.length}: ${badge.id}`)
    const badgeFileName = getBadgeFileName(badge.id)
    let img = null

    if (badgeFileName) {
      img = await loadBadgeImage(badgeFileName)
    } else {
      console.log(`[v0] ⚠️ No filename mapping found for badge: ${badge.id}`)
    }

    return { badge, img, index }
  })

  const loadedBadges = await Promise.all(badgePromises)

  loadedBadges.forEach(({ badge, img, index }) => {
    const row = Math.floor(index / badgesPerRow)
    const col = index % badgesPerRow
    const x = startX + col * (badgeSize + badgeSpacing)
    const y = badgeStartY + row * (badgeSize + badgeSpacing)

    if (img) {
      // Draw the PNG image
      console.log(`[v0] ✅ Drawing PNG image for badge: ${badge.id}`)
      ctx.drawImage(img, x, y, badgeSize, badgeSize)
    } else {
      console.log(`[v0] ❌ Using fallback for badge: ${badge.id}`)

      // Fallback to emoji circle
      ctx.fillStyle = "#333333"
      ctx.shadowColor = "transparent"
      ctx.shadowBlur = 0
      ctx.beginPath()
      ctx.arc(x + badgeSize / 2, y + badgeSize / 2, badgeSize / 2, 0, 2 * Math.PI)
      ctx.fill()

      ctx.fillStyle = "#ffffff"
      ctx.font = "bold 14px Arial"
      ctx.textAlign = "center"
      ctx.textBaseline = "middle"

      // Use badge ID as fallback text for debugging
      const fallbackText = badge.id.substring(0, 2).toUpperCase()
      ctx.fillText(fallbackText, x + badgeSize / 2, y + badgeSize / 2)
      ctx.textAlign = "left"
    }
  })

  const rows = Math.ceil(badges.length / badgesPerRow)
  return badgeStartY + rows * (badgeSize + badgeSpacing) + 40
}

async function generateProfileImage(
  user,
  levelInfo,
  userStats,
  repData,
  hugsReceived,
  kissesReceived,
  marriageInfo,
  spouseName,
  backgroundImagePath = "./leaderboard_card.png",
) {
  try {
    // Verificar si canvas está disponible
    if (!createCanvas) {
      console.log("⚠️ Canvas no disponible, generando perfil sin imagen")
      return null
    }

    console.log("Canvas importado correctamente")

    // Configuración de fuentes para canvas - OPTIMIZADO PARA EMOJIS
    try {
      // Registrar fuentes emoji del sistema para mejor soporte
      const emojiFonts = [
        "/System/Library/Fonts/Apple Color Emoji.ttc", // macOS
        "C:/Windows/Fonts/seguiemj.ttf", // Windows
        "C:/Windows/Fonts/segmdl2.ttf", // Windows 10/11
        "/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf", // Linux
        "/usr/share/fonts/truetype/noto/NotoEmoji-Regular.ttf", // Linux
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", // Linux fallback
      ]

      let emojiFontLoaded = false
      for (const fontPath of emojiFonts) {
        try {
          if (fs.existsSync(fontPath)) {
            registerFont(fontPath, { family: "EmojiFont" })
            console.log(`✅ Fuente emoji cargada: ${fontPath}`)
            emojiFontLoaded = true
            break
          }
        } catch (err) {
          console.log(`❌ Error cargando fuente ${fontPath}:`, err.message)
          continue
        }
      }

      if (!emojiFontLoaded) {
        console.log("⚠️ No se pudieron cargar fuentes emoji del sistema, usando fuentes por defecto")
      }
    } catch (error) {
      console.log("⚠️ Error en configuración de fuentes:", error.message)
    }

    // Obtener perfil personalizado del usuario
    const customProfile = getCustomProfile(user.id)

    // Obtener insignias del usuario
    const userBadges = getBadgeDisplayInfo(user.id)

    // Crear canvas con mayor resolución base para mejor calidad
    const canvas = createCanvas(1200, 1600) // Resolución base 2x más alta
    const ctx = canvas.getContext("2d")
    
    // Configurar calidad de renderizado
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'

    // ===== FONDO PERSONALIZADO CON IMAGEN =====
    let backgroundImage
    try {
      const backgroundPath = path.join(__dirname, "../profile_card.png")
      backgroundImage = await loadImage(backgroundPath)
      console.log("Imagen de fondo personalizada cargada exitosamente")
    } catch (error) {
      console.error("Error cargando imagen de fondo personalizada:", error)
      backgroundImage = null
    }

    if (backgroundImage) {
      // Dibujar la imagen de fondo personalizada a mayor resolución
      ctx.drawImage(backgroundImage, 0, 0, 1200, 1600)

      // Agregar una capa semi-transparente para mejorar la legibilidad del texto
      const overlay = ctx.createLinearGradient(0, 0, 0, 1600)
      overlay.addColorStop(0, "rgba(0, 0, 0, 0.4)")
      overlay.addColorStop(0.5, "rgba(0, 0, 0, 0.2)")
      overlay.addColorStop(1, "rgba(0, 0, 0, 0.5)")
      ctx.fillStyle = overlay
      ctx.fillRect(0, 0, 1200, 1600)
    } else {
      // Fallback al fondo espacial si no se puede cargar la imagen
      console.log("Usando fondo espacial como fallback")
      await drawSpaceBackground(ctx)
    }

    // ===== TARJETA PRINCIPAL CON SOMBRA =====
    const cardX = 60
    const cardY = 60
    const cardWidth = 1080
    const cardHeight = 1480

    // Sombra de la tarjeta más pronunciada para destacar sobre el fondo
    ctx.shadowColor = "rgba(0, 0, 0, 0.6)"
    ctx.shadowBlur = 25
    ctx.shadowOffsetX = 0
    ctx.shadowOffsetY = 15

    const cardGradient = ctx.createLinearGradient(cardX, cardY, cardX + cardWidth, cardY + cardHeight)
    cardGradient.addColorStop(0, "rgba(0, 0, 0, 0.4)")
    cardGradient.addColorStop(0.5, "rgba(0, 0, 0, 0.2)")
    cardGradient.addColorStop(1, "rgba(0, 0, 0, 0.4)")

    ctx.fillStyle = cardGradient
    roundRect(ctx, cardX, cardY, cardWidth, cardHeight, 20)
    ctx.fill()

    // Resetear sombra
    ctx.shadowColor = "transparent"
    ctx.shadowBlur = 0

    const borderGradient = ctx.createLinearGradient(cardX, cardY, cardX + cardWidth, cardY)
    borderGradient.addColorStop(0, "#00d4ff")
    borderGradient.addColorStop(0.5, "#a855f7")
    borderGradient.addColorStop(1, "#06b6d4")

    ctx.strokeStyle = borderGradient
    ctx.lineWidth = 3
    ctx.stroke()

    // ===== AVATAR CON MARCO ELEGANTE =====
    const avatarSize = 200
    const avatarX = cardX + 60
    const avatarY = cardY + 60

    // Cargar avatar con mayor resolución
    const avatar = await loadImage(user.displayAvatarURL({ extension: "png", size: 512 }))

    const avatarGradient = ctx.createRadialGradient(
      avatarX + avatarSize / 2,
      avatarY + avatarSize / 2,
      avatarSize / 2,
      avatarX + avatarSize / 2,
      avatarY + avatarSize / 2,
      avatarSize / 2 + 8,
    )
    avatarGradient.addColorStop(0, "#00d4ff")
    avatarGradient.addColorStop(0.5, "#a855f7")
    avatarGradient.addColorStop(1, "#06b6d4")

    ctx.fillStyle = avatarGradient
    ctx.beginPath()
    ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2 + 5, 0, Math.PI * 2)
    ctx.fill()

    // Avatar
    ctx.save()
    ctx.beginPath()
    ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2)
    ctx.clip()
    ctx.drawImage(avatar, avatarX, avatarY, avatarSize, avatarSize)
    ctx.restore()

    // ===== INFORMACIÓN DEL USUARIO =====
    const infoX = avatarX + avatarSize + 40
    const infoY = avatarY + 40

    ctx.fillStyle = "#ffffff"
    ctx.font = 'bold 48px "SystemFont", Arial, sans-serif'
    ctx.textAlign = "left"
    ctx.fillText(user.username, infoX, infoY)

    // Ranking del usuario en niveles
    let userRank = null
    let rankText = "Sin ranking"
    try {
      userRank = getUserRankInLevels(user.id)
      rankText = userRank ? `#${userRank}` : "Sin ranking"
    } catch (error) {
      console.error("Error obteniendo ranking:", error)
      rankText = "Sin ranking"
    }

    ctx.fillStyle = "#fbbf24"
    ctx.font = 'bold 28px "SystemFont", Arial, sans-serif'
    ctx.textAlign = "left"
    ctx.fillText(`Ranking: ${rankText}`, infoX, infoY + 50)

    const levelX = cardX + cardWidth - 300
    const levelY = cardY + 40

    // Fondo del nivel con gradiente
    const levelBgGradient = ctx.createLinearGradient(levelX, levelY, levelX + 240, levelY + 100)
    levelBgGradient.addColorStop(0, "rgba(0, 212, 255, 0.2)")
    levelBgGradient.addColorStop(1, "rgba(168, 85, 247, 0.2)")

    ctx.fillStyle = levelBgGradient
    roundRect(ctx, levelX, levelY, 240, 100, 30)
    ctx.fill()

    // Borde del nivel
    ctx.strokeStyle = "#00d4ff"
    ctx.lineWidth = 4
    ctx.stroke()

    // Usar el sistema de niveles existente - SOLO NIVEL
    const currentLevel = levelInfo && levelInfo.level ? levelInfo.level : 1
    const progress = levelInfo && levelInfo.progress ? levelInfo.progress : 0

    console.log(`Level Debug - Level: ${currentLevel}, Progress: ${progress}%`)

    // Texto del nivel
    ctx.fillStyle = "#00d4ff"
    ctx.font = 'bold 32px "SystemFont", Arial, sans-serif'
    ctx.textAlign = "center"
    ctx.fillText(`Nivel ${currentLevel}`, levelX + 120, levelY + 40)

    // Solo mostrar el nivel, sin contador de XP

    // Barra de XP
    const xpBarWidth = 200
    const xpBarHeight = 16
    const xpBarX = levelX + 20
    const xpBarY = levelY + 70

    // Fondo de la barra
    ctx.fillStyle = "rgba(255, 255, 255, 0.2)"
    roundRect(ctx, xpBarX, xpBarY, xpBarWidth, xpBarHeight, 8)
    ctx.fill()

    // Progreso de XP con gradiente
    const xpProgressWidth = (xpBarWidth * progress) / 100

    // Solo dibujar la barra de progreso si hay progreso (evitar línea azul muy grande en 0%)
    if (progress > 0) {
      const xpGradient = ctx.createLinearGradient(xpBarX, xpBarY, xpBarX + xpProgressWidth, xpBarY)
      xpGradient.addColorStop(0, "#00d4ff")
      xpGradient.addColorStop(1, "#a855f7")

      ctx.fillStyle = xpGradient
      roundRect(ctx, xpBarX, xpBarY, xpProgressWidth, xpBarHeight, 8)
      ctx.fill()
    }

    // Resetear alineación
    ctx.textAlign = "left"

    // ===== ESTADÍSTICAS EN GRID VERTICAL =====
    const statsX = cardX + 60
    const statsY = cardY + 320
    const statSpacing = 160
    const statHeight = 120
    const statWidth = 480

    // Título de estadísticas
    ctx.fillStyle = "#00d4ff"
    ctx.font = 'bold 36px "SystemFont", Arial, sans-serif'
    ctx.textAlign = "left"
    ctx.fillText("Estadísticas", statsX, statsY - 20)

    const statsData = [
      { label: "Mensajes", value: userStats.allTime.messages.toLocaleString(), color: "#3b82f6", icon: "messages.png" },
      { label: "Voz", value: formatVoiceTimeShort(userStats.allTime.voiceTime), color: "#8b5cf6", icon: "voice.png" },
      { label: "Reputación", value: repData.points.toString(), color: "#f59e0b", icon: "reputation.png" },
      { label: "Abrazos", value: hugsReceived.toString(), color: "#ef4444", icon: "hugs.png" },
      { label: "Besos", value: kissesReceived.toString(), color: "#ec4899", icon: "kisses.png" },
      {
        label: "Estado",
        value: spouseName ? "Casado/a" : "Soltero/a",
        color: "#10b981",
        icon: spouseName ? "married.png" : "single.png",
      },
    ]

    // Dibujar estadísticas con iconos
    for (let index = 0; index < statsData.length; index++) {
      const stat = statsData[index]
      const x = statsX + (index % 2) * (statWidth + 40)
      const y = statsY + Math.floor(index / 2) * statSpacing

      const statBgGradient = ctx.createLinearGradient(x, y, x + statWidth, y + statHeight)
      statBgGradient.addColorStop(0, "rgba(255, 255, 255, 0.05)")
      statBgGradient.addColorStop(1, "rgba(255, 255, 255, 0.1)")

      ctx.fillStyle = statBgGradient
      roundRect(ctx, x, y, statWidth, statHeight, 20)
      ctx.fill()

      // Borde
      ctx.strokeStyle = stat.color
      ctx.lineWidth = 4
      ctx.stroke()

      // Dibujar icono de imagen con mejor calidad
      ctx.save()
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      await drawStatIcon(ctx, x, y, stat.icon, stat.color)
      ctx.restore()

      // Etiqueta
      ctx.fillStyle = "#e2e8f0"
      ctx.font = 'bold 28px "SystemFont", Arial, sans-serif'
      ctx.textAlign = "left"
      ctx.fillText(stat.label, x + 80, y + 40)

      // Valor
      ctx.fillStyle = stat.color
      ctx.font = 'bold 32px "SystemFont", Arial, sans-serif'
      ctx.fillText(stat.value, x + 80, y + 80)
    }

    // Resetear alineación
    ctx.textAlign = "left"

    // ===== BARRA DE PROGRESO MEJORADA =====
    const progressY = cardY + 840
    const progressX = cardX + 60
    const bioProgressWidth = cardWidth - 120
    const progressHeight = 50

    // Título de progreso
    ctx.fillStyle = "#00d4ff"
    ctx.font = 'bold 32px "SystemFont", Arial, sans-serif'
    ctx.textAlign = "left"
    ctx.fillText("Progreso al Siguiente Nivel", progressX, progressY - 10)

    // Fondo de la barra con sombra
    ctx.shadowColor = "rgba(0, 0, 0, 0.3)"
    ctx.shadowBlur = 16
    ctx.shadowOffsetX = 0
    ctx.shadowOffsetY = 8

    ctx.fillStyle = "rgba(30, 35, 70, 0.8)"
    roundRect(ctx, progressX, progressY, bioProgressWidth, progressHeight, 24)
    ctx.fill()

    // Resetear sombra
    ctx.shadowColor = "transparent"
    ctx.shadowBlur = 0

    const currentProgress = (bioProgressWidth * progress) / 100

    const progressGradient = ctx.createLinearGradient(progressX, progressY, progressX + currentProgress, progressY)
    progressGradient.addColorStop(0, "#00d4ff")
    progressGradient.addColorStop(0.3, "#06b6d4")
    progressGradient.addColorStop(0.7, "#8b5cf6")
    progressGradient.addColorStop(1, "#a855f7")

    ctx.fillStyle = progressGradient
    roundRect(ctx, progressX, progressY, currentProgress, progressHeight, 24)
    ctx.fill()

    // Borde de la barra
    ctx.strokeStyle = "#00d4ff"
    ctx.lineWidth = 4
    ctx.stroke()

    // Texto de progreso
    ctx.fillStyle = "#ffffff"
    ctx.font = 'bold 28px "SystemFont", Arial, sans-serif'
    ctx.textAlign = "center"
    ctx.fillText(`${progress.toFixed(0)}%`, progressX + bioProgressWidth / 2, progressY + 34)

    // ===== BIO PERSONALIZADA MEJORADA =====
    const bioY = cardY + 960
    const bioX = cardX + 60
    const bioWidth = cardWidth - 120
    const bioHeight = 160

    // Título de bio
    ctx.fillStyle = "#00d4ff"
    ctx.font = 'bold 32px "SystemFont", Arial, sans-serif'
    ctx.textAlign = "left"
    ctx.fillText("Biografía Personalizada", bioX, bioY - 10)

    ctx.shadowColor = "rgba(0, 0, 0, 0.2)"
    ctx.shadowBlur = 10
    ctx.shadowOffsetX = 0
    ctx.shadowOffsetY = 6

    const bioBgGradient = ctx.createLinearGradient(bioX, bioY, bioX + bioWidth, bioY + bioHeight)
    bioBgGradient.addColorStop(0, "rgba(0, 212, 255, 0.1)")
    bioBgGradient.addColorStop(1, "rgba(168, 85, 247, 0.1)")

    ctx.fillStyle = bioBgGradient
    roundRect(ctx, bioX, bioY, bioWidth, bioHeight, 30)
    ctx.fill()

    // Resetear sombra
    ctx.shadowColor = "transparent"
    ctx.shadowBlur = 0

    // Borde de la bio
    ctx.strokeStyle = "#00d4ff"
    ctx.lineWidth = 4
    ctx.stroke()

    if (customProfile.bio && customProfile.bio.trim()) {
      // Texto de la bio con soporte PERFECTO para emojis usando Twemoji
      ctx.fillStyle = "#e2e8f0"
      ctx.textAlign = "center"
      ctx.font = "32px Arial, sans-serif"

      console.log(`🎨 Renderizando bio con Twemoji: "${customProfile.bio}"`)

      // Dividir texto en líneas si es muy largo
      const words = customProfile.bio.split(" ")
      let line = ""
      const lineHeight = 36
      let currentY = bioY + 60
      const maxLines = 2
      let lineCount = 0

      for (let i = 0; i < words.length && lineCount < maxLines; i++) {
        const testLine = line + words[i] + " "
        const metrics = ctx.measureText(testLine)

        if (metrics.width > bioWidth - 40 && i > 0) {
          // Renderizar línea con Twemoji
          await fillTextWithTwemoji(ctx, line, bioX + bioWidth / 2, currentY)
          line = words[i] + " "
          currentY += lineHeight
          lineCount++
        } else {
          line = testLine
        }
      }

      if (line && lineCount < maxLines) {
        // Renderizar última línea con Twemoji
        await fillTextWithTwemoji(ctx, line, bioX + bioWidth / 2, currentY)
      } else if (lineCount >= maxLines) {
        // Renderizar "..." con Twemoji
        await fillTextWithTwemoji(ctx, "...", bioX + bioWidth / 2, currentY)
      }
    } else {
      // Placeholder para bio vacía
      ctx.fillStyle = "#94a3b8"
      ctx.font = 'italic 32px "EmojiFont", "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", Arial, sans-serif'
      ctx.textAlign = "center"
      ctx.fillText("Aún no se ha puesto nada aquí...", bioX + bioWidth / 2, bioY + bioHeight / 2 + 10)
      ctx.textAlign = "left"
    }

    // ===== INSIGNIAS DESBLOQUEADAS =====
    const badgesY = bioY + bioHeight + 40
    const badgesX = cardX + 60
    const badgesWidth = cardWidth - 120
    const badgesHeight = 120

    // Título de insignias
    ctx.fillStyle = "#00d4ff"
    ctx.font = 'bold 32px "SystemFont", Arial, sans-serif'
    ctx.textAlign = "left"
    ctx.fillText("Insignias Desbloqueadas", badgesX, badgesY - 10)

    // Fondo de insignias
    ctx.shadowColor = "rgba(0, 0, 0, 0.2)"
    ctx.shadowBlur = 10
    ctx.shadowOffsetX = 0
    ctx.shadowOffsetY = 6

    const badgesBgGradient = ctx.createLinearGradient(badgesX, badgesY, badgesX + badgesWidth, badgesY + badgesHeight)
    badgesBgGradient.addColorStop(0, "rgba(0, 212, 255, 0.1)")
    badgesBgGradient.addColorStop(1, "rgba(168, 85, 247, 0.1)")

    ctx.fillStyle = badgesBgGradient
    roundRect(ctx, badgesX, badgesY, badgesWidth, badgesHeight, 30)
    ctx.fill()

    // Resetear sombra
    ctx.shadowColor = "transparent"
    ctx.shadowBlur = 0

    // Borde de insignias
    ctx.strokeStyle = "#00d4ff"
    ctx.lineWidth = 4
    ctx.stroke()

    if (userBadges.length > 0) {
      // Mostrar insignias en una fila
      const badgeSize = 80
      const badgeSpacing = 20
      const startX = badgesX + 20
      const startY = badgesY + 20
      const maxBadgesPerRow = Math.floor((badgesWidth - 40) / (badgeSize + badgeSpacing))

      let currentX = startX
      let currentY = startY
      let badgesInRow = 0

      for (let i = 0; i < Math.min(userBadges.length, 8); i++) {
        // Máximo 8 insignias visibles
        const badge = userBadges[i]

        const badgeFileName = getBadgeFileName(badge.id)
        let badgeImage = null

        if (badgeFileName) {
          try {
            badgeImage = await loadBadgeImage(badgeFileName)
          } catch (error) {
            console.log(`[v0] Error loading badge image ${badgeFileName} for ${badge.id}:`, error)
          }
        }

        if (badgeImage) {
          // Dibujar la imagen PNG de la insignia con mejor calidad
          ctx.save()
          ctx.imageSmoothingEnabled = true
          ctx.imageSmoothingQuality = 'high'
          ctx.drawImage(badgeImage, currentX, currentY, badgeSize, badgeSize)
          ctx.restore()
        } else {
          // Fallback: Dibujar círculo de fondo para la insignia
          ctx.fillStyle = badge.color
          ctx.beginPath()
          ctx.arc(currentX + badgeSize / 2, currentY + badgeSize / 2, badgeSize / 2, 0, 2 * Math.PI)
          ctx.fill()

          // Dibujar borde
          ctx.strokeStyle = "#ffffff"
          ctx.lineWidth = 4
          ctx.stroke()

          // Dibujar emoji o texto de la insignia
          ctx.fillStyle = "#ffffff"
          ctx.font = "bold 32px Arial"
          ctx.textAlign = "center"
          ctx.textBaseline = "middle"

          // Usar emoji basado en el tipo de insignia
          let emoji = "🏆"
          if (badge.id.includes("messages")) emoji = "💬"
          else if (badge.id.includes("voice")) emoji = "🎤"
          else if (badge.id.includes("rep")) emoji = "⭐"
          else if (badge.id.includes("hugs")) emoji = "🤗"
          else if (badge.id.includes("kisses")) emoji = "💋"
          else if (badge.id.includes("married")) emoji = "💍"
          else if (badge.id.includes("level")) emoji = "🎯"

          ctx.fillText(emoji, currentX + badgeSize / 2, currentY + badgeSize / 2)
        }

        // Mover a la siguiente posición
        currentX += badgeSize + badgeSpacing
        badgesInRow++

        if (badgesInRow >= maxBadgesPerRow) {
          currentX = startX
          currentY += badgeSize + badgeSpacing
          badgesInRow = 0
        }
      }

      // Mostrar contador si hay más insignias
      if (userBadges.length > 8) {
        ctx.fillStyle = "#94a3b8"
        ctx.font = "24px Arial"
        ctx.textAlign = "center"
        ctx.fillText(`+${userBadges.length - 8} más`, badgesX + badgesWidth / 2, badgesY + badgesHeight - 20)
      }
    } else {
      // Placeholder para sin insignias
      ctx.fillStyle = "#94a3b8"
      ctx.font = "italic 32px Arial"
      ctx.textAlign = "center"
      ctx.fillText(
        "Aún no tienes insignias... ¡Sigue participando!",
        badgesX + badgesWidth / 2,
        badgesY + badgesHeight / 2 + 10,
      )
    }

    // ===== FOOTER MEJORADO =====
    const footerY = cardY + cardHeight - 50
    const footerX = cardX + 60

    // Línea separadora con gradiente
    const lineGradient = ctx.createLinearGradient(footerX, footerY - 20, cardX + cardWidth - 60, footerY - 20)
    lineGradient.addColorStop(0, "#00d4ff")
    lineGradient.addColorStop(0.5, "#a855f7")
    lineGradient.addColorStop(1, "#06b6d4")

    ctx.strokeStyle = lineGradient
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(footerX, footerY - 20)
    ctx.lineTo(cardX + cardWidth - 60, footerY - 20)
    ctx.stroke()

    // Información del usuario
    ctx.fillStyle = "#94a3b8"
    ctx.font = "24px Arial"
    ctx.textAlign = "left"
    ctx.fillText(`ID: ${user.id}`, footerX, footerY)

    // Fecha de generación
    ctx.font = "24px Arial"
    ctx.textAlign = "right"
    ctx.fillText(`Generado el ${new Date().toLocaleDateString("es-ES")}`, cardX + cardWidth - 60, footerY)

    // Resetear alineación
    ctx.textAlign = "left"

    console.log("Imagen de perfil generada exitosamente")
    
    // Mantener la resolución alta en la imagen final
    return canvas.toBuffer("image/png")
  } catch (error) {
    console.error("Error generando imagen de perfil:", error)

    // Crear una imagen de error simple
    try {
      const { createCanvas } = require("@napi-rs/canvas")
      const errorCanvas = createCanvas(1200, 1600)
      const errorCtx = errorCanvas.getContext("2d")

      // Fondo de error
      errorCtx.fillStyle = "#1a1a1a"
      errorCtx.fillRect(0, 0, 1200, 1600)

      // Texto de error
      errorCtx.fillStyle = "#ff6b6b"
      errorCtx.font = "bold 48px Arial"
      errorCtx.textAlign = "center"
      errorCtx.fillText("Error generando perfil", 600, 600)

      errorCtx.fillStyle = "#ffffff"
      errorCtx.font = "32px Arial"
      errorCtx.fillText("Intenta de nuevo más tarde", 600, 700)

      return errorCanvas.toBuffer("image/png")
    } catch (fallbackError) {
      console.error("Error en fallback:", fallbackError)
      throw error
    }
  }
}

async function drawSpaceBackground(ctx) {
  const width = 1200
  const height = 1600

  // Fondo espacial con gradiente
  const spaceGradient = ctx.createRadialGradient(
    width / 2,
    height / 2,
    0,
    width / 2,
    height / 2,
    Math.max(width, height) / 2,
  )
  spaceGradient.addColorStop(0, "#1a1a2e")
  spaceGradient.addColorStop(0.5, "#16213e")
  spaceGradient.addColorStop(1, "#0f0f23")
  ctx.fillStyle = spaceGradient
  ctx.fillRect(0, 0, width, height)

  // Estrellas brillantes
  ctx.fillStyle = "rgba(255, 255, 255, 0.9)"
  for (let i = 0; i < 150; i++) {
    const x = Math.random() * width
    const y = Math.random() * height
    const size = Math.random() * 2 + 0.5
    ctx.beginPath()
    ctx.arc(x, y, size, 0, Math.PI * 2)
    ctx.fill()
  }

  // Estrellas con brillo
  ctx.fillStyle = "rgba(0, 212, 255, 0.6)"
  for (let i = 0; i < 20; i++) {
    const x = Math.random() * width
    const y = Math.random() * height
    const size = Math.random() * 3 + 1
    ctx.beginPath()
    ctx.arc(x, y, size, 0, Math.PI * 2)
    ctx.fill()
  }
}

// Función para cargar iconos de estadísticas
async function loadStatIcon(iconName) {
  try {
    // Intentar múltiples rutas para encontrar el icono
    const possiblePaths = [
      path.join(process.cwd(), "icons", iconName),
      path.join(__dirname, "..", "icons", iconName),
      path.join(__dirname, "..", "..", "icons", iconName),
      `/home/container/icons/${iconName}`,
      `./icons/${iconName}`,
      `icons/${iconName}`,
    ]

    for (const iconPath of possiblePaths) {
      try {
        console.log(`Verificando ruta: ${iconPath}`)
        if (fs.existsSync(iconPath)) {
          console.log(`✅ Icono encontrado en: ${iconPath}`)
          const image = await loadImage(iconPath)
          console.log(`✅ Icono cargado exitosamente: ${iconName}`)
          return image
        } else {
          console.log(`❌ Archivo no existe: ${iconPath}`)
        }
      } catch (err) {
        console.log(`❌ Error cargando icono ${iconName} desde ${iconPath}:`, err.message)
        // Continuar con la siguiente ruta
        continue
      }
    }

    console.log(`Icono no encontrado: ${iconName}, probando rutas:`, possiblePaths)
    return null
  } catch (error) {
    console.log(`Error cargando icono ${iconName}:`, error.message)
    return null
  }
}

// Función para dibujar icono de estadística
async function drawStatIcon(ctx, x, y, iconName, color) {
  try {
    const icon = await loadStatIcon(iconName)
    if (icon) {
      // Dibujar icono con tamaño más grande para mejor calidad
      const iconSize = 48
      const iconX = x + 16
      const iconY = y + 16

      // Aplicar color al icono (si es posible)
      ctx.save()
      ctx.globalCompositeOperation = "source-over"
      ctx.drawImage(icon, iconX, iconY, iconSize, iconSize)
      ctx.restore()

      return true
    } else {
      // Fallback mejorado: dibujar un icono geométrico
      ctx.save()

      // Fondo del icono
      const iconSize = 48
      const iconX = x + 16
      const iconY = y + 16

      // Crear gradiente para el fondo
      const iconGradient = ctx.createRadialGradient(
        iconX + iconSize / 2,
        iconY + iconSize / 2,
        0,
        iconX + iconSize / 2,
        iconY + iconSize / 2,
        iconSize / 2,
      )
      iconGradient.addColorStop(0, color + "40")
      iconGradient.addColorStop(1, color + "20")

      ctx.fillStyle = iconGradient
      roundRect(ctx, iconX, iconY, iconSize, iconSize, 6)
      ctx.fill()

      // Borde del icono
      ctx.strokeStyle = color
      ctx.lineWidth = 4
      roundRect(ctx, iconX, iconY, iconSize, iconSize, 12)
      ctx.stroke()

      // Dibujar icono según el tipo
      ctx.fillStyle = color
      ctx.strokeStyle = color
      ctx.lineWidth = 4

      switch (iconName) {
        case "messages.png":
          // Icono de chat
          ctx.beginPath()
          ctx.arc(iconX + 16, iconY + 16, 6, 0, Math.PI * 2)
          ctx.fill()
          ctx.beginPath()
          ctx.arc(iconX + 32, iconY + 16, 6, 0, Math.PI * 2)
          ctx.fill()
          ctx.beginPath()
          ctx.arc(iconX + 24, iconY + 32, 4, 0, Math.PI * 2)
          ctx.fill()
          break

        case "voice.png":
          // Icono de micrófono
          ctx.beginPath()
          ctx.arc(iconX + 24, iconY + 16, 8, 0, Math.PI * 2)
          ctx.fill()
          ctx.beginPath()
          ctx.moveTo(iconX + 24, iconY + 24)
          ctx.lineTo(iconX + 24, iconY + 40)
          ctx.stroke()
          ctx.beginPath()
          ctx.moveTo(iconX + 16, iconY + 40)
          ctx.lineTo(iconX + 32, iconY + 40)
          ctx.stroke()
          break

        case "reputation.png":
          // Icono de estrella
          ctx.beginPath()
          ctx.moveTo(iconX + 24, iconY + 12)
          ctx.lineTo(iconX + 28, iconY + 20)
          ctx.lineTo(iconX + 36, iconY + 20)
          ctx.lineTo(iconX + 30, iconY + 26)
          ctx.lineTo(iconX + 32, iconY + 34)
          ctx.lineTo(iconX + 24, iconY + 30)
          ctx.lineTo(iconX + 16, iconY + 34)
          ctx.lineTo(iconX + 18, iconY + 26)
          ctx.lineTo(iconX + 12, iconY + 20)
          ctx.closePath()
          ctx.fill()
          break

        case "hugs.png":
          // Icono de corazón
          ctx.beginPath()
          ctx.arc(iconX + 20, iconY + 20, 6, 0, Math.PI)
          ctx.arc(iconX + 28, iconY + 20, 6, 0, Math.PI)
          ctx.lineTo(iconX + 24, iconY + 32)
          ctx.closePath()
          ctx.fill()
          break

        case "kisses.png":
          // Icono de labios
          ctx.beginPath()
          ctx.arc(iconX + 24, iconY + 24, 8, 0, Math.PI, true)
          ctx.fill()
          break

        case "married.png":
          // Icono de anillo
          ctx.beginPath()
          ctx.arc(iconX + 24, iconY + 24, 12, 0, Math.PI * 2)
          ctx.stroke()
          ctx.beginPath()
          ctx.arc(iconX + 24, iconY + 24, 6, 0, Math.PI * 2)
          ctx.fill()
          break

        case "single.png":
          // Icono de lupa
          ctx.beginPath()
          ctx.arc(iconX + 20, iconY + 20, 8, 0, Math.PI * 2)
          ctx.stroke()
          ctx.beginPath()
          ctx.moveTo(iconX + 26, iconY + 26)
          ctx.lineTo(iconX + 32, iconY + 32)
          ctx.stroke()
          break

        default:
          // Icono genérico
          ctx.beginPath()
          ctx.arc(iconX + 24, iconY + 24, 12, 0, Math.PI * 2)
          ctx.fill()
      }

      ctx.restore()
      return false
    }
  } catch (error) {
    console.log(`Error dibujando icono ${iconName}:`, error.message)
    return false
  }
}

// Función para dibujar elementos de estadísticas
function drawStatItem(ctx, x, y, label, value, color) {
  // Fondo del elemento más transparente
  ctx.fillStyle = "rgba(0, 0, 0, 0.3)"
  roundRect(ctx, x, y, 100, 40, 8)
  ctx.fill()

  // Borde
  ctx.strokeStyle = color
  ctx.lineWidth = 2
  ctx.stroke()

  // Etiqueta
  ctx.fillStyle = "#7f8c8d"
  ctx.font = '12px "SystemFont", Arial, sans-serif'
  ctx.textAlign = "center"
  ctx.fillText(label, x + 50, y + 15)

  // Valor
  ctx.fillStyle = color
  ctx.font = 'bold 16px "SystemFont", Arial, sans-serif'
  ctx.fillText(value, x + 50, y + 32)
}

function formatVoiceTimeShort(minutes) {
  if (!minutes || minutes < 0) return "0 min"

  if (minutes < 60) {
    return `${minutes} min`
  } else if (minutes < 1440) {
    // menos de 24 horas
    const hours = Math.floor(minutes / 60)
    const remainingMinutes = minutes % 60
    if (remainingMinutes === 0) {
      return `${hours}h`
    } else {
      return `${hours}h ${remainingMinutes}m`
    }
  } else {
    const days = Math.floor(minutes / 1440)
    const remainingHours = Math.floor((minutes % 1440) / 60)
    if (remainingHours === 0) {
      return `${days}d`
    } else {
      return `${days}d ${remainingHours}h`
    }
  }
}

// Función auxiliar para dibujar rectángulos redondeados
function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.lineTo(x + width - radius, y)
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius)
  ctx.lineTo(x + width, y + height - radius)
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height)
  ctx.lineTo(x + radius, y + height)
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius)
  ctx.lineTo(x, y + radius)
  ctx.quadraticCurveTo(x, y, x + radius, y)
  ctx.closePath()
}

// Función para dibujar cajas de estadísticas elegantes
function drawStatBox(ctx, x, y, label, value, color) {
  const boxWidth = 300
  const boxHeight = 32

  // Fondo de la caja con transparencia
  ctx.fillStyle = "rgba(255, 255, 255, 0.08)"
  roundRect(ctx, x, y, boxWidth, boxHeight, 16)
  ctx.fill()

  // Borde de la caja
  ctx.strokeStyle = color
  ctx.lineWidth = 1.5
  ctx.stroke()

  // Etiqueta
  ctx.fillStyle = "#ffffff"
  ctx.font = "bold 18px Arial"
  ctx.textAlign = "left"
  ctx.fillText(label, x + 15, y + 21)

  // Valor
  ctx.fillStyle = color
  ctx.font = "bold 18px Arial"
  ctx.textAlign = "right"
  ctx.fillText(value, x + boxWidth - 15, y + 21)
}

// Función para dibujar tarjetas de estadísticas premium
function drawStatCard(ctx, x, y, width, height, emoji, title, value, color) {
  // Fondo de la tarjeta con gradiente
  const gradient = ctx.createLinearGradient(x, y, x + width, y + height)
  gradient.addColorStop(0, `${color}20`)
  gradient.addColorStop(1, `${color}10`)
  ctx.fillStyle = gradient
  roundRect(ctx, x, y, width, height, 8)
  ctx.fill()

  // Borde de la tarjeta
  ctx.strokeStyle = color
  ctx.lineWidth = 2
  roundRect(ctx, x, y, width, height, 8)
  ctx.stroke()

  ctx.font = "20px Arial"
  ctx.fillStyle = color
  ctx.textAlign = "left"
  ctx.fillText(emoji, x + 10, y + 25)

  // Título
  ctx.fillStyle = "#e2e8f0"
  ctx.font = "bold 12px Arial"
  ctx.fillText(title, x + 40, y + 18)

  // Valor
  ctx.fillStyle = color
  ctx.font = "bold 14px Arial"
  ctx.fillText(value, x + 40, y + 35)
}

// Función para generar la URL de la imagen de insignias
function generateBadgeImageUrl(userId, level, isMarried, repPoints) {
  // Base URL para la imagen de insignias
  let badgeUrl = "https://img.shields.io/static/v1?label="

  // Añadir insignias según los logros del usuario
  badgeUrl += `Nivel%20${level}`

  // Añadir insignia de matrimonio si está casado
  if (isMarried) {
    badgeUrl += "&message=💍%20Casado/a&color=ff69b4"
  } else {
    badgeUrl += "&message=🔍%20Soltero/a&color=9370db"
  }

  // Añadir insignia de reputación
  badgeUrl += `&label=🏆%20Rep&message=${repPoints}%20puntos&color=1ac600`

  return badgeUrl
}

module.exports = {
  name: "profile",
  description: "Muestra el perfil completo de un usuario",
  cooldown: 5,
  data: new SlashCommandBuilder()
    .setName("profile")
    .setDescription("Comando principal de perfil")
    .addSubcommand((subcommand) =>
      subcommand
        .setName("view")
        .setDescription("Muestra el perfil completo de un usuario")
        .addUserOption((option) =>
          option.setName("usuario").setDescription("Usuario para ver su perfil").setRequired(false),
        ),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName("bio")
        .setDescription("Configura tu biografía personalizada")
        .addStringOption((option) =>
          option
            .setName("texto")
            .setDescription("Tu biografía personalizada (máximo 200 caracteres)")
            .setRequired(true)
            .setMaxLength(200),
        ),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName("badges")
        .setDescription("Muestra todas las insignias disponibles y las que tienes desbloqueadas"),
    ),

  async slashExecute(interaction) {
    const subcommand = interaction.options.getSubcommand()

    if (subcommand === "badges") {
      // Mostrar indicador de carga
      await interaction.deferReply()

      try {
        // Generar imagen de insignias
        const badgesImage = await generateBadgesImage(interaction.user)

        if (badgesImage) {
          const embed = new EmbedBuilder()
            .setColor("#4B0082")
            .setTitle(`🏆 Insignias de ${interaction.user.username}`)
            .setDescription("Todas las insignias disponibles y las que tienes desbloqueadas")
            .setImage("attachment://badges.png")
            .setFooter({ text: "Usa /profile para ver tu perfil completo" })
            .setTimestamp()

          const attachment = new AttachmentBuilder(badgesImage, { name: "badges.png" })
          await interaction.editReply({ embeds: [embed], files: [attachment] })
        } else {
          // Fallback: mostrar insignias con embed si canvas no está disponible
          const userBadges = getBadgeDisplayInfo(interaction.user.id)
          const allBadges = Object.values(BADGES)

          const embed = new EmbedBuilder()
            .setColor("#4B0082")
            .setTitle(`🏆 Insignias de ${interaction.user.username}`)
            .setDescription(`**Insignias desbloqueadas:** ${userBadges.length}/${allBadges.length}`)
            .setThumbnail(interaction.user.displayAvatarURL({ dynamic: true }))
            .setFooter({ text: "Usa /profile para ver tu perfil completo" })
            .setTimestamp()

          // Organizar insignias por categorías
          const categories = {
            Mensajes: allBadges.filter((b) => b.id.includes("messages")),
            Voz: allBadges.filter((b) => b.id.includes("voice")),
            Reputación: allBadges.filter((b) => b.id.includes("rep")),
            Abrazos: allBadges.filter((b) => b.id.includes("hugs")),
            Besos: allBadges.filter((b) => b.id.includes("kisses")),
            Matrimonio: allBadges.filter((b) => b.id.includes("married")),
            Niveles: allBadges.filter((b) => b.id.includes("level")),
          }

          // Añadir campos para cada categoría
          for (const [categoryName, badges] of Object.entries(categories)) {
            if (badges.length === 0) continue

            let categoryText = ""
            for (const badge of badges) {
              const hasBadge = userBadges.some((ub) => ub.id === badge.id)
              const status = hasBadge ? "✅" : "❌"
              const emoji = getBadgeEmoji(badge.id)
              const name = hasBadge ? `**${badge.name}**` : `~~${badge.name}~~`
              const description = hasBadge ? badge.description : "No desbloqueada"

              categoryText += `${status} ${emoji} ${name}\n${description}\n\n`
            }

            embed.addFields({
              name: `📂 ${categoryName}`,
              value: categoryText.trim() || "Sin insignias en esta categoría",
              inline: false,
            })
          }

          await interaction.editReply({ embeds: [embed] })
        }
      } catch (error) {
        console.error("Error generando imagen de insignias:", error)
        await interaction.editReply({
          content: "❌ Error al generar la imagen de insignias. Intenta de nuevo más tarde.",
          ephemeral: true,
        })
      }
    } else if (subcommand === "view") {
      // Mostrar indicador de carga mientras se genera el perfil
      await interaction.deferReply()

      // Determinar qué usuario verificar
      const targetUser = interaction.options.getUser("usuario") || interaction.user

      // Verificar si el usuario está bloqueado
      if (targetUser.id !== interaction.user.id && isBlocked(targetUser.id, interaction.user.id)) {
        return interaction.editReply({
          content: "⛔ No puedes ver el perfil de alguien que te ha bloqueado.",
          ephemeral: true,
        })
      }

      const userId = targetUser.id

      // Obtener estadísticas del usuario
      const userStats = statsManager.getUserStats(userId)

      // Calcular nivel y progreso usando el nuevo sistema
      const levelInfo = levelSystem.getUserLevelInfo(userStats.allTime.messages, userStats.allTime.voiceTime)

      // Verificar estado matrimonial
      let marriageInfo = "Soltero/a"
      let spouseName = null
      if (isMarried(userId)) {
        const spouseData = getSpouse(userId)
        const spouseId = spouseData?.spouseId
        const marriageDate = spouseData?.date ? formatDate(spouseData.date) : "fecha desconocida"

        // Obtener el objeto de usuario del cónyuge
        spouseName = "Usuario desconocido"
        if (spouseId) {
          const spouse = await interaction.client.users.fetch(spouseId).catch(() => null)
          spouseName = spouse ? spouse.tag : "Usuario desconocido"
        }

        marriageInfo = `Casado/a con **${spouseName}** desde el ${marriageDate}`
      }

      // Obtener datos de reputación
      const repData = getReputation(userId)

      // Obtener contadores de interacciones
      const hugsReceived = statsManager.getHugsReceived(userId) || 0

      // Contar besos recibidos
      const interactions = loadInteractions()
      let kissesReceived = 0
      Object.entries(interactions.kissCount || {}).forEach(([key, count]) => {
        if (key.includes(userId)) {
          kissesReceived += count
        }
      })

      // Verificar y otorgar insignias (SILENCIOSO - sin notificaciones)
      // checkAndAwardBadges(userId, userStats, repData, hugsReceived, kissesReceived, isMarried(userId), levelInfo.level)

      try {
        // Generar imagen de perfil personalizada
        const profileImage = await generateProfileImage(
          targetUser,
          levelInfo,
          userStats,
          repData,
          hugsReceived,
          kissesReceived,
          marriageInfo,
          spouseName,
        )

        if (profileImage) {
          // Crear y enviar el mensaje con la información del perfil
          const embed = new EmbedBuilder()
            .setColor("#4B0082")
            .setTitle(`📊 Perfil de ${targetUser.username}`)
            .addFields(
              {
                name: "⭐ Nivel",
                value: `**Nivel ${levelInfo.level}** (${levelInfo.progress.toFixed(0)}% al siguiente nivel)`,
                inline: true,
              },
              {
                name: "🏆 Reputación",
                value: `**${repData.points}** punto(s)`,
                inline: true,
              },
              {
                name: "💍 Estado Civil",
                value: marriageInfo,
                inline: false,
              },
            )
            .setFooter({ text: `ID: ${userId}` })
            .setTimestamp()
            .setImage("attachment://profile.png")

          await interaction.editReply({
            embeds: [embed],
            files: [new AttachmentBuilder(profileImage, { name: "profile.png" })],
          })
        } else {
          // Fallback si no se puede generar la imagen
          throw new Error("No se pudo generar la imagen")
        }
      } catch (error) {
        console.error("Error al generar la imagen de perfil:", error)

        // Si falla la generación de imagen, usar el método anterior
        const embed = new EmbedBuilder()
          .setColor("#4B0082")
          .setTitle(`📊 Perfil de ${targetUser.username}`)
          .setThumbnail(targetUser.displayAvatarURL({ dynamic: true }))
          .addFields(
            {
              name: "⭐ Nivel",
              value: `**Nivel ${levelInfo.level}** (${levelInfo.progress.toFixed(0)}% al siguiente nivel)`,
              inline: false,
            },
            {
              name: "📊 Estadísticas",
              value: `📝 **Mensajes:** ${userStats.allTime.messages.toLocaleString()}\n🎙️ **Tiempo en voz:** ${formatVoiceTimeShort(userStats.allTime.voiceTime)}`,
              inline: true,
            },
            {
              name: "🏆 Reputación",
              value: `**${repData.points}** punto(s)`,
              inline: true,
            },
            {
              name: "❤️ Interacciones",
              value: `🤗 **Abrazos recibidos:** ${hugsReceived}\n💋 **Besos recibidos:** ${kissesReceived}`,
              inline: true,
            },
            {
              name: "💍 Estado Civil",
              value: marriageInfo,
              inline: false,
            },
          )
          .setFooter({
            text: `ID: ${userId}`,
            iconURL: generateBadgeImageUrl(userId, levelInfo.level, isMarried(userId), repData.points),
          })
          .setTimestamp()
          .setImage(generateBadgeImageUrl(userId, levelInfo.level, isMarried(userId), repData.points))

        await interaction.editReply({
          embeds: [embed],
        })
      }
    } else if (subcommand === "bio") {
      const bio = interaction.options.getString("texto")

      // Validar longitud mínima
      if (bio.length < 5) {
        return await interaction.reply({
          content: "❌ La biografía debe tener al menos 5 caracteres",
          ephemeral: true,
        })
      }

      // Validar longitud máxima
      if (bio.length > 200) {
        return await interaction.reply({
          content: "❌ La biografía no puede tener más de 200 caracteres",
          ephemeral: true,
        })
      }

      // Validar emojis oficiales de Discord
      const emojiValidation = validateDiscordEmojis(bio)

      if (!emojiValidation.valid) {
        const embed = new EmbedBuilder()
          .setColor("#f44336")
          .setTitle("❌ Emojis No Permitidos")
          .setDescription(emojiValidation.message)
          .addFields(
            {
              name: "📝 Información",
              value:
                "Solo se permiten emojis oficiales de Discord (Unicode). Los emojis personalizados del servidor no están permitidos.",
              inline: false,
            },
            {
              name: "✅ Ejemplos Válidos",
              value: "😀 🎉 ⭐ 💖 🚀 🎮 🎵 🎨 🌟",
              inline: false,
            },
          )
          .setFooter({ text: "Intenta usar emojis oficiales de Discord" })
          .setTimestamp()

        return await interaction.reply({ embeds: [embed], ephemeral: true })
      }

      try {
        profileManager.setUserBio(interaction.user.id, bio)

        const embed = new EmbedBuilder()
          .setColor("#4caf50")
          .setTitle("✅ Biografía Actualizada")
          .setDescription(`Tu biografía ha sido actualizada:\n\n"${bio}"`)
          .setFooter({ text: "Usa /profile view para ver tu perfil actualizado" })
          .setTimestamp()

        await interaction.reply({ embeds: [embed], ephemeral: true })
      } catch (error) {
        console.error("Error actualizando bio:", error)
        await interaction.reply({ content: "❌ Error al actualizar tu biografía", ephemeral: true })
      }
    } else if (subcommand === "background") {
      const backgrounds = profileManager.getAvailableBackgrounds()

      const selectMenu = new StringSelectMenuBuilder()
        .setCustomId("background_select")
        .setPlaceholder("Selecciona un fondo para tu perfil")
        .addOptions(
          backgrounds.map((bg) => ({
            label: bg.name,
            description: bg.description,
            value: bg.id,
          })),
        )

      const row = new ActionRowBuilder().addComponents(selectMenu)

      const embed = new EmbedBuilder()
        .setColor("#2196f3")
        .setTitle("🎨 Seleccionar Fondo de Perfil")
        .setDescription("Elige el fondo que más te guste para tu tarjeta de perfil:")
        .setFooter({ text: "Los fondos se aplicarán inmediatamente" })
        .setTimestamp()

      await interaction.reply({ embeds: [embed], components: [row], ephemeral: true })
    }
  },

  async execute(message, args) {
    // Manejar subcomandos
    if (args.length > 0) {
      const subcommand = args[0].toLowerCase()

      if (subcommand === "bio") {
        if (args.length < 2) {
          return message.reply(
            "❌ Por favor proporciona una biografía. Ejemplo: `g!profile bio Mi biografía personalizada`",
          )
        }

        const bio = args.slice(1).join(" ")

        if (bio.length < 5) {
          return message.reply("❌ La biografía debe tener al menos 5 caracteres")
        }

        if (bio.length > 200) {
          return message.reply("❌ La biografía no puede tener más de 200 caracteres")
        }

        // Validar emojis oficiales de Discord
        const emojiValidation = validateDiscordEmojis(bio)

        if (!emojiValidation.valid) {
          const embed = new EmbedBuilder()
            .setColor("#f44336")
            .setTitle("❌ Emojis No Permitidos")
            .setDescription(emojiValidation.message)
            .addFields(
              {
                name: "📝 Información",
                value:
                  "Solo se permiten emojis oficiales de Discord (Unicode). Los emojis personalizados del servidor no están permitidos.",
                inline: false,
              },
              {
                name: "✅ Ejemplos Válidos",
                value: "😀 🎉 ⭐ 💖 🚀 🎮 🎵 🎨 🌟",
                inline: false,
              },
            )
            .setFooter({ text: "Intenta usar emojis oficiales de Discord" })
            .setTimestamp()

          return await message.reply({ embeds: [embed] })
        }

        try {
          profileManager.setUserBio(message.author.id, bio)

          const embed = new EmbedBuilder()
            .setColor("#4caf50")
            .setTitle("✅ Biografía Actualizada")
            .setDescription(`Tu biografía ha sido actualizada:\n\n"${bio}"`)
            .setFooter({ text: "Usa g!profile para ver tu perfil actualizado" })
            .setTimestamp()

          await message.reply({ embeds: [embed] })
        } catch (error) {
          console.error("Error actualizando bio:", error)
          await message.reply("❌ Error al actualizar tu biografía")
        }
        return
      } else if (subcommand === "background") {
        const backgrounds = profileManager.getAvailableBackgrounds()

        const embed = new EmbedBuilder()
          .setColor("#2196f3")
          .setTitle("🎨 Fondos Disponibles")
          .setDescription(
            "Fondos disponibles para tu perfil:\n\n" +
              backgrounds.map((bg) => `**${bg.name}**: ${bg.description}`).join("\n") +
              "\n\nUsa `/profile background` para seleccionar uno",
          )
          .setFooter({ text: "Usa el comando slash para una mejor experiencia" })
          .setTimestamp()

        await message.reply({ embeds: [embed] })
        return
      } else if (subcommand === "badges") {
        try {
          // Generar imagen de insignias
          const badgesImage = await generateBadgesImage(message.author)

          if (badgesImage) {
            const embed = new EmbedBuilder()
              .setColor("#4B0082")
              .setTitle(`🏆 Insignias de ${message.author.username}`)
              .setDescription("Todas las insignias disponibles y las que tienes desbloqueadas")
              .setImage("attachment://badges.png")
              .setFooter({ text: "Usa g!profile para ver tu perfil completo" })
              .setTimestamp()

            const attachment = new AttachmentBuilder(badgesImage, { name: "badges.png" })
            await message.reply({ embeds: [embed], files: [attachment] })
          } else {
            // Fallback: mostrar insignias con embed si canvas no está disponible
            const userBadges = getBadgeDisplayInfo(message.author.id)
            const allBadges = Object.values(BADGES)

            const embed = new EmbedBuilder()
              .setColor("#4B0082")
              .setTitle(`🏆 Insignias de ${message.author.username}`)
              .setDescription(`**Insignias desbloqueadas:** ${userBadges.length}/${allBadges.length}`)
              .setThumbnail(message.author.displayAvatarURL({ dynamic: true }))
              .setFooter({ text: "Usa g!profile para ver tu perfil completo" })
              .setTimestamp()

            // Organizar insignias por categorías
            const categories = {
              Mensajes: allBadges.filter((b) => b.id.includes("messages")),
              Voz: allBadges.filter((b) => b.id.includes("voice")),
              Reputación: allBadges.filter((b) => b.id.includes("rep")),
              Abrazos: allBadges.filter((b) => b.id.includes("hugs")),
              Besos: allBadges.filter((b) => b.id.includes("kisses")),
              Matrimonio: allBadges.filter((b) => b.id.includes("married")),
              Niveles: allBadges.filter((b) => b.id.includes("level")),
            }

            // Añadir campos para cada categoría
            for (const [categoryName, badges] of Object.entries(categories)) {
              if (badges.length === 0) continue

              let categoryText = ""
              for (const badge of badges) {
                const hasBadge = userBadges.some((ub) => ub.id === badge.id)
                const status = hasBadge ? "✅" : "❌"
                const emoji = getBadgeEmoji(badge.id)
                const name = hasBadge ? `**${badge.name}**` : `~~${badge.name}~~`
                const description = hasBadge ? badge.description : "No desbloqueada"

                categoryText += `${status} ${emoji} ${name}\n${description}\n\n`
              }

              embed.addFields({
                name: `📂 ${categoryName}`,
                value: categoryText.trim() || "Sin insignias en esta categoría",
                inline: false,
              })
            }

            await message.reply({ embeds: [embed] })
          }
        } catch (error) {
          console.error("Error generando imagen de insignias:", error)
          await message.reply("❌ Error al generar la imagen de insignias. Intenta de nuevo más tarde.")
        }
        return
      }
    }

    // Comando por defecto: mostrar perfil
    // Determinar qué usuario verificar
    let targetUser = message.author
    if (args.length > 0 && message.mentions.users.size > 0) {
      targetUser = message.mentions.users.first()

      // Verificar si el usuario está bloqueado
      if (targetUser.id !== message.author.id && isBlocked(targetUser.id, message.author.id)) {
        return message.reply({
          content: "⛔ No puedes ver el perfil de alguien que te ha bloqueado.",
        })
      }
    }

    const userId = targetUser.id

    // Obtener estadísticas del usuario
    const userStats = statsManager.getUserStats(userId)

    // Calcular nivel y progreso usando el nuevo sistema
    const levelInfo = levelSystem.getUserLevelInfo(userStats.allTime.messages, userStats.allTime.voiceTime)

    // Verificar estado matrimonial
    let marriageInfo = "Soltero/a"
    let spouseName = null
    if (isMarried(userId)) {
      const spouseData = getSpouse(userId)
      const spouseId = spouseData?.spouseId
      const marriageDate = spouseData?.date ? formatDate(spouseData.date) : "fecha desconocida"

      // Obtener el objeto de usuario del cónyuge
      spouseName = "Usuario desconocido"
      if (spouseId) {
        const spouse = await message.client.users.fetch(spouseId).catch(() => null)
        spouseName = spouse ? spouse.tag : "Usuario desconocido"
      }

      marriageInfo = `Casado/a con **${spouseName}** desde el ${marriageDate}`
    }

    // Obtener datos de reputación
    const repData = getReputation(userId)

    // Obtener contadores de interacciones
    const hugsReceived = statsManager.getHugsReceived(userId) || 0

    // Contar besos recibidos
    let kissesReceived = 0
    const interactions = loadInteractions()
    Object.entries(interactions.kissCount || {}).forEach(([key, count]) => {
      if (key.includes(userId)) {
        kissesReceived += count
      }
    })

    try {
      // Generar imagen de perfil personalizada
      const profileImage = await generateProfileImage(
        targetUser,
        levelInfo,
        userStats,
        repData,
        hugsReceived,
        kissesReceived,
        marriageInfo,
        spouseName,
      )

      if (profileImage) {
        // Crear y enviar el mensaje con la información del perfil
        const embed = new EmbedBuilder()
          .setColor("#4B0082")
          .setTitle(`📊 Perfil de ${targetUser.username}`)
          .addFields(
            {
              name: "⭐ Nivel",
              value: `**Nivel ${levelInfo.level}** (${levelInfo.progress.toFixed(0)}% al siguiente nivel)`,
              inline: true,
            },
            {
              name: "🏆 Reputación",
              value: `**${repData.points}** punto(s)`,
              inline: true,
            },
            {
              name: "💍 Estado Civil",
              value: marriageInfo,
              inline: false,
            },
          )
          .setFooter({ text: `ID: ${userId}` })
          .setTimestamp()
          .setImage("attachment://profile.png")

        // Enviar el mensaje con el embed y la imagen
        await message.reply({ embeds: [embed], files: [new AttachmentBuilder(profileImage, { name: "profile.png" })] })
      } else {
        throw new Error("No se pudo generar la imagen")
      }
    } catch (error) {
      console.error("Error al generar la imagen de perfil:", error)

      // Fallback sin imagen
      const embed = new EmbedBuilder()
        .setColor("#4B0082")
        .setTitle(`📊 Perfil de ${targetUser.username}`)
        .setThumbnail(targetUser.displayAvatarURL({ dynamic: true }))
        .addFields(
          {
            name: "⭐ Nivel",
            value: `**Nivel ${levelInfo.level}** (${levelInfo.progress.toFixed(0)}% al siguiente nivel)`,
            inline: false,
          },
          {
            name: "📊 Estadísticas",
            value: `📝 **Mensajes:** ${userStats.allTime.messages.toLocaleString()}\n🎙️ **Tiempo en voz:** ${formatVoiceTimeShort(userStats.allTime.voiceTime)}`,
            inline: true,
          },
          {
            name: "🏆 Reputación",
            value: `**${repData.points}** punto(s)`,
            inline: true,
          },
          {
            name: "❤️ Interacciones",
            value: `🤗 **Abrazos recibidos:** ${hugsReceived}\n💋 **Besos recibidos:** ${kissesReceived || 0}`,
            inline: true,
          },
          {
            name: "💍 Estado Civil",
            value: marriageInfo,
            inline: false,
          },
        )
        .setFooter({
          text: `ID: ${userId}`,
          iconURL: generateBadgeImageUrl(userId, levelInfo.level, isMarried(userId), repData.points),
        })
        .setTimestamp()
        .setImage(generateBadgeImageUrl(userId, levelInfo.level, isMarried(userId), repData.points))

      // Enviar el mensaje con el embed
      await message.reply({ embeds: [embed] })
    }
  },
}

// Función para validar emojis oficiales de Discord
function validateDiscordEmojis(text) {
  // Regex para emojis oficiales de Discord (Unicode emojis)
  const discordEmojiRegex =
    /[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]|[\u{1F900}-\u{1F9FF}]|[\u{1F018}-\u{1F0F5}]|[\u{1F200}-\u{1F2FF}]|[\u{1F600}-\u{1F64F}]|[\u{1F680}-\u{1F6FF}]|[\u{1F700}-\u{1F77F}]|[\u{1F780}-\u{1F7FF}]|[\u{1F800}-\u{1F8FF}]|[\u{1F900}-\u{1F9FF}]|[\u{1FA00}-\u{1FA6F}]|[\u{1FA70}-\u{1FAFF}]|[\u{2190}-\u{21FF}]|[\u{2300}-\u{23FF}]|[\u{2400}-\u{243F}]|[\u{2440}-\u{245F}]|[\u{2460}-\u{24FF}]|[\u{25A0}-\u{25FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]|[\u{27C0}-\u{27EF}]|[\u{27F0}-\u{27FF}]|[\u{2800}-\u{28FF}]|[\u{2900}-\u{297F}]|[\u{2980}-\u{29FF}]|[\u{2A00}-\u{2AFF}]|[\u{2B00}-\u{2BFF}]|[\u{2C00}-\u{2C5F}]|[\u{2C60}-\u{2C7F}]|[\u{2C80}-\u{2CFF}]|[\u{2D00}-\u{2D2F}]|[\u{2D30}-\u{2D7F}]|[\u{2D80}-\u{2DDF}]|[\u{2DE0}-\u{2DFF}]|[\u{2E00}-\u{2E7F}]|[\u{2E80}-\u{2EFF}]|[\u{2F00}-\u{2FDF}]|[\u{2FF0}-\u{2FFF}]|[\u{3000}-\u{303F}]|[\u{3040}-\u{309F}]|[\u{30A0}-\u{30FF}]|[\u{3100}-\u{312F}]|[\u{3130}-\u{318F}]|[\u{3190}-\u{319F}]|[\u{31A0}-\u{31BF}]|[\u{31C0}-\u{31EF}]|[\u{31F0}-\u{31FF}]|[\u{3200}-\u{32FF}]|[\u{3300}-\u{33FF}]|[\u{3400}-\u{4DBF}]|[\u{4DC0}-\u{4DFF}]|[\u{4E00}-\u{9FFF}]|[\u{A000}-\u{A48F}]|[\u{A490}-\u{A4CF}]|[\u{A4D0}-\u{A4FF}]|[\u{A500}-\u{A63F}]|[\u{A640}-\u{A69F}]|[\u{A6A0}-\u{A6FF}]|[\u{A700}-\u{A71F}]|[\u{A720}-\u{A7FF}]|[\u{A800}-\u{A82F}]|[\u{A830}-\u{A83F}]|[\u{A840}-\u{A87F}]|[\u{A880}-\u{A8DF}]|[\u{A8E0}-\u{A8FF}]|[\u{A900}-\u{A92F}]|[\u{A930}-\u{A95F}]|[\u{A960}-\u{A97F}]|[\u{A980}-\u{A9DF}]|[\u{A9E0}-\u{A9FF}]|[\u{AA00}-\u{AA5F}]|[\u{AA60}-\u{AA7F}]|[\u{AA80}-\u{AADF}]|[\u{AAE0}-\u{AAFF}]|[\u{AB00}-\u{AB2F}]|[\u{AB30}-\u{AB6F}]|[\u{AB70}-\u{ABBF}]|[\u{ABC0}-\u{ABFF}]|[\u{AC00}-\u{D7AF}]|[\u{D7B0}-\u{D7FF}]|[\u{D800}-\u{DBFF}]|[\u{DC00}-\u{DFFF}]|[\u{E000}-\u{F8FF}]|[\u{F900}-\u{FAFF}]|[\u{FB00}-\u{FB4F}]|[\u{FB50}-\u{FDFF}]|[\u{FE00}-\u{FE0F}]|[\u{FE10}-\u{FE1F}]|[\u{FE20}-\u{FE2F}]|[\u{FE30}-\u{FE4F}]|[\u{FE50}-\u{FE6F}]|[\u{FE70}-\u{FEFF}]|[\u{FF00}-\u{FFEF}]|[\u{FFF0}-\u{FFFF}]/gu

  // Buscar emojis personalizados de Discord (formato <:name:id>)
  const customEmojiRegex = /<a?:[a-zA-Z0-9_]+:\d+>/g

  // Verificar si hay emojis personalizados
  const customEmojis = text.match(customEmojiRegex)
  if (customEmojis && customEmojis.length > 0) {
    return {
      valid: false,
      invalidEmojis: customEmojis,
      message: `❌ No se permiten emojis personalizados de Discord. Emojis encontrados: ${customEmojis.join(", ")}`,
    }
  }

  // Verificar si hay emojis Unicode válidos
  const unicodeEmojis = text.match(discordEmojiRegex)
  if (unicodeEmojis && unicodeEmojis.length > 0) {
    return {
      valid: true,
      emojis: unicodeEmojis,
      message: `✅ Emojis válidos encontrados: ${unicodeEmojis.join(", ")}`,
    }
  }

  // Si no hay emojis, es válido
  return {
    valid: true,
    emojis: [],
    message: "✅ Texto sin emojis (válido)",
  }
}

// Función para obtener el perfil personalizado del usuario
function getCustomProfile(userId) {
  try {
    const profileManager = require("../utils/profileManager")
    return profileManager.getUserProfile(userId)
  } catch (error) {
    console.error("Error obteniendo perfil personalizado:", error)
    return {
      bio: "",
      background: "default",
      colors: { primary: "#00d4ff", secondary: "#a855f7", accent: "#06b6d4", text: "#ffffff" },
    }
  }
}
