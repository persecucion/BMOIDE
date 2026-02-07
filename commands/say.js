const {
  SlashCommandBuilder,
  EmbedBuilder,
  ChannelType,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  StringSelectMenuBuilder,
  ComponentType
} = require('discord.js')

module.exports = {
  name: 'say',
  description: '💬 Enviar un mensaje embed personalizado o abrir el constructor avanzado',
  cooldown: 5,
  data: new SlashCommandBuilder()
    .setName('say')
    .setDescription('💬 Enviar un mensaje embed personalizado o abrir el constructor avanzado')
    .addStringOption(option =>
      option
        .setName('mensaje')
        .setDescription('El mensaje. Si se omite, abre el constructor avanzado.')
        .setRequired(false)
    )
    .addBooleanOption(option =>
      option
        .setName('embed')
        .setDescription('Enviar como embed (por defecto: true)')
        .setRequired(false)
    )
    .addStringOption(option =>
      option
        .setName('titulo')
        .setDescription('Título del embed (opcional)')
        .setRequired(false)
    )
    .addStringOption(option =>
      option
        .setName('color')
        .setDescription('Color del embed en hexadecimal (ej: #FF0000) o nombre (opcional)')
        .setRequired(false)
    )
    .addStringOption(option =>
      option
        .setName('footer')
        .setDescription('Texto del footer (opcional)')
        .setRequired(false)
    )
    .addStringOption(option =>
      option
        .setName('imagen')
        .setDescription('URL de la imagen del embed (opcional)')
        .setRequired(false)
    )
    .addStringOption(option =>
      option
        .setName('thumbnail')
        .setDescription('URL del thumbnail del embed (opcional)')
        .setRequired(false)
    )
    .addStringOption(option =>
      option
        .setName('autor')
        .setDescription('Texto del autor (opcional)')
        .setRequired(false)
    )
    .addStringOption(option =>
      option
        .setName('url_autor')
        .setDescription('URL del autor (opcional, requiere autor)')
        .setRequired(false)
    )
    .addStringOption(option =>
      option
        .setName('url_imagen_autor')
        .setDescription('URL de la imagen del autor (opcional, requiere autor)')
        .setRequired(false)
    )
    .addBooleanOption(option =>
      option
        .setName('timestamp')
        .setDescription('Mostrar timestamp (por defecto: true)')
        .setRequired(false)
    )
    .addStringOption(option =>
      option
        .setName('campo1_nombre')
        .setDescription('Nombre del campo 1 (opcional)')
        .setRequired(false)
    )
    .addStringOption(option =>
      option
        .setName('campo1_valor')
        .setDescription('Valor del campo 1 (opcional, requiere campo1_nombre)')
        .setRequired(false)
    )
    .addBooleanOption(option =>
      option
        .setName('campo1_inline')
        .setDescription('Campo 1 inline (por defecto: false)')
        .setRequired(false)
    )
    .addStringOption(option =>
      option
        .setName('campo2_nombre')
        .setDescription('Nombre del campo 2 (opcional)')
        .setRequired(false)
    )
    .addStringOption(option =>
      option
        .setName('campo2_valor')
        .setDescription('Valor del campo 2 (opcional, requiere campo2_nombre)')
        .setRequired(false)
    )
    .addBooleanOption(option =>
      option
        .setName('campo2_inline')
        .setDescription('Campo 2 inline (por defecto: false)')
        .setRequired(false)
    )
    .addStringOption(option =>
      option
        .setName('campo3_nombre')
        .setDescription('Nombre del campo 3 (opcional)')
        .setRequired(false)
    )
    .addStringOption(option =>
      option
        .setName('campo3_valor')
        .setDescription('Valor del campo 3 (opcional, requiere campo3_nombre)')
        .setRequired(false)
    )
    .addBooleanOption(option =>
      option
        .setName('campo3_inline')
        .setDescription('Campo 3 inline (por defecto: false)')
        .setRequired(false)
    )
    .addStringOption(option =>
      option
        .setName('url_titulo')
        .setDescription('URL del título (opcional, requiere titulo)')
        .setRequired(false)
    )
    .addChannelOption(option =>
      option
        .setName('canal')
        .setDescription('Canal donde enviar el mensaje (opcional, por defecto el canal actual)')
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
        .setRequired(false)
    )
    .addStringOption(option =>
      option
        .setName('boton_texto')
        .setDescription('Texto del botón (opcional)')
        .setRequired(false)
    )
    .addStringOption(option =>
      option
        .setName('boton_url')
        .setDescription('URL del botón (requiere boton_texto)')
        .setRequired(false)
    )
    .addStringOption(option =>
      option
        .setName('boton_emoji')
        .setDescription('Emoji del botón (opcional)')
        .setRequired(false)
    ),

  // Manejar comando de prefijo (g!say)
  async execute(message, args, client) {
    const config = require('../config')

    // Verificar permisos - solo staff
    if (!message.member.roles.cache.has(config.staffRoleId)) {
      const errorEmbed = new EmbedBuilder()
        .setColor('#FF0000')
        .setTitle('❌ Sin Permisos')
        .setDescription('No tienes permisos para usar este comando.\nSolo el staff puede usar este comando.')
        .setFooter({ text: 'Comando restringido' })
        .setTimestamp()

      return message.reply({ embeds: [errorEmbed] })
    }

    try {
      // El comando de prefijo usará JSON para más flexibilidad
      // Formato: g!say {"title":"Título","description":"Mensaje","color":"#FF0000"} #canal
      // O: g!say mensaje simple #canal
      let content = args.join(' ')
      let canalDestino = message.channel

      // Verificar si hay una mención de canal al final
      const channelMention = message.mentions.channels.first()
      if (channelMention) {
        canalDestino = channelMention
        // Remover la mención del contenido
        content = content.replace(`<#${channelMention.id}>`, '').trim()
      }

      if (!content || content.trim() === '') {
        return message.reply({
          content: '❌ Debes proporcionar un mensaje. Usa `g!say <mensaje>` o `g!say <mensaje> #canal` para enviar a un canal específico.'
        })
      }

      // Intentar parsear como JSON primero
      let embedData = {}
      try {
        embedData = JSON.parse(content)

        // Si el JSON tiene un campo channel, usarlo
        if (embedData.channel && !channelMention) {
          const channelMatch = embedData.channel.match(/<#(\d+)>/) || embedData.channel.match(/(\d+)/)
          if (channelMatch) {
            const channelId = channelMatch[1]
            const channel = message.guild.channels.cache.get(channelId)
            if (channel && (channel.type === ChannelType.GuildText || channel.type === ChannelType.GuildAnnouncement)) {
              canalDestino = channel
            }
          }
        }
      } catch {
        // Si no es JSON, verificar si hay una opción para embed al inicio
        // Formato: g!say --no-embed mensaje simple
        // O: g!say mensaje simple (por defecto con embed si no hay opciones)
        let mensajeTexto = content
        let usarEmbed = true

        if (content.startsWith('--no-embed ') || content.startsWith('--normal ')) {
          usarEmbed = false
          mensajeTexto = content.replace(/^--no-embed |^--normal /, '')
        } else if (content.startsWith('--embed ')) {
          usarEmbed = true
          mensajeTexto = content.replace(/^--embed /, '')
        }

        // Procesar saltos de línea
        mensajeTexto = mensajeTexto.replace(/\\n/g, '\n')

        embedData = {
          description: usarEmbed ? mensajeTexto : undefined,
          message: !usarEmbed ? mensajeTexto : undefined,
          embed: usarEmbed
        }
      }

      // Extraer opciones del JSON
      const usarEmbed = embedData.embed !== false // Por defecto true si no se especifica

      // Eliminar el mensaje del comando si tiene permisos
      if (message.deletable) {
        await message.delete().catch(() => { })
      }

      // Verificar permisos
      const permisosNecesarios = usarEmbed ? ['SendMessages', 'EmbedLinks'] : ['SendMessages']
      if (!canalDestino.permissionsFor(message.guild.members.me).has(permisosNecesarios)) {
        return message.reply({
          content: `❌ No tengo permisos para enviar mensajes en ${canalDestino}.`
        })
      }

      // Si no es embed, enviar mensaje normal
      if (!usarEmbed) {
        let mensajeTexto = embedData.message || embedData.description || embedData.text || content
        // Procesar saltos de línea
        mensajeTexto = mensajeTexto.replace(/\\n/g, '\n')
        await canalDestino.send({ content: mensajeTexto })

        // Enviar mensaje de confirmación que se borrará después de 3 segundos
        const confirmacion = await message.channel.send({
          content: `✅ Mensaje enviado al canal ${canalDestino}`
        })

        setTimeout(async () => {
          try {
            if (confirmacion.deletable) {
              await confirmacion.delete().catch(() => { })
            }
          } catch (error) {
            // Ignorar errores al borrar
          }
        }, 3000)
        return
      }

      // Si es embed, crear y enviar embed
      const { channel: _, embed: __, message: ___, text: ____, components: rawComponents, ...embedDataSinChannel } = embedData
      const embed = this.createEmbed(embedDataSinChannel)

      // Procesar componentes (botones, menús) si existen en el JSON
      const components = []
      if (rawComponents && Array.isArray(rawComponents)) {
        // Aquí asumimos que el usuario pasa la estructura correcta de componentes de Discord
        // O simplificamos la creación
        // Por seguridad y simplicidad, podríamos permitir solo botones simples por ahora
        // Pero para "menús completos", lo ideal es pasar la estructura raw
        components.push(...rawComponents)
      }

      // Enviar el embed al canal de destino
      await canalDestino.send({ embeds: [embed], components: components })

      // Enviar mensaje de confirmación que se borrará después de 3 segundos
      const confirmacion = await message.channel.send({
        content: `✅ Mensaje enviado al canal ${canalDestino}`
      })

      // Borrar el mensaje de confirmación después de 3 segundos
      setTimeout(async () => {
        try {
          if (confirmacion.deletable) {
            await confirmacion.delete().catch(() => { })
          }
        } catch (error) {
          // Ignorar errores al borrar
        }
      }, 3000)
    } catch (error) {
      console.error('Error en comando say (prefijo):', error)
      await message.reply({
        content: '❌ Hubo un error al ejecutar el comando. Asegúrate de usar el formato correcto.',
        ephemeral: true
      })
    }
  },

  // Manejar slash command
  async slashExecute(interaction) {
    const config = require('../config')

    // Verificar permisos - solo staff
    if (!interaction.member.roles.cache.has(config.staffRoleId)) {
      const errorEmbed = new EmbedBuilder()
        .setColor('#FF0000')
        .setTitle('❌ Sin Permisos')
        .setDescription('No tienes permisos para usar este comando.\nSolo el staff puede usar este comando.')
        .setFooter({ text: 'Comando restringido' })
        .setTimestamp()

      return interaction.reply({ embeds: [errorEmbed], ephemeral: true })
    }

    const mensajeRaw = interaction.options.getString('mensaje')

    // Si no hay mensaje, iniciar modo constructor avanzado
    if (!mensajeRaw) {
      return this.startEmbedBuilder(interaction)
    }

    try {
      const usarEmbed = interaction.options.getBoolean('embed') !== false // Por defecto true

      // Procesar saltos de línea (reemplazar \n por saltos de línea reales)
      const mensaje = mensajeRaw.replace(/\\n/g, '\n')

      // Obtener canal de destino
      const canalDestino = interaction.options.getChannel('canal') || interaction.channel

      // Verificar que el bot tenga permisos en el canal
      const permisosNecesarios = usarEmbed ? ['SendMessages', 'EmbedLinks'] : ['SendMessages']
      if (!canalDestino.permissionsFor(interaction.guild.members.me).has(permisosNecesarios)) {
        return interaction.reply({
          content: `❌ No tengo permisos para enviar mensajes en ${canalDestino}.`,
          ephemeral: true
        })
      }

      // Si no es embed, enviar mensaje normal
      if (!usarEmbed) {
        await canalDestino.send({ content: mensaje })

        // Enviar mensaje de confirmación
        await interaction.reply({
          content: `✅ Mensaje enviado al canal ${canalDestino}`,
          ephemeral: true
        })
        return
      }

      // Si es embed, continuar con la lógica de embed
      const titulo = interaction.options.getString('titulo')
      const color = interaction.options.getString('color')
      const footer = interaction.options.getString('footer')
      const imagen = interaction.options.getString('imagen')
      const thumbnail = interaction.options.getString('thumbnail')
      const autor = interaction.options.getString('autor')
      const urlAutor = interaction.options.getString('url_autor')
      const urlImagenAutor = interaction.options.getString('url_imagen_autor')
      const timestamp = interaction.options.getBoolean('timestamp') !== false // Por defecto true
      const urlTitulo = interaction.options.getString('url_titulo')

      // Campos
      const campo1Nombre = interaction.options.getString('campo1_nombre')
      const campo1Valor = interaction.options.getString('campo1_valor')
      const campo1Inline = interaction.options.getBoolean('campo1_inline') || false

      const campo2Nombre = interaction.options.getString('campo2_nombre')
      const campo2Valor = interaction.options.getString('campo2_valor')
      const campo2Inline = interaction.options.getBoolean('campo2_inline') || false

      const campo3Nombre = interaction.options.getString('campo3_nombre')
      const campo3Valor = interaction.options.getString('campo3_valor')
      const campo3Inline = interaction.options.getBoolean('campo3_inline') || false

      // Botón
      const botonTexto = interaction.options.getString('boton_texto')
      const botonUrl = interaction.options.getString('boton_url')
      const botonEmoji = interaction.options.getString('boton_emoji')

      const embed = new EmbedBuilder()
        .setDescription(mensaje)

      // Título (procesar saltos de línea)
      if (titulo) {
        if (urlTitulo) {
          embed.setURL(urlTitulo)
        }
        embed.setTitle(titulo.replace(/\\n/g, '\n'))
      }

      // Color
      if (color) {
        const embedColor = this.parseColor(color)
        if (embedColor) {
          embed.setColor(embedColor)
        }
      } else {
        embed.setColor('#5865F2') // Color por defecto de Discord
      }

      // Footer (procesar saltos de línea)
      if (footer) {
        embed.setFooter({ text: footer.replace(/\\n/g, '\n') })
      }

      // Imagen
      if (imagen) {
        if (this.isValidURL(imagen)) {
          embed.setImage(imagen)
        } else {
          return interaction.reply({
            content: '❌ La URL de la imagen no es válida.',
            ephemeral: true
          })
        }
      }

      // Thumbnail
      if (thumbnail) {
        if (this.isValidURL(thumbnail)) {
          embed.setThumbnail(thumbnail)
        } else {
          return interaction.reply({
            content: '❌ La URL del thumbnail no es válida.',
            ephemeral: true
          })
        }
      }

      // Autor (procesar saltos de línea)
      if (autor) {
        const authorData = { name: autor.replace(/\\n/g, '\n') }
        if (urlAutor && this.isValidURL(urlAutor)) {
          authorData.url = urlAutor
        }
        if (urlImagenAutor && this.isValidURL(urlImagenAutor)) {
          authorData.iconURL = urlImagenAutor
        }
        embed.setAuthor(authorData)
      }

      // Timestamp
      if (timestamp) {
        embed.setTimestamp()
      }

      // Campos (procesar saltos de línea)
      if (campo1Nombre && campo1Valor) {
        embed.addFields({
          name: campo1Nombre.replace(/\\n/g, '\n'),
          value: campo1Valor.replace(/\\n/g, '\n'),
          inline: campo1Inline
        })
      }
      if (campo2Nombre && campo2Valor) {
        embed.addFields({
          name: campo2Nombre.replace(/\\n/g, '\n'),
          value: campo2Valor.replace(/\\n/g, '\n'),
          inline: campo2Inline
        })
      }
      if (campo3Nombre && campo3Valor) {
        embed.addFields({
          name: campo3Nombre.replace(/\\n/g, '\n'),
          value: campo3Valor.replace(/\\n/g, '\n'),
          inline: campo3Inline
        })
      }

      // Crear componentes (Botón)
      const components = []
      if (botonTexto && botonUrl) {
        if (!this.isValidURL(botonUrl)) {
          return interaction.reply({
            content: '❌ La URL del botón no es válida.',
            ephemeral: true
          })
        }

        const button = new ButtonBuilder()
          .setLabel(botonTexto)
          .setURL(botonUrl)
          .setStyle(ButtonStyle.Link)

        if (botonEmoji) {
          button.setEmoji(botonEmoji)
        }

        const row = new ActionRowBuilder().addComponents(button)
        components.push(row)
      }

      // Enviar el embed al canal de destino
      await canalDestino.send({ embeds: [embed], components: components })

      // Enviar mensaje de confirmación (ephemeral no se puede borrar, pero se oculta automáticamente)
      await interaction.reply({
        content: `✅ Mensaje enviado al canal ${canalDestino}`,
        ephemeral: true
      })
    } catch (error) {
      console.error('Error en comando say (slash):', error)
      await interaction.reply({
        content: '❌ Hubo un error al ejecutar el comando.',
        ephemeral: true
      })
    }
  },

  // ==========================================
  // CONSTRUCTOR AVANZADO DE EMBEDS (PRO)
  // ==========================================
  async startEmbedBuilder(interaction) {
    // Estado inicial
    let embeds = [{
      description: 'Este es el primer embed. ¡Puedes añadir más!',
      color: '#5865F2'
    }]
    let currentIndex = 0
    let messageComponents = [] // Array de ActionRowBuilders para el mensaje final

    // Función para generar la vista (Embed Actual + Controles)
    const generateView = () => {
      const currentEmbed = embeds[currentIndex]
      const embedPreview = this.createEmbed(currentEmbed)

      // Añadir indicador de página al footer del preview si hay más de 1 embed
      if (embeds.length > 1) {
        const footerText = currentEmbed.footer?.text || ''
        const pageText = `Página ${currentIndex + 1}/${embeds.length}`
        embedPreview.setFooter({
          text: footerText ? `${footerText} • ${pageText}` : pageText,
          iconURL: currentEmbed.footer?.iconURL
        })
      }

      const components = []

      // Fila 1: Navegación y Gestión de Embeds
      const navRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('nav_prev').setEmoji('◀️').setStyle(ButtonStyle.Secondary).setDisabled(currentIndex === 0),
        new ButtonBuilder().setCustomId('nav_indicator').setLabel(`${currentIndex + 1}/${embeds.length}`).setStyle(ButtonStyle.Secondary).setDisabled(true),
        new ButtonBuilder().setCustomId('nav_next').setEmoji('▶️').setStyle(ButtonStyle.Secondary).setDisabled(currentIndex === embeds.length - 1),
        new ButtonBuilder().setCustomId('embed_add').setEmoji('🆕').setLabel('Nuevo').setStyle(ButtonStyle.Success).setDisabled(embeds.length >= 10), // Límite de 10 embeds
        new ButtonBuilder().setCustomId('embed_del').setEmoji('🗑️').setStyle(ButtonStyle.Danger).setDisabled(embeds.length === 1)
      )

      // Fila 2: Edición de Contenido
      const contentRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('edit_main').setLabel('📝 Principal').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('edit_author').setLabel('👤 Autor/Footer').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('edit_images').setLabel('🖼️ Imágenes').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('toggle_timestamp').setLabel('🕒 Fecha').setStyle(currentEmbed.timestamp ? ButtonStyle.Success : ButtonStyle.Secondary)
      )

      // Fila 3: Estructura y Componentes
      const structRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('add_field').setLabel('➕ Campo').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('del_field').setLabel('➖ Quitar Campo').setStyle(ButtonStyle.Secondary).setDisabled(!currentEmbed.fields || currentEmbed.fields.length === 0),
        new ButtonBuilder().setCustomId('add_button').setLabel('🔘 Añadir Botón').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('clear_buttons').setLabel('🧹 Limpiar Botones').setStyle(ButtonStyle.Danger).setDisabled(messageComponents.length === 0)
      )

      // Fila 4: Acciones Finales
      const actionRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('send_embed').setLabel('📤 Enviar Mensaje').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId('cancel_embed').setLabel('❌ Cancelar').setStyle(ButtonStyle.Danger)
      )

      components.push(navRow, contentRow, structRow, actionRow)

      // Añadir preview de los componentes del mensaje final (deshabilitados)
      if (messageComponents.length > 0) {
        // Clonar componentes para deshabilitarlos en la vista previa
        const previewComponents = messageComponents.map(row => {
          const newRow = new ActionRowBuilder()
          row.components.forEach(comp => {
            const newComp = ButtonBuilder.from(comp).setDisabled(true)
            newRow.addComponents(newComp)
          })
          return newRow
        })
        components.push(...previewComponents)
      }

      return { embeds: [embedPreview], components }
    }

    // Enviar mensaje inicial
    const response = await interaction.reply({
      ...generateView(),
      ephemeral: true,
      fetchReply: true
    })

    // Crear colector
    const collector = response.createMessageComponentCollector({
      filter: i => i.user.id === interaction.user.id,
      time: 30 * 60 * 1000 // 30 minutos
    })

    collector.on('collect', async i => {
      const currentEmbed = embeds[currentIndex]

      // --- NAVEGACIÓN ---
      if (i.customId === 'nav_prev') {
        currentIndex--
        await i.update(generateView())
      }
      else if (i.customId === 'nav_next') {
        currentIndex++
        await i.update(generateView())
      }
      else if (i.customId === 'embed_add') {
        embeds.push({ description: 'Nuevo embed', color: '#5865F2' })
        currentIndex = embeds.length - 1
        await i.update(generateView())
      }
      else if (i.customId === 'embed_del') {
        embeds.splice(currentIndex, 1)
        if (currentIndex >= embeds.length) currentIndex = embeds.length - 1
        await i.update(generateView())
      }

      // --- EDICIÓN CONTENIDO ---
      else if (i.customId === 'edit_main') {
        const modal = new ModalBuilder().setCustomId('modal_main').setTitle('Editar Principal')
        modal.addComponents(
          new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('title').setLabel('Título').setStyle(TextInputStyle.Short).setRequired(false).setValue(currentEmbed.title || '')),
          new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('description').setLabel('Descripción').setStyle(TextInputStyle.Paragraph).setRequired(true).setValue(currentEmbed.description || '')),
          new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('color').setLabel('Color').setStyle(TextInputStyle.Short).setRequired(false).setValue(currentEmbed.color || '')),
          new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('url').setLabel('URL').setStyle(TextInputStyle.Short).setRequired(false).setValue(currentEmbed.url || ''))
        )
        await i.showModal(modal)
      }
      else if (i.customId === 'edit_author') {
        const modal = new ModalBuilder().setCustomId('modal_author').setTitle('Editar Autor/Footer')
        modal.addComponents(
          new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('author_name').setLabel('Autor').setStyle(TextInputStyle.Short).setRequired(false).setValue(currentEmbed.author?.name || '')),
          new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('author_icon').setLabel('Icono Autor').setStyle(TextInputStyle.Short).setRequired(false).setValue(currentEmbed.author?.iconURL || '')),
          new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('footer_text').setLabel('Footer').setStyle(TextInputStyle.Short).setRequired(false).setValue(currentEmbed.footer?.text || '')),
          new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('footer_icon').setLabel('Icono Footer').setStyle(TextInputStyle.Short).setRequired(false).setValue(currentEmbed.footer?.iconURL || ''))
        )
        await i.showModal(modal)
      }
      else if (i.customId === 'edit_images') {
        const modal = new ModalBuilder().setCustomId('modal_images').setTitle('Editar Imágenes')
        modal.addComponents(
          new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('image').setLabel('Imagen Grande').setStyle(TextInputStyle.Short).setRequired(false).setValue(currentEmbed.image || '')),
          new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('thumbnail').setLabel('Thumbnail').setStyle(TextInputStyle.Short).setRequired(false).setValue(currentEmbed.thumbnail || ''))
        )
        await i.showModal(modal)
      }
      else if (i.customId === 'toggle_timestamp') {
        currentEmbed.timestamp = !currentEmbed.timestamp
        await i.update(generateView())
      }

      // --- ESTRUCTURA ---
      else if (i.customId === 'add_field') {
        const modal = new ModalBuilder().setCustomId('modal_field').setTitle('Añadir Campo')
        modal.addComponents(
          new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('name').setLabel('Nombre').setStyle(TextInputStyle.Short).setRequired(true)),
          new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('value').setLabel('Valor').setStyle(TextInputStyle.Paragraph).setRequired(true)),
          new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('inline').setLabel('Inline? (si/no)').setStyle(TextInputStyle.Short).setRequired(false))
        )
        await i.showModal(modal)
      }
      else if (i.customId === 'del_field') {
        if (currentEmbed.fields && currentEmbed.fields.length > 0) {
          currentEmbed.fields.pop() // Eliminar el último por simplicidad
          await i.update(generateView())
        } else {
          await i.deferUpdate()
        }
      }
      else if (i.customId === 'add_button') {
        if (messageComponents.length >= 5 && messageComponents[4].components.length >= 5) {
          return i.reply({ content: '❌ Límite de botones alcanzado (25).', ephemeral: true })
        }
        const modal = new ModalBuilder().setCustomId('modal_button').setTitle('Añadir Botón')
        modal.addComponents(
          new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('label').setLabel('Texto').setStyle(TextInputStyle.Short).setRequired(true)),
          new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('url').setLabel('URL').setStyle(TextInputStyle.Short).setRequired(true)),
          new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('emoji').setLabel('Emoji').setStyle(TextInputStyle.Short).setRequired(false))
        )
        await i.showModal(modal)
      }
      else if (i.customId === 'clear_buttons') {
        messageComponents = []
        await i.update(generateView())
      }

      // --- ACCIONES ---
      else if (i.customId === 'send_embed') {
        // Seleccionar canal usando el menú nativo de canales (permite buscar y ver todos)
        const channelSelect = new ChannelSelectMenuBuilder()
          .setCustomId('select_channel')
          .setPlaceholder('Busca y selecciona el canal de destino')
          .setChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)

        await i.update({
          content: '📢 **Selecciona el canal de destino:**',
          components: [new ActionRowBuilder().addComponents(channelSelect)],
          embeds: []
        })
      }
      else if (i.customId === 'cancel_embed') {
        await i.update({ content: '❌ Constructor cancelado.', components: [], embeds: [] })
        collector.stop()
      }
      else if (i.customId === 'select_channel') {
        const channel = interaction.guild.channels.cache.get(i.values[0])
        if (!channel) return i.reply({ content: '❌ Canal inválido.', ephemeral: true })

        const finalEmbeds = embeds.map(e => this.createEmbed(e))

        try {
          await channel.send({ embeds: finalEmbeds, components: messageComponents })
          await i.update({ content: `✅ **Mensaje enviado a ${channel}!**`, components: [], embeds: [] })
          collector.stop()
        } catch (error) {
          console.error(error)
          await i.reply({ content: '❌ Error al enviar. Verifica mis permisos.', ephemeral: true })
        }
      }
    })

    // Manejar Modals
    const modalCollector = interaction.client.on('interactionCreate', async i => {
      if (!i.isModalSubmit() || i.user.id !== interaction.user.id) return

      const currentEmbed = embeds[currentIndex]

      if (i.customId === 'modal_main') {
        currentEmbed.title = i.fields.getTextInputValue('title')
        currentEmbed.description = i.fields.getTextInputValue('description')
        currentEmbed.color = i.fields.getTextInputValue('color')
        currentEmbed.url = i.fields.getTextInputValue('url')
      }
      else if (i.customId === 'modal_author') {
        const name = i.fields.getTextInputValue('author_name')
        const icon = i.fields.getTextInputValue('author_icon')
        if (name) currentEmbed.author = { name, iconURL: icon }
        else delete currentEmbed.author

        const text = i.fields.getTextInputValue('footer_text')
        const iconF = i.fields.getTextInputValue('footer_icon')
        if (text) currentEmbed.footer = { text, iconURL: iconF }
        else delete currentEmbed.footer
      }
      else if (i.customId === 'modal_images') {
        currentEmbed.image = i.fields.getTextInputValue('image')
        currentEmbed.thumbnail = i.fields.getTextInputValue('thumbnail')
      }
      else if (i.customId === 'modal_field') {
        const name = i.fields.getTextInputValue('name')
        const value = i.fields.getTextInputValue('value')
        const inline = i.fields.getTextInputValue('inline').toLowerCase() === 'si'
        if (!currentEmbed.fields) currentEmbed.fields = []
        currentEmbed.fields.push({ name, value, inline })
      }
      else if (i.customId === 'modal_button') {
        const btn = new ButtonBuilder()
          .setLabel(i.fields.getTextInputValue('label'))
          .setURL(i.fields.getTextInputValue('url'))
          .setStyle(ButtonStyle.Link)

        const emoji = i.fields.getTextInputValue('emoji')
        if (emoji) btn.setEmoji(emoji)

        // Añadir a la última fila si hay espacio, o crear nueva
        if (messageComponents.length === 0 || messageComponents[messageComponents.length - 1].components.length >= 5) {
          messageComponents.push(new ActionRowBuilder().addComponents(btn))
        } else {
          messageComponents[messageComponents.length - 1].addComponents(btn)
        }
      }

      // Solo actualizar si el modal corresponde al mensaje del builder activo
      // (Simplificación: asumimos que el usuario no tiene múltiples builders abiertos simultáneamente que interfieran)
      try {
        await i.update(generateView())
      } catch (e) {
        // Ignorar si la interacción ya fue respondida o expiró
      }
    })
  },

  // Función auxiliar para crear embed desde objeto
  createEmbed(data) {
    const embed = new EmbedBuilder()

    if (data.description) {
      // Procesar saltos de línea
      const descripcion = data.description.replace(/\\n/g, '\n')
      embed.setDescription(descripcion)
    }

    if (data.title) {
      // Procesar saltos de línea
      embed.setTitle(data.title.replace(/\\n/g, '\n'))
      if (data.url) {
        embed.setURL(data.url)
      }
    }

    if (data.color) {
      const embedColor = this.parseColor(data.color)
      if (embedColor) {
        embed.setColor(embedColor)
      }
    } else {
      embed.setColor('#5865F2')
    }

    if (data.footer) {
      if (typeof data.footer === 'string') {
        embed.setFooter({ text: data.footer.replace(/\\n/g, '\n') })
      } else if (typeof data.footer === 'object') {
        embed.setFooter({
          ...data.footer,
          text: data.footer.text ? data.footer.text.replace(/\\n/g, '\n') : data.footer.text
        })
      }
    }

    if (data.image && this.isValidURL(data.image)) {
      embed.setImage(data.image)
    }

    if (data.thumbnail && this.isValidURL(data.thumbnail)) {
      embed.setThumbnail(data.thumbnail)
    }

    if (data.author) {
      if (typeof data.author === 'string') {
        embed.setAuthor({ name: data.author.replace(/\\n/g, '\n') })
      } else if (typeof data.author === 'object') {
        embed.setAuthor({
          ...data.author,
          name: data.author.name ? data.author.name.replace(/\\n/g, '\n') : data.author.name
        })
      }
    }

    if (data.timestamp !== false) {
      embed.setTimestamp()
    }

    if (data.fields && Array.isArray(data.fields)) {
      // Procesar saltos de línea en los campos
      const camposProcesados = data.fields.map(field => ({
        ...field,
        name: field.name ? field.name.replace(/\\n/g, '\n') : field.name,
        value: field.value ? field.value.replace(/\\n/g, '\n') : field.value
      }))
      embed.addFields(camposProcesados)
    }

    return embed
  },

  // Función para parsear color
  parseColor(color) {
    if (!color) return null

    // Colores predefinidos
    const colorMap = {
      'default': '#5865F2',
      'white': '#FFFFFF',
      'aqua': '#1ABC9C',
      'green': '#57F287',
      'blue': '#3498DB',
      'yellow': '#FEE75C',
      'purple': '#9B59B6',
      'luminous_vivid_pink': '#E91E63',
      'fuchsia': '#EB459E',
      'gold': '#F1C40F',
      'orange': '#E67E22',
      'red': '#ED4245',
      'grey': '#95A5A6',
      'darker_grey': '#7F8C8D',
      'navy': '#34495E',
      'dark_aqua': '#11806A',
      'dark_green': '#1F8B4C',
      'dark_blue': '#206694',
      'dark_purple': '#71368A',
      'dark_vivid_pink': '#AD1457',
      'dark_gold': '#C27C0E',
      'dark_orange': '#A84300',
      'dark_red': '#992D22',
      'light_grey': '#979C9F',
      'dark_navy': '#2C3E50',
      'blurple': '#5865F2',
      'greyple': '#99AAB5',
      'dark_but_not_black': '#2C2F33',
      'not_quite_black': '#23272A'
    }

    const lowerColor = color.toLowerCase()
    if (colorMap[lowerColor]) {
      return colorMap[lowerColor]
    }

    // Intentar parsear como hexadecimal
    if (color.startsWith('#')) {
      const hex = color.slice(1)
      if (/^[0-9A-Fa-f]{6}$/.test(hex)) {
        return parseInt(hex, 16)
      }
    }

    // Intentar parsear como número
    const num = parseInt(color)
    if (!isNaN(num) && num >= 0 && num <= 0xFFFFFF) {
      return num
    }

    return null
  },

  // Función para validar URL
  isValidURL(string) {
    try {
      const url = new URL(string)
      return url.protocol === 'http:' || url.protocol === 'https:'
    } catch (_) {
      return false
    }
  }
}

