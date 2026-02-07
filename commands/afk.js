const { SlashCommandBuilder, EmbedBuilder } = require("discord.js")
const { setAfk, isAfk, getAfkInfo, formatTimeSince } = require("../utils/afkManager")

console.log("🔧 [DEBUG] Comando AFK cargado, importando funciones...")
console.log("🔧 [DEBUG] setAfk:", typeof setAfk)
console.log("🔧 [DEBUG] isAfk:", typeof isAfk)
console.log("🔧 [DEBUG] getAfkInfo:", typeof getAfkInfo)
console.log("🔧 [DEBUG] formatTimeSince:", typeof formatTimeSince)

module.exports = {
  name: "afk",
  description: "Establece tu estado como AFK (Away From Keyboard)",
  cooldown: 10,
  data: new SlashCommandBuilder()
    .setName("afk")
    .setDescription("Establece tu estado como AFK (Away From Keyboard)")
    .addStringOption((option) => 
      option.setName("razón")
        .setDescription("Razón por la que estarás AFK")
        .setRequired(false)
    ),

  async execute(message, args, client) {
    console.log("🚀 [DEBUG] ==== EJECUTANDO COMANDO AFK ====")
    console.log("🚀 [DEBUG] Usuario:", message.author.tag)
    console.log("🚀 [DEBUG] Servidor:", message.guild?.name)
    console.log("🚀 [DEBUG] Argumentos:", args)
    console.log("🚀 [DEBUG] Canal:", message.channel.name)
    console.log("🚀 [DEBUG] Permisos del bot:", message.channel.permissionsFor(client.user).toArray())
    
    try {
      console.log(`[AFK] Comando ejecutado por ${message.author.tag}`)
      
      // Verificar si el usuario ya está AFK
      console.log("🔍 [DEBUG] Verificando si ya está AFK...")
      const isUserAfk = isAfk(message.guild.id, message.author.id)
      console.log("🔍 [DEBUG] Resultado isAfk:", isUserAfk)
      
      if (isUserAfk) {
        console.log("🔄 [DEBUG] Usuario ya está AFK, obteniendo info...")
        const afkInfo = getAfkInfo(message.guild.id, message.author.id)
        console.log("🔄 [DEBUG] Info AFK:", afkInfo)
        const timeSince = formatTimeSince(afkInfo.stamp)
        console.log("🔄 [DEBUG] Tiempo desde:", timeSince)
        
        const embed = new EmbedBuilder()
          .setColor("#FFA500")
          .setDescription(`🔄 **Ya estás AFK** desde hace ${timeSince}`)
          .addFields(
            { name: "📝 Razón", value: afkInfo.message, inline: true },
            { name: "💡 Para quitar AFK", value: "Escribe en cualquier canal para desactivarlo automáticamente", inline: true }
          )
          .setFooter({ text: "El AFK se quita automáticamente al escribir en cualquier canal" })
        
        console.log("🔄 [DEBUG] Enviando respuesta de 'ya AFK'...")
        try {
          const sentMessage = await message.channel.send({ embeds: [embed] })
          console.log("✅ [DEBUG] Mensaje 'ya AFK' enviado exitosamente:", sentMessage.id)
        } catch (sendError) {
          console.error("❌ [ERROR] Error al enviar mensaje 'ya AFK':", sendError)
          await message.reply("🔄 **Ya estás AFK** desde hace " + timeSince)
        }
        return
      }
      
      // Establecer el estado AFK
      const reason = args.join(" ") || "No se especificó razón"
      console.log(`[AFK] Estableciendo AFK para ${message.author.tag} con razón: ${reason}`)
      console.log("📝 [DEBUG] Llamando a setAfk...")
      
      const success = setAfk(message.guild.id, message.author.id, reason)
      console.log("📝 [DEBUG] Resultado setAfk:", success)
      
      if (!success) {
        console.error(`[AFK] Error al establecer AFK para ${message.author.tag}`)
        return message.reply("[❌] Ha ocurrido un error al establecer tu estado AFK. Por favor, inténtalo de nuevo más tarde.")
      }
      
      console.log(`[AFK] AFK establecido exitosamente para ${message.author.tag}`)
      
      // ESTABLECER NICKNAME [AFK]
      try {
        const member = await message.guild.members.fetch(message.author.id)
        const currentNickname = member.nickname || message.author.username
        
        // Solo agregar [AFK] si no lo tiene ya
        if (!currentNickname.startsWith('[AFK] ')) {
          const afkNickname = `[AFK] ${currentNickname}`
          await member.setNickname(afkNickname, 'AFK activado')
          console.log(`✅ [AFK] Nickname establecido para ${message.author.tag}: ${afkNickname}`)
        }
      } catch (nickError) {
        console.error(`❌ [ERROR] No se pudo establecer nickname AFK para ${message.author.tag}:`, nickError)
        // Continuar aunque falle el nickname
      }
      
      // EMBED BONITO para el estado AFK
      const afkEmbed = new EmbedBuilder()
        .setColor("#FFA500")
        .setTitle("🔄 Estado AFK Activado")
        .setDescription(`${message.author} ahora está **AFK** (Away From Keyboard)`)
        .addFields(
          { name: "📝 Razón", value: reason, inline: true },
          { name: "⏰ Activado", value: `<t:${Math.floor(Date.now() / 1000)}:F>`, inline: true },
          { name: "💡 Para quitar AFK", value: "Escribe en cualquier canal para desactivarlo", inline: false }
        )
        .setThumbnail(message.author.displayAvatarURL({ dynamic: true }))
        .setFooter({ text: "El AFK se quita al escribir en cualquier canal" })
        .setTimestamp()
      
      console.log("🎨 [DEBUG] Enviando embed de AFK activado...")
      try {
        const sentMessage = await message.channel.send({ embeds: [afkEmbed] })
        console.log("✅ [DEBUG] Embed de AFK enviado exitosamente:", sentMessage.id)
        console.log("✅ [DEBUG] AFK establecido y mensaje enviado exitosamente")
      } catch (sendError) {
        console.error("❌ [ERROR] Error al enviar embed de AFK:", sendError)
        console.error("❌ [ERROR] Stack trace:", sendError.stack)
        
        // Fallback: enviar mensaje simple
        try {
          const fallbackMessage = await message.channel.send(`✅ **AFK ACTIVADO**\n📝 Razón: ${reason}\n⏰ Activado: <t:${Math.floor(Date.now() / 1000)}:F>`)
          console.log("✅ [DEBUG] Mensaje fallback enviado:", fallbackMessage.id)
        } catch (fallbackError) {
          console.error("❌ [ERROR] Error al enviar mensaje fallback:", fallbackError)
          await message.reply("✅ **AFK ACTIVADO** - " + reason)
        }
      }
      
    } catch (error) {
      console.error("❌ [ERROR] Error en comando AFK:", error)
      console.error("❌ [ERROR] Stack trace:", error.stack)
      return message.reply("[❌] Ha ocurrido un error inesperado. Por favor, inténtalo de nuevo.")
    }
  },

  async slashExecute(interaction, client) {
    console.log("🚀 [DEBUG] ==== EJECUTANDO SLASH AFK ====")
    console.log("🚀 [DEBUG] Usuario:", interaction.user.tag)
    console.log("🚀 [DEBUG] Servidor:", interaction.guild?.name)
    
    try {
      console.log(`[AFK] Slash command ejecutado por ${interaction.user.tag}`)
      
      // Verificar si el usuario ya está AFK
      if (isAfk(interaction.guild.id, interaction.user.id)) {
        const afkInfo = getAfkInfo(interaction.guild.id, interaction.user.id)
        const timeSince = formatTimeSince(afkInfo.stamp)
        
        const embed = new EmbedBuilder()
          .setColor("#FFA500")
          .setDescription(`🔄 **Ya estás AFK** desde hace ${timeSince}`)
          .addFields(
            { name: "📝 Razón", value: afkInfo.message, inline: true },
            { name: "💡 Para quitar AFK", value: "Escribe en cualquier canal para desactivarlo automáticamente", inline: true }
          )
          .setFooter({ text: "El AFK se quita automáticamente al escribir en cualquier canal" })
        
        return interaction.reply({ embeds: [embed], ephemeral: true })
      }
      
      // Establecer el estado AFK
      const reason = interaction.options.getString("razón") || "No se especificó razón"
      console.log(`[AFK] Estableciendo AFK para ${interaction.user.tag} con razón: ${reason}`)
      
      const success = setAfk(interaction.guild.id, interaction.user.id, reason)
      
      if (!success) {
        console.error(`[AFK] Error al establecer AFK para ${interaction.user.tag}`)
        return interaction.reply({ 
          content: "[❌] Ha ocurrido un error al establecer tu estado AFK. Por favor, inténtalo de nuevo más tarde.", 
          ephemeral: true 
        })
      }
      
      console.log(`[AFK] AFK establecido exitosamente para ${interaction.user.tag}`)
      
      // ESTABLECER NICKNAME [AFK]
      try {
        const member = await interaction.guild.members.fetch(interaction.user.id)
        const currentNickname = member.nickname || interaction.user.username
        
        // Solo agregar [AFK] si no lo tiene ya
        if (!currentNickname.startsWith('[AFK] ')) {
          const afkNickname = `[AFK] ${currentNickname}`
          await member.setNickname(afkNickname, 'AFK activado')
          console.log(`✅ [AFK] Nickname establecido para ${interaction.user.tag}: ${afkNickname}`)
        }
      } catch (nickError) {
        console.error(`❌ [ERROR] No se pudo establecer nickname AFK para ${interaction.user.tag}:`, nickError)
        // Continuar aunque falle el nickname
      }
      
      // EMBED BONITO para el estado AFK
      const afkEmbed = new EmbedBuilder()
        .setColor("#FFA500")
        .setTitle("🔄 Estado AFK Activado")
        .setDescription(`${interaction.user} ahora está **AFK** (Away From Keyboard)`)
        .addFields(
          { name: "📝 Razón", value: reason, inline: true },
          { name: "⏰ Activado", value: `<t:${Math.floor(Date.now() / 1000)}:F>`, inline: true },
          { name: "💡 Para quitar AFK", value: "Escribe en cualquier canal para desactivarlo", inline: false }
        )
        .setThumbnail(interaction.user.displayAvatarURL({ dynamic: true }))
        .setFooter({ text: "El AFK se quita al escribir en cualquier canal" })
        .setTimestamp()
      
      await interaction.reply({ embeds: [afkEmbed] })
      
    } catch (error) {
      console.error("Error en comando AFK slash:", error)
      return interaction.reply({ 
        content: "[❌] Ha ocurrido un error inesperado. Por favor, inténtalo de nuevo.", 
        ephemeral: true 
      })
    }
  }
}