function ForgeScene({ active = true }: { active?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      className={`forge-scene ${active ? '' : 'is-paused'}`}
      viewBox="0 0 640 640"
      fill="none"
      focusable="false"
    >
      <defs>
        <radialGradient id="forge-aura-gradient">
          <stop stopColor="var(--land-accent)" stopOpacity=".28" />
          <stop offset=".58" stopColor="#b966e6" stopOpacity=".11" />
          <stop offset="1" stopColor="#b966e6" stopOpacity="0" />
        </radialGradient>
        <linearGradient
          id="forge-core-gradient"
          x1="218"
          y1="214"
          x2="410"
          y2="424"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#fff" stopOpacity=".96" />
          <stop offset=".28" stopColor="var(--land-accent)" />
          <stop offset=".74" stopColor="#9869e7" />
          <stop offset="1" stopColor="#472d8e" />
        </linearGradient>
        <linearGradient
          id="forge-facet-gradient"
          x1="300"
          y1="270"
          x2="372"
          y2="386"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#fff" stopOpacity=".74" />
          <stop offset="1" stopColor="#c4a3ff" stopOpacity=".08" />
        </linearGradient>
        <linearGradient id="forge-node-gradient" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#fff" />
          <stop offset=".46" stopColor="#d8b9ff" />
          <stop offset="1" stopColor="#8b66ed" />
        </linearGradient>
        <filter
          id="forge-soft-glow"
          x="100"
          y="100"
          width="440"
          height="440"
          colorInterpolationFilters="sRGB"
          filterUnits="userSpaceOnUse"
        >
          <feGaussianBlur stdDeviation="24" />
        </filter>
        <filter
          id="forge-core-shadow"
          x="204"
          y="208"
          width="232"
          height="244"
          colorInterpolationFilters="sRGB"
          filterUnits="userSpaceOnUse"
        >
          <feDropShadow
            dx="0"
            dy="18"
            stdDeviation="16"
            floodColor="#7656d9"
            floodOpacity=".28"
          />
        </filter>
      </defs>

      <circle
        className="forge-aura"
        cx="320"
        cy="320"
        r="188"
        fill="url(#forge-aura-gradient)"
        filter="url(#forge-soft-glow)"
      />

      <g className="forge-orbit forge-orbit-wide" transform="rotate(-28 320 320)">
        <ellipse
          cx="320"
          cy="320"
          rx="244"
          ry="108"
          stroke="var(--land-accent)"
          strokeOpacity=".56"
        />
        <path
          d="M94 275c55-37 116-56 183-59"
          stroke="url(#forge-node-gradient)"
          strokeOpacity=".78"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="92" cy="320" r="5" fill="#f2b66d" />
      </g>

      <g className="forge-orbit forge-orbit-mid" transform="rotate(57 320 320)">
        <ellipse
          cx="320"
          cy="320"
          rx="202"
          ry="72"
          stroke="#8e9cff"
          strokeOpacity=".52"
        />
        <circle cx="518" cy="320" r="4.5" fill="#94a5ff" />
      </g>

      <g className="forge-orbit forge-orbit-deep" transform="rotate(-72 320 320)">
        <ellipse
          cx="320"
          cy="320"
          rx="154"
          ry="48"
          stroke="#e28bd8"
          strokeOpacity=".52"
        />
        <circle cx="320" cy="272" r="3.5" fill="#e28bd8" />
      </g>

      <g className="forge-satellite-field">
        <g className="forge-satellite forge-satellite-one" transform="translate(126 196)">
          <path d="m0-17 16 17L0 17-16 0z" fill="url(#forge-node-gradient)" />
          <path d="m0-17 16 17H0z" fill="#fff" fillOpacity=".42" />
          <circle cy="31" r="3.5" fill="#c7b5ff" />
        </g>
        <g className="forge-satellite forge-satellite-two" transform="translate(512 426)">
          <path
            d="m0-13 13 13L0 13-13 0z"
            fill="#111322"
            stroke="#9b8aff"
            strokeWidth="1.5"
          />
          <path d="m0-13 13 13H0z" fill="#9c7cff" fillOpacity=".72" />
          <circle cy="25" r="3" fill="#8e9cff" />
        </g>
        <g
          className="forge-satellite forge-satellite-three"
          transform="translate(458 152)"
        >
          <path d="m0-10 10 10L0 10-10 0z" fill="url(#forge-node-gradient)" />
          <circle cy="20" r="2.8" fill="#f2b66d" />
        </g>
        <circle className="forge-particle" cx="176" cy="478" r="3" fill="#8c9aff" />
        <circle
          className="forge-particle forge-particle-late"
          cx="476"
          cy="510"
          r="2.5"
          fill="#d98bdb"
        />
      </g>

      <g className="forge-core-bob" filter="url(#forge-core-shadow)">
        <path
          d="m320 222 91 54-12 104-79 48-79-48-12-104z"
          fill="url(#forge-core-gradient)"
          stroke="#fff"
          strokeOpacity=".72"
          strokeWidth="2"
        />
        <path d="m320 222 1 206-79-48-12-104z" fill="#fff" fillOpacity=".16" />
        <path d="m320 222 91 54-91 42-91-42z" fill="url(#forge-facet-gradient)" />
        <path d="m320 318 91-42-12 104-79 48z" fill="#fff" fillOpacity=".1" />
        <path
          d="m229 276 91 42 91-42M241 380l79-62 79 62"
          stroke="#fff"
          strokeOpacity=".45"
          strokeWidth="1.2"
        />
        <path
          d="m263 256 57-34 57 34"
          stroke="#fff"
          strokeOpacity=".64"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <circle cx="289" cy="274" r="5" fill="#fff" fillOpacity=".7" />
      </g>
    </svg>
  );
}

export default ForgeScene;
