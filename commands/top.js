const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const statsManager = require("../utils/statsManager");
const levelSystem = require("../utils/levelSystem");
const fs = require("fs");
const path = require("path");

// Rutas a los archivos de datos
const interactionsFilePath = path.join(__dirname, "../data/interactions.json");

// Función para cargar los datos de interacciones
function loadInteractions() {
  try {
    if (fs.existsSync(interactionsFilePath)) {
      const data = fs.readFileSync(interactionsFilePath, "utf8");
      return JSON.parse(data);
    }
  } catch (error) {
    console.error("Error al cargar las interacciones:", error);
  }
  return { hugCount: {}, kissCount: {} };
}

// Función para obtener el top de niveles usando el nuevo sistema
function getTopLevels(limit = 10) {
  try {
    const allTimeStats = statsManager.getAllTimeStats();
    
    // Combinar datos de mensajes y tiempo de voz para calcular niveles
    const users = new Set([
      ...Object.keys(allTimeStats.messageCount || {}),
      ...Object.keys(allTimeStats.voiceTime || {})
    ]);
    
    const levelsData = Array.from(users).map(userId => {
      const messages = allTimeStats.messageCount?.[userId] || 0;
      const voiceTime = allTimeStats.voiceTime?.[userId] || 0;
      const levelInfo = levelSystem.getUserLevelInfo(messages, voiceTime);
      
      return { 
        userId, 
        level: levelInfo.level, 
        progress: levelInfo.progress,
        messages, 
        voiceTime,
        totalPoints: levelInfo.totalPoints
      };
    });
    
    return levelsData
      .filter(entry => entry.level > 0)
      .sort((a, b) => b.level - a.level || b.totalPoints - a.totalPoints)
      .slice(0, limit);
  } catch (error) {
    console.error("Error al obtener top de niveles:", error);
    return [];
  }
}

// Función para obtener el top de abrazos
function getTopHugs(limit = 10) {
  try {
    const interactions = loadInteractions();
    
    return Object.entries(interactions.hugCount || {})
      .map(([userId, count]) => ({ userId, count: Number(count) || 0 }))
      .filter(entry => entry.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);
  } catch (error) {
    console.error("Error al obtener top de abrazos:", error);
    return [];
  }
}

// Función para obtener el top de besos
function getTopKisses(limit = 10) {
  try {
    const interactions = loadInteractions();
    const kissCountMap = new Map();
    
    // Procesar los contadores de besos (formato: "userId1-userId2": count)
    Object.entries(interactions.kissCount || {}).forEach(([key, count]) => {
      const [user1, user2] = key.split("-");
      
      // Incrementar contador para ambos usuarios
      if (user1) {
        kissCountMap.set(user1, (kissCountMap.get(user1) || 0) + count);
      }
      if (user2) {
        kissCountMap.set(user2, (kissCountMap.get(user2) || 0) + count);
      }
    });
    
    return Array.from(kissCountMap.entries())
      .map(([userId, count]) => ({ userId, count }))
      .filter(entry => entry.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);
  } catch (error) {
    console.error("Error al obtener top de besos:", error);
    return [];
  }
}

// Función para obtener el top de mensajes
function getTopMessages(limit = 10) {
  try {
    return statsManager.getTopUsers("messages", limit, "allTime");
  } catch (error) {
    console.error("Error al obtener top de mensajes:", error);
    return [];
  }
}

// Función para obtener el top de tiempo en voz
function getTopVoiceTime(limit = 10) {
  try {
    return statsManager.getTopUsers("voiceTime", limit, "allTime");
  } catch (error) {
    console.error("Error al obtener top de tiempo en voz:", error);
    return [];
  }
}

// Función para formatear el tiempo de voz
function formatVoiceTime(minutes) {
  if (!minutes || minutes < 0) return "0 minutos";
  
  if (minutes < 60) {
    return `${minutes} minutos`;
  }
  
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  
  if (remainingMinutes === 0) {
    return `${hours} hora${hours !== 1 ? 's' : ''}`;
  }
  
  return `${hours} hora${hours !== 1 ? 's' : ''} y ${remainingMinutes} minuto${remainingMinutes !== 1 ? 's' : ''}`;
}

module.exports = {
  name: "top",
  description: "Muestra los rankings del servidor",
  cooldown: 5,
  data: new SlashCommandBuilder()
    .setName("top")
    .setDescription("Muestra los rankings del servidor")
    .addStringOption(option =>
      option
        .setName("tipo")
        .setDescription("Tipo de ranking a mostrar")
        .setRequired(false)
        .addChoices(
          { name: "🏆 Niveles", value: "levels" },
          { name: "🤗 Abrazos", value: "hugs" },
          { name: "💋 Besos", value: "kisses" },
          { name: "📝 Mensajes", value: "messages" },
          { name: "🎙️ Tiempo en voz", value: "voice" }
        )
    ),

  async execute(message, args, client) {
    // Determinar qué ranking mostrar
    const validTypes = ["levels", "hugs", "kisses", "messages", "voice"];
    const type = args[0] && validTypes.includes(args[0].toLowerCase()) ? args[0].toLowerCase() : "levels";
    
    // Mostrar mensaje de carga
    const loadingMessage = await message.reply("🔄 Cargando ranking...");
    
    try {
      // Crear el embed según el tipo
      const embed = await this.createEmbed(client, type);
      
      // Crear los botones para cambiar entre rankings
      const row = this.createButtonRow(type);
      
      // Actualizar el mensaje con el embed y los botones
      await loadingMessage.edit({ content: null, embeds: [embed], components: [row] });
      
      // Crear el collector para los botones
      this.createButtonCollector(loadingMessage, client, message.author.id);
    } catch (error) {
      console.error("Error al crear el ranking:", error);
      await loadingMessage.edit("❌ Ha ocurrido un error al cargar el ranking.");
    }
  },

  async slashExecute(interaction, client) {
    // Mostrar indicador de carga
    await interaction.deferReply();
    
    try {
      // Determinar qué ranking mostrar
      const type = interaction.options.getString("tipo") || "levels";
      
      // Crear el embed según el tipo
      const embed = await this.createEmbed(client, type);
      
      // Crear los botones para cambiar entre rankings
      const row = this.createButtonRow(type);
      
      // Enviar el mensaje con el embed y los botones
      await interaction.editReply({ embeds: [embed], components: [row] });
      
      // Crear el collector para los botones (solo el usuario original puede usarlos)
      const message = await interaction.fetchReply();
      this.createButtonCollector(message, client, interaction.user.id);
    } catch (error) {
      console.error("Error al crear el ranking:", error);
      await interaction.editReply("❌ Ha ocurrido un error al cargar el ranking.");
    }
  },

  // Función para crear el embed de niveles
  async createLevelEmbed(client) {
    const topLevels = getTopLevels(10);
    
    let description = "";
    
    if (topLevels.length > 0) {
      // Emojis para las posiciones
      const positionEmojis = {
        1: "🥇",
        2: "🥈",
        3: "🥉",
      };
      
      // Crear la descripción con los usuarios
      for (let i = 0; i < topLevels.length; i++) {
        const entry = topLevels[i];
        const position = i + 1;
        const positionPrefix = positionEmojis[position] || `${position}.`;
        
        try {
          const user = await client.users.fetch(entry.userId);
          const userMention = user.toString();
          
          // Formato mejorado con emojis y estilo
          description += `${positionPrefix} ${userMention} • **Nivel ${entry.level}** ⭐\n`;
          description += `┗ 📝 ${entry.messages.toLocaleString()} mensajes • 🎙️ ${formatVoiceTime(entry.voiceTime)}\n`;
          description += `┗ 📊 ${entry.progress}% al siguiente nivel • 🎯 ${entry.totalPoints} puntos totales\n\n`;
        } catch (error) {
          description += `${positionPrefix} ID: ${entry.userId} • **Nivel ${entry.level}** ⭐\n`;
          description += `┗ 📝 ${entry.messages.toLocaleString()} mensajes • 🎙️ ${formatVoiceTime(entry.voiceTime)}\n`;
          description += `┗ 📊 ${entry.progress}% al siguiente nivel • 🎯 ${entry.totalPoints} puntos totales\n\n`;
        }
      }
    } else {
      description = "No hay datos de niveles disponibles.";
    }
    
    return new EmbedBuilder()
      .setColor("#FFD700")
      .setTitle("🏆 Ranking de Niveles")
      .setDescription(description)
      .setThumbnail("https://i.imgur.com/Qx6FU7E.png") // Imagen de trofeo
      .setFooter({ text: "Sistema de niveles mejorado • Usa los botones para ver diferentes rankings" })
      .setTimestamp();
  },

  // Función para crear el embed de abrazos
  async createHugsEmbed(client) {
    const topHugs = getTopHugs(10);
    
    let description = "";
    
    if (topHugs.length > 0) {
      // Emojis para las posiciones
      const positionEmojis = {
        1: "🥇",
        2: "🥈",
        3: "🥉",
      };
      
      // Crear la descripción con los usuarios
      for (let i = 0; i < topHugs.length; i++) {
        const entry = topHugs[i];
        const position = i + 1;
        const positionPrefix = positionEmojis[position] || `${position}.`;
        
        try {
          const user = await client.users.fetch(entry.userId);
          const userMention = user.toString();
          
          // Formato mejorado con emojis y estilo
          description += `${positionPrefix} ${userMention} • **${entry.count}** abrazo${entry.count !== 1 ? 's' : ''} 🤗\n`;
          description += `┗ Recibido${entry.count !== 1 ? 's' : ''} con mucho cariño\n\n`;
        } catch (error) {
          description += `${positionPrefix} ID: ${entry.userId} • **${entry.count}** abrazo${entry.count !== 1 ? 's' : ''} 🤗\n`;
          description += `┗ Recibido${entry.count !== 1 ? 's' : ''} con mucho cariño\n\n`;
        }
      }
    } else {
      description = "No hay datos de abrazos disponibles.";
    }
    
    return new EmbedBuilder()
      .setColor("#FF69B4")
      .setTitle("🤗 Ranking de Abrazos")
      .setDescription(description)
      .setThumbnail("https://i.imgur.com/JyoT0eT.png") // Imagen de abrazo
      .setFooter({ text: "Usa los botones para ver diferentes rankings" })
      .setTimestamp();
  },

  // Función para crear el embed de besos
  async createKissesEmbed(client) {
    const topKisses = getTopKisses(10);
    
    let description = "";
    
    if (topKisses.length > 0) {
      // Emojis para las posiciones
      const positionEmojis = {
        1: "🥇",
        2: "🥈",
        3: "🥉",
      };
      
      // Crear la descripción con los usuarios
      for (let i = 0; i < topKisses.length; i++) {
        const entry = topKisses[i];
        const position = i + 1;
        const positionPrefix = positionEmojis[position] || `${position}.`;
        
        try {
          const user = await client.users.fetch(entry.userId);
          const userMention = user.toString();
          
          // Formato mejorado con emojis y estilo
          description += `${positionPrefix} ${userMention} • **${entry.count}** beso${entry.count !== 1 ? 's' : ''} 💋\n`;
          description += `┗ El amor está en el aire\n\n`;
        } catch (error) {
          description += `${positionPrefix} ID: ${entry.userId} • **${entry.count}** beso${entry.count !== 1 ? 's' : ''} 💋\n`;
          description += `┗ El amor está en el aire\n\n`;
        }
      }
    } else {
      description = "No hay datos de besos disponibles.";
    }
    
    return new EmbedBuilder()
      .setColor("#FF0000")
      .setTitle("💋 Ranking de Besos")
      .setDescription(description)
      .setThumbnail("https://i.imgur.com/8LKQ7YZ.png") // Imagen de beso
      .setFooter({ text: "Usa los botones para ver diferentes rankings" })
      .setTimestamp();
  },

  // Función para crear el embed de mensajes
  async createMessagesEmbed(client) {
    const topMessages = getTopMessages(10);
    
    let description = "";
    
    if (topMessages.length > 0) {
      // Emojis para las posiciones
      const positionEmojis = {
        1: "🥇",
        2: "🥈",
        3: "🥉",
      };
      
      // Crear la descripción con los usuarios
      for (let i = 0; i < topMessages.length; i++) {
        const entry = topMessages[i];
        const position = i + 1;
        const positionPrefix = positionEmojis[position] || `${position}.`;
        
        try {
          const user = await client.users.fetch(entry.userId);
          const userMention = user.toString();
          
          // Formato mejorado con emojis y estilo
          description += `${positionPrefix} ${userMention} • **${entry.count.toLocaleString()}** mensaje${entry.count !== 1 ? 's' : ''} 📝\n`;
          description += `┗ ¡Qué comunicativo!\n\n`;
        } catch (error) {
          description += `${positionPrefix} ID: ${entry.userId} • **${entry.count.toLocaleString()}** mensaje${entry.count !== 1 ? 's' : ''} 📝\n`;
          description += `┗ ¡Qué comunicativo!\n\n`;
        }
      }
    } else {
      description = "No hay datos de mensajes disponibles.";
    }
    
    return new EmbedBuilder()
      .setColor("#00BFFF")
      .setTitle("📝 Ranking de Mensajes")
      .setDescription(description)
      .setThumbnail("https://i.imgur.com/Qs8gRpW.png") // Imagen de mensajes
      .setFooter({ text: "Usa los botones para ver diferentes rankings" })
      .setTimestamp();
  },

  // Función para crear el embed de tiempo en voz
  async createVoiceEmbed(client) {
    const topVoice = getTopVoiceTime(10);
    
    let description = "";
    
    if (topVoice.length > 0) {
      // Emojis para las posiciones
      const positionEmojis = {
        1: "🥇",
        2: "🥈",
        3: "🥉",
      };
      
      // Crear la descripción con los usuarios
      for (let i = 0; i < topVoice.length; i++) {
        const entry = topVoice[i];
        const position = i + 1;
        const positionPrefix = positionEmojis[position] || `${position}.`;
        
        try {
          const user = await client.users.fetch(entry.userId);
          const userMention = user.toString();
          
          // Formato mejorado con emojis y estilo
          description += `${positionPrefix} ${userMention} • **${formatVoiceTime(entry.count)}** 🎙️\n`;
          description += `┗ ¡Gran conversador!\n\n`;
        } catch (error) {
          description += `${positionPrefix} ID: ${entry.userId} • **${formatVoiceTime(entry.count)}** 🎙️\n`;
          description += `┗ ¡Gran conversador!\n\n`;
        }
      }
    } else {
      description = "No hay datos de tiempo en voz disponibles.";
    }
    
    return new EmbedBuilder()
      .setColor("#32CD32")
      .setTitle("🎙️ Ranking de Tiempo en Voz")
      .setDescription(description)
      .setThumbnail("https://i.imgur.com/mzp6VlJ.png") // Imagen de micrófono
      .setFooter({ text: "Usa los botones para ver diferentes rankings" })
      .setTimestamp();
  },

  // Función para crear la fila de botones con efectos visuales mejorados
  createButtonRow(activeButton = "levels") {
    // Definir colores y estilos para cada tipo de botón
    const buttonStyles = {
      levels: { emoji: "🏆", activeStyle: ButtonStyle.Primary, label: "Niveles" },
      hugs: { emoji: "🤗", activeStyle: ButtonStyle.Success, label: "Abrazos" },
      kisses: { emoji: "💋", activeStyle: ButtonStyle.Danger, label: "Besos" },
      messages: { emoji: "📝", activeStyle: ButtonStyle.Primary, label: "Mensajes" },
      voice: { emoji: "🎙️", activeStyle: ButtonStyle.Success, label: "Voz" }
    };
    
    // Crear los botones con estilos mejorados
    return new ActionRowBuilder().addComponents(
      Object.entries(buttonStyles).map(([type, style]) => {
        const isActive = type === activeButton;
        return new ButtonBuilder()
          .setCustomId(`top_${type}`)
          .setLabel(style.label)
          .setEmoji(style.emoji)
          .setStyle(isActive ? style.activeStyle : ButtonStyle.Secondary)
          .setDisabled(isActive);
      })
    );
  },

  // Función para crear el collector de botones
  createButtonCollector(message, client, userId) {
    const collector = message.createMessageComponentCollector({
      filter: (i) => i.customId.startsWith("top_"),
      time: 120000, // 2 minutos
    });

    collector.on("collect", async (interaction) => {
      // Verificar que solo el usuario original pueda usar los botones
      if (interaction.user.id !== userId) {
        return interaction.reply({
          content: "❌ Solo la persona que ejecutó el comando puede usar estos botones.",
          ephemeral: true
        });
      }

      const type = interaction.customId.split("_")[1];
      
      // Mostrar indicador de carga
      await interaction.deferUpdate();
      
      try {
        // Crear el embed según el tipo
        const embed = await this.createEmbed(client, type);
        
        // Crear los botones para cambiar entre rankings
        const row = this.createButtonRow(type);
        
        // Actualizar el mensaje con el nuevo embed y botones
        await interaction.editReply({ embeds: [embed], components: [row] });
      } catch (error) {
        console.error("Error al actualizar el ranking:", error);
        await interaction.followUp({ content: "❌ Ha ocurrido un error al actualizar el ranking.", ephemeral: true });
      }
    });

    collector.on("end", () => {
      // Obtener el tipo actual del ranking
      const currentType = message.components[0]?.components.find(c => c.disabled)?.customId.split("_")[1] || "levels";
      
      // Definir colores y estilos para cada tipo de botón (igual que en createButtonRow)
      const buttonStyles = {
        levels: { emoji: "🏆", activeStyle: ButtonStyle.Primary, label: "Niveles" },
        hugs: { emoji: "🤗", activeStyle: ButtonStyle.Success, label: "Abrazos" },
        kisses: { emoji: "💋", activeStyle: ButtonStyle.Danger, label: "Besos" },
        messages: { emoji: "📝", activeStyle: ButtonStyle.Primary, label: "Mensajes" },
        voice: { emoji: "🎙️", activeStyle: ButtonStyle.Success, label: "Voz" }
      };
      
      // Crear una fila de botones desactivados pero manteniendo los colores y emojis
      const disabledRow = new ActionRowBuilder().addComponents(
        Object.entries(buttonStyles).map(([type, style]) => {
          const isActive = type === currentType;
          return new ButtonBuilder()
            .setCustomId(`top_${type}`)
            .setLabel(style.label)
            .setEmoji(style.emoji)
            .setStyle(isActive ? style.activeStyle : ButtonStyle.Secondary)
            .setDisabled(true);
        })
      );

      message.edit({ components: [disabledRow] }).catch(() => {});
    });
  },
  
  // Función para crear el embed según el tipo
  async createEmbed(client, type) {
    switch (type) {
      case "levels":
        return await this.createLevelEmbed(client);
      case "hugs":
        return await this.createHugsEmbed(client);
      case "kisses":
        return await this.createKissesEmbed(client);
      case "messages":
        return await this.createMessagesEmbed(client);
      case "voice":
        return await this.createVoiceEmbed(client);
      default:
        return await this.createLevelEmbed(client);
    }
  }
};