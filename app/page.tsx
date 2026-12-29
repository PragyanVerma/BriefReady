import Studio from "./studio";
export const dynamic = "force-dynamic";
export default function Page() {
  return <Studio ai={Boolean(process.env.ANTHROPIC_API_KEY)} />;
}
