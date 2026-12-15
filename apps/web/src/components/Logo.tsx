export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden="true" focusable="false">
      <rect width="512" height="512" rx="112" fill="#0b5f73" />
      <circle cx="240" cy="240" r="122" fill="none" stroke="#fff" strokeWidth="44" />
      <path d="M300 300 L392 392" stroke="#fff" strokeWidth="44" strokeLinecap="round" />
      <rect x="188" y="196" width="104" height="22" rx="11" fill="#ffc94d" />
      <rect x="188" y="232" width="78" height="22" rx="11" fill="#fff" />
      <rect x="188" y="268" width="52" height="22" rx="11" fill="#fff" opacity="0.7" />
    </svg>
  );
}

export function Logo({ size = 32, inverted = false }: { size?: number; inverted?: boolean }) {
  return (
    <span className={`logo ${inverted ? "logo--inverted" : ""}`}>
      <LogoMark size={size} />
      <span className="logo__word">
        Queue<strong>Less</strong>
      </span>
    </span>
  );
}
