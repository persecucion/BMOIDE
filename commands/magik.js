const { SlashCommandBuilder, EmbedBuilder, AttachmentBuilder } = require("discord.js");
const { createCanvas, loadImage } = require("@napi-rs/canvas");
const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));
const { isBlocked } = require('../utils/blockedManager');

module.exports = {
  name: "magik",
  description: "Aplica un efecto mágico a imágenes y videos",
  aliases: ["magic", "deepfry"],
  cooldown: 5,
  data: new SlashCommandBuilder()
    .setName("magik")
    .setDescription("Aplica un efecto mágico a imágenes y videos")
    .addSubcommand(subcommand =>
      subcommand
        .setName("image")
        .setDescription("Aplica magik a una imagen")
        .addAttachmentOption(option =>
          option
            .setName("archivo")
            .setDescription("Imagen a procesar")
            .setRequired(false)
        )
        .addUserOption(option =>
          option
            .setName("usuario")
            .setDescription("Usuario cuyo avatar procesar")
            .setRequired(false)
        )
        .addStringOption(option =>
          option
            .setName("url")
            .setDescription("URL de la imagen a procesar")
            .setRequired(false)
        )
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName("video")
        .setDescription("Aplica magik a un video")
        .addAttachmentOption(option =>
          option
            .setName("archivo")
            .setDescription("Video a procesar")
            .setRequired(true)
        )
    ),

  async execute(message, args, client) {
    try {
      // Obtener imagen del mensaje respondido, adjuntos, mención o avatar del autor
      let imageUrl = null;
      let targetUser = null;

      // Verificar si hay una respuesta con imagen
      if (message.reference && message.reference.messageId) {
        try {
          const repliedMsg = await message.channel.messages.fetch(message.reference.messageId);
          
          // Buscar en adjuntos
          const attachment = repliedMsg.attachments.first();
          if (attachment && this.isImage(attachment)) {
            imageUrl = attachment.url;
          } 
          // Buscar en embeds (imágenes de avatares, etc.)
          else if (repliedMsg.embeds.length > 0) {
            // Buscar en todos los embeds
            for (const embed of repliedMsg.embeds) {
              if (embed.image && embed.image.url) {
                imageUrl = embed.image.url;
                break;
              }
              if (embed.thumbnail && embed.thumbnail.url) {
                imageUrl = embed.thumbnail.url;
                break;
              }
            }
          }
        } catch (error) {
          console.error("Error al obtener mensaje respondido:", error);
        }
      }

      // Verificar adjuntos en el mensaje actual
      if (!imageUrl) {
        const attachment = message.attachments.first();
        if (attachment && this.isImage(attachment)) {
          imageUrl = attachment.url;
        }
      }

      // Verificar si mencionaron un usuario
      if (!imageUrl) {
        targetUser = message.mentions.users.first();
        if (targetUser) {
          // Verificar bloqueos
          if (targetUser.id !== message.author.id) {
            if (isBlocked(message.author.id, targetUser.id)) {
              return message.reply(`[❌] Has bloqueado al usuario ${targetUser.tag}, por lo tanto no puedes procesar su avatar.`);
            }
            if (isBlocked(targetUser.id, message.author.id)) {
              return message.reply(`[❌] No puedes procesar el avatar de ${targetUser.tag} porque te ha bloqueado.`);
            }
          }
          imageUrl = targetUser.displayAvatarURL({ size: 4096, dynamic: true, format: 'png' });
        }
      }

      // Si no hay imagen, usar el avatar del autor
      if (!imageUrl) {
        imageUrl = message.author.displayAvatarURL({ size: 4096, dynamic: true, format: 'png' });
        targetUser = message.author;
      }

      // Enviar embed de carga
      const loadingEmbed = new EmbedBuilder()
        .setColor("#5865F2")
        .setDescription("<a:loading:1454960726384054528> Cargando...")
        .setTimestamp();

      const loadingMsg = await message.channel.send({ embeds: [loadingEmbed] });

      try {
        // Procesar imagen
        const processedBuffer = await this.processMagik(imageUrl);

        // Crear attachment
        const attachment = new AttachmentBuilder(processedBuffer, { name: 'magik.png' });

        // Crear embed con resultado
        const resultEmbed = new EmbedBuilder()
          .setColor("#FF00FF")
          .setTitle("✨ Magik Applied")
          .setDescription(targetUser ? `Efecto mágico aplicado al avatar de ${targetUser.username}` : "Efecto mágico aplicado")
          .setImage('attachment://magik.png')
          .setFooter({ 
            text: `Solicitado por ${message.author.username}`,
            iconURL: message.author.displayAvatarURL({ size: 32 })
          })
          .setTimestamp();

        // Editar mensaje con resultado
        await loadingMsg.edit({ embeds: [resultEmbed], files: [attachment] });
      } catch (error) {
        console.error("Error procesando magik:", error);
        const errorMessage = error.message || "Error desconocido";
        await loadingMsg.edit({
          embeds: [
            new EmbedBuilder()
              .setColor("#FF0000")
              .setTitle("❌ Error al procesar imagen")
              .setDescription(`No se pudo procesar la imagen.\n\n**Detalles:** ${errorMessage}\n\nPor favor, verifica que:\n• La imagen sea válida\n• La URL sea accesible\n• El archivo no sea demasiado grande`)
              .setFooter({ text: "Intenta con otra imagen o avatar" })
          ]
        });
      }
    } catch (error) {
      console.error("Error en execute del comando magik:", error);
      await message.reply("❌ Ocurrió un error al procesar el comando.");
    }
  },

  async slashExecute(interaction, client) {
    try {
      const subcommand = interaction.options.getSubcommand();

      if (subcommand === "video") {
        // Para videos, por ahora solo responder que la funcionalidad está en desarrollo
        // El usuario dijo que no se preocupe por dependencias, así que dejamos placeholder
        return interaction.reply({
          content: "⚠️ El procesamiento de videos está en desarrollo. Por ahora, solo se pueden procesar imágenes.",
          ephemeral: true
        });
      }

      // Procesar imagen
      let imageUrl = null;
      let targetUser = null;

      // Verificar attachment
      const attachment = interaction.options.getAttachment("archivo");
      if (attachment && this.isImage(attachment)) {
        imageUrl = attachment.url;
      }

      // Verificar usuario mencionado
      if (!imageUrl) {
        targetUser = interaction.options.getUser("usuario");
        if (targetUser) {
          // Verificar bloqueos
          if (targetUser.id !== interaction.user.id) {
            if (isBlocked(interaction.user.id, targetUser.id)) {
              return interaction.reply({
                content: `[❌] Has bloqueado al usuario ${targetUser.tag}, por lo tanto no puedes procesar su avatar.`,
                ephemeral: true
              });
            }
            if (isBlocked(targetUser.id, interaction.user.id)) {
              return interaction.reply({
                content: `[❌] No puedes procesar el avatar de ${targetUser.tag} porque te ha bloqueado.`,
                ephemeral: true
              });
            }
          }
          imageUrl = targetUser.displayAvatarURL({ size: 4096, dynamic: true, format: 'png' });
        }
      }

      // Verificar URL
      if (!imageUrl) {
        const url = interaction.options.getString("url");
        if (url && this.isValidUrl(url)) {
          imageUrl = url;
        }
      }

      // Si no hay imagen, usar el avatar del autor
      if (!imageUrl) {
        imageUrl = interaction.user.displayAvatarURL({ size: 4096, dynamic: true, format: 'png' });
        targetUser = interaction.user;
      }

      // Defer reply con embed de carga
      const loadingEmbed = new EmbedBuilder()
        .setColor("#5865F2")
        .setDescription("<a:loading:1454960726384054528> Cargando...")
        .setTimestamp();

      await interaction.deferReply({ embeds: [loadingEmbed] });

      try {
        // Procesar imagen
        const processedBuffer = await this.processMagik(imageUrl);

        // Crear attachment
        const attachmentResult = new AttachmentBuilder(processedBuffer, { name: 'magik.png' });

        // Crear embed con resultado
        const resultEmbed = new EmbedBuilder()
          .setColor("#FF00FF")
          .setTitle("✨ Magik Applied")
          .setDescription(targetUser ? `Efecto mágico aplicado al avatar de ${targetUser.username}` : "Efecto mágico aplicado")
          .setImage('attachment://magik.png')
          .setFooter({ 
            text: `Solicitado por ${interaction.user.username}`,
            iconURL: interaction.user.displayAvatarURL({ size: 32 })
          })
          .setTimestamp();

        // Editar respuesta con resultado
        await interaction.editReply({ embeds: [resultEmbed], files: [attachmentResult] });
      } catch (error) {
        console.error("Error procesando magik:", error);
        const errorMessage = error.message || "Error desconocido";
        await interaction.editReply({
          embeds: [
            new EmbedBuilder()
              .setColor("#FF0000")
              .setTitle("❌ Error al procesar imagen")
              .setDescription(`No se pudo procesar la imagen.\n\n**Detalles:** ${errorMessage}\n\nPor favor, verifica que:\n• La imagen sea válida\n• La URL sea accesible\n• El archivo no sea demasiado grande`)
              .setFooter({ text: "Intenta con otra imagen o avatar" })
          ]
        });
      }
    } catch (error) {
      console.error("Error en slashExecute del comando magik:", error);
      if (interaction.deferred) {
        await interaction.editReply({ content: "❌ Ocurrió un error al procesar el comando." });
      } else {
        await interaction.reply({ content: "❌ Ocurrió un error al procesar el comando.", ephemeral: true });
      }
    }
  },

  // Método para descargar imagen con reintentos
  async downloadImage(imageUrl, maxRetries = 3) {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        console.log(`📥 Intentando descargar imagen (intento ${attempt}/${maxRetries}): ${imageUrl}`);
        
        // Crear AbortController para timeout
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 30000); // 30 segundos timeout
        
        const response = await fetch(imageUrl, {
          signal: controller.signal,
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
          }
        });
        
        clearTimeout(timeoutId);
        
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const imageBuffer = await response.buffer();
        
        if (!imageBuffer || imageBuffer.length === 0) {
          throw new Error("Buffer de imagen vacío");
        }
        
        console.log(`✅ Imagen descargada exitosamente (${imageBuffer.length} bytes)`);
        return imageBuffer;
      } catch (error) {
        console.error(`❌ Error en intento ${attempt}:`, error.message);
        if (attempt === maxRetries) {
          throw new Error(`No se pudo descargar la imagen después de ${maxRetries} intentos: ${error.message}`);
        }
        // Esperar antes de reintentar
        await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
      }
    }
  },

  // Método para procesar imagen con efecto magik
  async processMagik(imageUrl) {
    try {
      // Descargar imagen con reintentos
      const imageBuffer = await this.downloadImage(imageUrl);
      const image = await loadImage(imageBuffer);

      // Crear canvas con tamaño original
      let width = image.width;
      let height = image.height;

      // Limitar tamaño máximo para evitar problemas de memoria
      const maxSize = 2048;
      if (width > maxSize || height > maxSize) {
        const ratio = Math.min(maxSize / width, maxSize / height);
        width = Math.floor(width * ratio);
        height = Math.floor(height * ratio);
      }

      // Crear canvas inicial
      let canvas = createCanvas(width, height);
      let ctx = canvas.getContext("2d");

      // Dibujar imagen original
      ctx.drawImage(image, 0, 0, width, height);
      
      // Obtener datos de la imagen original
      const sourceImageData = ctx.getImageData(0, 0, width, height);
      const sourceData = sourceImageData.data;

      // Crear canvas de destino
      const destImageData = ctx.createImageData(width, height);
      const destData = destImageData.data;

      // Centro de la imagen
      const centerX = width / 2;
      const centerY = height / 2;
      const maxRadius = Math.sqrt(centerX * centerX + centerY * centerY);

      // Intensidad del efecto magik (distorsión tipo ojo de pez mejorada)
      const strength = 0.8; // Más intenso para efecto más visible

      // Aplicar efecto de distorsión magik (fisheye mejorado con interpolación)
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          // Calcular distancia desde el centro
          const dx = x - centerX;
          const dy = y - centerY;
          const distance = Math.sqrt(dx * dx + dy * dy);
          const normalizedDistance = Math.min(1, distance / maxRadius);

          // Aplicar distorsión de barril mejorada (efecto magik)
          // Usa una fórmula más agresiva para el efecto ojo de pez
          const normalizedDist = normalizedDistance;
          const distortionFactor = 1 - strength * normalizedDist * normalizedDist * (2 - normalizedDist);
          const newDistance = distance * distortionFactor;

          // Calcular nuevas coordenadas
          let newX, newY;
          if (distance > 0) {
            const angle = Math.atan2(dy, dx);
            newX = centerX + Math.cos(angle) * newDistance;
            newY = centerY + Math.sin(angle) * newDistance;
          } else {
            newX = centerX;
            newY = centerY;
          }

          // Interpolación bilineal para mejor calidad
          const x1 = Math.floor(newX);
          const y1 = Math.floor(newY);
          const x2 = Math.min(width - 1, x1 + 1);
          const y2 = Math.min(height - 1, y1 + 1);
          
          const fx = newX - x1;
          const fy = newY - y1;

          // Obtener los 4 píxeles vecinos
          const getPixel = (px, py) => {
            const pxClamped = Math.max(0, Math.min(width - 1, px));
            const pyClamped = Math.max(0, Math.min(height - 1, py));
            const idx = (pyClamped * width + pxClamped) * 4;
            return {
              r: sourceData[idx],
              g: sourceData[idx + 1],
              b: sourceData[idx + 2],
              a: sourceData[idx + 3]
            };
          };

          const p11 = getPixel(x1, y1);
          const p21 = getPixel(x2, y1);
          const p12 = getPixel(x1, y2);
          const p22 = getPixel(x2, y2);

          // Interpolación bilineal
          const red = Math.round(
            p11.r * (1 - fx) * (1 - fy) +
            p21.r * fx * (1 - fy) +
            p12.r * (1 - fx) * fy +
            p22.r * fx * fy
          );
          const green = Math.round(
            p11.g * (1 - fx) * (1 - fy) +
            p21.g * fx * (1 - fy) +
            p12.g * (1 - fx) * fy +
            p22.g * fx * fy
          );
          const blue = Math.round(
            p11.b * (1 - fx) * (1 - fy) +
            p21.b * fx * (1 - fy) +
            p12.b * (1 - fx) * fy +
            p22.b * fx * fy
          );
          const alpha = Math.round(
            p11.a * (1 - fx) * (1 - fy) +
            p21.a * fx * (1 - fy) +
            p12.a * (1 - fx) * fy +
            p22.a * fx * fy
          );

          // Aplicar píxel interpolado
          const destIndex = (y * width + x) * 4;
          destData[destIndex] = Math.max(0, Math.min(255, red));
          destData[destIndex + 1] = Math.max(0, Math.min(255, green));
          destData[destIndex + 2] = Math.max(0, Math.min(255, blue));
          destData[destIndex + 3] = Math.max(0, Math.min(255, alpha));
        }
      }

      // Aplicar la imagen distorsionada al canvas
      ctx.putImageData(destImageData, 0, 0);

      // Convertir a buffer
      return canvas.encode('png');
    } catch (error) {
      console.error("Error en processMagik:", error);
      throw error;
    }
  },

  // Verificar si un attachment es una imagen
  isImage(attachment) {
    const imageTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp'];
    return imageTypes.includes(attachment.contentType) || 
           attachment.url.match(/\.(png|jpg|jpeg|gif|webp)$/i);
  },

  // Verificar si una URL es válida
  isValidUrl(string) {
    try {
      const url = new URL(string);
      return url.protocol === 'http:' || url.protocol === 'https:';
    } catch (_) {
      return false;
    }
  }
};

