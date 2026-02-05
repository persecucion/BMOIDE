const { Client, GatewayIntentBits, ChannelType } = require('discord.js');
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
    GatewayIntentBits.GuildMessages,       // Necesario para leer mensajes
    GatewayIntentBits.MessageContent       // Necesario para leer el contenido del mensaje
  ],
});

// Al iniciar el bot
client.once('ready', () => {
  console.log(`Bot iniciado como ${client.user.tag}`);
  
  // Pedir al usuario la ID del canal para limpiar los mensajes
  rl.question('Introduce la ID del canal del que deseas borrar los mensajes: ', async (channelId) => {
    // Buscar el canal por ID
    const channel = client.channels.cache.get(channelId);
    
    // Verificar si el canal es de tipo texto (TextChannel)
    if (!channel || channel.type !== ChannelType.GuildText) {
      console.log('ID de canal no válida o el canal no es de tipo texto.');
      rl.close();
      process.exit();
    }

    console.log(`Limpiando mensajes del canal: ${channel.name}`);

    try {
      // Recoger y eliminar los mensajes más recientes (hasta 100 por vez)
      const messages = await channel.messages.fetch({ limit: 100 });
      
      // Eliminar cada mensaje obtenido
      await channel.bulkDelete(messages);
      console.log(`Se han eliminado ${messages.size} mensajes del canal: ${channel.name}`);
    } catch (error) {
      console.error('Hubo un error al borrar los mensajes:', error);
    }

    rl.close(); // Cerrar la interfaz de readline
    process.exit(); // Salir del proceso
  });
});

// Iniciar sesión con el token del bot cargado desde config.js
client.login(config.token).catch(console.error);
