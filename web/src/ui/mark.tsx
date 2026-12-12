export function Mark({ size = 20 }: { size?: number }) {
  return (
    <svg className="mark" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M2 3h11.2L7.6 21H2z" fill="var(--left)" />
      <path d="M14.8 3H22v18H9.2z" fill="var(--right)" />
    </svg>
  );
}
