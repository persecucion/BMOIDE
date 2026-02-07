const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ButtonBuilder,
  ButtonStyle
} = require("discord.js");

const {
  getCategories,
  getCommandHelp,
  getCategoryCommands,
  generateHelpFooter
} = require("../utils/commandHelpManager");

module.exports = {
  name: "help",
  description: "Muestra el menú de ayuda de BMO",
  cooldown: 5,

  data: new SlashCommandBuilder()
    .setName("help")
    .setDescription("Muestra el menú de ayuda de BMO")
    .addStringOption(option =>
      option
        .setName("comando")
        .setDescription("Ver ayuda detallada de un comando específico")
        .setRequired(false)
    ),

  async execute(ctx, args) {
    const isInteraction = !!ctx.isChatInputCommand;
    const user = ctx.user || ctx.author;

    const reply = async (options) => {
      if (isInteraction) {
        if (ctx.deferred || ctx.replied) return ctx.editReply(options);
        return ctx.reply(options);
      }
      return ctx.reply(options);
    };

    try {
      if (isInteraction) await ctx.deferReply();

      // === 1. AYUDA DE COMANDO ESPECÍFICO ===
      let commandName = isInteraction
        ? ctx.options.getString("comando")
        : args[0];

      if (commandName) {
        commandName = commandName.toLowerCase();
        const cmdInfo = getCommandHelp(commandName);

        if (!cmdInfo) {
          return reply({
            embeds: [
              new EmbedBuilder()
                .setColor("#ff4757")
                .setTitle("❌ Comando desconocido")
                .setDescription(`No encontré ninguna información sobre \`${commandName}\`.`)
            ]
          });
        }

        const detailEmbed = new EmbedBuilder()
          .setColor("#00d2d3")
          .setTitle(`📘 Ayuda: /${commandName}`)
          .setDescription(cmdInfo.description)
          .addFields(
            { name: "📝 Uso", value: `\`${cmdInfo.usage}\``, inline: true },
            { name: "🏷️ Categoría", value: `\`${cmdInfo.category || "General"}\``, inline: true }
          );

        if (cmdInfo.examples && cmdInfo.examples.length > 0) {
          detailEmbed.addFields({
            name: "💡 Ejemplos",
            value: cmdInfo.examples.map(ex => `\`${ex}\``).join("\n"),
            inline: false
          });
        }

        if (cmdInfo.tips && cmdInfo.tips.length > 0) {
          detailEmbed.addFields({
            name: "🌟 Tips",
            value: cmdInfo.tips.map(tip => `• ${tip}`).join("\n"),
            inline: false
          });
        }

        detailEmbed.setFooter({ text: "Usa /help para ver todos los comandos." });

        return reply({ embeds: [detailEmbed] });
      }

      // === 2. MENÚ PRINCIPAL ===
      const categories = getCategories();
      const categoryKeys = Object.keys(categories);

      const generateMainEmbed = () => {
        const embed = new EmbedBuilder()
          .setColor("#00d9c0") // Color turquesa característico de BMO
          .setTitle("✨ Centro de Ayuda de BMO")
          .setDescription(
            "¡Hola! Soy BMO, tu asistente personal.\n" +
            "Selecciona una categoría abajo para explorar mis funciones."
          )
          .setThumbnail("https://media.discordapp.net/attachments/1355570498653786392/1465769635273244784/bmo-adventure-time.gif?ex=697a4fd9&is=6978fe59&hm=2a45125d5feb364314d36400a9237b098275db374338e93ecf13d7ea49ff81d3&=") // Reemplaza con tu URL de imagen personalizada
          .setFooter({ text: generateHelpFooter() })
          .setTimestamp();

        categoryKeys.forEach(key => {
          const cat = categories[key];
          embed.addFields({
            name: cat.name,
            value: `*${cat.description}*`,
            inline: true
          });
        });

        return embed;
      };

      const generateMenu = (disabled = false) => {
        const menu = new StringSelectMenuBuilder()
          .setCustomId(`help_category_${user.id}`) // CAMBIO: Nombre único que no colisione
          .setPlaceholder("📂 Selecciona una categoría...")
          .setDisabled(disabled);

        categoryKeys.forEach(key => {
          const cat = categories[key];
          menu.addOptions({
            label: cat.name,
            value: key,
            description: cat.description,
            emoji: cat.emoji
          });
        });

        return new ActionRowBuilder().addComponents(menu);
      };

      const generateBackButton = () => {
        const button = new ButtonBuilder()
          .setCustomId(`help_back_${user.id}`)
          .setLabel("🏠 Volver al Menú")
          .setStyle(ButtonStyle.Secondary);

        return new ActionRowBuilder().addComponents(button);
      };

      const mainMessage = await reply({
        embeds: [generateMainEmbed()],
        components: [generateMenu()],
        fetchReply: true
      });

      // === 3. COLLECTOR DE INTERACCIONES ===
      const filter = i =>
        (i.customId === `help_category_${user.id}` || i.customId === `help_back_${user.id}`)
        && i.user.id === user.id;

      const collector = mainMessage.createMessageComponentCollector({
        filter,
        time: 120000 // 2 minutos
      });

      collector.on("collect", async (interaction) => {
        try {
          await interaction.deferUpdate();

          // Si es el botón de volver
          if (interaction.customId === `help_back_${user.id}`) {
            await interaction.editReply({
              embeds: [generateMainEmbed()],
              components: [generateMenu()]
            });
            return;
          }

          // Si es selección de categoría
          const selectedCategory = interaction.values[0];
          const categoryData = categories[selectedCategory];
          const commandsList = getCategoryCommands(selectedCategory);

          if (!categoryData) return;

          const categoryEmbed = new EmbedBuilder()
            .setColor(categoryData.color)
            .setTitle(`${categoryData.name}`)
            .setDescription(categoryData.description);

          if (commandsList.length > 0) {
            // NUEVO DISEÑO: Lista compacta con comas
            const commandNames = commandsList.map(cmd => `\`${cmd.name}\``).join(", ");

            categoryEmbed.addFields({
              name: `📋 Comandos disponibles (${commandsList.length})`,
              value: commandNames + `\n\n💡 Usa \`/help <comando>\` para ver detalles de cada uno.`,
              inline: false
            });
          } else {
            categoryEmbed.addFields({
              name: "❌ Sin comandos",
              value: "No hay comandos visibles en esta categoría."
            });
          }

          await interaction.editReply({
            embeds: [categoryEmbed],
            components: [generateMenu(), generateBackButton()]
          });

        } catch (error) {
          console.error("❌ Error en help collector:", error);
        }
      });

      collector.on("end", () => {
        mainMessage.edit({
          components: [generateMenu(true)]
        }).catch(() => { });
      });

    } catch (error) {
      console.error("❌ Error en comando Help:", error);
    }
  },

  async slashExecute(interaction) {
    return this.execute(interaction);
  }
};