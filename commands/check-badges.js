const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  ComponentType,
  UserFlags,
} = require("discord.js")
const config = require("../config.js")

// Mapeo de badges actualizado a los nombres válidos de UserFlags
const BADGES_MAP = {
  PremiumEarlySupporter: { name: "Early Supporter", emoji: "⭐" },
  Staff: { name: "Discord Staff", emoji: "👑" },
  Partner: { name: "Discord Partner", emoji: "🤝" },
  Hypesquad: { name: "HypeSquad Events", emoji: "⚡" },
  BugHunterLevel1: { name: "Bug Hunter Level 1", emoji: "🐛" },
  BugHunterLevel2: { name: "Bug Hunter Level 2", emoji: "🐛" },
  HypeSquadOnlineHouse1: { name: "HypeSquad Bravery", emoji: "💜" },
  HypeSquadOnlineHouse2: { name: "HypeSquad Brilliance", emoji: "💛" },
  HypeSquadOnlineHouse3: { name: "HypeSquad Balance", emoji: "💚" },
  VerifiedBot: { name: "Verified Bot", emoji: "✅" },
  VerifiedDeveloper: { name: "Early Verified Bot Developer", emoji: "🔧" },
  CertifiedModerator: { name: "Discord Certified Moderator", emoji: "🛡️" },
  ActiveDeveloper: { name: "Active Developer", emoji: "💻" },
};

module.exports = {
  name: "check-badges",
  description: "Verifica usuarios con badges específicas en el servidor",
  cooldown: 10,
  data: new SlashCommandBuilder()
    .setName("check-badges")
    .setDescription("Verifica usuarios con badges específicas en el servidor")
    .addStringOption((option) =>
      option
        .setName("badge")
        .setDescription("Badge específica a buscar")
        .setRequired(false)
        .addChoices(
          { name: "Early Supporter ⭐", value: "PremiumEarlySupporter" },
          { name: "Discord Staff 👑", value: "Staff" },
          { name: "Discord Partner 🤝", value: "Partner" },
          { name: "HypeSquad Events ⚡", value: "Hypesquad" },
          { name: "Bug Hunter Level 1 🐛", value: "BugHunterLevel1" },
          { name: "Bug Hunter Level 2 🐛", value: "BugHunterLevel2" },
          { name: "HypeSquad Bravery 💜", value: "HypeSquadOnlineHouse1" },
          { name: "HypeSquad Brilliance 💛", value: "HypeSquadOnlineHouse2" },
          { name: "HypeSquad Balance 💚", value: "HypeSquadOnlineHouse3" },
          { name: "Verified Bot ✅", value: "VerifiedBot" },
          { name: "Verified Bot Developer 🔧", value: "VerifiedDeveloper" },
          { name: "Discord Certified Moderator 🛡️", value: "CertifiedModerator" },
          { name: "Active Developer 💻", value: "ActiveDeveloper" },
        ),
    ),

  async execute(message, args, client) {
    // Verificar permisos de staff
    if (!message.member.roles.cache.has(config.staffRoleId)) {
      return message.reply("❌ Este comando es solo para el staff.")
    }

    const badgeArg = args[0]

    if (badgeArg) {
      const badgeKey = findBadgeKey(badgeArg)
      if (!badgeKey) {
        return message.reply("❌ Badge no encontrada. Usa `g!check-badges` para ver todas las opciones.")
      }
      await directBadgeSearch(message.channel, client, badgeKey, message.author)
    } else {
      await showSimpleMenu(message.channel, client, message.author)
    }
  },

  async slashExecute(interaction, client) {
    // Verificar permisos de staff
    if (!interaction.member.roles.cache.has(config.staffRoleId)) {
      return interaction.reply({ content: "❌ Este comando es solo para el staff.", ephemeral: true })
    }

    const badgeOption = interaction.options.getString("badge")

    if (badgeOption) {
      await interaction.reply({ content: "🔍 Iniciando búsqueda..." })
      await directBadgeSearch(interaction.channel, client, badgeOption, interaction.user)
    } else {
      await interaction.reply({ content: "📋 Mostrando menú..." })
      await showSimpleMenu(interaction.channel, client, interaction.user)
    }
  },
}

function findBadgeKey(searchTerm) {
  const term = searchTerm.toLowerCase()

  const shortcuts = {
    early: "PremiumEarlySupporter",
    staff: "Staff",
    partner: "Partner",
    hypesquad: "Hypesquad",
    bug: "BugHunterLevel1",
    verified: "VerifiedBot",
    developer: "VerifiedDeveloper",
    moderator: "CertifiedModerator",
    active: "ActiveDeveloper",
  }

  if (shortcuts[term]) return shortcuts[term]

  for (const [key, badge] of Object.entries(BADGES_MAP)) {
    if (key.toLowerCase().includes(term) || badge.name.toLowerCase().includes(term)) {
      return key
    }
  }

  return null
}

async function showSimpleMenu(channel, client, user) {
  const embed = new EmbedBuilder()
    .setTitle("🏆 Check Badges - Menú Principal")
    .setDescription(
      "**Selecciona una badge para verificar usuarios:**\n\n" +
        "⭐ Early Supporter\n" +
        "👑 Discord Staff\n" +
        "🤝 Discord Partner\n" +
        "🛡️ Discord Certified Moderator\n" +
        "⚡ HypeSquad Events\n" +
        "💜💛💚 HypeSquad Houses\n" +
        "🐛 Bug Hunters\n" +
        "✅🔧 Verified Bots/Developers\n" +
        "💻 Active Developer\n\n" +
        `Solicitado por: ${user}`,
    )
    .setColor("#5865F2")
    .setFooter({ text: "Selecciona del menú desplegable", iconURL: client.user.displayAvatarURL() })
    .setTimestamp()

  const selectMenu = new StringSelectMenuBuilder()
    .setCustomId(`badge_menu_${user.id}`)
    .setPlaceholder("🔍 Selecciona una badge...")
    .addOptions([
      { label: "Early Supporter", value: "PremiumEarlySupporter", emoji: "⭐" },
      { label: "Discord Staff", value: "Staff", emoji: "👑" },
      { label: "Discord Partner", value: "Partner", emoji: "🤝" },
      { label: "HypeSquad Events", value: "Hypesquad", emoji: "⚡" },
      { label: "HypeSquad Bravery", value: "HypeSquadOnlineHouse1", emoji: "💜" },
      { label: "HypeSquad Brilliance", value: "HypeSquadOnlineHouse2", emoji: "💛" },
      { label: "HypeSquad Balance", value: "HypeSquadOnlineHouse3", emoji: "💚" },
      { label: "Bug Hunter Level 1", value: "BugHunterLevel1", emoji: "🐛" },
      { label: "Bug Hunter Level 2", value: "BugHunterLevel2", emoji: "🐛" },
      { label: "Verified Bot", value: "VerifiedBot", emoji: "✅" },
      { label: "Verified Bot Developer", value: "VerifiedDeveloper", emoji: "🔧" },
      { label: "Discord Certified Moderator", value: "CertifiedModerator", emoji: "🛡️" },
      { label: "Active Developer", value: "ActiveDeveloper", emoji: "💻" },
    ])

  const row = new ActionRowBuilder().addComponents(selectMenu)
  const message = await channel.send({ embeds: [embed], components: [row] })

  // Collector ultra-simple
  const collector = message.createMessageComponentCollector({
    componentType: ComponentType.StringSelect,
    time: 300000,
  })

  collector.on("collect", async (interaction) => {
    if (interaction.user.id !== user.id) {
      // Solo deferUpdate, sin reply
      await interaction.deferUpdate()
      return
    }

    const selectedBadge = interaction.values[0]
    const badge = BADGES_MAP[selectedBadge]

    try {
      // SOLO deferUpdate - SIN reply
      await interaction.deferUpdate()

      // Enviar mensaje completamente nuevo al canal
      await channel.send(`🔍 ${interaction.user} está buscando usuarios con **${badge.name}** ${badge.emoji}...`)

      // Realizar búsqueda
      await directBadgeSearch(channel, client, selectedBadge, interaction.user)
    } catch (error) {
      console.error("Error en collector:", error)
      await channel.send(`❌ Error al procesar la selección de ${interaction.user}`)
    }
  })

  collector.on("end", async () => {
    try {
      const disabledRow = new ActionRowBuilder().addComponents(
        StringSelectMenuBuilder.from(selectMenu).setDisabled(true),
      )
      await message.edit({ components: [disabledRow] })
    } catch (error) {
      console.log("Error al deshabilitar menú:", error)
    }
  })
}

async function directBadgeSearch(channel, client, badgeKey, user) {
  const badge = BADGES_MAP[badgeKey]

  if (!badge) {
    return await channel.send(`❌ Badge no encontrada. Solicitado por: ${user}`)
  }

  // Mensaje de carga
  const loadingEmbed = new EmbedBuilder()
    .setTitle("🔍 Escaneando servidor...")
    .setDescription(`Buscando usuarios con **${badge.name}** ${badge.emoji}\n\nSolicitado por: ${user}`)
    .setColor("#FEE75C")
    .setTimestamp()

  const loadingMessage = await channel.send({ embeds: [loadingEmbed] })

  try {
    // Buscar usuarios
    const users = await findBadgeUsers(channel.guild, client, badgeKey)

    if (users.length === 0) {
      const noResultsEmbed = new EmbedBuilder()
        .setTitle(`${badge.emoji} ${badge.name}`)
        .setDescription(`❌ No se encontraron usuarios con esta badge en el servidor.\n\nSolicitado por: ${user}`)
        .setColor("#ED4245")
        .setTimestamp()

      return await loadingMessage.edit({ embeds: [noResultsEmbed] })
    }

    // Mostrar resultados
    await showBadgeResults(loadingMessage, client, users, badge, user)
  } catch (error) {
    console.error("Error en búsqueda:", error)

    const errorEmbed = new EmbedBuilder()
      .setTitle("❌ Error")
      .setDescription(`Error al buscar usuarios con esta badge.\n\nSolicitado por: ${user}`)
      .setColor("#ED4245")
      .setTimestamp()

    await loadingMessage.edit({ embeds: [errorEmbed] })
  }
}

async function findBadgeUsers(guild, client, badgeKey) {
  const { UserFlagsBitField } = require("discord.js");
  try {
    await guild.members.fetch();
    const members = guild.members.cache;
    const usersWithBadge = [];

    // Validar que la badge exista en UserFlagsBitField.Flags
    if (!UserFlagsBitField.Flags[badgeKey]) {
      throw new Error(`La badge '${badgeKey}' no es compatible con la API actual de Discord.`);
    }
    const badgeBit = UserFlagsBitField.Flags[badgeKey];

    for (const [userId, member] of members) {
      try {
        const user = await client.users.fetch(userId, { force: true });
        if (user.flags && user.flags.has(badgeBit)) {
          usersWithBadge.push({
            user: user,
            member: member,
            joinedAt: member.joinedAt,
          });
        }
      } catch (error) {
        continue;
      }
    }
    return usersWithBadge.sort((a, b) => a.joinedAt - b.joinedAt);
  } catch (error) {
    console.error("Error en findBadgeUsers:", error);
    return [];
  }
}

async function showBadgeResults(message, client, users, badge, requestUser) {
  const ITEMS_PER_PAGE = 8
  const totalPages = Math.ceil(users.length / ITEMS_PER_PAGE)
  let currentPage = 0

  const createEmbed = (page) => {
    const start = page * ITEMS_PER_PAGE
    const end = start + ITEMS_PER_PAGE
    const pageUsers = users.slice(start, end)

    const embed = new EmbedBuilder()
      .setTitle(`${badge.emoji} ${badge.name}`)
      .setDescription(`**Usuarios encontrados: ${users.length}**\n\n`)
      .setColor("#57F287")
      .setFooter({
        text: `Página ${page + 1} de ${totalPages} • Solicitado por ${requestUser.tag}`,
        iconURL: client.user.displayAvatarURL(),
      })
      .setTimestamp()

    let userList = ""
    pageUsers.forEach((userData, index) => {
      const globalIndex = start + index + 1
      const user = userData.user
      const member = userData.member
      const userType = user.bot ? "🤖" : "👤"
      const joinedDate = member.joinedAt ? `<t:${Math.floor(member.joinedAt.getTime() / 1000)}:R>` : "Desconocido"

      userList += `**${globalIndex}.** ${userType} ${user} \`${user.tag}\`\n└ Se unió: ${joinedDate}\n\n`
    })

    embed.setDescription(embed.data.description + userList)
    return embed
  }

  const createButtons = (page) => {
    const row = new ActionRowBuilder()

    row.addComponents(
      new ButtonBuilder()
        .setCustomId(`prev_${requestUser.id}`)
        .setLabel("◀ Anterior")
        .setStyle(ButtonStyle.Primary)
        .setDisabled(page === 0),
    )

    row.addComponents(
      new ButtonBuilder()
        .setCustomId(`info_${requestUser.id}`)
        .setLabel(`${page + 1}/${totalPages}`)
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(true),
    )

    row.addComponents(
      new ButtonBuilder()
        .setCustomId(`next_${requestUser.id}`)
        .setLabel("Siguiente ▶")
        .setStyle(ButtonStyle.Primary)
        .setDisabled(page === totalPages - 1),
    )

    row.addComponents(
      new ButtonBuilder().setCustomId(`close_${requestUser.id}`).setLabel("❌").setStyle(ButtonStyle.Danger),
    )

    return row
  }

  // Mostrar primera página
  const initialEmbed = createEmbed(currentPage)
  const initialButtons = totalPages > 1 ? [createButtons(currentPage)] : []

  await message.edit({ embeds: [initialEmbed], components: initialButtons })

  if (totalPages <= 1) return

  // Collector para botones
  const collector = message.createMessageComponentCollector({
    componentType: ComponentType.Button,
    time: 600000,
  })

  collector.on("collect", async (interaction) => {
    if (!interaction.customId.endsWith(requestUser.id)) {
      await interaction.deferUpdate()
      return
    }

    await interaction.deferUpdate()

    try {
      if (interaction.customId.startsWith("prev_") && currentPage > 0) {
        currentPage--
        await interaction.editReply({
          embeds: [createEmbed(currentPage)],
          components: [createButtons(currentPage)],
        })
      } else if (interaction.customId.startsWith("next_") && currentPage < totalPages - 1) {
        currentPage++
        await interaction.editReply({
          embeds: [createEmbed(currentPage)],
          components: [createButtons(currentPage)],
        })
      } else if (interaction.customId.startsWith("close_")) {
        const closedEmbed = new EmbedBuilder()
          .setTitle(`${badge.emoji} ${badge.name}`)
          .setDescription(`✅ Búsqueda cerrada.\n\nSolicitado por: ${requestUser}`)
          .setColor("#95A5A6")
          .setTimestamp()

        await interaction.editReply({ embeds: [closedEmbed], components: [] })
        collector.stop()
      }
    } catch (error) {
      console.error("Error en botón:", error)
    }
  })

  collector.on("end", async () => {
    try {
      const disabledButtons = createButtons(currentPage)
      disabledButtons.components.forEach((button) => button.setDisabled(true))
      await message.edit({ components: [disabledButtons] })
    } catch (error) {
      console.log("Error al deshabilitar botones:", error)
    }
  })
}
