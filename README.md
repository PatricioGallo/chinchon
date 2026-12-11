# Chinchonazo

Chinchón argentino para el celular, en la misma línea que el Trucazo: contra la máquina (sin conexión) u online con amigos.
Comparte cuentas y amigos con el Trucazo y el Sudoku (misma base de Supabase). Se entra con usuario y contraseña o con Google.

- Mazo de 50 cartas (48 + 2 comodines), de 2 a 6 jugadores, a 100 puntos.
- No se puede cortar hasta que todos jugaron al menos un turno en la mano.
- Se corta con 5 o menos sueltos; menos diez con todo combinado; chinchón gana la partida.
- Al cortar, los demás pegan cartas a las combinaciones de quien cortó.
- Reenganche una vez por jugador, con el puntaje más alto de los que siguen.
- Ranking (online contra personas): ganar = 10 por rival vencido, +10 con chinchón, +5 sin reengancharse;
  terminar perdiendo = 1; abandonar = 0. Máximo 3 victorias por día contra el mismo rival. Global o entre amigos (histórico).
- Niveles: 12, como las cartas de un palo (el nivel N se muestra con el N de oro), de Mirón a Chinchón.
  Salen de los puntos históricos; cada escalón cuesta 1,4 veces el anterior (ver `src/server/levels.js`).
  Se ven todos (con cuántos puntos pide cada uno) en Ranking → Niveles, desde el inicio y tocando el nivel en un perfil.
- Perfiles como en el Trucazo: amigos, bio y redes (`chinchon_bio`, `chinchon_links`), nivel, estadísticas y amistad.
  Tocando a cualquier jugador (ranking, amigos, mesas) se abre su perfil. Perfil privado con `chinchon_private`.
- Configuración como en el Trucazo: Perfil, Cuenta (datos, Google, mail, contraseña), Privacidad, App y Ayuda (reportes a `truco_reports` con game = 'chinchonazo').
- Mesas privadas: con amigos invitados o por código; la compu completa si falta alguien.
- Mesas públicas: aparecen en la lista de mesas abiertas, hasta 6 jugadores y sin compu. Con dos ya se arranca.
  Antes de sentarse se ve quién está y cuántos puntos lleva cada uno. Quien se sienta con la partida empezada
  entra en la mano siguiente con el puntaje del que más tiene. Quien se levanta (o no juega 3 veces seguidas) deja
  el lugar libre y cuenta como abandono.
- 50 jugadores de la casa (`supabase/bots_seed.sql`): los juega el servidor. Un trabajo programado (`bots_tick`,
  cada 30 s) mantiene entre 8 y 12 mesas en la lista, se sienta con quien espera solo y cierra partidas trabadas.

## Desarrollo

```
npm install
npm run dev:mock   # sin Supabase, con servidor simulado
npm test
```

La función del servidor está en `supabase/functions/chinchon` (usa `src/server` y `src/engine`).
Las tablas, en `supabase/schema.sql`.

Naipes: los mismos del Trucazo, dibujos de Basquetteur (CC BY-SA 3.0); el comodín es propio. Ver `public/naipes/LICENCIA.txt`.
Términos y privacidad: `public/terminos.html` y `public/privacidad.html`.

Para entrar con Google, la dirección donde se publique la app tiene que estar en Supabase → Authentication → URL Configuration → Redirect URLs.
