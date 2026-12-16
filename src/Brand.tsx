export function Compass({
  light = false,
  mono = false,
}: {
  light?: boolean;
  mono?: boolean;
}) {
  const edge = light ? "#b9c4cf" : "#344c65",
    bg = light ? "#0b192c" : "#f5f7fa";
  return (
    <svg aria-hidden="true" viewBox="0 0 100 100" width="1em" height="1em">
      <circle
        cx="50"
        cy="50"
        r="38"
        fill="none"
        stroke={edge}
        strokeWidth="2.6"
      />
      <path
        d="M50 0 60 50 50 100 40 50Z"
        fill={mono ? "white" : "#921f32"}
        stroke={bg}
        strokeWidth="1.6"
      />
      <path
        d="M0 50 50 41 100 50 50 59Z"
        fill={light ? "white" : "#344c65"}
        stroke={bg}
        strokeWidth="1.6"
      />
      <path d="M50 41 59 50 50 59 41 50Z" fill="#0b192c" />
    </svg>
  );
}
export function Brand({ light = false }: { light?: boolean }) {
  return (
    <span className="polarisWord" aria-label="POLARIS" role="img">
      P<Compass light={light} mono={light} />
      LARIS
    </span>
  );
}
