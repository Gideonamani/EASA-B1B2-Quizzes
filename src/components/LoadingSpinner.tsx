interface Props {
  label?: string
}

/** Small inline spinner. The label is announced to screen readers only. */
export default function LoadingSpinner({ label = 'Loading' }: Props) {
  return (
    <span role="status">
      <span className="spinner" aria-hidden="true" />
      <span className="visually-hidden">{label}</span>
    </span>
  )
}
