import type { Metadata } from "next";
import { Showcase } from "@/components/Showcase";
import "./suitcase-deck.css";

export const metadata: Metadata = {
  title: "Projects — Suitcase Deck",
  description:
    "Six projects on six discs. Open the deck, drop a disc on the platter and browse the work.",
};

export default function ProjectsPage() {
  return <Showcase />;
}
