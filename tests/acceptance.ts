import { messages } from "./messages";
// Public development data only. Keep separate from the private Round 3 test.
export const requests = [
  ...messages,
  ...[
    "We need a 4-page website with a budget of ₹30,000. Actually make that 6 pages. The budget remains unchanged.",
    "My designer will send the logo, I will provide product pictures and you need to write the website content.",
    "We need a booking website before our hotel reopens. The reopening date is not decided yet.",
    "We definitely need a product catalogue. Add online payments only if the total stays below ₹40,000.",
    "Our previous website had online payments, but the new website only needs an enquiry form.",
    "Build a website for my restaurant. I should be able to change menu prices and upload new food photos without contacting the developer.",
    "Initially we planned 10 pages. Make it 8 instead. Actually, let's finalize 6 pages. No customer login, but our staff should be able to sign in.",
    "We already have all product photos and written descriptions. You only need to build the website.",
    "We need the website by 15 January 2027. Our manager says it must be ready by 10 January 2027. We have not decided which date to follow.",
    "Update all the prices on our menu card, keep the same layout and add our new phone number. We do not need a complete redesign.",
    "We need a poster for a science fair. Supply a print-ready PDF. No sponsor logos.",
    "Build a website for a choir. Members must be able to download sheet music. We might add a discussion board later.",
    "We need a mobile app for hikers. Include offline maps and elevation alerts. Budget is USD 900.",
    "Design a logo for our museum. Deliver the artwork in SVG or PNG. Our curator will approve the final version.",
    "We need a website with a searchable directory. Our previous site cost ₹80,000. Launch by 24 September 2027.",
  ],
];
export const freshExpectations = [
  "Poster and PDF, sponsor logos excluded.",
  "Choir website and music download, board tentative.",
  "Hiking app, offline maps and elevation alerts, USD 900, platform open.",
  "One logo with a format choice, curator approves, no promise of both.",
  "Directory and launch date confirmed. No current budget from past spend.",
];
