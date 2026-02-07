const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const statsManager = require("../utils/statsManager");
const levelSystem = require("../utils/levelSystem");

module.exports = {
  name: "stats",
  description: "Muestra tus estadísticas de actividad o las de otro usuario",
  cooldown: 3,
  data: new SlashCommandBuilder()
    .setName("stats")
    .setDescription("Muestra tus estadísticas de actividad o las de otro usuario")
    .addStringOption(option =>
      option.setName("periodo")
        .setDescription("El período de tiempo para las estadísticas")
        .setRequired(true)
        .addChoices(
          { name: "📅 Semanal", value: "weekly" },
          { name: "🌟 General (Todo el tiempo)", value: "general" }
        )
    )
    .addUserOption(option =>
      option.setName("usuario")
        .setDescription("El usuario del que quieres ver las estadísticas (por defecto, tú mismo)")
        .setRequired(false)
    ),

  async execute(message, args, client) {
    // Para comandos de prefijo
    const targetUser = message.mentions.users.first() || message.author;
    const period = args[0] && ["weekly", "general"].includes(args[0].toLowerCase()) ? args[0].toLowerCase() : "weekly";
    
    const embed = await this.createStatsEmbed(targetUser, period, client);
    await message.reply({ embeds: [embed] });
  },

  async slashExecute(interaction, client) {
    await interaction.deferReply();
    
    const targetUser = interaction.options.getUser("usuario") || interaction.user;
    const period = interaction.options.getString("periodo");
    
    const embed = await this.createStatsEmbed(targetUser, period, client);
    await interaction.editReply({ embeds: [embed] });
  },

  async createStatsEmbed(targetUser, period, client) {
    try {
      let stats, periodName, color, thumbnail;
      
      if (period === "weekly") {
        stats = statsManager.getStats();
        periodName = "Semanales";
        color = "#00BFFF";
        thumbnail = "https://media.discordapp.net/attachments/1228388605643456616/1354229946507329707/painting-3995999_1920-1024x576.jpg?ex=67e5d9eb&is=67e4886b&hm=ea1ce65c40fb620da7cf6f93c0868f574371549d0ce77ca3b51dcc2bd2ece6b3&=&format=webp";
      } else {
        stats = statsManager.getAllTimeStats();
        periodName = "Generales (Todo el tiempo)";
        color = "#FFD700";
        thumbnail = "https://media.discordapp.net/attachments/1228388605643456616/1354229946507329707/painting-3995999_1920-1024x576.jpg?ex=67e5d9eb&is=67e4886b&hm=ea1ce65c40fb620da7cf6f93c0868f574371549d0ce77ca3b51dcc2bd2ece6b3&=&format=webp";
      }

      // Obtener datos del usuario
      const messageCount = stats.messageCount?.[targetUser.id] || 0;
      const voiceTime = stats.voiceTime?.[targetUser.id] || 0;
      
      // Calcular nivel (solo para estadísticas generales)
      let levelInfo = null;
      if (period === "general") {
        levelInfo = levelSystem.getUserLevelInfo(messageCount, voiceTime);
      }

      // Formatear tiempo de voz
      const formatVoiceTime = (minutes) => {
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
      };

      // Crear descripción
      let description = `📊 **Estadísticas ${periodName.toLowerCase()} de ${targetUser.username}**\n\n`;
      
      // Estadísticas básicas
      description += `📝 **Mensajes enviados:** ${messageCount.toLocaleString()}\n`;
      description += `🎙️ **Tiempo en voz:** ${formatVoiceTime(voiceTime)}\n\n`;
      
      // Información de nivel (solo para estadísticas generales)
      if (levelInfo) {
        description += `⭐ **Nivel actual:** ${levelInfo.level}\n`;
        description += `📊 **Progreso:** ${levelInfo.progress}% al siguiente nivel\n`;
        description += `🎯 **Puntos totales:** ${levelInfo.totalPoints.toLocaleString()}\n\n`;
      }
      
      // Obtener posición en rankings
      if (period === "weekly") {
        const allUsers = Object.entries(stats.messageCount || {})
          .map(([id, count]) => ({ id, count: Number(count) || 0 }))
          .filter(entry => entry.count > 0)
          .sort((a, b) => b.count - a.count);
        
        const messageRank = allUsers.findIndex(entry => entry.id === targetUser.id) + 1;
        
        const allVoiceUsers = Object.entries(stats.voiceTime || {})
          .map(([id, count]) => ({ id, count: Number(count) || 0 }))
          .filter(entry => entry.count > 0)
          .sort((a, b) => b.count - a.count);
        
        const voiceRank = allVoiceUsers.findIndex(entry => entry.id === targetUser.id) + 1;
        
        description += `🏆 **Posición en mensajes:** ${messageRank > 0 ? `#${messageRank}` : 'Sin ranking'}\n`;
        description += `🏆 **Posición en voz:** ${voiceRank > 0 ? `#${voiceRank}` : 'Sin ranking'}\n`;
      }

      const embed = new EmbedBuilder()
        .setColor(color)
        .setTitle(`<a:07:1327677380554395770> Estadísticas ${periodName}`)
        .setDescription(description)
        .setThumbnail(targetUser.displayAvatarURL({ dynamic: true, size: 256 }))
        .setImage(thumbnail)
        .setFooter({ 
          text: `GW2 • Sistema de Estadísticas • ${periodName}`, 
          iconURL: client.user?.displayAvatarURL() 
        })
        .setTimestamp();

      return embed;
    } catch (error) {
      console.error("Error al crear embed de estadísticas:", error);
      
      return new EmbedBuilder()
        .setColor("#FF0000")
        .setTitle("❌ Error")
        .setDescription("Ocurrió un error al obtener las estadísticas. Por favor, inténtalo de nuevo más tarde.")
        .setFooter({ text: "GW2 • Sistema de Estadísticas" })
        .setTimestamp();
    }
  }
};