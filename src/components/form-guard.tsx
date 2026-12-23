import { connection } from "next/server";
import { formSecret, HONEYPOT_FIELD, makeStamp, STAMP_FIELD } from "@/lib/form-guard";

// Hidden fields for public forms. The honeypot is moved off screen rather than hidden
// with display:none, which some bots skip; people and screen readers never reach it.
export async function FormGuard() {
  await connection(); // the time stamp must be made per request, not at build time
  return (
    <>
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor={HONEYPOT_FIELD}>Website</label>
        <input id={HONEYPOT_FIELD} name={HONEYPOT_FIELD} type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>
      <input type="hidden" name={STAMP_FIELD} value={makeStamp(Date.now(), formSecret())} />
    </>
  );
}
