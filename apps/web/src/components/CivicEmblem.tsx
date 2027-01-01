/**
 * Original civic bridge-and-pillar mark for YojanaSetu.
 * It is deliberately not the National Emblem of India or any government seal.
 */
export function CivicEmblem() {
  return (
    <svg
      className="civic-emblem decorative"
      viewBox="0 0 48 48"
      width="44"
      height="44"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="2" y="2" width="44" height="44" rx="6" fill="#0B3D6F" />
      <rect x="2" y="2" width="44" height="4" rx="2" fill="#FF9933" />
      <rect x="2" y="42" width="44" height="4" rx="2" fill="#138808" />
      <path
        d="M8 27h32"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M11 27c2.5-6 7.5-9 13-9s10.5 3 13 9"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <rect x="11" y="30" width="4" height="8" rx="1" fill="#FFFFFF" />
      <rect x="22" y="30" width="4" height="8" rx="1" fill="#FFFFFF" />
      <rect x="33" y="30" width="4" height="8" rx="1" fill="#FFFFFF" />
      <rect x="8" y="38" width="32" height="2.5" rx="1" fill="#E2E8F0" />
    </svg>
  );
}
