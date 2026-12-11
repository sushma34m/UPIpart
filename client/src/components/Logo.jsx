export default function Logo({ size = 40, className = '' }) {
  return (
    <div
      style={{ width: size, height: size, borderRadius: size * 0.3 }}
      className={`grid place-items-center bg-gradient-to-br from-[#4285f4] to-[#1a73e8] text-white shadow-float ${className}`}
      aria-hidden="true"
    >
      <span style={{ fontSize: size * 0.52 }} className="font-bold leading-none">
        ₹
      </span>
    </div>
  );
}
