// Label + input + error message, so every form looks and behaves the same.
export default function Field({ label, name, error, hint, as = 'input', children, ...props }) {
  const Control = as;
  const describedBy = error ? `${name}-error` : hint ? `${name}-hint` : undefined;

  return (
    <div className={`field${error ? ' field-invalid' : ''}`}>
      <label htmlFor={name}>{label}</label>
      {children || (
        <Control id={name} name={name} aria-invalid={Boolean(error)} aria-describedby={describedBy} {...props} />
      )}
      {error ? (
        <p className="field-error" id={`${name}-error`}>{error}</p>
      ) : (
        hint && <p className="field-hint" id={`${name}-hint`}>{hint}</p>
      )}
    </div>
  );
}
