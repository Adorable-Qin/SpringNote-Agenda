## ✨ 更新日志

* 修复回忆书在调用 Google Gemini（特别是 Gemini 3+ 思考模型）多轮工具调用时，因缺少 `thoughtSignature` 触发 `HTTP 400 Bad Request` 的问题。
* 打通 Rust 桥接、本地对话持久化与多轮历史回传中的 `thoughtSignature` 字段，兼容单次、并行与流式工具调用，以及代理返回的 `thought_signature` 字段名。
* 兼容旧版或跨模型切换留下的无签名历史工具调用记录，在 Gemini 3+ 上自动补充官方跳过校验标记；同时保持 `functionCall` 与 `functionResponse` 的 `id` 一致。
* 补充 Gemini 协议与回忆书多轮工具调用的 Rust / Flutter 自动化测试。
