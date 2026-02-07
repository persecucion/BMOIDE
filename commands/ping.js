const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")
const fetch = require('node-fetch');

module.exports = {
  name: "ping",
  description: "Muestra la latencia del bot y su ubicación",
  cooldown: 3,
  data: new SlashCommandBuilder().setName("ping").setDescription("Muestra la latencia del bot y su ubicación"),

  // Función para obtener la ubicación del bot
  async getLocation() {
    const apis = [
      {
        url: 'http://ip-api.com/json/',
        parser: (data) => ({
          city: data.city,
          region: data.regionName,
          country: data.country,
          countryCode: data.countryCode,
          timezone: data.timezone,
          isp: data.isp
        })
      },
      {
        url: 'https://ipapi.co/json/',
        parser: (data) => ({
          city: data.city,
          region: data.region,
          country: data.country_name,
          countryCode: data.country_code,
          timezone: data.timezone,
          isp: data.org
        })
      },
      {
        url: 'https://ipinfo.io/json',
        parser: (data) => ({
          city: data.city,
          region: data.region,
          country: data.country,
          countryCode: data.country,
          timezone: data.timezone,
          isp: data.org
        })
      }
    ]

    for (const api of apis) {
      try {
        const response = await fetch(api.url, {
          timeout: 5000,
          headers: {
            'User-Agent': 'Discord-Bot-Location-Check'
          }
        })
        
        if (response.ok) {
          const data = await response.json()
          const location = api.parser(data)
          
          // Verificar que tenemos datos válidos
          if (location.city && location.country) {
            return location
          }
        }
      } catch (error) {
        console.log(`Error con API ${api.url}:`, error.message)
        continue
      }
    }

    // Fallback si todas las APIs fallan
    return {
      city: "Desconocida",
      region: "Desconocida",
      country: "Desconocida",
      countryCode: "XX",
      timezone: "UTC",
      isp: "Desconocido"
    }
  },

  // Función para obtener emoji de bandera basado en código de país
  getCountryFlag(countryCode) {
    if (!countryCode || countryCode === "XX") return "🌍"
    
    const flagEmojis = {
      'US': '🇺🇸', 'CA': '🇨🇦', 'MX': '🇲🇽', 'BR': '🇧🇷', 'AR': '🇦🇷',
      'GB': '🇬🇧', 'DE': '🇩🇪', 'FR': '🇫🇷', 'ES': '🇪🇸', 'IT': '🇮🇹',
      'NL': '🇳🇱', 'SE': '🇸🇪', 'NO': '🇳🇴', 'FI': '🇫🇮', 'DK': '🇩🇰',
      'JP': '🇯🇵', 'KR': '🇰🇷', 'CN': '🇨🇳', 'IN': '🇮🇳', 'AU': '🇦🇺',
      'RU': '🇷🇺', 'SG': '🇸🇬', 'HK': '🇭🇰', 'TW': '🇹🇼'
    }
    
    return flagEmojis[countryCode.toUpperCase()] || '🌍'
  },

  async execute(message, args, client) {
    // Crear embed inicial
    const initialEmbed = new EmbedBuilder()
      .setColor("#00D4FF")
      .setTitle("🏓 Calculando ping...")
      .setDescription("⏳ Midiendo latencia y detectando ubicación...")
      .setTimestamp()

    const sent = await message.channel.send({ embeds: [initialEmbed] })

    // Obtener ubicación y calcular ping en paralelo
    const [location, pingStart] = await Promise.all([
      this.getLocation(),
      Promise.resolve(Date.now())
    ])

    // Calcular ping
    const ping = sent.createdTimestamp - message.createdTimestamp
    const apiPing = Math.round(client.ws.ping)

    // Determinar color y emoji según la latencia
    let pingColor, pingEmoji, pingStatus
    if (apiPing < 100) {
      pingColor = "#00FF00"
      pingEmoji = "🟢"
      pingStatus = "Excelente"
    } else if (apiPing < 200) {
      pingColor = "#FFFF00"
      pingEmoji = "🟡"
      pingStatus = "Bueno"
    } else if (apiPing < 300) {
      pingColor = "#FF8000"
      pingEmoji = "🟠"
      pingStatus = "Regular"
    } else {
      pingColor = "#FF0000"
      pingEmoji = "🔴"
      pingStatus = "Lento"
    }

    // Formatear ubicación
    const flag = this.getCountryFlag(location.countryCode)
    const locationText = location.city !== "Desconocida" 
      ? `${flag} ${location.city}, ${location.region}, ${location.country}`
      : `${flag} Ubicación no detectada`

    const finalEmbed = new EmbedBuilder()
      .setColor(pingColor)
      .setTitle("🏓 Pong!")
      .setDescription("📊 **Información de Latencia y Ubicación**")
      .addFields(
        {
          name: "📍 Ubicación del Bot",
          value: `\`\`\`${locationText}\`\`\``,
          inline: false,
        },
        {
          name: "⚡ Latencia del Bot",
          value: `\`\`\`${ping}ms\`\`\``,
          inline: true,
        },
        {
          name: "🌐 Latencia de la API",
          value: `\`\`\`${apiPing}ms\`\`\``,
          inline: true,
        },
        {
          name: "📈 Estado de Conexión",
          value: `${pingEmoji} \`${pingStatus}\``,
          inline: true,
        }
      )

    // Agregar información adicional si está disponible
    if (location.isp && location.isp !== "Desconocido") {
      finalEmbed.addFields({
        name: "🏢 Proveedor",
        value: `\`\`\`${location.isp}\`\`\``,
        inline: false,
      })
    }

    if (location.timezone && location.timezone !== "UTC") {
      finalEmbed.addFields({
        name: "🕐 Zona Horaria",
        value: `\`\`\`${location.timezone}\`\`\``,
        inline: true,
      })
    }

    finalEmbed
      .setFooter({
        text: `🚀 Bot funcionando desde ${location.city !== "Desconocida" ? location.city : "ubicación desconocida"}`,
        iconURL: client.user.displayAvatarURL(),
      })
      .setTimestamp()

    await sent.edit({ embeds: [finalEmbed] })
  },

  async slashExecute(interaction, client) {
    // Responder inicialmente
    await interaction.reply({
      embeds: [
        new EmbedBuilder()
          .setColor("#00D4FF")
          .setTitle("🏓 Calculando ping...")
          .setDescription("⏳ Midiendo latencia y detectando ubicación...")
          .setTimestamp(),
      ],
    })

    // Obtener ubicación
    const location = await this.getLocation()

    // Calcular ping
    const ping = Date.now() - interaction.createdTimestamp
    const apiPing = Math.round(client.ws.ping)

    // Determinar color y emoji según la latencia
    let pingColor, pingEmoji, pingStatus
    if (apiPing < 100) {
      pingColor = "#00FF00"
      pingEmoji = "🟢"
      pingStatus = "Excelente"
    } else if (apiPing < 200) {
      pingColor = "#FFFF00"
      pingEmoji = "🟡"
      pingStatus = "Bueno"
    } else if (apiPing < 300) {
      pingColor = "#FF8000"
      pingEmoji = "🟠"
      pingStatus = "Regular"
    } else {
      pingColor = "#FF0000"
      pingEmoji = "🔴"
      pingStatus = "Lento"
    }

    // Formatear ubicación
    const flag = this.getCountryFlag(location.countryCode)
    const locationText = location.city !== "Desconocida" 
      ? `${flag} ${location.city}, ${location.region}, ${location.country}`
      : `${flag} Ubicación no detectada`

    const finalEmbed = new EmbedBuilder()
      .setColor(pingColor)
      .setTitle("🏓 Pong!")
      .setDescription("📊 **Información de Latencia y Ubicación**")
      .addFields(
        {
          name: "📍 Ubicación del Bot",
          value: `\`\`\`${locationText}\`\`\``,
          inline: false,
        },
        {
          name: "⚡ Latencia del Bot",
          value: `\`\`\`${ping}ms\`\`\``,
          inline: true,
        },
        {
          name: "🌐 Latencia de la API",
          value: `\`\`\`${apiPing}ms\`\`\``,
          inline: true,
        },
        {
          name: "📈 Estado de Conexión",
          value: `${pingEmoji} \`${pingStatus}\``,
          inline: true,
        }
      )

    // Agregar información adicional si está disponible
    if (location.isp && location.isp !== "Desconocido") {
      finalEmbed.addFields({
        name: "🏢 Proveedor",
        value: `\`\`\`${location.isp}\`\`\``,
        inline: false,
      })
    }

    if (location.timezone && location.timezone !== "UTC") {
      finalEmbed.addFields({
        name: "🕐 Zona Horaria",
        value: `\`\`\`${location.timezone}\`\`\``,
        inline: true,
      })
    }

    finalEmbed
      .setFooter({
        text: `🚀 Bot funcionando desde ${location.city !== "Desconocida" ? location.city : "ubicación desconocida"}`,
        iconURL: client.user.displayAvatarURL(),
      })
      .setTimestamp()

    await interaction.editReply({ embeds: [finalEmbed] })
  },
}