// El logo "Chinchonazo", en la misma línea que el del Trucazo.
export default function Logo({ small = false }) {
  return (
    <h1 className={`title title-long ${small ? 'title-small' : ''}`} aria-label="Chinchonazo">
      <span className="title-t" aria-hidden="true">
        C
      </span>
      <span aria-hidden="true">hinchonazo</span>
    </h1>
  )
}
