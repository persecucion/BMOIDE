const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder
} = require("discord.js");

const {
  getCommandHelp,
  getCategoryHelp,
  generateHelpFooter
} = require("../utils/commandHelpManager");

console.log("📘 [HELP] Comando cargado...");

/* ================================
   CATEGORÍAS DEL BOT
================================ */
const categories = {
  music: {
    name: "🎵 Música",
    description: "Sistema completo de música.",
    color: "#00ff00",
    commands: [
      "play", "search", "join", "leave", "pause", "resume",
      "skip", "stop", "queue", "nowplaying", "volume",
      "loop", "shuffle", "clear", "remove", "lyrics"
    ]
  },
  interaction: {
    name: "🎭 Interacción",
    description: "Comandos de interacción y diversión.",
    color: "#ff6b6b",
    commands: [
      "kiss", "hug", "slap", "pat", "poke", "tickle",
      "cuddle", "handhold", "highfive", "feed", "dance",
      "sleep", "wink", "stare", "glare", "laugh", "sad",
      "angry", "scared", "tsundere"
    ]
  },
  diversion: {
    name: "🎲 Diversión",
    description: "Minijuegos y entretenimiento.",
    color: "#9b59b6",
    commands: ["8ball", "coinflip", "dice", "soy"]
  },
  utility: {
    name: "🛠️ Utilidades",
    description: "Herramientas esenciales.",
    color: "#4ecdc4",
    commands: ["help", "ping", "avatar", "block", "unblock", "profile", "marry", "divorce"]
  },
  stats: {
    name: "📊 Estadísticas",
    description: "Rankings y estadísticas del servidor.",
    color: "#ffd93d",
    commands: ["leaderboard", "halloffame", "trend"]
  },
  admin: {
    name: "⚙️ Administración",
    description: "Herramientas avanzadas para admins.",
    color: "#6c5ce7",
    commands: ["vanity", "postulaciones", "privaterooms", "antilink", "check-badges"]
  }
};

/* ================================
      MÓDULO PRINCIPAL HELP
================================ */
module.exports = {
  name: "help",
  description: "Muestra el menú de ayuda del bot",
  cooldown: 3,

  data: new SlashCommandBuilder()
    .setName("help")
    .setDescription("Muestra el menú de ayuda del bot")
    .addStringOption(option =>
      option
        .setName("comando")
        .setDescription("Ver ayuda detallada de un comando específico")
        .setRequired(false)
    ),

  /* ================================
         EJECUCIÓN GENERAL
  ================================= */
  async execute(ctx, args) {
    const isInteraction = !!ctx.isChatInputCommand;
    const user = ctx.user || ctx.author;

    const reply = async (options) => {
      if (isInteraction) {
        if (ctx.deferred || ctx.replied) return ctx.editReply(options);
        return ctx.reply(options);
      } else {
        return ctx.reply(options);
      }
    };

    try {
      if (isInteraction) await ctx.deferReply();

      /* ========================================
         SI PIDEN AYUDA DE UN COMANDO ESPECÍFICO
      ========================================= */
      let commandName = isInteraction
        ? ctx.options.getString("comando")
        : args[0];

      if (commandName) {
        commandName = commandName.toLowerCase();

        const info = getCommandHelp(commandName);

        if (!info) {
          return reply({
            embeds: [
              new EmbedBuilder()
                .setColor("#ff0000")
                .setTitle("❌ Comando no encontrado")
                .setDescription(`No existe el comando \`${commandName}\`.`)
            ]
          });
        }

        return reply({
          embeds: [
            new EmbedBuilder()
              .setColor("#00ffaa")
              .setTitle(`📘 Ayuda: /${commandName}`)
              .setDescription(info.description)
              .addFields(
                { name: "Sintaxis", value: `\`${info.usage}\`` },
                {
                  name: "Ejemplos",
                  value: info.examples.map(x => `\`${x}\``).join("\n")
                }
              )
              .setFooter({ text: "Usa /help para volver al menú." })
          ]
        });
      }

      /* ================================
              MENÚ PRINCIPAL
      ================================= */
      const mainEmbed = new EmbedBuilder()
        .setColor("#2f3136")
        .setTitle("📘 Menú de Ayuda — BMO")
        .setDescription("Selecciona una categoría para ver sus comandos.")
        .addFields(
          { name: "🎵 Música", value: "16 comandos", inline: true },
          { name: "🎭 Interacción", value: "20 comandos", inline: true },
          { name: "🎲 Diversión", value: "3 comandos", inline: true },
          { name: "🛠️ Utilidades", value: "8 comandos", inline: true },
          { name: "📊 Stats", value: "3 comandos", inline: true },
          { name: "⚙️ Admin", value: "5 comandos", inline: true }
        )
        .setFooter({ text: generateHelpFooter() });

      const menu = new StringSelectMenuBuilder()
        .setCustomId(`help_menu_${user.id}`)
        .setPlaceholder("📂 Seleccionar categoría...")
        .addOptions(
          ...Object.keys(categories).map(key => ({
            label: categories[key].name,
            description: categories[key].description,
            value: key
          }))
        );

      const row = new ActionRowBuilder().addComponents(menu);

      const message = await reply({
        embeds: [mainEmbed],
        components: [row]
      });

      /* ================================
              COLLECTOR PRINCIPAL
      ================================= */
      const collector = message.createMessageComponentCollector({
        time: 60000,
        filter: i => i.user.id === user.id
      });

      collector.on("collect", async (interaction) => {
        const selected = interaction.values[0];

        if (!categories[selected]) return;

        const cat = categories[selected];
        const catHelp = getCategoryHelp(selected);

        const embed = new EmbedBuilder()
          .setColor(cat.color)
          .setTitle(cat.name)
          .setDescription(cat.description);

        catHelp.forEach(cmd => {
          embed.addFields({
            name: `/${cmd.name}`,
            value: cmd.description,
            inline: false
          });
        });

        const backMenu = new StringSelectMenuBuilder()
          .setCustomId(`help_back_${user.id}`)
          .setPlaceholder("🔙 Volver o cambiar categoría...")
          .addOptions(
            {
              label: "🏠 Volver al menú principal",
              value: "main",
              description: "Regresar al menú principal"
            },
            {
              label: "📚 Cambiar categoría",
              value: "change",
              description: "Seleccionar otra categoría"
            }
          );

        const backRow = new ActionRowBuilder().addComponents(backMenu);

        await interaction.update({
          embeds: [embed],
          components: [backRow]
        });
      });

      collector.on("end", async () => {
        try {
          message.edit({ components: [] }).catch(() => {});
        } catch {}
      });

    } catch (e) {
      console.error("❌ Error en help:", e);
      reply({
        embeds: [
          new EmbedBuilder()
            .setColor("#ff0000")
            .setTitle("❌ Error")
            .setDescription(e.message)
        ]
      });
    }
  },

  async slashExecute(interaction) {
    return this.execute(interaction);
  }
};