const fs = require('fs')
const path = require('path')

console.log("🔧 [FIX] Iniciando corrección de comandos de música...")

// Lista de comandos de música a corregir
const musicCommands = [
  'volume.js', 'skip.js', 'lyrics.js', 'leave.js', 'resume.js', 
  'play.js', 'remove.js', 'nowplaying.js', 'loop.js', 'pause.js', 
  'shuffle.js', 'search.js', 'stop.js', 'join.js', 'queue.js', 'clear.js'
]

// Patrones a corregir
const patterns = [
  {
    search: /COMANDO.*EJECUTADO.*====="\)/g,
    replace: (match) => match.replace('=====")', '=====`)')
  },
  {
    search: /COMANDO.*COMPLETADO.*====="\)/g,
    replace: (match) => match.replace('=====")', '=====`)')
  }
]

let fixedCount = 0

musicCommands.forEach(commandFile => {
  const filePath = path.join(__dirname, 'commands', commandFile)
  
  if (fs.existsSync(filePath)) {
    try {
      console.log(`🔧 [FIX] Corrigiendo ${commandFile}...`)
      
      let content = fs.readFileSync(filePath, 'utf8')
      let originalContent = content
      
      // Aplicar todas las correcciones
      patterns.forEach(pattern => {
        content = content.replace(pattern.search, pattern.replace)
      })
      
      // Si el contenido cambió, escribir el archivo
      if (content !== originalContent) {
        fs.writeFileSync(filePath, content, 'utf8')
        console.log(`✅ [FIX] ${commandFile} corregido`)
        fixedCount++
      } else {
        console.log(`ℹ️ [FIX] ${commandFile} ya estaba correcto`)
      }
      
    } catch (error) {
      console.error(`❌ [FIX] Error corrigiendo ${commandFile}:`, error.message)
    }
  } else {
    console.log(`⚠️ [FIX] Archivo ${commandFile} no encontrado`)
  }
})

console.log(`🎉 [FIX] Corrección completada! ${fixedCount} archivos corregidos`)

// Verificar que todos los archivos estén sintácticamente correctos
console.log("\n🔍 [FIX] Verificando sintaxis de todos los archivos...")

musicCommands.forEach(commandFile => {
  const filePath = path.join(__dirname, 'commands', commandFile)
  
  if (fs.existsSync(filePath)) {
    try {
      require(filePath)
      console.log(`✅ [SYNTAX] ${commandFile} - Sintaxis correcta`)
    } catch (error) {
      console.error(`❌ [SYNTAX] ${commandFile} - Error de sintaxis:`, error.message)
    }
  }
})

console.log("\n🎵 [FIX] ¡Todos los comandos de música han sido corregidos!")
console.log("\n💡 [INFO] Guarda este script para futuras correcciones en tu host")
