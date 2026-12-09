/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 默认云端识别服务商 id，如 zhipu / qwen / openai */
  readonly VITE_CLOUD_PROVIDER?: string
  /** 接口基址（不含 /chat/completions） */
  readonly VITE_CLOUD_BASE_URL?: string
  /** 默认模型名 */
  readonly VITE_CLOUD_MODEL?: string
  /** API Key —— 注意会被打包进前端 JS，属公开信息 */
  readonly VITE_CLOUD_API_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
