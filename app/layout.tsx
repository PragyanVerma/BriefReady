import "@fontsource-variable/manrope/index.css";
import "@fontsource-variable/inter/index.css";
import "./style.css";
export const metadata = {
  title: "BriefReady · Project brief builder",
  description:
    "Turn a client message into an editable scope, checklist and follow-up questions.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
