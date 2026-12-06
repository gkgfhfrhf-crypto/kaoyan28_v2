/* Replaceable multi-provider LLM adapter with clean degradation (never treats failure as 0 score). */
import { OUTCOME_KIND } from "../../domain/grading/types.js";

export function describeTransferScope({ imageCount = 0, textLength = 0, model = "" } = {}) {
  return `即将向外部模型 (${model || "未指定"}) 发送 ${imageCount} 张图片、${textLength} 字文本用于辅助阅卷；不包含 API Key 或其他本地隐私文件。`;
}

export function createLlmAdapter({ fetchImpl = null } = {}) {
  const doFetch = fetchImpl || (typeof fetch === "function" ? fetch.bind(globalThis) : null);

  return {
    async chat({ apiUrl, apiKey, model, messages = [], timeoutMs = 45000, signal = null } = {}) {
      if (!apiUrl || !apiKey || !model) {
        return { ok: false, outcomeKind: OUTCOME_KIND.NETWORK_FAILED, error: "未配置可用模型或 API Key，已降级为程序/人工阅卷" };
      }
      if (!doFetch) {
        return { ok: false, outcomeKind: OUTCOME_KIND.NETWORK_FAILED, error: "当前环境不支持网络请求" };
      }
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(new Error("LLM request timeout")), timeoutMs);
      if (signal) signal.addEventListener("abort", () => ctrl.abort(signal.reason), { once: true });

      try {
        const res = await doFetch(apiUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${apiKey}`
          },
          body: JSON.stringify({ model, messages, temperature: 0 }),
          signal: ctrl.signal
        });
        if (!res.ok) {
          return { ok: false, outcomeKind: OUTCOME_KIND.NETWORK_FAILED, status: res.status, error: `HTTP ${res.status}` };
        }
        const data = await res.json();
        const content = data?.choices?.[0]?.message?.content ?? "";
        return { ok: true, content, usage: data?.usage || null };
      } catch (err) {
        return { ok: false, outcomeKind: OUTCOME_KIND.NETWORK_FAILED, error: err?.message || "网络或地区访问失败" };
      } finally {
        clearTimeout(timer);
      }
    }
  };
}
