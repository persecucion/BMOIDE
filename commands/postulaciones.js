const { 
  SlashCommandBuilder, 
  EmbedBuilder, 
  ActionRowBuilder, 
  StringSelectMenuBuilder, 
  StringSelectMenuOptionBuilder
} = require("discord.js");
const config = require("../config");
const fs = require('fs');
const path = require('path');

// Ruta al archivo de configuración de postulaciones
const postulacionesConfigPath = path.join(__dirname, '..', 'data', 'postulaciones.json');

// Configuración predeterminada
const defaultConfig = {
  titulo: "**<a:1054336298619523072:1370132308497268817> Postulaciones de GW2**",
  descripcion: "- -# ¿Te gustaría formar parte del equipo que hace posible esta comunidad? Estamos en busca de personas comprometidas, activas y con ganas de aportar.\n\n**<a:1369339901275017216:1370130783594872842> __Requisitos**__\n\n`-` Tener un micrófono de calidad.\n`-` Mantener una actividad dentro del server.\n`-` Tener la vanity en el perfil o bio. ( .gg/gatitos2 )\n`-` Tener tu MD abierto, si en caso pasa algo ya que se te avisara por ese medio.\n`-` Estar disponible para organizar un evento cada semana en caso de elegir esa opción.",
  color: "#FF69B4",
  imagen: "https://media.discordapp.net/attachments/1228388605643456616/1370129113012244500/staff.png?ex=681e5fac&is=681d0e2c&hm=a1b159ef135560c5ee861888e9e4fba94a75e15319437b25a919a5268a7fb85d&=&format=webp&quality=lossless",
  thumbnail: "https://media.discordapp.net/attachments/1228388605643456616/1370128875291672808/8189-wumpus-ooo.png?ex=681e5f73&is=681d0df3&hm=c1233de49fb4df5c04256e27a250363690eda96a4cb8e9c3c6999851eaaee389&=&format=webp&quality=lossless",
  author: "",
  authorIcon: "",
  footer: "GW2 • Postulaciones",
  footerIcon: "",
  puestos: [
    {
      nombre: "Moderador",
      valor: "moderador",
      descripcion: "Ayuda a mantener el orden y la armonía en la comunidad",
      emoji: "👮",
      link: "https://forms.gle/A7CJdEqBiZyv1HFQ8"
    },
    {
      nombre: "Podcaster/Eventista",
      valor: "podcaster_eventista",
      descripcion: "Crea contenido de audio u organiza eventos para la comunidad",
      emoji: "🎙️",
      link: "https://docs.google.com/forms/d/e/1FAIpQLSdKraHxqy0cN2XwJy24VcuKRKZm259jdwWY5lZZnxEv2r8VBQ/viewform"
    }
  ],
  mensajeSeleccion: {
    titulo: "📝 Formulario de Postulación",
    descripcion: "Para postularte como **{puesto}**, por favor haz clic en el siguiente enlace:\n\n[Ir al formulario]({link})",
    color: "#3498DB"
  }
};

// Función para cargar la configuración de postulaciones
function loadPostulacionesConfig() {
  try {
    if (!fs.existsSync(path.join(__dirname, '..', 'data'))) {
      fs.mkdirSync(path.join(__dirname, '..', 'data'));
    }
    
    if (fs.existsSync(postulacionesConfigPath)) {
      const data = fs.readFileSync(postulacionesConfigPath, 'utf8');
      return JSON.parse(data);
    } else {
      savePostulacionesConfig(defaultConfig);
      return defaultConfig;
    }
  } catch (error) {
    console.error("Error al cargar la configuración de postulaciones:", error);
    return null;
  }
}

// Función para guardar la configuración de postulaciones
function savePostulacionesConfig(config) {
  try {
    fs.writeFileSync(postulacionesConfigPath, JSON.stringify(config, null, 2));
    return true;
  } catch (error) {
    console.error("Error al guardar la configuración de postulaciones:", error);
    return false;
  }
}

module.exports = {
  name: "postulaciones",
  description: "Sistema de postulaciones con menú desplegable",
  cooldown: 5,
  data: new SlashCommandBuilder()
    .setName("postulaciones")
    .setDescription("Sistema de postulaciones con menú desplegable")
    .addSubcommand(subcommand =>
      subcommand
        .setName("crear")
        .setDescription("Crear un nuevo embed de postulaciones")
        .addStringOption(option => 
          option.setName("canal")
            .setDescription("Canal donde enviar el embed (opcional, por defecto: canal actual)")
            .setRequired(false)
        )
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName("config")
        .setDescription("Configurar elementos del sistema de postulaciones")
        .addStringOption(option =>
          option.setName("seccion")
            .setDescription("Sección a configurar")
            .setRequired(true)
            .addChoices(
              { name: "Aspecto Visual", value: "visual" },
              { name: "Mensaje de Selección", value: "mensaje" },
              { name: "Imágenes", value: "imagenes" }
            )
        )
        .addStringOption(option =>
          option.setName("propiedad")
            .setDescription("Propiedad a configurar")
            .setRequired(true)
        )
        .addStringOption(option =>
          option.setName("valor")
            .setDescription("Nuevo valor para la propiedad")
            .setRequired(true)
        )
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName("puesto")
        .setDescription("Gestionar puestos disponibles")
        .addStringOption(option =>
          option.setName("accion")
            .setDescription("Acción a realizar")
            .setRequired(true)
            .addChoices(
              { name: "Añadir", value: "add" },
              { name: "Editar", value: "edit" },
              { name: "Eliminar", value: "remove" },
              { name: "Listar", value: "list" }
            )
        )
        .addStringOption(option =>
          option.setName("nombre")
            .setDescription("Nombre del puesto (visible para usuarios)")
            .setRequired(false)
        )
        .addStringOption(option =>
          option.setName("valor")
            .setDescription("Valor interno del puesto (para identificación)")
            .setRequired(false)
        )
        .addStringOption(option =>
          option.setName("descripcion")
            .setDescription("Descripción corta del puesto")
            .setRequired(false)
        )
        .addStringOption(option =>
          option.setName("emoji")
            .setDescription("Emoji para el puesto (puede ser emoji normal o personalizado)")
            .setRequired(false)
        )
        .addStringOption(option =>
          option.setName("link")
            .setDescription("Link del formulario para este puesto")
            .setRequired(false)
        )
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName("reset")
        .setDescription("Restaurar la configuración por defecto")
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName("ver")
        .setDescription("Ver la configuración actual")
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName("aceptar")
        .setDescription("Enviar mensaje de aceptación por DM a un usuario")
        .addUserOption(option =>
          option.setName("usuario")
            .setDescription("Usuario a aceptar")
            .setRequired(true)
        )
        .addStringOption(option =>
          option.setName("puesto")
            .setDescription("Puesto para el que fue aceptado")
            .setRequired(true)
            .addChoices(
              { name: "Moderador", value: "moderador" },
              { name: "Podcaster/Eventista", value: "podcaster_eventista" }
            )
        )
    ),

  async execute(message, args, client) {
    if (!message.member.roles.cache.has(config.staffRoleId)) {
      return message.reply("❌ Solo el personal del staff puede usar este comando.");
    }
    return message.reply("Este comando solo está disponible a través de comandos slash (/postulaciones)");
  },

  async slashExecute(interaction, client) {
    if (!interaction.member.roles.cache.has(config.staffRoleId)) {
      return interaction.reply({
        content: "❌ Solo el personal del staff puede usar este comando.",
        ephemeral: true
      });
    }
    
    await interaction.deferReply({ ephemeral: true });

    try {
      const postulacionesConfig = loadPostulacionesConfig();
      if (!postulacionesConfig) {
        return interaction.editReply({
          content: "❌ Error al cargar la configuración de postulaciones."
        });
      }

      const subcommand = interaction.options.getSubcommand();

      switch (subcommand) {
        case "crear":
          await handleCrearCommand(interaction, client, postulacionesConfig);
          break;
        case "config":
          await handleConfigCommand(interaction, postulacionesConfig);
          break;
        case "puesto":
          await handlePuestoCommand(interaction, postulacionesConfig);
          break;
        case "reset":
          await handleResetCommand(interaction);
          break;
        case "ver":
          await handleVerCommand(interaction, postulacionesConfig);
          break;
        case "aceptar":
          const user = interaction.options.getUser("usuario");
          const puesto = interaction.options.getString("puesto");
          const embedConfig = postulacionesConfig.aceptadoDM || {
            titulo: "🎉 ¡Felicidades! Has sido aceptado",
            descripcion: "¡Hola {usuario}! Tu postulación para el puesto de **{puesto}** en GW2 ha sido **aceptada**. Pronto nos pondremos en contacto contigo para los siguientes pasos. ¡Bienvenido al equipo!",
            color: "#2ECC71",
            footer: "GW2 • Equipo de Staff",
            thumbnail: null
          };
          const embed = new EmbedBuilder()
            .setColor(embedConfig.color || "#2ECC71")
            .setTitle(embedConfig.titulo)
            .setDescription(
              embedConfig.descripcion
                .replace("{usuario}", `<@${user.id}>`)
                .replace("{puesto}", puesto === "moderador" ? "Moderador" : "Podcaster/Eventista")
            )
            .setTimestamp();
          if (embedConfig.footer) embed.setFooter({ text: embedConfig.footer });
          if (embedConfig.thumbnail) embed.setThumbnail(embedConfig.thumbnail);
          try {
            await user.send({ embeds: [embed] });
            await interaction.editReply({ content: `✅ Mensaje de aceptación enviado a ${user.tag}.` });
          } catch (err) {
            await interaction.editReply({ content: `❌ No se pudo enviar el mensaje a ${user.tag}. ¿Tiene los DMs abiertos?` });
          }
          return;
      }
    } catch (error) {
      console.error("Error en el comando de postulaciones:", error);
      return interaction.editReply({
        content: `❌ Ha ocurrido un error: ${error.message}`
      });
    }
  },

  // Función para manejar la selección del menú
  async handleMenuSelection(interaction, postulacionesConfig) {
    try {
      const opcion = interaction.values[0];
      const puestoSeleccionado = postulacionesConfig.puestos.find(p => p.valor === opcion);
      
      if (!puestoSeleccionado) {
        return interaction.reply({
          content: "❌ Error: El puesto seleccionado no existe.",
          ephemeral: true
        });
      }

      // Crear el embed de respuesta usando la configuración personalizada
      const mensajeSeleccion = postulacionesConfig.mensajeSeleccion || defaultConfig.mensajeSeleccion;

      const embed = new EmbedBuilder()
        .setColor(mensajeSeleccion.color)
        .setTitle(mensajeSeleccion.titulo)
        .setDescription(mensajeSeleccion.descripcion
          .replace("{puesto}", puestoSeleccionado.nombre)
          .replace("{link}", puestoSeleccionado.link))
        .setFooter({
          text: 'GW2 • Sistema de Postulaciones',
          iconURL: interaction.guild.iconURL({ dynamic: true })
        })
        .setTimestamp();

      await interaction.reply({
        embeds: [embed],
        ephemeral: true
      });

    } catch (error) {
      console.error("Error al procesar selección:", error);
      await interaction.reply({
        content: "❌ Ha ocurrido un error al procesar tu selección.",
        ephemeral: true
      });
    }
  }
};

// Función para manejar el subcomando 'crear'
async function handleCrearCommand(interaction, client, postulacionesConfig) {
  const canalMencion = interaction.options.getString("canal");
  
  let targetChannel = interaction.channel;
  if (canalMencion) {
    const channelId = canalMencion.replace(/[<#>]/g, '');
    const channel = interaction.guild.channels.cache.get(channelId);
    if (channel) {
      targetChannel = channel;
    } else {
      return interaction.editReply({
        content: "❌ El canal especificado no existe o no es válido."
      });
    }
  }

  if (!postulacionesConfig.puestos || postulacionesConfig.puestos.length === 0) {
    return interaction.editReply({
      content: "❌ No hay puestos configurados. Usa `/postulaciones puesto add` para añadir puestos."
    });
  }

  const embed = new EmbedBuilder()
    .setTitle(postulacionesConfig.titulo)
    .setDescription(postulacionesConfig.descripcion)
    .setColor(postulacionesConfig.color)
    .setTimestamp();

  if (postulacionesConfig.author) {
    embed.setAuthor({
      name: postulacionesConfig.author,
      iconURL: postulacionesConfig.authorIcon || null
    });
  }

  embed.setFooter({
    text: postulacionesConfig.footer || `GW2 • Postulaciones`,
    iconURL: postulacionesConfig.footerIcon || interaction.guild.iconURL({ dynamic: true })
  });

  if (postulacionesConfig.imagen) {
    embed.setImage(postulacionesConfig.imagen);
  }

  if (postulacionesConfig.thumbnail) {
    embed.setThumbnail(postulacionesConfig.thumbnail);
  }

  const selectMenu = new StringSelectMenuBuilder()
    .setCustomId(`postulaciones_${interaction.guild.id}`)
    .setPlaceholder("Selecciona una opción para postularte")
    .setMinValues(1)
    .setMaxValues(1);

  postulacionesConfig.puestos.forEach(puesto => {
    const option = new StringSelectMenuOptionBuilder()
      .setLabel(puesto.nombre)
      .setValue(puesto.valor)
      .setDescription(puesto.descripcion);
    
    if (puesto.emoji) {
      // Verificar si es un emoji personalizado
      const emojiMatch = puesto.emoji.match(/<a?:.+?:(.+?)>/);
      if (emojiMatch) {
        option.setEmoji(emojiMatch[1]); // Usar el ID del emoji personalizado
      } else {
        option.setEmoji(puesto.emoji); // Usar el emoji normal
      }
    }
    
    selectMenu.addOptions(option);
  });

  const row = new ActionRowBuilder().addComponents(selectMenu);

  await interaction.editReply({
    content: `✅ El embed de postulaciones ha sido creado correctamente en el canal ${targetChannel}.`
  });

  await targetChannel.send({
    embeds: [embed],
    components: [row]
  });
}

// Función para manejar el subcomando 'config'
async function handleConfigCommand(interaction, postulacionesConfig) {
  const seccion = interaction.options.getString("seccion");
  const propiedad = interaction.options.getString("propiedad");
  const valor = interaction.options.getString("valor");

  let configPath = "";
  switch (seccion) {
    case "visual":
      configPath = propiedad;
      break;
    case "mensaje":
      configPath = `mensajeSeleccion.${propiedad}`;
      break;
    case "imagenes":
      configPath = propiedad;
      break;
  }

  // Actualizar la propiedad usando la ruta
  const propiedades = configPath.split(".");
  let current = postulacionesConfig;
  for (let i = 0; i < propiedades.length - 1; i++) {
    if (!current[propiedades[i]]) {
      current[propiedades[i]] = {};
    }
    current = current[propiedades[i]];
  }
  current[propiedades[propiedades.length - 1]] = valor;

  if (savePostulacionesConfig(postulacionesConfig)) {
    await interaction.editReply({
      content: `✅ Propiedad \`${propiedad}\` actualizada correctamente a: \`${valor}\``
    });
  } else {
    await interaction.editReply({
      content: "❌ Error al guardar la configuración."
    });
  }
}

// Función para manejar el subcomando 'puesto'
async function handlePuestoCommand(interaction, postulacionesConfig) {
  const accion = interaction.options.getString("accion");
  
  if (!postulacionesConfig.puestos) {
    postulacionesConfig.puestos = [];
  }

  if (accion === "list") {
    if (postulacionesConfig.puestos.length === 0) {
      return interaction.editReply({
        content: "📝 No hay puestos configurados."
      });
    }

    const embed = new EmbedBuilder()
      .setTitle("📋 Puestos Configurados")
      .setColor(postulacionesConfig.color)
      .setDescription("Lista de todos los puestos disponibles para postulaciones:");

    postulacionesConfig.puestos.forEach((puesto, index) => {
      embed.addFields({
        name: `${index + 1}. ${puesto.emoji || ""} ${puesto.nombre}`,
        value: `**Valor:** \`${puesto.valor}\`\n**Descripción:** ${puesto.descripcion}\n**Link:** ${puesto.link || "No configurado"}`
      });
    });

    return interaction.editReply({
      embeds: [embed]
    });
  }

  const nombre = interaction.options.getString("nombre");
  if (!nombre && accion !== "list") {
    return interaction.editReply({
      content: "❌ Debes especificar un nombre para el puesto."
    });
  }

  if (accion === "add") {
    const valor = interaction.options.getString("valor") || nombre.toLowerCase().replace(/\s+/g, '_');
    const descripcion = interaction.options.getString("descripcion") || `Postulación para ${nombre}`;
    const emoji = interaction.options.getString("emoji");
    const link = interaction.options.getString("link");

    if (!link) {
      return interaction.editReply({
        content: "❌ Debes especificar un link para el formulario."
      });
    }

    // Verificar si el emoji es válido
    let emojiId = null;
    if (emoji) {
      // Intentar extraer el ID del emoji personalizado
      const emojiMatch = emoji.match(/<a?:.+?:(.+?)>/);
      if (emojiMatch) {
        emojiId = emojiMatch[1];
      }
    }

    if (postulacionesConfig.puestos.some(p => p.valor === valor)) {
      return interaction.editReply({
        content: `❌ Ya existe un puesto con el valor \`${valor}\`.`
      });
    }

    postulacionesConfig.puestos.push({
      nombre,
      valor,
      descripcion,
      emoji: emojiId ? emoji : emoji, // Guardar el emoji personalizado o el emoji normal
      link
    });

    if (savePostulacionesConfig(postulacionesConfig)) {
      await interaction.editReply({
        content: `✅ Puesto \`${nombre}\` añadido correctamente.`
      });
    } else {
      await interaction.editReply({
        content: "❌ Error al guardar la configuración."
      });
    }
  } else if (accion === "edit") {
    const puestoIndex = postulacionesConfig.puestos.findIndex(p => p.nombre === nombre);
    
    if (puestoIndex === -1) {
      return interaction.editReply({
        content: `❌ No se encontró ningún puesto con el nombre \`${nombre}\`.`
      });
    }

    const valor = interaction.options.getString("valor");
    const descripcion = interaction.options.getString("descripcion");
    const emoji = interaction.options.getString("emoji");
    const link = interaction.options.getString("link");

    if (valor) postulacionesConfig.puestos[puestoIndex].valor = valor;
    if (descripcion) postulacionesConfig.puestos[puestoIndex].descripcion = descripcion;
    if (emoji) {
      // Verificar si el emoji es válido
      const emojiMatch = emoji.match(/<a?:.+?:(.+?)>/);
      if (emojiMatch) {
        postulacionesConfig.puestos[puestoIndex].emoji = emoji; // Guardar el emoji personalizado completo
      } else {
        postulacionesConfig.puestos[puestoIndex].emoji = emoji; // Guardar el emoji normal
      }
    }
    if (link) postulacionesConfig.puestos[puestoIndex].link = link;

    if (savePostulacionesConfig(postulacionesConfig)) {
      await interaction.editReply({
        content: `✅ Puesto \`${nombre}\` actualizado correctamente.`
      });
    } else {
      await interaction.editReply({
        content: "❌ Error al guardar la configuración."
      });
    }
  } else if (accion === "remove") {
    const puestoIndex = postulacionesConfig.puestos.findIndex(p => p.nombre === nombre);
    
    if (puestoIndex === -1) {
      return interaction.editReply({
        content: `❌ No se encontró ningún puesto con el nombre \`${nombre}\`.`
      });
    }

    postulacionesConfig.puestos.splice(puestoIndex, 1);

    if (savePostulacionesConfig(postulacionesConfig)) {
      await interaction.editReply({
        content: `✅ Puesto \`${nombre}\` eliminado correctamente.`
      });
    } else {
      await interaction.editReply({
        content: "❌ Error al guardar la configuración."
      });
    }
  }
}

// Función para manejar el subcomando 'reset'
async function handleResetCommand(interaction) {
  if (fs.existsSync(postulacionesConfigPath)) {
    try {
      fs.unlinkSync(postulacionesConfigPath);
      loadPostulacionesConfig();
      
      await interaction.editReply({
        content: "✅ La configuración de postulaciones ha sido restaurada a los valores predeterminados."
      });
    } catch (error) {
      console.error("Error al resetear la configuración:", error);
      await interaction.editReply({
        content: "❌ Error al resetear la configuración."
      });
    }
  } else {
    await interaction.editReply({
      content: "ℹ️ La configuración ya está en sus valores predeterminados."
    });
  }
}

// Función para manejar el subcomando 'ver'
async function handleVerCommand(interaction, postulacionesConfig) {
  const embed = new EmbedBuilder()
    .setTitle("📋 Configuración de Postulaciones")
    .setColor(postulacionesConfig.color)
    .setDescription("Esta es la configuración actual del sistema de postulaciones.")
    .addFields(
      { name: "🏷️ Título", value: postulacionesConfig.titulo || "No configurado", inline: true },
      { name: "🎨 Color", value: postulacionesConfig.color || "No configurado", inline: true },
      { name: "👤 Autor", value: postulacionesConfig.author || "No configurado", inline: true },
      { name: "🖼️ Imagen", value: postulacionesConfig.imagen ? "[URL de imagen]" : "No configurada", inline: true },
      { name: "🔍 Miniatura", value: postulacionesConfig.thumbnail ? "[URL de miniatura]" : "No configurada", inline: true },
      { name: "👣 Pie de página", value: postulacionesConfig.footer || "No configurado", inline: true }
    )
    .setTimestamp()
    .setFooter({
      text: `GW2 • Sistema de Configuración`,
      iconURL: interaction.user.displayAvatarURL({ dynamic: true })
    });

  // Añadir los puestos configurados
  if (postulacionesConfig.puestos && postulacionesConfig.puestos.length > 0) {
    let puestosText = "";
    postulacionesConfig.puestos.forEach(puesto => {
      puestosText += `• **${puesto.nombre}** (${puesto.valor}) ${puesto.emoji || ""}\n   ${puesto.descripcion}\n`;
    });
    embed.addFields({ name: "🧩 Puestos Configurados", value: puestosText });
  } else {
    embed.addFields({ name: "🧩 Puestos Configurados", value: "No hay puestos configurados." });
  }

  // Añadir mensajes personalizados
  if (postulacionesConfig.mensajeSeleccion) {
    let mensajesText = "";
    mensajesText += `**${postulacionesConfig.mensajeSeleccion.titulo}**\n`;
    mensajesText += `• ${postulacionesConfig.mensajeSeleccion.descripcion}\n`;
    mensajesText += "\n";
    embed.addFields({ name: "📝 Mensaje de Selección", value: mensajesText });
  }

  // Añadir descripción al final
  if (postulacionesConfig.descripcion) {
    const descripcion = postulacionesConfig.descripcion.length > 1000 
      ? postulacionesConfig.descripcion.substring(0, 997) + "..."
      : postulacionesConfig.descripcion;
    
    embed.addFields({ name: "📝 Descripción", value: descripcion });
  }

  await interaction.editReply({
    embeds: [embed]
  });
}