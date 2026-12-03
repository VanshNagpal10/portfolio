/**
 * Project data for the suitcase-deck showcase.
 * Populated from Vansh Nagpal's resume and honors ledger.
 *
 * Optional per-project demo video: set `video` to a file in /public (e.g.
 * "/video/ping.mp4"). Without it the in-lid screen falls back to the
 * interactive multi-slide showcase defined in `slides`.
 */

export type Metric = { value: string; label: string };

export type ArchNode = { label: string; sub?: string; x: number; y: number };

export type Slide =
  | { kind: "cover"; kicker: string; title: string; summary: string; award?: string }
  | {
      kind: "architecture";
      title: string;
      caption: string;
      nodes: ArchNode[];
      edges: [number, number][];
    }
  | { kind: "metrics"; title: string; items: Metric[] }
  | { kind: "stack"; title: string; tags: string[]; note: string };

export type Project = {
  id: string;
  /** Track number shown on the disc and sleeve: "01" … "06". */
  track: string;
  title: string;
  year: string;
  /** Two-line architectural overview for the spec panel. */
  summary: string;
  /** Award / recognition badge. */
  award: string;
  liveUrl: string;
  repoUrl: string;
  /** Case-study highlights. */
  highlights: string[];
  metrics: Metric[];
  stack: string[];
  /** Optional demo video in /public. */
  video?: string;
  /** Disc label + sleeve accent ink. */
  accent: string;
  /** Artwork motif printed on the sleeve. */
  motif: "geo" | "grid" | "wave" | "dag" | "doc" | "cad";
  slides: Slide[];
};

export const SITE = {
  owner: "Vansh Nagpal",
  handle: "VanshNagpal10",
  github: "https://github.com/VanshNagpal10",
  email: "vanshnagpal21@gmail.com",
};

export const PROJECTS: Project[] = [
  {
    id: "ping",
    track: "01",
    title: "Ping",
    year: "2026",
    summary:
      "Built an iPad game that teaches computer networking through interactive 3D gameplay. Custom physics engine and 3D environment built in SceneKit with zero third-party libraries.",
    award: "Apple Swift Student Challenge '26 Winner",
    liveUrl: "https://github.com/VanshNagpal10/Ping",
    repoUrl: "https://github.com/VanshNagpal10/Ping",
    highlights: [
      "Built an iPad game that teaches computer networking through interactive 3D gameplay.",
      "Wrote a custom physics engine and 3D environment in SceneKit with no third-party libraries, keeping the app lightweight and fast.",
      "Awarded globally by Apple as a Swift Student Challenge 2026 Winner for iOS engineering and product thinking.",
    ],
    metrics: [
      { value: "SSC", label: "Apple '26 winner" },
      { value: "0", label: "3rd-party libs" },
      { value: "60", label: "fps SceneKit" },
    ],
    stack: ["Swift", "SwiftUI", "SceneKit", "AVFoundation", "iPadOS"],
    accent: "#388EE9",
    motif: "geo",
    slides: [
      {
        kind: "cover",
        kicker: "01 — 3D EDUCATIONAL IOS GAME",
        title: "Ping",
        summary: "Interactive 3D iPad networking game teaching packet routing in SceneKit.",
        award: "Apple Swift Student Challenge 2026 Winner",
      },
      {
        kind: "architecture",
        title: "Native 3D packet simulation",
        caption: "SwiftUI HUD → custom physics engine → SceneKit render → AVFoundation audio",
        nodes: [
          { label: "Touch Input", sub: "iPadOS", x: 0.1, y: 0.5 },
          { label: "Physics", sub: "custom engine", x: 0.37, y: 0.22 },
          { label: "Packet Sim", sub: "OSI / TCP", x: 0.37, y: 0.78 },
          { label: "SceneKit", sub: "3D scene", x: 0.64, y: 0.5 },
          { label: "SwiftUI", sub: "HUD + SFX", x: 0.9, y: 0.5 },
        ],
        edges: [
          [0, 1],
          [0, 2],
          [1, 3],
          [2, 3],
          [3, 4],
        ],
      },
      {
        kind: "metrics",
        title: "Built completely native",
        items: [
          { value: "SSC", label: "Apple '26 winner" },
          { value: "0", label: "3rd-party libs" },
          { value: "60", label: "fps SceneKit" },
        ],
      },
      {
        kind: "stack",
        title: "Stack",
        tags: ["Swift", "SwiftUI", "SceneKit", "AVFoundation", "iPadOS", "Zero Deps"],
        note: "Lightweight native iPad playground with zero external packages.",
      },
    ],
  },
  {
    id: "kwik",
    track: "02",
    title: "KWIK",
    year: "2025",
    summary:
      "Built an AI assistant for India’s 112 emergency helpline that handles multilingual caller triage, detects caller emotion, and shows live data on a dispatcher dashboard.",
    award: "Bay2BayHacks 2025 — 1st Runner-Up",
    liveUrl: "https://112-emergency.vercel.app",
    repoUrl: "https://github.com/VanshNagpal10",
    highlights: [
      "Handles multilingual caller triage and real-time caller emotion detection for India's 112 helpline.",
      "Streams structured emergency telemetry onto a live dispatcher dashboard designed to cut response times by 30%.",
      "Reduces dispatcher workload by 40%, validated through functional prototypes and user testing cycles.",
    ],
    metrics: [
      { value: "-30%", label: "response time" },
      { value: "-40%", label: "dispatcher load" },
      { value: "2nd", label: "Bay2Bay Global" },
    ],
    stack: ["Next.js", "Node.js", "Python", "REST APIs", "Emotion AI"],
    accent: "#C8553D",
    motif: "wave",
    slides: [
      {
        kind: "cover",
        kicker: "02 — AI EMERGENCY RESPONSE",
        title: "KWIK",
        summary: "Multilingual 112 caller triage, emotion detection and live dispatcher console.",
        award: "Bay2BayHacks 2025 — 1st Runner-Up",
      },
      {
        kind: "architecture",
        title: "Caller → triage → dispatch",
        caption: "Multilingual audio stream + emotion scoring routed to 112 dispatch",
        nodes: [
          { label: "112 Call", sub: "multilingual", x: 0.1, y: 0.3 },
          { label: "Sentiment", sub: "Python AI", x: 0.1, y: 0.72 },
          { label: "Triage API", sub: "Node.js", x: 0.4, y: 0.5 },
          { label: "Scoring", sub: "priority", x: 0.68, y: 0.5 },
          { label: "Dispatcher", sub: "Next.js UI", x: 0.92, y: 0.5 },
        ],
        edges: [
          [0, 2],
          [1, 2],
          [2, 3],
          [3, 4],
        ],
      },
      {
        kind: "metrics",
        title: "Validated triage impact",
        items: [
          { value: "-30%", label: "response time" },
          { value: "-40%", label: "dispatcher load" },
          { value: "2nd", label: "Bay2Bay Global" },
        ],
      },
      {
        kind: "stack",
        title: "Stack",
        tags: ["Next.js", "Node.js", "Python", "REST APIs", "Vercel", "Triage Engine"],
        note: "Deployed live at 112-emergency.vercel.app; also 3rd at HackNomics.",
      },
    ],
  },
  {
    id: "rimo",
    track: "03",
    title: "RIMO",
    year: "2025",
    summary:
      "Full-stack rental management web app with JWT-based authentication, server-side validation, and real-time inventory tracking using Next.js 14 and MongoDB.",
    award: "Production Full-Stack Deployment",
    liveUrl: "https://rentrimo.vercel.app",
    repoUrl: "https://github.com/VanshNagpal10",
    highlights: [
      "Built full-stack rental management workflows with JWT authentication and strict server-side payload validation.",
      "Implemented real-time inventory tracking backed by MongoDB for clean, consistent booking and fleet state.",
      "Leveraged Next.js server-side and client-side rendering strategies to optimize performance and cross-browser compatibility.",
    ],
    metrics: [
      { value: "SSR", label: "Next.js 14" },
      { value: "JWT", label: "auth guard" },
      { value: "Live", label: "MongoDB sync" },
    ],
    stack: ["Next.js 14", "TypeScript", "MongoDB", "JWT Auth", "REST APIs"],
    accent: "#D9A441",
    motif: "grid",
    slides: [
      {
        kind: "cover",
        kicker: "03 — RENTAL MANAGEMENT PLATFORM",
        title: "RIMO",
        summary: "Full-stack rental platform with JWT auth, validation and real-time inventory.",
        award: "Production Full-Stack Deployment",
      },
      {
        kind: "architecture",
        title: "Hybrid SSR + CSR data flow",
        caption: "Authenticated Next.js 14 routes with MongoDB inventory state",
        nodes: [
          { label: "Client UI", sub: "Next.js 14", x: 0.1, y: 0.5 },
          { label: "JWT Auth", sub: "sessions", x: 0.36, y: 0.25 },
          { label: "Validator", sub: "server-side", x: 0.36, y: 0.75 },
          { label: "API Layer", sub: "TypeScript", x: 0.64, y: 0.5 },
          { label: "MongoDB", sub: "inventory", x: 0.9, y: 0.5 },
        ],
        edges: [
          [0, 1],
          [0, 2],
          [1, 3],
          [2, 3],
          [3, 4],
        ],
      },
      {
        kind: "metrics",
        title: "Architecture profile",
        items: [
          { value: "SSR", label: "Next.js 14" },
          { value: "JWT", label: "auth guard" },
          { value: "Live", label: "MongoDB sync" },
        ],
      },
      {
        kind: "stack",
        title: "Stack",
        tags: ["Next.js 14", "TypeScript", "MongoDB", "JWT", "SSR / CSR", "Vercel"],
        note: "Deployed live at rentrimo.vercel.app across desktop and mobile.",
      },
    ],
  },
  {
    id: "brickbyte",
    track: "04",
    title: "BrickByte",
    year: "2025",
    summary:
      "Decentralized fractional real estate micro-investment protocol with ERC-20 smart contracts and real-time Sepolia testnet execution.",
    award: "3× Podium — Vihaan 8.0, Hackaccino & USAR",
    liveUrl: "https://github.com/VanshNagpal10",
    repoUrl: "https://github.com/VanshNagpal10",
    highlights: [
      "Engineered fractional real estate tokenization via ERC-20 smart contracts with verifiable Sepolia testnet settlement.",
      "Claimed 2nd Runner-Up (Top 3 of 400+ teams) at IEEE DTU Vihaan 8.0.",
      "Also awarded 1st Runner-Up at Hackaccino 3.0 (CSI, 250+ teams) and 1st Runner-Up at Geek Verse (USAR, GGSIPU).",
    ],
    metrics: [
      { value: "3×", label: "podium wins" },
      { value: "900+", label: "teams faced" },
      { value: "ERC", label: "20 Sepolia" },
    ],
    stack: ["Solidity", "ERC-20", "Next.js", "TypeScript", "Sepolia", "Web3"],
    accent: "#2F6F62",
    motif: "cad",
    slides: [
      {
        kind: "cover",
        kicker: "04 — FRACTIONAL REAL ESTATE WEB3",
        title: "BrickByte",
        summary: "Micro-investment asset tokenization with real-time Sepolia execution.",
        award: "3× Podium — Vihaan 8.0, Hackaccino & USAR",
      },
      {
        kind: "architecture",
        title: "Tokenize → settle → track",
        caption: "On-chain ERC-20 property fractions paired with Next.js portfolio UI",
        nodes: [
          { label: "Wallet", sub: "Ethers.js", x: 0.1, y: 0.5 },
          { label: "Vault", sub: "Solidity", x: 0.36, y: 0.3 },
          { label: "Shares", sub: "ERC-20", x: 0.36, y: 0.72 },
          { label: "Sepolia", sub: "testnet", x: 0.64, y: 0.5 },
          { label: "Portfolio", sub: "Next.js UI", x: 0.9, y: 0.5 },
        ],
        edges: [
          [0, 1],
          [0, 2],
          [1, 3],
          [2, 3],
          [3, 4],
        ],
      },
      {
        kind: "metrics",
        title: "National hackathon record",
        items: [
          { value: "3×", label: "podium wins" },
          { value: "900+", label: "teams faced" },
          { value: "ERC", label: "20 Sepolia" },
        ],
      },
      {
        kind: "stack",
        title: "Stack",
        tags: ["Solidity", "ERC-20", "Sepolia", "Next.js", "TypeScript", "Ethers.js"],
        note: "Triple podium finish across DTU, Bennett University CSI, and USAR GGSIPU.",
      },
    ],
  },
  {
    id: "codegenie",
    track: "05",
    title: "CodeGenie",
    year: "2025",
    summary:
      "AI-driven DSA code mentor that detects logic bottlenecks in submitted algorithms and generates custom adaptive learning roadmaps.",
    award: "Winner — Direct SDE Offer (RabbittAI)",
    liveUrl: "https://github.com/VanshNagpal10",
    repoUrl: "https://github.com/VanshNagpal10",
    highlights: [
      "Analyzes submitted DSA code to pinpoint asymptotic complexity bottlenecks and edge-case flaws.",
      "Generates customized topic progression roadmaps tailored to individual interview gaps.",
      "Won 1st Place and earned a direct Software Development Engineer placement offer at RabbittAI’s AI Hiring Show.",
    ],
    metrics: [
      { value: "1st", label: "Hiring Show" },
      { value: "SDE", label: "direct offer" },
      { value: "AST", label: "bottlenecks" },
    ],
    stack: ["Python", "OpenAI API", "Next.js", "TypeScript", "AST Analysis"],
    accent: "#5B6C9E",
    motif: "doc",
    slides: [
      {
        kind: "cover",
        kicker: "05 — AI DSA CODE MENTOR",
        title: "CodeGenie",
        summary: "Pinpoints algorithmic bottlenecks and synthesizes custom DSA roadmaps.",
        award: "Winner — Direct SDE Offer (RabbittAI)",
      },
      {
        kind: "architecture",
        title: "Code → AST trace → roadmap",
        caption: "Complexity profiler paired with guided LLM roadmap generation",
        nodes: [
          { label: "Solution", sub: "submitted code", x: 0.1, y: 0.5 },
          { label: "Parser", sub: "AST check", x: 0.35, y: 0.28 },
          { label: "Profiler", sub: "O(n) trace", x: 0.35, y: 0.74 },
          { label: "LLM Mentor", sub: "OpenAI API", x: 0.64, y: 0.5 },
          { label: "Roadmap", sub: "custom path", x: 0.9, y: 0.5 },
        ],
        edges: [
          [0, 1],
          [0, 2],
          [1, 3],
          [2, 3],
          [3, 4],
        ],
      },
      {
        kind: "metrics",
        title: "The AI Hiring Show outcome",
        items: [
          { value: "1st", label: "Hiring Show" },
          { value: "SDE", label: "direct offer" },
          { value: "AST", label: "bottlenecks" },
        ],
      },
      {
        kind: "stack",
        title: "Stack",
        tags: ["Python", "OpenAI API", "Next.js", "TypeScript", "Algorithm Profiler"],
        note: "Selected by Rabbitt Learning / RabbittAI for direct SDE placement offer.",
      },
    ],
  },
  {
    id: "swyf",
    track: "06",
    title: "SWYF",
    year: "2025",
    summary:
      "High-performance agentic workflow automation pipeline coordinating multi-agent task delegation and structured execution end-to-end.",
    award: "Grand Prize Winner ($500) — NinjaHacks",
    liveUrl: "https://github.com/VanshNagpal10",
    repoUrl: "https://github.com/VanshNagpal10",
    highlights: [
      "Engineered a high-performance multi-agent workflow automation pipeline evaluated by global hackathon judges.",
      "Coordinated autonomous worker handoffs, structured outputs, and execution guardrails across parallel steps.",
      "Awarded 1st Place Grand Prize ($500 cash award) at NinjaHacks Global.",
    ],
    metrics: [
      { value: "1st", label: "NinjaHacks" },
      { value: "$500", label: "cash prize" },
      { value: "DAG", label: "agent pipeline" },
    ],
    stack: ["CrewAI", "Python", "Next.js", "TypeScript", "Node.js"],
    accent: "#8C5A7A",
    motif: "dag",
    slides: [
      {
        kind: "cover",
        kicker: "06 — AGENTIC WORKFLOW AUTOMATION",
        title: "SWYF",
        summary: "Multi-agent workflow orchestration pipeline evaluated by global judges.",
        award: "Grand Prize Winner ($500) — NinjaHacks",
      },
      {
        kind: "architecture",
        title: "Trigger → agents → output",
        caption: "Deterministic CrewAI agent DAG with live status telemetry",
        nodes: [
          { label: "Trigger", sub: "webhook / UI", x: 0.1, y: 0.5 },
          { label: "Planner", sub: "CrewAI", x: 0.36, y: 0.28 },
          { label: "Tools", sub: "REST / JSON", x: 0.36, y: 0.74 },
          { label: "Workers", sub: "Python DAG", x: 0.64, y: 0.5 },
          { label: "Console", sub: "live stream", x: 0.9, y: 0.5 },
        ],
        edges: [
          [0, 1],
          [0, 2],
          [1, 3],
          [2, 3],
          [3, 4],
        ],
      },
      {
        kind: "metrics",
        title: "Global hackathon result",
        items: [
          { value: "1st", label: "NinjaHacks" },
          { value: "$500", label: "cash prize" },
          { value: "DAG", label: "agent pipeline" },
        ],
      },
      {
        kind: "stack",
        title: "Stack",
        tags: ["CrewAI", "Python", "Node.js", "Next.js", "TypeScript", "REST APIs"],
        note: "NinjaHacks Global Grand Prize winner.",
      },
    ],
  },
];

export const PROJECT_BY_ID: Record<string, Project> = Object.fromEntries(
  PROJECTS.map((p) => [p.id, p]),
);
