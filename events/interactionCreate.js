const profileManager = require('../utils/profileManager');

module.exports = {
  name: 'interactionCreate',
  async execute(interaction) {
    if (!interaction.isStringSelectMenu()) return;

    if (interaction.customId === 'background_select') {
      try {
        const selectedBackground = interaction.values[0];
        profileManager.setUserBackground(interaction.user.id, selectedBackground);

        const { EmbedBuilder } = require('discord.js');
        const embed = new EmbedBuilder()
          .setColor('#4caf50')
          .setTitle('✅ Fondo Actualizado')
          .setDescription(`Tu fondo de perfil ha sido cambiado a: **${selectedBackground}**`)
          .setFooter({ text: 'Usa /profile para ver tu perfil actualizado' })
          .setTimestamp();

        await interaction.reply({ embeds: [embed], ephemeral: true });
      } catch (error) {
        console.error('Error actualizando fondo:', error);
        await interaction.reply({ content: '❌ Error al actualizar el fondo', ephemeral: true });
      }
    }
  }
};