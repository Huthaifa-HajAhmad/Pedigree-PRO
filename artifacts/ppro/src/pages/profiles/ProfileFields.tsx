/** A label above a value. The value is a text input while editing, and plain text otherwise. */
export function ProfileTextField({ id, label, editing, value, onChange, placeholder, text }: {
  id: string;
  label: string;
  editing: boolean;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  text: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
        {label}
      </label>
      {editing ? (
        <input
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full bg-muted border border-border rounded-md px-3 py-2 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 transition-colors"
          placeholder={placeholder}
        />
      ) : (
        <p className="text-sm text-foreground">{text}</p>
      )}
    </div>
  );
}

export function ProfileCreated({ createdAt }: { createdAt: string }) {
  return (
    <div>
      <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
        Created
      </span>
      <p className="text-xs text-muted-foreground">
        {new Date(createdAt).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" })}
      </p>
    </div>
  );
}
