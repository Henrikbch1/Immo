/** Bildmarke (ADR 0012): kleines Haus in Karmin, Tür ausgespart. */
export function Signet({ groesse = 24 }: { groesse?: number }) {
  return (
    <svg
      aria-hidden
      width={groesse}
      height={groesse}
      viewBox="0 0 24 24"
      className="shrink-0 text-karmin"
      fill="currentColor"
    >
      <path d="M12 2.5 22 10.5V22h-7.5v-6.5h-5V22H2V10.5Z" />
    </svg>
  );
}
