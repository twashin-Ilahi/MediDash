import { Bike, Clock3, MapPin, Store } from "lucide-react";
export default function Coverage({ bn }: { bn: boolean }) {
  return (
    <aside className="coverage">
      <header>
        <span>
          <MapPin size={16} />
          {bn ? "সেবা এলাকার মানচিত্র" : "SERVICE AREA MAP"}
        </span>
        <small>DH • 01</small>
      </header>
      <div className="map">
        <svg
          viewBox="0 0 480 332"
          preserveAspectRatio="xMidYMid slice"
          role="img"
          aria-label={
            bn
              ? "ধানমন্ডির নমুনা ডেলিভারি পথ"
              : "Illustrative Dhanmondi delivery route"
          }
        >
          <defs>
            <pattern
              id="blocks"
              width="62"
              height="41"
              patternTransform="rotate(-24)"
              patternUnits="userSpaceOnUse"
            >
              <rect width="62" height="41" fill="#fafaf3" />
              <rect
                x="3"
                y="3"
                width="55"
                height="34"
                rx="3"
                fill="#e4e6db"
                stroke="#cdd2c8"
              />
              <path
                d="M24 3v34m17-34v34M3 19h55"
                stroke="#f4f4ed"
                strokeWidth="2"
              />
            </pattern>
          </defs>
          <rect width="480" height="332" fill="url(#blocks)" />
          <path
            d="M-20 246 Q60 244 89 214T180 210 Q226 222 228 182T280 149 Q314 156 322 115T402 86 Q446 85 495 39"
            stroke="#c3d6bd"
            strokeWidth="42"
            fill="none"
          />
          <path
            d="M-20 246 Q60 244 89 214T180 210 Q226 222 228 182T280 149 Q314 156 322 115T402 86 Q446 85 495 39"
            stroke="#a7cbcc"
            strokeWidth="25"
            fill="none"
          />
          <g fill="none" stroke="#fbfaf2" strokeWidth="12">
            <path d="M-40 100L500 287M-20 312L490 60M37 -10L239 352M263 -12L440 340" />
          </g>
          <g
            fill="#65736d"
            fontSize="10"
            fontFamily="sans-serif"
            letterSpacing="1.5"
          >
            <text x="24" y="49">
              SHANKAR
            </text>
            <text x="288" y="269">
              DHANMONDI
            </text>
            <text x="16" y="291">
              ROAD 8/A
            </text>
            <text x="314" y="75">
              ROAD 12
            </text>
          </g>
          <path
            d="M110 197l47-23 17 26 117-58-13-27 52-24"
            stroke="white"
            strokeWidth="8"
            fill="none"
            strokeLinejoin="round"
          />
          <path
            d="M110 197l47-23 17 26 117-58-13-27 52-24"
            stroke="#006854"
            strokeWidth="4"
            fill="none"
            strokeLinejoin="round"
          />
          <circle
            cx="110"
            cy="197"
            r="13"
            fill="#fff"
            stroke="#006854"
            strokeWidth="3"
          />
          <path d="M103 197h14m-7-7v14" stroke="#006854" strokeWidth="4" />
          <circle
            cx="330"
            cy="91"
            r="9"
            fill="#006854"
            stroke="white"
            strokeWidth="4"
          />
        </svg>
        <div className="maplabel">
          <i />
          {bn ? "নমুনা পথ" : "Illustrative route"}
        </div>
      </div>
      <section>
        <div className="eyebrow">
          {bn ? "এক্সপ্রেস ডেলিভারি" : "EXPRESS DELIVERY"}
        </div>
        <h2>{bn ? "১০–১৫ মিনিট" : "10–15 minutes"}</h2>
        <p>
          {bn
            ? "অর্ডার নিশ্চিত করার আগে সম্ভাব্য সময় দেখুন।"
            : "See your estimated arrival before confirming an order."}
        </p>
        <div className="legend">
          <span>
            <Store size={16} />
            {bn ? "ফার্মেসি" : "Pharmacy"}
          </span>
          <b />
          <span>
            <Bike size={17} />
            {bn ? "রাইডার" : "Rider"}
          </span>
          <b />
          <span>
            <Clock3 size={16} />
            {bn ? "ডেলিভারি" : "Delivery"}
          </span>
        </div>
      </section>
    </aside>
  );
}
