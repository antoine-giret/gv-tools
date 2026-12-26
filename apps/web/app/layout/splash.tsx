const profile = '12,52 18,45 25,48 33,38 41,41 52,18 60,35 67,31 75,40 83,36 88,41';

// Takes over from the launch screen of Android: same color, and same logo at the same size and
// place as ic_launcher_foreground.xml. Hidden in globals.css once the user is known
export function Splash() {
  return (
    <div
      aria-hidden="true"
      className="splash fixed inset-0 z-103 flex items-center justify-center bg-[#047857]"
    >
      {/* Android draws the icon on 288dp, where the logo is scaled by 0.62 */}
      <svg
        className="size-[178.56px]"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        viewBox="0 0 100 100"
      >
        <polyline points={profile} stroke="#ffffff" strokeWidth="3.5" />
        <polyline
          className="opacity-0 motion-safe:animate-[splash-ride_1.6s_ease-in-out_infinite]"
          pathLength="100"
          points={profile}
          stroke="#f2c230"
          strokeDasharray="20 120"
          strokeWidth="3.5"
        />
        <circle cx="52" cy="18" fill="#f2c230" r="5.5" stroke="#1e2622" strokeWidth="2.5" />
        <path
          d="M26 82Q18 82 18 74L18 72Q18 66 24 66L76 66Q82 66 82 72L82 74Q82 82 74 82"
          stroke="#ffffff"
          strokeWidth="4.5"
        />
        <rect fill="#ffffff" height="21" rx="3.5" width="18" x="41" y="49" />
        <rect fill="#047857" height="11" width="12" x="44" y="52" />
      </svg>
    </div>
  );
}
