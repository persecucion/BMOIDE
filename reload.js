const fs = require("fs");
const path = require("path");
const { REST } = require("@discordjs/rest");
const { Routes } = require("discord-api-types/v10");
const { Collection } = require("discord.js");

// Importar configuración
const config = require("./config");

console.log("🔄 Iniciando recarga de comandos...");

// Simular una colección de comandos
const commands = new Collection();

// Cargar comandos
const commandsPath = path.join(__dirname, "commands");
const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith(".js"));

const slashCommands = [];
let loadedCount = 0;
let errorCount = 0;
let errorMessages = [];

for (const file of commandFiles) {
  try {
    const filePath = path.join(commandsPath, file);
    // Limpiar caché
    delete require.cache[require.resolve(filePath)];
    const command = require(filePath);
    
    if (command.name) {
      commands.set(command.name, command);
      loadedCount++;
      console.log(`✅ Comando cargado: ${command.name}`);
      
      // Preparar comandos slash
      if (command.data) {
        slashCommands.push(command.data.toJSON());
      }
    } else {
      errorCount++;
      const errorMsg = `❌ El archivo ${file} no tiene una propiedad 'name'.`;
      errorMessages.push(errorMsg);
      console.error(errorMsg);
    }
  } catch (error) {
    errorCount++;
    const errorMsg = `❌ Error al cargar ${file}: ${error.message}`;
    errorMessages.push(errorMsg);
    console.error(errorMsg);
  }
}

// Actualizar comandos slash en Discord
async function updateSlashCommands() {
  try {
    const rest = new REST({ version: "10" }).setToken(config.token);
    
    console.log("Comenzando a actualizar comandos de aplicación (/)...");
    await rest.put(
      Routes.applicationGuildCommands(config.clientId || process.env.CLIENT_ID, config.guildId),
      { body: slashCommands }
    );
    console.log("✅ Comandos de aplicación (/) actualizados correctamente.");
  } catch (error) {
    console.error(`❌ Error al actualizar comandos slash: ${error.message}`);
  }
  
  let resultMessage = `✅ Se recargaron ${loadedCount} comandos correctamente.`;
  if (errorCount > 0) {
    resultMessage += `\n⚠️ Hubo ${errorCount} errores durante la recarga.`;
  }
  
  console.log(resultMessage);
}

updateSlashCommands();