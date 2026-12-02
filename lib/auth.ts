import { betterAuth } from "better-auth"
import { prismaAdapter } from "better-auth/adapters/prisma"
import { magicLink, twoFactor } from "better-auth/plugins"
import { APIError } from "better-auth/api"
import { Resend } from "resend"
import { prisma } from "@/lib/prisma"
import { CLIENT_IP_HEADER } from "@/lib/auth-client-ip"
import { isEmailEnabled } from "@/lib/email"

const getResend = () => new Resend(process.env.RESEND_API_KEY)

const fromAddress = () =>
  process.env.RESEND_FROM_EMAIL || "Pierres en Lumières <onboarding@resend.dev>"

export const auth = betterAuth({
  basePath: "/api/auth",
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL || "http://localhost:3010",
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  advanced: {
    ipAddress: { ipAddressHeaders: [CLIENT_IP_HEADER] },
  },
  emailAndPassword: {
    enabled: true,
    // Accounts only come from an admin invitation (lib/actions/users.ts).
    disableSignUp: true,
    revokeSessionsOnPasswordReset: true,
    minPasswordLength: 8,
    sendResetPassword: async ({ user, url }) => {
      if (!isEmailEnabled()) {
        // Surface a clear server error so the client can grey out the form upstream.
        throw new APIError("SERVICE_UNAVAILABLE", {
          message: "L'envoi d'email est désactivé sur cet environnement.",
        })
      }
      await getResend().emails.send({
        from: fromAddress(),
        to: user.email,
        subject: "Réinitialisation du mot de passe — Pierres en Lumières",
        html: `
          <div style="font-family: sans-serif; max-width: 500px; margin: 0 auto; padding: 20px;">
            <h1 style="color: #f59e0b; font-size: 24px;">Pierres en Lumières</h1>
            <p>Vous avez demandé la réinitialisation de votre mot de passe.</p>
            <p>Cliquez sur le lien ci-dessous pour définir un nouveau mot de passe :</p>
            <a href="${url}" style="display: inline-block; padding: 12px 24px; background-color: #f59e0b; color: #0f172a; text-decoration: none; border-radius: 6px; font-weight: bold;">
              Réinitialiser mon mot de passe
            </a>
            <p style="color: #666; font-size: 12px; margin-top: 20px;">
              Ce lien expire dans une heure. Si vous n'avez pas demandé cette réinitialisation, ignorez cet email.
            </p>
          </div>
        `,
      })
    },
  },
  plugins: [
    magicLink({
      expiresIn: 600,
      disableSignUp: true,
      sendMagicLink: async ({ email, url }) => {
        if (!isEmailEnabled()) {
          throw new APIError("SERVICE_UNAVAILABLE", {
            message: "L'envoi d'email est désactivé sur cet environnement.",
          })
        }
        // Same answer for unknown addresses, so the form does not reveal who has an account.
        const user = await prisma.user.findUnique({ where: { email }, select: { id: true } })
        if (!user) return
        await getResend().emails.send({
          from: fromAddress(),
          to: email,
          subject: "Connexion à l'administration Pierres en Lumières",
          html: `
            <div style="font-family: sans-serif; max-width: 500px; margin: 0 auto; padding: 20px;">
              <h1 style="color: #f59e0b; font-size: 24px;">Pierres en Lumières</h1>
              <p>Cliquez sur le lien ci-dessous pour vous connecter à l'administration :</p>
              <a href="${url}" style="display: inline-block; padding: 12px 24px; background-color: #f59e0b; color: #0f172a; text-decoration: none; border-radius: 6px; font-weight: bold;">
                Se connecter
              </a>
              <p style="color: #666; font-size: 12px; margin-top: 20px;">
                Ce lien expire dans 10 minutes. Si vous n'avez pas demandé cette connexion, ignorez cet email.
              </p>
            </div>
          `,
        })
      },
    }),
    twoFactor({
      issuer: "Pierres en Lumières",
    }),
  ],
})
