// clearCache.js

const { Client, GatewayIntentBits } = require('discord.js');
const config = require('./config.js'); // Cargar la configuración desde config.js

// Crea un nuevo cliente de Discord
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,              // Intento de acceso a servidores
    GatewayIntentBits.GuildMessages,       // Intento de acceso a mensajes de servidores
    GatewayIntentBits.MessageContent,      // Intento para acceder al contenido de los mensajes (es necesario en v14+)
  ],
});

// Cuando el bot esté listo, ejecutará la limpieza
client.once('ready', async () => {
  console.log(`Bot iniciado como ${client.user.tag}`);

  // Limpiar la caché de usuarios
  client.users.cache.clear();
  console.log('Caché de usuarios borrada.');

  // Limpiar la caché de canales
  client.channels.cache.clear();
  console.log('Caché de canales borrada.');

  // Limpiar los mensajes de un canal específico (ejemplo: el primer canal de texto en el servidor)
  const guild = client.guilds.cache.first();  // Obtener el primer servidor al que el bot pertenece
  if (guild) {
    const channel = guild.channels.cache.filter(c => c.isTextBased()).first(); // Obtener el primer canal de texto
    if (channel) {
      console.log(`Limpiando mensajes del canal: ${channel.name}`);
      const messages = await channel.messages.fetch({ limit: 100 }); // Obtener los últimos 100 mensajes
      messages.forEach(msg => {
        msg.delete().catch(console.error); // Eliminar cada mensaje
      });
      console.log('Mensajes eliminados.');
    }
  }

  process.exit(); // Salir del script después de borrar la caché
});

// Iniciar sesión con el token del bot cargado desde config.js
client.login(config.token).catch(console.error);
