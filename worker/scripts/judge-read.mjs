// The free chat judge's read, for calibration. Until 25 Dec 2026 the script asked over
// v1/chat/completions with no JSON schema, so its floor measured a request the app never sends (22 of
// 31 agreed with the app's request). The Worker's own provider, messages, schema and reading run here;
// only env.AI.run is replaced, by the same object POSTed to /ai/run/<model> on the free account.
// test/judge-request.test.ts fails when this and the Worker's request differ.
export function workerJudgeRead({ workersAi, judgeMessages, chatJudgeSchema, chatJudgeVerdict }, call, model, maxTokens) {
  const run = async (name, inputs) => {
    const res = await call(`run/${name}`, inputs);
    const body = await res.json().catch(() => null);
    if (!res.ok || !body?.success) throw new Error(`HTTP ${res.status} ${JSON.stringify(body?.errors ?? [])}`);
    return body.result;
  };
  const judge = workersAi({ run }, model, { temperature: 0 });
  return async input => {
    try { return chatJudgeVerdict(await judge(judgeMessages(input), chatJudgeSchema, maxTokens)); }
    catch { return { verdict: 'down' }; }
  };
}
