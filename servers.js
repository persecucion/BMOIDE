const { Client, GatewayIntentBits } = require('discord.js');
const readline = require('readline');
const config = require('./config.js'); // Cargar la configuración desde config.js

// Configuración de readline para interactuar con la consola
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

// Crear un nuevo cliente de Discord
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,              // Intento de acceso a servidores
  ],
});

// Al iniciar el bot
client.once('ready', () => {
  console.log(`Bot iniciado como ${client.user.tag}`);
  
  // Mostrar la lista de servidores a los que está unido el bot
  const guildList = [];
  client.guilds.cache.forEach((guild, index) => {
    guildList.push(`${index + 1}. ${guild.name} (ID: ${guild.id})`);
  });

  if (guildList.length === 0) {
    console.log('El bot no está unido a ningún servidor.');
    rl.close();
    process.exit();
  }

  console.log("El bot está unido a los siguientes servidores:");
  console.log(guildList.join('\n'));
  
  // Pedir al usuario que elija un servidor
  rl.question('Selecciona el número del servidor del que deseas sacar al bot: ', (answer) => {
    const serverIndex = parseInt(answer) - 1; // Convertir la respuesta en un índice de arreglo

    if (serverIndex >= 0 && serverIndex < client.guilds.cache.size) {
      const guildToLeave = client.guilds.cache.at(serverIndex);
      console.log(`Eliminando al bot del servidor: ${guildToLeave.name}`);

      // Hacer que el bot deje el servidor
      guildToLeave.leave().then(() => {
        console.log(`El bot dejó el servidor: ${guildToLeave.name}`);
        rl.close(); // Cerrar la interfaz de readline
        process.exit(); // Salir del proceso
      }).catch(error => {
        console.error('Hubo un error al intentar eliminar al bot del servidor:', error);
        rl.close();
        process.exit();
      });
    } else {
      console.log('Selección inválida, el número no corresponde a un servidor.');
      rl.close();
      process.exit();
    }
  });
});

// Iniciar sesión con el token del bot cargado desde config.js
client.login(config.token).catch(console.error);
