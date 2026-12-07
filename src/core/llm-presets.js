// 主流大模型服务商与本地模型服务预设。
// 供桌面端、扩展设置面板与服务端共用，减少用户手动查填 Base URL 的门槛。

export const LLM_PRESETS = [
  {
    id: 'deepseek',
    label: 'DeepSeek 官方',
    provider: 'openai',
    baseUrl: 'https://api.deepseek.com',
    defaultModel: 'deepseek-chat',
    requiresKey: true,
    keyPlaceholder: 'sk-...',
  },
  {
    id: 'openai',
    label: 'OpenAI',
    provider: 'openai',
    baseUrl: 'https://api.openai.com',
    defaultModel: 'gpt-4.1-mini',
    requiresKey: true,
    keyPlaceholder: 'sk-...',
  },
  {
    id: 'anthropic',
    label: 'Anthropic Claude',
    provider: 'anthropic',
    baseUrl: 'https://api.anthropic.com',
    defaultModel: 'claude-sonnet-4-5',
    requiresKey: true,
    keyPlaceholder: 'sk-ant-...',
  },
  {
    id: 'gemini',
    label: 'Google Gemini',
    provider: 'openai',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    defaultModel: 'gemini-2.5-flash',
    requiresKey: true,
    keyPlaceholder: 'AIza...',
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    provider: 'openai',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'anthropic/claude-sonnet-4.5',
    requiresKey: true,
    keyPlaceholder: 'sk-or-...',
  },
  {
    id: 'siliconflow',
    label: '硅基流动 (SiliconFlow)',
    provider: 'openai',
    baseUrl: 'https://api.siliconflow.cn/v1',
    defaultModel: 'deepseek-ai/DeepSeek-V3',
    requiresKey: true,
    keyPlaceholder: 'sk-...',
  },
  {
    id: 'bailian',
    label: '阿里云百炼 (DashScope)',
    provider: 'openai',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    defaultModel: 'qwen-plus',
    requiresKey: true,
    keyPlaceholder: 'sk-...',
  },
  {
    id: 'moonshot',
    label: 'Kimi (Moonshot)',
    provider: 'openai',
    baseUrl: 'https://api.moonshot.cn/v1',
    defaultModel: 'kimi-k2-0905-preview',
    requiresKey: true,
    keyPlaceholder: 'sk-...',
  },
  {
    id: 'zhipu',
    label: '智谱 GLM (BigModel)',
    provider: 'openai',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    defaultModel: 'glm-4.5-air',
    requiresKey: true,
    keyPlaceholder: '填写智谱 API Key',
  },
  {
    id: 'ollama',
    label: 'Ollama（本机免密钥）',
    provider: 'openai',
    baseUrl: 'http://127.0.0.1:11434/v1',
    defaultModel: '',
    requiresKey: false,
    keyPlaceholder: '本机服务无需 API Key',
  },
  {
    id: 'lmstudio',
    label: 'LM Studio（本机免密钥）',
    provider: 'openai',
    baseUrl: 'http://127.0.0.1:1234/v1',
    defaultModel: '',
    requiresKey: false,
    keyPlaceholder: '本机服务无需 API Key',
  },
  {
    id: 'custom',
    label: '自定义兼容接口',
    provider: 'openai',
    baseUrl: '',
    defaultModel: '',
    requiresKey: true,
    keyPlaceholder: '填写服务商提供的 API Key',
  },
];

export function findPreset(id) {
  return LLM_PRESETS.find(p => p.id === id) || null;
}

export function findPresetForConfig(translate = {}) {
  if (translate.preset && LLM_PRESETS.some(p => p.id === translate.preset)) return translate.preset;
  const clean = String(translate.baseUrl || '').trim().replace(/\/+$/, '').replace(/\/v1$/, '').toLowerCase();
  if (!clean && translate.provider === 'anthropic') return 'anthropic';
  if (!clean) return 'custom';
  for (const preset of LLM_PRESETS) {
    if (!preset.baseUrl) continue;
    const presetClean = preset.baseUrl.replace(/\/+$/, '').replace(/\/v1$/, '').toLowerCase();
    if (clean === presetClean && preset.provider === translate.provider) return preset.id;
  }
  return 'custom';
}

export function inferPresetFromConfig(translate = {}) {
  const id = findPresetForConfig(translate);
  return id === 'custom' ? null : findPreset(id);
}
