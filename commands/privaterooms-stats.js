const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const privateRoomsManager = require('../utils/privateRoomsManager');

module.exports = {
  name: "privaterooms-stats",
  data: new SlashCommandBuilder()
    .setName('privaterooms-stats')
    .setDescription('Ver estadísticas detalladas del sistema de salas privadas'),

  async execute(messageOrInteraction, argsOrClient, client) {
    const isInteraction = messageOrInteraction.isChatInputCommand !== undefined;
    
    if (isInteraction) {
      await this.showDetailedStats(messageOrInteraction);
    } else {
      await this.showDetailedStats(messageOrInteraction);
    }
  },

  async showDetailedStats(context) {
    const stats = privateRoomsManager.getStats();
    const config = privateRoomsManager.getConfig();
    
    const embed = new EmbedBuilder()
      .setColor(config.colors?.primary || "#FF6B9D")
      .setTitle("📊 Estadísticas Detalladas - Salas Privadas")
      .setDescription("Información completa del sistema de emparejamiento")
      .addFields(
        { 
          name: "👥 Usuarios", 
          value: `**En cola:** ${stats.usersInQueue}\n**En salas activas:** ${stats.activeRooms * 2}`, 
          inline: true 
        },
        { 
          name: "🔒 Salas", 
          value: `**Activas:** ${stats.activeRooms}\n**Total creadas:** ${stats.totalRooms}`, 
          inline: true 
        },
        { 
          name: "💬 Actividad", 
          value: `**Mensajes totales:** ${stats.totalMessages}\n**Duración promedio:** ${stats.averageRoomDuration} min`, 
          inline: true 
        },
        { 
          name: "⚙️ Configuración", 
          value: `**Timeout inactividad:** ${stats.config.inactiveTimeout} min\n**Timeout cola:** ${stats.config.queueTimeout} min\n**Rol requerido:** ${stats.config.requiredRole ? `<@&${stats.config.requiredRole}>` : "Ninguno"}`, 
          inline: false 
        }
      )
      .setFooter({ 
        text: config.texts?.footer || "GW2 • Salas Privadas" 
      })
      .setTimestamp();

    // Agregar imagen si está configurada
    if (config.images?.main_image) {
      embed.setImage(config.images.main_image);
    }

    if (context.reply) {
      await context.reply({
        embeds: [embed],
        ephemeral: true
      });
    } else {
      await context.reply({
        embeds: [embed]
      });
    }
  }
}; 