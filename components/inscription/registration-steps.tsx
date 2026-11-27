import { getTranslations } from "next-intl/server"
import { HEADING_2, HEADING_3 } from "@/lib/ui/classes"

const STEPS = ["choose", "fill", "publish"] as const

const RegistrationSteps = async () => {
  const t = await getTranslations("registration")

  return (
    <section aria-labelledby="registration-steps-heading" className="mb-12">
      <h2 id="registration-steps-heading" className={HEADING_2}>
        {t("stepsTitle")}
      </h2>
      <ol className="mt-6 grid gap-6">
        {STEPS.map((step, index) => (
          <li key={step} className="border-primary/40 border-t pt-4">
            <span
              className="text-primary font-mono text-[0.8125rem] tabular-nums"
              aria-hidden="true"
            >
              {String(index + 1).padStart(2, "0")}
            </span>
            <h3 className={`${HEADING_3} mt-1`}>
              {step === "choose" ? (
                <a
                  href="#registration-links-heading"
                  className="hover:text-primary inline-flex min-h-11 items-center underline decoration-1 underline-offset-4 transition-colors"
                >
                  {t(`steps.${step}.title`)}
                </a>
              ) : (
                t(`steps.${step}.title`)
              )}
            </h3>
            <p className="text-ed-bone text-ev-body mt-2">{t(`steps.${step}.text`)}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}

export { RegistrationSteps }
