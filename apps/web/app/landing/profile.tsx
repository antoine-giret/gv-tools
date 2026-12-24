// The summits of the stage, one per section of the page. Percentages of the width and height
const summits = [
  { x: 10, y: 34, id: 'statistiques', label: 'Statistiques' },
  { x: 25, y: 24, id: 'heatmap', label: 'Heatmap' },
  { x: 41, y: 45, id: 'traces', label: 'Traces' },
  { x: 58, y: 37, id: 'voyages', label: 'Voyages' },
  { x: 75, y: 56, id: 'forfait', label: 'Forfait mobilités' },
  { x: 91, y: 30, id: 'application', label: 'Application' },
];

const highest = Math.max(...summits.map(({ y }) => y));

// The road between the summits
const road = [
  [0, 12],
  [3, 16],
  [5, 15],
  [8, 28],
  [13, 27],
  [16, 14],
  [19, 13],
  [22, 19],
  [28, 20],
  [31, 15],
  [35, 24],
  [38, 38],
  [44, 39],
  [47, 27],
  [50, 22],
  [54, 31],
  [61, 32],
  [64, 21],
  [67, 26],
  [71, 44],
  [73, 48],
  [78, 46],
  [81, 31],
  [84, 18],
  [88, 22],
  [94, 26],
  [97, 17],
  [100, 14],
];

const points = [...road, ...summits.map(({ x, y }) => [x, y])]
  .sort(([a], [b]) => (a as number) - (b as number))
  .map(([x, y]) => `${x},${100 - (y as number)}`)
  .join(' ');

export function ProfileShape({ className = '' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={`absolute inset-0 size-full ${className}`}
      preserveAspectRatio="none"
      viewBox="0 0 100 100"
    >
      {/* On the home page, the color of the section below, which the profile stands on */}
      <polygon fill="#047857" points={`0,100 ${points} 100,100`} />
    </svg>
  );
}

export function Profile() {
  return (
    <nav aria-label="Fonctionnalités" className="relative h-80 md:h-96">
      <ProfileShape className="motion-safe:animate-[ride_1.4s_ease-out]" />
      <ul>
        {summits.map(({ x, y, id, label }) => (
          <li
            className="absolute flex -translate-x-1/2 flex-col items-center"
            key={id}
            style={{ left: `${x}%`, bottom: `calc(${y}% - 0.5rem)` }}
          >
            <a
              className="group flex flex-col items-center gap-2 rounded-md px-1 outline-offset-2 outline-accent focus-visible:outline-2"
              href={`#${id}`}
            >
              <span className="rotate-180 font-display text-lg font-semibold whitespace-nowrap underline-offset-4 [writing-mode:vertical-rl] group-hover:underline md:text-xl">
                {label}
              </span>
              <span aria-hidden="true" className="h-5 w-px bg-foreground" />
              <span
                aria-hidden="true"
                className={`-mt-2 size-4 rounded-full border-2 border-foreground ${y === highest ? 'bg-record' : 'bg-background'}`}
              />
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
