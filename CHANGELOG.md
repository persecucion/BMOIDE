# CHANGELOG

## [NEW RELEASE BMO]

### Sistema de Bloqueo/Desbloqueo
- Implementado sistema de bloqueo/desbloqueo personalizado y recíproco.
- Solo usuarios con rol VIP o Booster pueden bloquear/desbloquear a otros.
- El bloqueo impide cualquier interacción de comandos (texto, slash) y botones entre usuarios bloqueados.
- Mensajes de éxito y error visualmente consistentes ([✅] y [❌]).
- Persistencia de bloqueos por usuario.

### Comandos
- Comandos `/block` y `/unblock` actualizados para permitir uso a Boosters además de VIPs.
- Mensajes de error y éxito actualizados para reflejar ambos roles.
- Integración de la lógica de bloqueo en todos los comandos de interacción relevantes.

### Postulaciones
- Menú de postulaciones reducido a dos opciones: Moderador y Podcaster/Eventista.
- Subcomando `/postulaciones aceptar` para enviar un embed bonito y configurable por DM a los usuarios aceptados.
- Mensaje de aceptación por DM totalmente personalizable desde el JSON.

### Ayuda
- Comandos `block` y `unblock` añadidos a la categoría de Interacción en el help.
- Descripción clara de su uso y requisitos de rol en el embed de ayuda.

--- 