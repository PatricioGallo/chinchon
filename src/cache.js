// Lo último que se mostró de cada pantalla (como en el Trucazo): al volver aparece al instante
// y se actualiza por detrás, sin el "Cargando…" cada vez. Vive mientras la app está abierta.
const store = new Map()
export const cached = (key) => store.get(key)
export const remember = (key, value) => (store.set(key, value), value)
