// One look for every form label: required fields get a red asterisk, and the form says what it means.
export const Req = () => <span aria-hidden="true" className="text-red-600 ml-1 font-sans text-sm font-bold leading-none normal-case">*</span>;

export const ReqNote = ({ className = "" }) => <p className={`text-xs text-zinc-500 ${className}`}><span aria-hidden="true" className="text-red-600 font-bold">*</span> Required</p>;

export function Field({ id, label, required, hint, className = "", children }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="chip text-zinc-500 block mb-1">{label}{required && <Req />}</label>
      {children}
      {hint && <p className="text-xs text-zinc-500 mt-1">{hint}</p>}
    </div>
  );
}
