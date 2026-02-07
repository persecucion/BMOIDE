const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const cronManager = require("../utils/cronManager");

module.exports = {
  name: "cron",
  description: "Administra las tareas programadas del sistema",
  data: new SlashCommandBuilder()
    .setName("cron")
    .setDescription("Administra las tareas programadas del sistema")
    .addSubcommand(subcommand =>
      subcommand
        .setName("status")
        .setDescription("Muestra el estado de todas las tareas programadas")
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName("restart")
        .setDescription("Reinicia todas las tareas programadas")
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName("stop")
        .setDescription("Detiene una tarea programada específica")
        .addStringOption(option =>
          option
            .setName("job")
            .setDescription("Nombre de la tarea a detener")
            .setRequired(true)
            .addChoices(
              { name: "Actualizaciones de Leaderboard", value: "leaderboard_updates" },
              { name: "Mantenimiento", value: "maintenance" },
              { name: "Backup", value: "backup" },
              { name: "Reset Semanal", value: "weekly_reset" }
            )
        )
    ),

  async execute(messageOrInteraction, argsOrClient, client) {
    // Determinar si es slash command o prefix command
    const isInteraction = messageOrInteraction.isChatInputCommand !== undefined;
    
    if (isInteraction) {
      return this.handleSlashCommand(messageOrInteraction);
    } else {
      return this.handlePrefixCommand(messageOrInteraction, argsOrClient);
    }
  },

  async handleSlashCommand(interaction) {
    const config = require("../config.js");

    // Verificar permisos de administrador
    if (!interaction.member.roles.cache.has(config.staffRoleId)) {
      const errorEmbed = new EmbedBuilder()
        .setColor("#FF0000")
        .setTitle("❌ Sin Permisos")
        .setDescription("No tienes los permisos necesarios para administrar tareas programadas.")
        .setFooter({ text: "GW2 • Sistema de Cron Jobs" })
        .setTimestamp();

      await interaction.reply({ embeds: [errorEmbed], ephemeral: true });
      return;
    }

    const subcommand = interaction.options.getSubcommand();

    if (subcommand === "status") {
      const status = cronManager.getDetailedStatus();
      
      const embed = new EmbedBuilder()
        .setColor("#00FF00")
        .setTitle("📊 Estado de Tareas Programadas")
        .setDescription(`**Sistema inicializado:** ${status.initialized ? '✅ Sí' : '❌ No'}\n**Total de tareas:** ${status.totalJobs}`)
        .setFooter({ text: "GW2 • Sistema de Cron Jobs" })
        .setTimestamp();

      if (status.totalJobs > 0) {
        for (const [jobName, jobStatus] of Object.entries(status.jobs)) {
          const statusIcon = jobStatus.running ? '✅' : '❌';
          const nextRun = jobStatus.nextDate ? `<t:${Math.floor(new Date(jobStatus.nextDate).getTime() / 1000)}:R>` : 'No programado';
          
          embed.addFields({
            name: `${statusIcon} ${this.getJobDisplayName(jobName)}`,
            value: `**Estado:** ${jobStatus.running ? 'Ejecutándose' : 'Detenido'}\n**Próxima ejecución:** ${nextRun}`,
            inline: true
          });
        }
      }

      await interaction.reply({ embeds: [embed], ephemeral: true });
    }
    else if (subcommand === "restart") {
      await interaction.deferReply({ ephemeral: true });
      
      try {
        cronManager.restartAllJobs();
        
        const embed = new EmbedBuilder()
          .setColor("#00FF00")
          .setTitle("🔄 Tareas Reiniciadas")
          .setDescription("Todas las tareas programadas han sido reiniciadas exitosamente.")
          .setFooter({ text: "GW2 • Sistema de Cron Jobs" })
          .setTimestamp();

        await interaction.editReply({ embeds: [embed] });
      } catch (error) {
        console.error("Error reiniciando cron jobs:", error);
        
        const embed = new EmbedBuilder()
          .setColor("#FF0000")
          .setTitle("❌ Error")
          .setDescription("Ocurrió un error al reiniciar las tareas programadas.")
          .setFooter({ text: "GW2 • Sistema de Cron Jobs" })
          .setTimestamp();

        await interaction.editReply({ embeds: [embed] });
      }
    }
    else if (subcommand === "stop") {
      const jobName = interaction.options.getString("job");
      
      try {
        const success = cronManager.stopJob(jobName);
        
        const embed = new EmbedBuilder()
          .setColor(success ? "#00FF00" : "#FF0000")
          .setTitle(success ? "🛑 Tarea Detenida" : "❌ Error")
          .setDescription(success 
            ? `La tarea "${this.getJobDisplayName(jobName)}" ha sido detenida exitosamente.`
            : `No se pudo detener la tarea "${this.getJobDisplayName(jobName)}". Puede que no esté ejecutándose.`
          )
          .setFooter({ text: "GW2 • Sistema de Cron Jobs" })
          .setTimestamp();

        await interaction.reply({ embeds: [embed], ephemeral: true });
      } catch (error) {
        console.error("Error deteniendo cron job:", error);
        
        const embed = new EmbedBuilder()
          .setColor("#FF0000")
          .setTitle("❌ Error")
          .setDescription("Ocurrió un error al detener la tarea programada.")
          .setFooter({ text: "GW2 • Sistema de Cron Jobs" })
          .setTimestamp();

        await interaction.reply({ embeds: [embed], ephemeral: true });
      }
    }
  },

  async handlePrefixCommand(message, args) {
    const config = require("../config.js");

    // Verificar permisos de staff
    if (!message.member.roles.cache.has(config.staffRoleId)) {
      return; // Silently fail
    }

    const subcommand = args[0]?.toLowerCase();

    if (!subcommand || subcommand === "status") {
      const status = cronManager.getDetailedStatus();
      
      const embed = new EmbedBuilder()
        .setColor("#00FF00")
        .setTitle("📊 Estado de Tareas Programadas")
        .setDescription(`**Sistema inicializado:** ${status.initialized ? '✅ Sí' : '❌ No'}\n**Total de tareas:** ${status.totalJobs}`)
        .setFooter({ text: "GW2 • Sistema de Cron Jobs" })
        .setTimestamp();

      if (status.totalJobs > 0) {
        for (const [jobName, jobStatus] of Object.entries(status.jobs)) {
          const statusIcon = jobStatus.running ? '✅' : '❌';
          const nextRun = jobStatus.nextDate ? `<t:${Math.floor(new Date(jobStatus.nextDate).getTime() / 1000)}:R>` : 'No programado';
          
          embed.addFields({
            name: `${statusIcon} ${this.getJobDisplayName(jobName)}`,
            value: `**Estado:** ${jobStatus.running ? 'Ejecutándose' : 'Detenido'}\n**Próxima ejecución:** ${nextRun}`,
            inline: true
          });
        }
      }

      const reply = await message.reply({ embeds: [embed] });
      
      // Auto-delete after 30 seconds
      setTimeout(() => {
        message.delete().catch(() => {});
        reply.delete().catch(() => {});
      }, 30000);
    }
    else if (subcommand === "restart") {
      try {
        cronManager.restartAllJobs();
        
        const embed = new EmbedBuilder()
          .setColor("#00FF00")
          .setTitle("🔄 Tareas Reiniciadas")
          .setDescription("Todas las tareas programadas han sido reiniciadas exitosamente.")
          .setFooter({ text: "GW2 • Sistema de Cron Jobs" })
          .setTimestamp();

        const reply = await message.reply({ embeds: [embed] });
        
        // Auto-delete after 10 seconds
        setTimeout(() => {
          message.delete().catch(() => {});
          reply.delete().catch(() => {});
        }, 10000);
      } catch (error) {
        console.error("Error reiniciando cron jobs:", error);
        
        const embed = new EmbedBuilder()
          .setColor("#FF0000")
          .setTitle("❌ Error")
          .setDescription("Ocurrió un error al reiniciar las tareas programadas.")
          .setFooter({ text: "GW2 • Sistema de Cron Jobs" })
          .setTimestamp();

        const reply = await message.reply({ embeds: [embed] });
        
        // Auto-delete after 10 seconds
        setTimeout(() => {
          message.delete().catch(() => {});
          reply.delete().catch(() => {});
        }, 10000);
      }
    }
  },

  getJobDisplayName(jobName) {
    const displayNames = {
      'leaderboard_updates': 'Actualizaciones de Leaderboard',
      'maintenance': 'Mantenimiento',
      'backup': 'Backup',
      'weekly_reset': 'Reset Semanal'
    };
    
    return displayNames[jobName] || jobName;
  },

  async slashExecute(interaction, client) {
    await this.execute(interaction, null, client);
  }
};