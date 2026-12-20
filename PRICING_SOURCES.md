# Pricing sources

All prices are USD list prices per million tokens. Verification date: 2026-12-16.

| Model ID | Display name | Provider | Input | Output | Cache read | Batch input | Context | Max output | Source variable |
|---|---|---|---|---|---|---|---|---|---|
| gpt-5.2-pro | GPT-5.2 Pro | openai | 21 | 168 | - | 10.5 | 400000 | 128000 | OPENAI_SOURCE |
| gpt-5.2 | GPT-5.2 | openai | 1.75 | 14 | 0.175 | 0.875 | 400000 | 128000 | OPENAI_SOURCE |
| gpt-5.4-mini | GPT-5.4 mini | openai | 0.75 | 4.5 | 0.075 | 0.375 | 400000 | 128000 | OPENAI_SOURCE |
| gpt-6-luna | GPT-6 Luna | openai | 0.1 | 0.5 | 0.01 | 0.05 | 1050000 | 128000 | OPENAI_SOURCE |
| claude-fable-5-2 | Claude Fable 5.2 | anthropic | 8 | 40 | 0.2 | 4 | 1000000 | 128000 | ANTHROPIC_SOURCE |
| claude-opus-5-5 | Claude Opus 5.5 | anthropic | 4 | 20 | 0.2 | 2 | 1000000 | 128000 | ANTHROPIC_SOURCE |
| claude-sonnet-5-5 | Claude Sonnet 5.5 | anthropic | 2 | 10 | 0.1 | 1 | 1000000 | 128000 | ANTHROPIC_SOURCE |
| claude-haiku-5-5 | Claude Haiku 5.5 | anthropic | 0.1 | 0.5 | 0.01 | 0.05 | 1000000 | 128000 | ANTHROPIC_SOURCE |
| gemini-4-carbon | Gemini 4 Carbon | google | 4 | 20 | 0.2 | 2 | 1048576 | 65536 | GEMINI_SOURCE |
| gemini-4-hydrogen | Gemini 4 Hydrogen | google | 1.5 | 7.5 | 0.075 | 0.75 | 1048576 | 65536 | GEMINI_SOURCE |
| gemini-3.8-flash | Gemini 3.8 Flash | google | 0.75 | 3.75 | 0.075 | 0.375 | 1048576 | 65536 | GEMINI_SOURCE |
| gemini-3.5-flash-lite | Gemini 3.5 Flash-Lite | google | 0.3 | 2.5 | 0.03 | 0.15 | 1048576 | 65536 | GEMINI_SOURCE |
| mistral-large-4-0 | Mistral Large 4 | mistral | 0.7 | 2.1 | 0.07 | 0.35 | 1000000 | 1000000 | MISTRAL_SOURCE |
| mistral-small-2603 | Mistral Small 4 | mistral | 0.15 | 0.6 | - | 0.075 | 262144 | 262144 | MISTRAL_SOURCE |
| ministral-3-8b-2512 | Ministral 3 8B | mistral | 0.15 | 0.15 | - | 0.075 | 262144 | 262144 | MISTRAL_SOURCE |
| ministral-3b-2512 | Ministral 3 3B | mistral | 0.1 | 0.1 | - | 0.05 | 262144 | 262144 | MISTRAL_SOURCE |
| deepseek-v4-pro | DeepSeek V4 Pro | deepseek | 1.32 | 3.96 | 0.044 | - | 1000000 | 393216 | DEEPSEEK_SOURCE |
| deepseek-flash | DeepSeek V4.1 Flash | deepseek | 0.3 | 1.2 | 0.006 | - | 1000000 | 393216 | DEEPSEEK_SOURCE |
| openai/gpt-oss-120b | GPT-OSS 120B on Groq | groq | 0.15 | 0.6 | 0.075 | 0.075 | 131072 | 65536 | GROQ_SOURCE |
| openai/gpt-oss-20b | GPT-OSS 20B on Groq | groq | 0.075 | 0.3 | 0.0375 | 0.0375 | 131072 | 65536 | GROQ_SOURCE |
