const { awardExistingBadges } = require("./utils/badgeManager")
const statsManager = require("./utils/statsManager")
const levelSystem = require("./utils/levelSystem")
const fs = require('fs')
const path = require('path')

console.log("🏆 Iniciando configuración de insignias...")

try {
  // Cargar estadísticas de todos los tiempos (no solo semanales)
  const allStats = statsManager.loadAllTimeStats()
  let totalUsers = 0
  let totalBadgesAwarded = 0
  const usersProcessed = []

  console.log("🔍 Buscando usuarios con datos...")
  console.log("📊 Estructura de datos:", Object.keys(allStats))
  
  // Buscar usuarios en diferentes estructuras posibles
  const usersToProcess = []
  
  // Método 1: allStats.messageCount (usuarios con mensajes)
  if (allStats.messageCount) {
    console.log("📁 Encontrados usuarios en messageCount:", Object.keys(allStats.messageCount).length)
    for (const userId of Object.keys(allStats.messageCount)) {
      if (!usersToProcess.find(u => u.userId === userId)) {
        const userStats = statsManager.getUserStats(userId)
        if (userStats && userStats.allTime) {
          usersToProcess.push({ userId, userStats })
        }
      }
    }
  }
  
  // Método 2: allStats.voiceTime (usuarios con tiempo en voz)
  if (allStats.voiceTime) {
    console.log("📁 Encontrados usuarios en voiceTime:", Object.keys(allStats.voiceTime).length)
    for (const userId of Object.keys(allStats.voiceTime)) {
      if (!usersToProcess.find(u => u.userId === userId)) {
        const userStats = statsManager.getUserStats(userId)
        if (userStats && userStats.allTime) {
          usersToProcess.push({ userId, userStats })
        }
      }
    }
  }
  
  // Método 3: Buscar usuarios con reputación
  try {
    const repPath = path.join(__dirname, 'data', 'reputation.json')
    console.log("🔍 Verificando archivo de reputación:", repPath)
    if (fs.existsSync(repPath)) {
      console.log("✅ Archivo de reputación encontrado")
      const repData = JSON.parse(fs.readFileSync(repPath, 'utf8'))
      console.log("📊 Estructura de reputación:", Object.keys(repData))
      if (repData && repData.users) {
        console.log("📁 Encontrados usuarios con reputación:", Object.keys(repData.users).length)
        for (const userId of Object.keys(repData.users)) {
          if (!usersToProcess.find(u => u.userId === userId)) {
            const userStats = statsManager.getUserStats(userId)
            if (userStats && userStats.allTime) {
              usersToProcess.push({ userId, userStats })
            }
          }
        }
      } else {
        console.log("⚠️ No hay estructura 'users' en reputación")
      }
    } else {
      console.log("❌ Archivo de reputación no encontrado")
    }
  } catch (error) {
    console.log("⚠️ Error cargando datos de reputación:", error.message)
  }
  
  // Método 4: Buscar usuarios casados
  try {
    const marriagesPath = path.join(__dirname, 'data', 'marriages.json')
    console.log("🔍 Verificando archivo de matrimonios:", marriagesPath)
    if (fs.existsSync(marriagesPath)) {
      console.log("✅ Archivo de matrimonios encontrado")
      const marriages = JSON.parse(fs.readFileSync(marriagesPath, 'utf8'))
      console.log("📊 Estructura de matrimonios:", Object.keys(marriages))
      if (marriages && marriages.marriages) {
        console.log("📁 Encontrados usuarios casados:", Object.keys(marriages.marriages).length)
        for (const userId of Object.keys(marriages.marriages)) {
          if (!usersToProcess.find(u => u.userId === userId)) {
            const userStats = statsManager.getUserStats(userId)
            if (userStats && userStats.allTime) {
              usersToProcess.push({ userId, userStats })
            }
          }
        }
      } else {
        console.log("⚠️ No hay estructura 'marriages' en matrimonios")
      }
    } else {
      console.log("❌ Archivo de matrimonios no encontrado")
    }
  } catch (error) {
    console.log("⚠️ Error cargando datos de matrimonios:", error.message)
  }
  
  // Método 5: Buscar usuarios con interacciones (hugs/kisses) - NECESARIO para badges
  try {
    const interactionsPath = path.join(__dirname, 'data', 'interactions.json')
    console.log("🔍 Verificando archivo de interacciones:", interactionsPath)
    if (fs.existsSync(interactionsPath)) {
      console.log("✅ Archivo de interacciones encontrado")
      const interactions = JSON.parse(fs.readFileSync(interactionsPath, 'utf8'))
      console.log("📊 Estructura de interacciones:", Object.keys(interactions))
      if (interactions) {
        const hugUsers = Object.keys(interactions.hugCount || {})
        const kissUsers = Object.keys(interactions.kissCount || {})
        const allInteractionUsers = [...new Set([...hugUsers, ...kissUsers])]
        
        console.log("📁 Encontrados usuarios con interacciones:", allInteractionUsers.length)
        console.log("📊 Usuarios con abrazos:", hugUsers.length)
        console.log("📊 Usuarios con besos:", kissUsers.length)
        for (const userId of allInteractionUsers) {
          if (!usersToProcess.find(u => u.userId === userId)) {
            const userStats = statsManager.getUserStats(userId)
            if (userStats && userStats.allTime) {
              usersToProcess.push({ userId, userStats })
            }
          }
        }
      } else {
        console.log("⚠️ No hay datos de interacciones")
      }
    } else {
      console.log("❌ Archivo de interacciones no encontrado")
    }
  } catch (error) {
    console.log("⚠️ Error cargando datos de interacciones:", error.message)
  }

  console.log(`👥 Total de usuarios encontrados: ${usersToProcess.length}`)

  // Cargar datos una sola vez para optimizar
  let interactions = {}
  let reputation = {}
  let marriages = {}
  
  try {
    const interactionsPath = path.join(__dirname, 'data', 'interactions.json')
    if (fs.existsSync(interactionsPath)) {
      interactions = JSON.parse(fs.readFileSync(interactionsPath, 'utf8'))
    }
  } catch (error) {
    console.log("⚠️ No se pudo cargar interacciones para el procesamiento")
  }
  
  try {
    const repPath = path.join(__dirname, 'data', 'reputation.json')
    if (fs.existsSync(repPath)) {
      reputation = JSON.parse(fs.readFileSync(repPath, 'utf8'))
    }
  } catch (error) {
    console.log("⚠️ No se pudo cargar reputación para el procesamiento")
  }
  
  try {
    const marriagesPath = path.join(__dirname, 'data', 'marriages.json')
    if (fs.existsSync(marriagesPath)) {
      marriages = JSON.parse(fs.readFileSync(marriagesPath, 'utf8'))
    }
  } catch (error) {
    console.log("⚠️ No se pudo cargar matrimonios para el procesamiento")
  }
  
  // Procesar todos los usuarios encontrados (OPTIMIZADO)
  console.log(`🚀 Procesando ${usersToProcess.length} usuarios de forma optimizada...`)
  
  for (let i = 0; i < usersToProcess.length; i++) {
    const { userId, userStats } = usersToProcess[i]
    totalUsers++
    
    // Mostrar progreso cada 50 usuarios
    if (i % 50 === 0) {
      console.log(`📊 Progreso: ${i}/${usersToProcess.length} usuarios procesados (${Math.round((i/usersToProcess.length)*100)}%)`)
    }
    
    // Obtener datos del usuario
    const levelInfo = levelSystem.getUserLevelInfo(userStats.allTime.messages, userStats.allTime.voiceTime)
    
    // Obtener reputación del usuario
    const repData = reputation.users && reputation.users[userId] ? reputation.users[userId] : 0
    
    // Obtener abrazos recibidos
    const hugsReceived = statsManager.getHugsReceived(userId) || 0
    
    // Contar besos recibidos (optimizado)
    let kissesReceived = 0
    Object.entries(interactions.kissCount || {}).forEach(([key, count]) => {
      if (key.includes(userId)) {
        kissesReceived += count
      }
    })
    
    // Verificar si está casado
    const isMarried = marriages.marriages && marriages.marriages[userId] ? true : false
    
    // Otorgar insignias silenciosamente
    const newBadges = awardExistingBadges(
      userId,
      userStats,
      repData,
      hugsReceived,
      kissesReceived,
      isMarried,
      levelInfo.level
    )
    
    if (newBadges.length > 0) {
      totalBadgesAwarded += newBadges.length
      usersProcessed.push({
        userId,
        badges: newBadges.length
      })
      // Solo mostrar usuarios con insignias nuevas
      console.log(`✅ Usuario ${userId}: ${newBadges.length} insignias otorgadas`)
    }
  }

  console.log("\n🏆 ===== CONFIGURACIÓN DE INSIGNIAS COMPLETADA =====")
  console.log(`👥 Usuarios Procesados: ${totalUsers}`)
  console.log(`🏆 Insignias Otorgadas: ${totalBadgesAwarded}`)
  console.log(`✅ Estado: Configuración completada exitosamente`)

  // Mostrar estadísticas detalladas de badges
  console.log("\n📊 ===== ESTADÍSTICAS DETALLADAS DE INSIGNIAS =====")
  
  // Contar insignias por categoría
  const { BADGES } = require("./utils/badgeManager")
  const allBadges = Object.values(BADGES)
  const categories = {
    'Mensajes': allBadges.filter(b => b.id.includes('messages')),
    'Voz': allBadges.filter(b => b.id.includes('voice')),
    'Reputación': allBadges.filter(b => b.id.includes('rep')),
    'Abrazos': allBadges.filter(b => b.id.includes('hugs')),
    'Besos': allBadges.filter(b => b.id.includes('kisses')),
    'Matrimonio': allBadges.filter(b => b.id.includes('married')),
    'Niveles': allBadges.filter(b => b.id.includes('level'))
  }
  
  console.log(`📋 Total de insignias disponibles: ${allBadges.length}`)
  console.log(`📂 Categorías: ${Object.keys(categories).length}`)
  
  for (const [categoryName, badges] of Object.entries(categories)) {
    console.log(`  📁 ${categoryName}: ${badges.length} insignias`)
    badges.forEach(badge => {
      console.log(`    🏆 ${badge.name}: ${badge.description}`)
    })
  }

  if (usersProcessed.length > 0) {
    console.log("\n🌟 Top Usuarios con Más Insignias:")
    const topUsers = usersProcessed
      .sort((a, b) => b.badges - a.badges)
      .slice(0, 10)
      .map((user, index) => `  ${index + 1}. ${user.userId}: ${user.badges} insignias`)
      .join('\n')
    
    console.log(topUsers)
  }

  console.log("\n✅ Los usuarios ahora pueden ver sus insignias en /profile")
  console.log("🎉 ¡Sistema de insignias configurado correctamente!")
  console.log("💡 Usa /profile badges para ver todas las insignias disponibles")

} catch (error) {
  console.error("❌ Error en setup-badges:", error)
  process.exit(1)
}