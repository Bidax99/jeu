// Logo original du jeu : une étoile-écusson et le titre en dégradé.
export function Logo({ small = false }: { small?: boolean }) {
  return (
    <div className={small ? 'logo logo--small' : 'logo'}>
      <svg viewBox="0 0 64 64" className="logo__icon" aria-hidden="true">
        <defs>
          <linearGradient id="logo-g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffd27a" />
            <stop offset="1" stopColor="#ff5e7a" />
          </linearGradient>
        </defs>
        <path
          d="M32 4 39 22 58 24 44 37 48 56 32 46 16 56 20 37 6 24 25 22Z"
          fill="url(#logo-g)"
          stroke="#2a1b47"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <circle cx="26" cy="27" r="3" fill="#fff" opacity="0.8" />
      </svg>
      <h1 className="logo__title">
        Atelier <span>des</span> Héros
      </h1>
    </div>
  );
}
