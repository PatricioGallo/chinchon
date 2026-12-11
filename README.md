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
- Chincoins (como las trucoins): contra la máquina, al ganar, 2 a 5 según el límite + 1 por rival de más
  (tope 50 por día); online en mesas públicas, 12 por ganar (+2 por rival de más) y 3 por terminar. Las calcula la
  base (`chinchon_award`, y el trigger de resultados para online). Al terminar se muestran los puntos y las chincoins.
- Colección y tienda (como en el Trucazo): barajas (otro dorso, `public/naipes/dorso-*.svg`) y mesas (`MesaDecor`).
  De regalo: baraja clásica y mesas clásica y bar; la baraja de Navidad, para todos hasta el 8 de enero.
  En la tienda, con chincoins y a los mismos precios del Trucazo: 5 barajas (1000) y 6 mesas (400 y 600).
  Contra la máquina se usa lo que elegiste; online, lo de quien creó la sala. Base: `chinchon_items`,
  `chinchon_shop`, `chinchon_buy` y `profiles.chinchon_collection` (con un trigger que solo deja elegir lo tuyo).
- Mesas privadas: con amigos invitados o por código; la compu completa si falta alguien.
- Mesas públicas: aparecen en la lista de mesas abiertas, hasta 6 jugadores y sin compu. Con dos ya se arranca.
  Antes de sentarse se ve quién está y cuántos puntos lleva cada uno. Quien se sienta con la partida empezada
  entra en la mano siguiente con el puntaje del que más tiene. Quien se levanta (o no juega 3 veces seguidas) deja
  el lugar libre y cuenta como abandono.
- Jugadores de la casa: los mismos 50 del Trucazo (`truco_bots` → `chinchon_bots`, ver `supabase/bots_from_truco.sql`),
  con un historial de chinchón propio. Los juega el servidor. Un trabajo programado (`chinchon-casa`, cada 30 s)
  mantiene entre 8 y 12 mesas en la lista y cierra partidas trabadas.
- Mesas públicas de personas con menos de 4 jugadores: la casa las completa hasta 4. Mientras se espera se sientan
  algunos (hasta 2 o 3, el primero a los 20-45 s); con la partida empezada se suma otro cada 1 a 3 minutos
  (entra en la mano siguiente con el puntaje del que más tiene).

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
