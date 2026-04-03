'use client'

import { useArgueWellStore } from '@/lib/store'

const SAMPLES = [
  {
    id: 'climate',
    label: 'Climate Policy',
    icon: '🌍',
    color: 'var(--accent-evidence)',
    preview: 'The transition to renewable energy...',
    text: `The transition to renewable energy sources is essential for combating climate change. 
Studies from the IPCC indicate that global temperatures have risen by 1.1°C since pre-industrial times, driven primarily by fossil fuel combustion. 
Therefore, governments must implement carbon pricing mechanisms to incentivize clean energy adoption. 
While critics argue that such policies harm economic growth, research from the IMF shows that well-designed carbon taxes can be revenue-neutral and actually stimulate innovation. 
The moral imperative to protect future generations makes inaction ethically unjustifiable.`,
  },
  {
    id: 'ai',
    label: 'AI Regulation',
    icon: '🤖',
    color: 'var(--accent-claim)',
    preview: 'Artificial intelligence poses existential...',
    text: `Artificial intelligence poses significant risks to employment and social stability that necessitate proactive government regulation. 
According to McKinsey Global Institute, automation could displace 375 million workers by 2030. 
This technological unemployment will disproportionately affect low-income communities who lack the resources to reskill. 
Therefore, AI developers should be required to fund universal basic income programs and mandatory retraining initiatives. 
The principle that those who profit from disruption bear responsibility for its consequences is foundational to a just society.`,
  },
  {
    id: 'science',
    label: 'Vaccine Policy',
    icon: '💉',
    color: 'var(--accent-warrant)',
    preview: 'Mandatory vaccination programs...',
    text: `Mandatory vaccination programs are justified on grounds of both individual and collective benefit. 
The scientific consensus, supported by decades of data from the WHO and CDC, confirms that vaccines are safe and effective for the vast majority of recipients. 
Herd immunity — requiring 70–90% population coverage for most diseases — cannot be achieved through voluntary uptake alone, as demonstrated during measles outbreaks in 2019. 
Therefore, mandatory vaccination with medical exemptions represents a proportionate public health measure. 
Individual liberty must be balanced against the right of vulnerable populations who cannot be vaccinated not to be endangered.`,
  },
]

export function SampleCards() {
  const setInputText = useArgueWellStore((s) => s.setInputText)

  return (
    <div className="mt-4">
      <p
        className="text-xs font-mono mb-3"
        style={{ color: 'var(--text-muted)' }}
      >
        Try a sample ↓
      </p>
      <div className="grid grid-cols-3 gap-3">
        {SAMPLES.map((sample) => (
          <button
            key={sample.id}
            id={`sample-card-${sample.id}`}
            onClick={() => setInputText(sample.text.trim())}
            className="text-left rounded-xl p-3 border transition-all duration-200 group"
            style={{
              background: 'var(--bg-card)',
              borderColor: 'var(--border)',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = sample.color
              e.currentTarget.style.background = 'var(--bg-card-hover)'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = 'var(--border)'
              e.currentTarget.style.background = 'var(--bg-card)'
            }}
          >
            <div className="flex items-center gap-2 mb-2">
              <span className="text-lg">{sample.icon}</span>
              <span
                className="text-xs font-semibold"
                style={{ color: sample.color }}
              >
                {sample.label}
              </span>
            </div>
            <p
              className="text-xs leading-relaxed"
              style={{ color: 'var(--text-muted)' }}
            >
              {sample.preview}
            </p>
          </button>
        ))}
      </div>
    </div>
  )
}
