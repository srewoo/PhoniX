/** The clothes a child earns with stars, fitted to the owl in Owl.tsx (same 120 by 120 drawing). */
interface Props { readonly items: readonly string[] }

/** What the owl wears while it teaches (welcome pages, lesson guide). The child's own owl still earns its glasses with stars. */
export const TEACHER: readonly string[] = ['glasses-round', 'pointer'];

/** Things that sit behind the owl: drawn before its body. */
export function OwlItemsBehind({ items }: Props) {
  return (
    <g>
      {items.includes('perch-branch') && (
        <g data-item="perch-branch">
          <path d="M8 113 Q60 107 112 112" stroke="#A9784F" strokeWidth="7" strokeLinecap="round" fill="none" />
          <path d="M100 110 Q103 101 113 101 Q112 110 100 110Z" fill="#7DBE8F" />
        </g>
      )}
      {items.includes('cape-butter') && <path data-item="cape-butter" d="M30 66 Q6 82 5 106 Q18 112 30 106 L90 106 Q102 112 115 106 Q114 82 90 66Z" fill="#EBCB6B" />}
    </g>
  );
}

export function OwlItems({ items }: Props) {
  return (
    <g>
      {items.includes('cape-butter') && <path data-item="cape-collar" d="M31 80 Q60 97 89 80" stroke="#EBCB6B" strokeWidth="6" strokeLinecap="round" fill="none" />}
      {items.includes('scarf-mint') && (
        <g data-item="scarf-mint">
          <path d="M70 88 L81 85 L84 104 Q78 108 72 105Z" fill="#6FB48E" />
          <path d="M29 78 Q60 90 91 78 Q94 84 90 89 Q60 101 30 89 Q26 84 29 78Z" fill="#8CCBA8" />
        </g>
      )}
      {items.includes('hat-acorn') && (
        <g data-item="hat-acorn" transform="translate(6 -1.5) scale(0.9)">
          <path d="M60 11 Q59 6 63 3" stroke="#8A5D3B" strokeWidth="4" strokeLinecap="round" fill="none" />
          <path d="M36 29 Q38 9 60 9 Q82 9 84 29 Q60 36 36 29Z" fill="#B07A4F" />
          <path d="M36 29 Q60 36 84 29" stroke="#8A5D3B" strokeWidth="4" strokeLinecap="round" fill="none" />
        </g>
      )}
      {items.includes('glasses-round') && (
        <g data-item="glasses-round" fill="none" stroke="#3D2C2E" strokeWidth="3.4" strokeLinecap="round">
          <path d="M24 45 L13 42 M96 45 L107 42 M58 45 Q60 43 62 45" />
          <circle cx="42" cy="48" r="17" /><circle cx="78" cy="48" r="17" />
          <path d="M30 53 L37 37 M66 53 L73 37" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="3" />
        </g>
      )}
      {items.includes('bow-peach') && (
        <g data-item="bow-peach" transform="translate(0 3)" fill="#E9A07F">
          <path d="M60 86 Q50 76 45 80 Q42 86 45 92 Q50 96 60 86Z M60 86 Q70 76 75 80 Q78 86 75 92 Q70 96 60 86Z" />
          <circle cx="60" cy="86" r="4" fill="#CF7F5E" />
        </g>
      )}
      {items.includes('crown-leaf') && (
        <g data-item="crown-leaf" transform="translate(6 -1.5) scale(0.9)" fill="#7DBE8F">
          <path d="M37 28 Q35 14 44 9 Q52 17 49 29Z M83 28 Q85 14 76 9 Q68 17 71 29Z" />
          <path d="M50 29 Q46 11 60 4 Q74 11 70 29Z" fill="#69AB7C" />
          <path d="M36 28 Q60 35 84 28" stroke="#5B9A6D" strokeWidth="4" strokeLinecap="round" fill="none" />
        </g>
      )}
      {items.includes('lantern') && (
        <g data-item="lantern">
          <path d="M97 86 Q104 76 109 88" stroke="#8A5D3B" strokeWidth="2.5" strokeLinecap="round" fill="none" />
          <rect x="99" y="87" width="17" height="20" rx="5" fill="#8A5D3B" />
          <rect x="102" y="90.5" width="11" height="13" rx="3.5" fill="#FBE59A" />
          <path d="M107.5 93 Q112 98 107.5 101.5 Q103 98 107.5 93Z" fill="#E9A15B" />
        </g>
      )}
    </g>
  );
}
