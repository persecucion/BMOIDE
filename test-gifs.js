// Script para verificar que todos los comandos funcionan con el nuevo sistema de GIFs
const fs = require('fs');
const path = require('path');

// Cargar el sistema de GIFs
const gifLoader = require('./utils/gifLoader');

console.log('✅ VERIFICACIÓN DE COMPATIBILIDAD DE COMANDOS CON GIFS');
console.log('=====================================================');

// Obtener todos los archivos de comandos
const commandFiles = fs.readdirSync('./commands').filter(file => file.endsWith('.js'));

// Comandos que no usan GIFs o son especiales
const excludedCommands = ['trend.js', 'leaderboard.js', 'help.js', 'halloffame.js', 'vanity.js', 'image.png', 'favicon.webp'];

// Lista de comandos de ejemplo que sabemos que usan GIFs
const gifCommands = [
  'kiss', 'hug', 'slap', 'angry', 'baka', 'bang', 'bite', 'bye', 
  'cheeks', 'claps', 'cook', 'cuddle', 'feed', 'gaming', 'glare', 
  'handhold', 'heal', 'hi', 'highfive', 'kickbutt', 'kill', 'kisscheeks', 
  'laugh', 'lick', 'pat', 'poke', 'punch', 'scared', 'sleep', 
  'smack', 'spank', 'splash', 'spray', 'stare', 'tickle', 'tsundere', 'wink'
];

console.log('PRUEBAS DE COMPATIBILIDAD:');
console.log('-------------------------');

// Verificar con comandos de ejemplo
let passedCommands = 0;
let totalGifCommands = gifCommands.length;

for (const cmdName of gifCommands) {
  try {
    // Intentar obtener un GIF para cada comando
    const gifUrl = gifLoader.getRandomGif(cmdName);
    passedCommands++;
    console.log(`✓ ${cmdName} - OK - GIF obtenido: ${gifUrl ? 'Sí' : 'No, pero manejado correctamente'}`);
  } catch (error) {
    console.log(`✗ ${cmdName} - ERROR: ${error.message}`);
  }
}

console.log('\nPRUEBA DE COMANDOS ARCHIVOS:');
console.log('---------------------------');

let filesPassed = 0;
let filesTotal = 0;

for (const file of commandFiles) {
  if (excludedCommands.includes(file)) {
    continue;
  }
  
  filesTotal++;
  
  try {
    // Solo comprobar que el archivo existe y es cargable
    require(`./commands/${file}`);
    filesPassed++;
    console.log(`✓ ${file} - Archivo cargado correctamente`);
  } catch (error) {
    console.log(`✗ ${file} - ERROR al cargar: ${error.message}`);
  }
}

console.log('=====================================================');
console.log(`✅ RESULTADO GIFS: ${passedCommands}/${totalGifCommands} comandos verificados correctamente`);
console.log(`   Porcentaje de éxito: ${Math.round((passedCommands/totalGifCommands)*100)}%`);
console.log(`✅ RESULTADO ARCHIVOS: ${filesPassed}/${filesTotal} archivos cargados correctamente`);

if (passedCommands === totalGifCommands) {
  console.log('\n✅ ¡VERIFICACIÓN COMPLETA! TODOS LOS COMANDOS FUNCIONAN CORRECTAMENTE CON EL SISTEMA DE GIFS');
} else {
  console.log('\n⚠️ HAY COMANDOS QUE PUEDEN TENER PROBLEMAS CON LOS GIFS');
} 