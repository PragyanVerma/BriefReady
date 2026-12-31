import { messages } from "./messages";
import type { Key, Template } from "../lib/engine";

export type Fact = { anchor: string; start: number; excluded: boolean };
export type Example = {
  text: string;
  template: Template;
  facts: Fact[];
  missing: Key[];
  correction?: { anchor: string; previous: string; active: string; key: Key };
};
// References are fixed before scoring and never sent to the model.
// Each anchor is the smallest distinctive excerpt needed for that fact.
function example(
  text: string,
  template: Template,
  positive: string[],
  missing: Key[],
  negative: string[] = [],
  correction?: Example["correction"],
): Example {
  const facts = [...positive, ...negative].map((anchor) => ({
    anchor,
    start: text.indexOf(anchor),
    excluded: negative.includes(anchor),
  }));
  return { text, template, facts, missing, correction };
}
export const development = [
  example(
    messages[1],
    "General",
    [],
    [
      "type",
      "deliverables",
      "deadline",
      "approval",
      "budget",
      "responsibilities",
      "audience",
    ],
  ),
  example(
    messages[2],
    "General",
    [
      "90 second",
      "video",
      "store opening",
      "Hindi voiceover",
      "square",
      "Instagram",
      "send the footage",
    ],
    ["approval"],
  ),
  example(
    messages[3],
    "Website",
    [],
    [
      "type",
      "pages",
      "deadline",
      "approval",
      "features",
      "budget",
      "text",
      "images",
      "audience",
      "hosting",
    ],
  ),
  example(
    messages[4],
    "Website",
    ["landing page", "gym"],
    [
      "pages",
      "deadline",
      "approval",
      "features",
      "budget",
      "text",
      "images",
      "audience",
      "hosting",
    ],
  ),
  example(
    messages[5],
    "Website",
    ["site", "clinic", "7", "40,000", "About page", "blog"],
    ["pages", "approval", "text", "images", "audience", "hosting"],
    [],
    { anchor: "7", previous: "5 page", active: "7 pages", key: "pages" },
  ),
  example(
    messages[6],
    "Website",
    ["Online store", "sarees", "only for my staff", "take them"],
    ["pages", "deadline", "approval", "budget", "text", "audience", "hosting"],
    ["login for customers"],
  ),
  example(
    messages[7],
    "General",
    ["menu card", "A4", "both sides", "new prices"],
    ["approval", "budget", "responsibilities", "audience"],
  ),
  example(
    messages[8],
    "Website",
    [
      "yoga studio",
      "website",
      "see the timetable",
      "four teachers",
      "book a trial class",
      "update it herself",
      "share them",
      "write their own introductions",
      "dark green",
      "English and Marathi",
      "at least a week before it",
      "GoDaddy",
      "both check it",
    ],
    ["pages", "budget"],
  ),
  example(
    "Build a modern website quickly.",
    "Website",
    ["website"],
    [
      "pages",
      "approval",
      "features",
      "budget",
      "text",
      "images",
      "audience",
      "hosting",
    ],
  ),
  example(
    "A website with a menu page. Maybe online ordering.",
    "Website",
    ["website", "menu page"],
    [
      "pages",
      "deadline",
      "approval",
      "budget",
      "text",
      "images",
      "audience",
      "hosting",
    ],
  ),
  example(
    "Make a website. Budget is ₹50,000. Launch by 12 July 2027.",
    "Website",
    ["website", "₹50,000", "12 July 2027"],
    ["pages", "approval", "features", "text", "images", "audience", "hosting"],
  ),
  example(
    "I need a logo. Deliver SVG files.",
    "General",
    ["logo", "SVG"],
    ["deadline", "approval", "budget", "responsibilities", "audience"],
  ),
];
