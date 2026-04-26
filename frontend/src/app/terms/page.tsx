import Link from 'next/link'

export const metadata = {
  title: 'Terms of Service',
}

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-white">
      <header className="sticky top-0 z-20 bg-white/90 backdrop-blur-md border-b border-gray-100 px-4 py-3">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <Link
            href="/mypage"
            className="text-sm text-gray-500 hover:text-gray-800"
          >
            ← Back
          </Link>
          <h1 className="text-sm font-semibold">Terms of Service</h1>
          <span className="w-12" />
        </div>
      </header>

      <article className="max-w-md mx-auto px-5 py-6 pb-20 text-sm text-gray-700 leading-relaxed">
        <p className="text-[11px] uppercase tracking-wider text-gray-400 mb-4">
          Last updated 2026-04-25
        </p>

        <p className="mb-6">
          Welcome to Carbonbelt. By creating an account or using the Mini App,
          plugin, or backend (collectively, the “Service”), you agree to these
          Terms. If you don&apos;t agree, please don&apos;t use the Service.
        </p>

        <Section title="1. Who we are">
          <p>
            Carbonbelt is operated by the Carbonbelt team
            (<EmailLink />). We&apos;re a Worldcoin Mini App that measures
            the carbon footprint of LLM usage on your machine and rewards
            you for routing inferences through a local model.
          </p>
        </Section>

        <Section title="2. Eligibility & account">
          <p>
            To create an account, you sign in with World ID through the
            World App, which acts as proof-of-personhood. One account per
            human.
          </p>
        </Section>

        <Section title="3. The plugin & your local data">
          <p>
            Installing the Carbonbelt OpenClaw plugin lets us record
            metadata about each inference you make: provider, model name,
            input/output token counts, and timestamps.
          </p>
          <p>
            We do <strong>not</strong> capture the contents of your prompts
            or model outputs. Inference content stays on your machine and
            with whatever LLM provider you chose (Anthropic, Google, OpenAI,
            Ollama, etc.). Their respective terms apply to that content.
          </p>
        </Section>

        <Section title="4. Carbon estimates">
          <p>
            Emission figures shown in the Mini App are <em>estimates</em>{' '}
            calculated from token counts and published reference values
            (per the EcoLogits methodology and similar sources). They are
            not audit-grade carbon accounting. We update the methodology
            as better data becomes available.
          </p>
        </Section>

        <Section title="5. Points">
          <p>
            Points are an off-chain reward for routing inferences to a
            local LLM. They:
          </p>
          <ul className="list-disc pl-5 space-y-1 mt-2">
            <li>have no monetary value today;</li>
            <li>are not currency, securities, or a promise of payment;</li>
            <li>
              may be reset, recomputed, or burned if we change the scoring
              formula or detect abuse;
            </li>
            <li>
              may, in the future, become claimable as on-chain tokens —
              but no such redemption is guaranteed.
            </li>
          </ul>
        </Section>

        <Section title="6. Acceptable use">
          <p>You agree not to:</p>
          <ul className="list-disc pl-5 space-y-1 mt-2">
            <li>fake telemetry to inflate points;</li>
            <li>
              run multiple machines on a single activation code by
              tampering with the plugin&apos;s machine fingerprint;
            </li>
            <li>
              circumvent World ID&apos;s one-human-one-account guarantee;
            </li>
            <li>
              use the Service to violate anyone&apos;s rights or break the
              law in your jurisdiction.
            </li>
          </ul>
          <p className="mt-2">
            We may suspend accounts that abuse the Service.
          </p>
        </Section>

        <Section title="7. Service availability">
          <p>
            The Service is provided “as is.” We don&apos;t promise it will
            always be available, error-free, or compatible with every
            future version of OpenClaw, Ollama, or any third-party LLM
            API. We may change or discontinue features at any time.
          </p>
        </Section>

        <Section title="8. Liability">
          <p>
            To the fullest extent allowed by law, Carbonbelt is not liable
            for indirect, incidental, or consequential damages arising
            from your use of the Service. Our total liability for direct
            damages is limited to the fees you have paid us in the past
            12 months — which, today, is zero.
          </p>
        </Section>

        <Section title="9. Privacy">
          <p>
            Our handling of telemetry, World ID identifiers, and account
            data is described in our Privacy notice (in the Mini App,
            under Settings). The short version: we store only what we
            need to compute your dashboard and points, and we do not sell
            your data.
          </p>
        </Section>

        <Section title="10. Termination">
          <p>
            You can stop using the Service at any time by uninstalling
            the plugin and signing out. You can request deletion of your
            account by emailing <EmailLink />. We can terminate or
            suspend an account that violates these Terms.
          </p>
        </Section>

        <Section title="11. Changes">
          <p>
            We may update these Terms when the Service evolves. Material
            changes will be surfaced in the Mini App. Continued use after
            an update means you accept the revised Terms.
          </p>
        </Section>

        <Section title="12. Governing law">
          <p>
            These Terms are governed by the laws of the Republic of
            Korea, without regard to conflict-of-laws rules. Any dispute
            should first be raised with us at <EmailLink /> so we can try
            to resolve it directly.
          </p>
        </Section>

        <Section title="13. Contact">
          <p>
            Questions or concerns? <EmailLink />
          </p>
        </Section>

        <p className="text-xs text-gray-400 pt-6 mt-8 border-t border-gray-100">
          These Terms are a starting template and not legal advice. We
          recommend reviewing them with counsel before relying on them
          for production traffic.
        </p>
      </article>
    </main>
  )
}

const Section = ({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) => (
  <section className="mb-6">
    <h2 className="text-base font-semibold text-gray-900 mb-2">{title}</h2>
    <div className="space-y-2">{children}</div>
  </section>
)

const EmailLink = () => (
  <a
    href="mailto:dev@carbonbelt.ai"
    className="text-emerald-700 hover:text-emerald-800 underline underline-offset-2"
  >
    dev@carbonbelt.ai
  </a>
)
