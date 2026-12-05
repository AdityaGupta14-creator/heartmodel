const VARIANTS = {
  neutral: 'bg-[#eef2ff] text-[#3a3f6b] border-[#d3dbf7]',
  blue: 'bg-[#eef2ff] text-[#3b42a6] border-[#cbd4f6]',
  orange: 'bg-[#fff2ec] text-[#c83e0e] border-[#ffd6c4]',
  teal: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  warning: 'bg-amber-50 text-amber-800 border-amber-200',
  danger: 'bg-rose-50 text-rose-700 border-rose-200',
};

export default function StatusBadge({ variant = 'neutral', children, dot = false, className = '' }) {
  const styles = VARIANTS[variant] || VARIANTS.neutral;
  const dotColors = {
    neutral: 'bg-[#646b8a]',
    blue: 'bg-[#4f5bd5]',
    orange: 'bg-[#ec531c]',
    teal: 'bg-emerald-500',
    success: 'bg-emerald-500',
    warning: 'bg-amber-500',
    danger: 'bg-rose-500',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${styles} ${className}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${dotColors[variant] || dotColors.neutral}`} />}
      {children}
    </span>
  );
}
