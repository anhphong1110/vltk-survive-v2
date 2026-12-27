export function TitleArt() {
  return (
    <svg class="title-art" viewBox="0 0 320 320" aria-hidden="true">
      <circle cx="232" cy="74" r="34" style="fill: var(--art-moon)" opacity="0.85" />
      <path d="M0 250 90 110l50 70 42-52 138 122v70H0Z" style="fill: var(--art-ridge-far)" />
      <path d="M0 280 62 200l48 46 70-86 70 92 70-40v108H0Z" style="fill: var(--art-ridge-near)" />
      <path d="M0 296q80-30 160 0t160 0v24H0Z" style="fill: var(--art-mist)" opacity="0.35" />
      <path
        d="M34 320V150M54 320V188M300 320V170"
        style="stroke: var(--art-bamboo)"
        stroke-width="5"
        opacity="0.55"
      />
    </svg>
  );
}
