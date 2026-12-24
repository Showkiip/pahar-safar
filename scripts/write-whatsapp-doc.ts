// Writes docs/whatsapp-templates.md from src/lib/whatsapp-templates.ts.
import { writeFileSync } from "node:fs";
import { templatesDoc } from "../src/lib/whatsapp-templates";

writeFileSync(new URL("../docs/whatsapp-templates.md", import.meta.url), templatesDoc());
console.log("Wrote docs/whatsapp-templates.md");
