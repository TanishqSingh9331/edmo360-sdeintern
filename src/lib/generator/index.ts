import type { GeneratorProvider } from '@/types/domain';
import { ProviderUnavailableError } from '@/lib/errors';
import { LLMGenerator } from './llm';
import { TemplateGenerator } from './template';
import type { ContentGenerator } from './types';

export type { ContentGenerator } from './types';

export function getContentGenerator(preferred: GeneratorProvider = 'template'): ContentGenerator {
  if (preferred === 'llm') {
    const llm = new LLMGenerator();
    if (!llm.isAvailable) {
      throw new ProviderUnavailableError(
        'LLM provider is unavailable because OPENAI_API_KEY is not set in the server environment. Use the Template Generator instead.'
      );
    }
    return llm;
  }
  return new TemplateGenerator();
}

export function listProviderStatus() {
  const template = new TemplateGenerator();
  const llm = new LLMGenerator();
  return [
    {
      id: template.name,
      label: template.label,
      available: template.isAvailable,
      description: 'Deterministic offline copy generator with multi-variant regeneration.',
    },
    {
      id: llm.name,
      label: llm.label,
      available: llm.isAvailable,
      description: llm.isAvailable
        ? 'Connected via OPENAI_API_KEY environment variable.'
        : 'Requires OPENAI_API_KEY environment variable (never committed to repo).',
    },
  ];
}
