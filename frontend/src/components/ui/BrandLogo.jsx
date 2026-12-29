export default function BrandLogo({ size = 28, className = '' }) {
  return (
    <div
      style={{ width: size, height: size }}
      className={`shrink-0 rounded-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center overflow-hidden ${className}`}
    >
      <img
        src="/logo.png"
        alt="FraudNet AI Logo"
        className="w-full h-full object-contain scale-125 select-none"
        draggable={false}
      />
    </div>
  );
}
