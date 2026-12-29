import { provider } from "../lib/provider";
import Studio from "./studio";
export const dynamic = "force-dynamic";
export default function Page() {
  return <Studio ai={provider()?.label ?? false} />;
}
