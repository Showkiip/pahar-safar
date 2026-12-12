import { useState } from "react";
import { Text, View } from "react-native";
import { ApiError } from "@/lib/api";
import { useSession } from "@/lib/session";
import type { Question } from "@/lib/types";
import { colors } from "./theme";
import { Button, Card, Field, Heading, Muted, Notice } from "./ui";

// Questions vendors ask before giving a price. Everyone offering sees the questions
// and answers, without the asker's name.
export function Questions({
  questions,
  as,
  requestId,
  canAsk,
  questionsLeft,
  onChange,
}: {
  questions: Question[];
  as: "tourist" | "vendor";
  requestId: string;
  canAsk?: boolean;
  questionsLeft?: number;
  onChange: () => void;
}) {
  if (!questions.length && !canAsk) return null;
  return (
    <View style={{ gap: 10 }}>
      <Heading>Questions ({questions.length})</Heading>
      {as === "tourist" && questions.some((q) => !q.answer) && (
        <Notice tone="warn">Vendors asked you something. A quick answer helps them give a better price.</Notice>
      )}
      {questions.map((q) => (
        <Card key={q.id}>
          <Text style={{ fontSize: 12, fontWeight: "700", color: colors.muted, letterSpacing: 0.5 }}>
            {q.mine ? "YOU ASKED" : "A VENDOR ASKED"}
          </Text>
          <Text style={{ fontSize: 16, color: colors.ink, marginTop: 4, lineHeight: 22 }}>{q.question}</Text>
          {q.answer ? (
            <View style={{ backgroundColor: colors.accentSoft, borderRadius: 10, padding: 10, marginTop: 10 }}>
              <Text style={{ fontSize: 12, fontWeight: "700", color: colors.accentDark, letterSpacing: 0.5 }}>ANSWER</Text>
              <Text style={{ fontSize: 15, color: colors.ink, marginTop: 2, lineHeight: 21 }}>{q.answer}</Text>
            </View>
          ) : as === "tourist" ? (
            <AnswerForm questionId={q.id} onDone={onChange} />
          ) : (
            <Muted style={{ marginTop: 6 }}>Not answered yet.</Muted>
          )}
        </Card>
      ))}
      {as === "vendor" && canAsk && <AskForm requestId={requestId} left={questionsLeft ?? 0} onDone={onChange} />}
    </View>
  );
}

function useSend(path: string, field: string, onDone: () => void) {
  const { call } = useSession();
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function send() {
    setBusy(true);
    setError("");
    try {
      await call(path, { [field]: text.trim() });
      setText("");
      onDone();
    } catch (e) {
      setError(e instanceof ApiError ? (e.fieldErrors[field] ?? e.message) : "Could not send. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return { text, setText, error, busy, send };
}

function AnswerForm({ questionId, onDone }: { questionId: string; onDone: () => void }) {
  const f = useSend(`/questions/${questionId}/answer`, "answer", onDone);
  return (
    <View style={{ marginTop: 10 }}>
      <Field
        label="Your answer"
        value={f.text}
        onChangeText={f.setText}
        multiline
        maxLength={600}
        error={f.error}
        placeholder="Type your answer"
      />
      <Button title="Send answer" onPress={f.send} loading={f.busy} disabled={!f.text.trim()} />
    </View>
  );
}

function AskForm({ requestId, left, onDone }: { requestId: string; left: number; onDone: () => void }) {
  const f = useSend(`/requests/${requestId}/questions`, "question", onDone);
  return (
    <Card>
      <Field
        label="Ask the traveller a question"
        value={f.text}
        onChangeText={f.setText}
        multiline
        maxLength={300}
        error={f.error}
        placeholder="e.g. Do you want to stay in Karimabad or near the lake?"
        hint={`You can ask ${left} more. Your name is not shown. No phone numbers or links.`}
      />
      <Button title="Ask" variant="secondary" icon="help-circle-outline" onPress={f.send} loading={f.busy} disabled={!f.text.trim()} />
    </Card>
  );
}
