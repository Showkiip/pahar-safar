import { answerQuestion, askQuestion } from "@/actions/trip-request";
import { formatDate } from "@/lib/format";
import { t } from "@/lib/strings";
import { ANSWER_MAX, MAX_QUESTIONS_PER_VENDOR, QUESTION_MAX, QUESTION_MIN } from "@/lib/trip-requests";
import { ActionForm, SubmitButton, TextArea } from "./form";
import { cardClass } from "./ui";

export type QuestionRow = { id: string; vendorId: string; question: string; answer: string | null; createdAt: Date };

// Questions vendors ask before sending a price. The tourist answers each one once;
// every vendor who can see the request reads the answers, without the asker's name.
export function RequestQuestions({
  questions,
  viewer,
  requestId,
  canAsk,
}: {
  questions: QuestionRow[];
  // The tourist, or the vendor looking at the request.
  viewer: { as: "tourist" } | { as: "vendor"; vendorId: string };
  requestId: string;
  canAsk: boolean;
}) {
  const q = t.requests.questions;
  const isTourist = viewer.as === "tourist";
  const mineCount = viewer.as === "vendor" ? questions.filter((x) => x.vendorId === viewer.vendorId).length : 0;
  const left = MAX_QUESTIONS_PER_VENDOR - mineCount;

  return (
    <section id="questions" className={`${cardClass} mb-5 scroll-mt-24`}>
      <h2 className="font-semibold">
        {isTourist ? q.title : q.vendorTitle} ({questions.length})
      </h2>
      <p className="mt-1 text-sm text-muted">{isTourist ? q.touristIntro : q.vendorIntro}</p>

      {questions.length === 0 ? (
        <p className="mt-4 text-sm text-muted">{q.none}</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {questions.map((item) => {
            const mine = viewer.as === "vendor" && item.vendorId === viewer.vendorId;
            return (
              <li key={item.id} className="rounded-lg border border-slate-200 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                  {mine ? q.fromYou : q.fromVendor} · {formatDate(item.createdAt)}
                </p>
                <p className="mt-1 whitespace-pre-line text-sm text-ink">{item.question}</p>
                {item.answer ? (
                  <div className="mt-3 rounded-md bg-accent-soft/60 p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-accent-dark">{q.answer}</p>
                    <p className="mt-1 whitespace-pre-line text-sm text-ink">{item.answer}</p>
                  </div>
                ) : isTourist ? (
                  <ActionForm action={answerQuestion.bind(null, item.id)} className="mt-3 space-y-3">
                    <TextArea name="answer" label={q.answerLabel} rows={2} maxLength={ANSWER_MAX} counter="charCount" />
                    <SubmitButton variant="secondary">{q.answerSend}</SubmitButton>
                  </ActionForm>
                ) : (
                  <p className="mt-2 text-sm text-muted">{q.waiting}</p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {/* Keyed on the count so the box empties once the new question shows. */}
      {viewer.as === "vendor" && canAsk && left > 0 && (
        <ActionForm key={mineCount} action={askQuestion.bind(null, requestId)} className="mt-5 space-y-3 border-t border-line pt-5">
          <TextArea
            name="question"
            label={q.askLabel}
            hint={q.left(left)}
            placeholder={q.askPlaceholder}
            rows={2}
            minLength={QUESTION_MIN}
            maxLength={QUESTION_MAX}
            counter="charCount"
          />
          <SubmitButton variant="secondary">{q.send}</SubmitButton>
        </ActionForm>
      )}
    </section>
  );
}
