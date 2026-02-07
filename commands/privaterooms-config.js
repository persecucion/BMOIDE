const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const fs = require('fs');
const path = require('path');

module.exports = {
  name: "privaterooms-config",
  data: new SlashCommandBuilder()
    .setName('privaterooms-config')
    .setDescription('Configurar emotes e imágenes del sistema de salas privadas')
    .addSubcommand(subcommand =>
      subcommand
        .setName('set-image')
        .setDescription('Establecer imagen principal')
        .addStringOption(option =>
          option.setName('url')
            .setDescription('URL de la imagen')
            .setRequired(true)
        )
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName('set-thumbnail')
        .setDescription('Establecer thumbnail')
        .addStringOption(option =>
          option.setName('url')
            .setDescription('URL del thumbnail')
            .setRequired(true)
        )
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName('set-emoji')
        .setDescription('Establecer emoji personalizado')
        .addStringOption(option =>
          option.setName('type')
            .setDescription('Tipo de emoji')
            .setRequired(true)
            .addChoices(
              { name: 'Iniciar Chat', value: 'start_chat' },
              { name: 'Salir de Cola', value: 'leave_queue' },
              { name: 'Éxito', value: 'success' },
              { name: 'Error', value: 'error' },
              { name: 'Estadísticas', value: 'stats' }
            )
        )
        .addStringOption(option =>
          option.setName('emoji')
            .setDescription('Emoji (texto o ID de emoji personalizado)')
            .setRequired(true)
        )
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName('show-config')
        .setDescription('Mostrar configuración actual')
    ),

  async execute(interaction) {
    // Verificar permisos de administrador
    if (!interaction.member.permissions.has('Administrator')) {
      return interaction.reply({
        content: '❌ Solo los administradores pueden configurar el sistema de salas privadas.',
        ephemeral: true
      });
    }

    const subcommand = interaction.options.getSubcommand();
    const configPath = path.join(__dirname, '..', 'data', 'private_rooms_config.json');

    // Cargar configuración existente
    let config = {};
    try {
      if (fs.existsSync(configPath)) {
        config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      }
    } catch (error) {
      console.error('Error cargando configuración:', error);
    }

    if (subcommand === 'set-image') {
      const imageUrl = interaction.options.getString('url');
      
      // Validar URL
      if (!imageUrl.startsWith('http')) {
        return interaction.reply({
          content: '❌ La URL debe comenzar con http:// o https://',
          ephemeral: true
        });
      }

      config.images = config.images || {};
      config.images.main_image = imageUrl;

      await this.saveConfig(config, configPath);
      
      const embed = new EmbedBuilder()
        .setColor('#00FF00')
        .setTitle('✅ Imagen Configurada')
        .setDescription(`Imagen principal establecida:\n${imageUrl}`)
        .setImage(imageUrl)
        .setTimestamp();

      await interaction.reply({
        embeds: [embed],
        ephemeral: true
      });

    } else if (subcommand === 'set-thumbnail') {
      const thumbnailUrl = interaction.options.getString('url');
      
      if (!thumbnailUrl.startsWith('http')) {
        return interaction.reply({
          content: '❌ La URL debe comenzar con http:// o https://',
          ephemeral: true
        });
      }

      config.images = config.images || {};
      config.images.thumbnail = thumbnailUrl;

      await this.saveConfig(config, configPath);
      
      const embed = new EmbedBuilder()
        .setColor('#00FF00')
        .setTitle('✅ Thumbnail Configurado')
        .setDescription(`Thumbnail establecido:\n${thumbnailUrl}`)
        .setThumbnail(thumbnailUrl)
        .setTimestamp();

      await interaction.reply({
        embeds: [embed],
        ephemeral: true
      });

    } else if (subcommand === 'set-emoji') {
      const type = interaction.options.getString('type');
      const emoji = interaction.options.getString('emoji');

      config.emojis = config.emojis || {};
      config.emojis[type] = emoji;

      await this.saveConfig(config, configPath);
      
      const embed = new EmbedBuilder()
        .setColor('#00FF00')
        .setTitle('✅ Emoji Configurado')
        .setDescription(`Emoji **${type}** establecido como: ${emoji}`)
        .setTimestamp();

      await interaction.reply({
        embeds: [embed],
        ephemeral: true
      });

    } else if (subcommand === 'show-config') {
      const embed = new EmbedBuilder()
        .setColor('#0099FF')
        .setTitle('⚙️ Configuración Actual')
        .setDescription('Configuración actual del sistema de salas privadas')
        .addFields(
          { 
            name: '🖼️ Imágenes', 
            value: `**Principal:** ${config.images?.main_image || 'No configurada'}\n**Thumbnail:** ${config.images?.thumbnail || 'No configurado'}`, 
            inline: false 
          },
          { 
            name: '😀 Emojis', 
            value: `**Iniciar Chat:** ${config.emojis?.start_chat || '💬'}\n**Salir de Cola:** ${config.emojis?.leave_queue || '🚪'}\n**Éxito:** ${config.emojis?.success || '✅'}\n**Error:** ${config.emojis?.error || '❌'}`, 
            inline: false 
          },
          { 
            name: '🎨 Colores', 
            value: `**Principal:** ${config.colors?.primary || '#FF6B9D'}`, 
            inline: true 
          }
        )
        .setTimestamp();

      if (config.images?.main_image) {
        embed.setImage(config.images.main_image);
      }

      await interaction.reply({
        embeds: [embed],
        ephemeral: true
      });
    }
  },

  async saveConfig(config, configPath) {
    try {
      const dir = path.dirname(configPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      
      fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
      console.log('✅ Configuración de salas privadas guardada');
    } catch (error) {
      console.error('❌ Error guardando configuración:', error);
      throw error;
    }
  }
}; 