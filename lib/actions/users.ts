"use server"

import { randomBytes } from "node:crypto"
import { revalidatePath } from "next/cache"
import { hashPassword } from "better-auth/crypto"
import { prisma } from "@/lib/prisma"
import { isEmailEnabled, sendEmail } from "@/lib/email"
import { requireRole } from "@/lib/rbac"
import {
  inviteUserSchema,
  setupAccountSchema,
  updateDepartmentsSchema,
  updateRoleSchema,
} from "@/lib/schemas/user"
import type { Role } from "@prisma/client"

export type UserActionResult = {
  success: boolean
  message: string
  errors?: Record<string, string[]>
  userId?: string
  /** Populated when emails are disabled — the admin must share this URL manually. */
  setupUrl?: string
}

export const getAdminUsers = async () => {
  await requireRole("ADMIN")

  return prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      departments: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
  })
}

export type AdminUser = Awaited<ReturnType<typeof getAdminUsers>>[number]

// The invitation link sets the account's password: it needs an unguessable token.
const generateToken = (): string => randomBytes(32).toString("base64url")

export const inviteUser = async (formData: FormData): Promise<UserActionResult> => {
  try {
    await requireRole("ADMIN")

    const raw = {
      email: formData.get("email") as string,
      role: formData.get("role") as string,
      departments: formData.getAll("departments"),
    }

    const result = inviteUserSchema.safeParse(raw)

    if (!result.success) {
      return {
        success: false,
        message: "Veuillez corriger les erreurs du formulaire.",
        errors: result.error.flatten().fieldErrors as Record<string, string[]>,
      }
    }

    const data = result.data

    // Check if email already registered
    const existing = await prisma.user.findUnique({
      where: { email: data.email },
    })

    if (existing) {
      return {
        success: false,
        message: "Cet email est déjà enregistré.",
        errors: { email: ["Cet email est déjà utilisé"] },
      }
    }

    // Generate invite token only — password is set later via /admin/setup-account
    const token = generateToken()
    const baseUrl =
      process.env.NEXT_PUBLIC_SITE_URL ||
      process.env.NEXT_PUBLIC_BASE_URL ||
      "http://localhost:3010"

    // Create user without a credential account: it is created when the invitee
    // submits a password through /admin/setup-account.
    const user = await prisma.user.create({
      data: {
        name: data.email.split("@")[0],
        email: data.email,
        role: data.role as Role,
        departments: data.role === "ADMIN" ? [] : [...new Set(data.departments)],
      },
    })

    // Create verification token
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours
    await prisma.verification.create({
      data: {
        identifier: `invite-${user.id}`,
        value: token,
        expiresAt,
      },
    })

    const setupUrl = `${baseUrl}/fr/admin/setup-account?token=${token}&email=${encodeURIComponent(data.email)}`

    revalidatePath("/admin/users")

    // When email delivery is not configured (local dev, preprod without Resend),
    // skip the send and surface the setup URL so the admin can share it manually.
    if (!isEmailEnabled()) {
      return {
        success: true,
        message:
          "Utilisateur créé. L'envoi d'email est désactivé sur cet environnement — partagez le lien ci-dessous manuellement.",
        userId: user.id,
        setupUrl,
      }
    }

    try {
      await sendEmail({
        to: data.email,
        subject: "Invitation - Accès administrateur Pierres en Lumières",
        html: `
        <div style="font-family: sans-serif; max-width: 500px; margin: 0 auto; padding: 20px;">
          <h1 style="color: #f59e0b; font-size: 24px;">Pierres en Lumières</h1>
          <p>Vous avez été invité à rejoindre l'administration de Pierres en Lumières en tant que <strong>${data.role === "ADMIN" ? "Administrateur" : "Éditeur"}</strong>.</p>
          <p>Cliquez sur le lien ci-dessous pour définir votre mot de passe :</p>
          <a href="${setupUrl}" style="display: inline-block; padding: 12px 24px; background-color: #f59e0b; color: #0f172a; text-decoration: none; border-radius: 6px; font-weight: bold;">
            Configurer mon compte
          </a>
          <p style="color: #666; font-size: 12px; margin-top: 20px;">
            Ce lien expire dans 24 heures. Si vous n'avez pas demandé cette invitation, ignorez cet email.
          </p>
        </div>
      `,
      })
    } catch (error) {
      // The account exists already: hand the link over instead of losing it.
      console.error("Invite email error:", error)
      return {
        success: true,
        message:
          "Utilisateur créé, mais l'email n'a pas pu partir — partagez le lien ci-dessous manuellement.",
        userId: user.id,
        setupUrl,
      }
    }

    return {
      success: true,
      message: "Utilisateur invité avec succès. Un email a été envoyé.",
      userId: user.id,
    }
  } catch (error) {
    console.error("Invite user error:", error)
    return {
      success: false,
      message: "Une erreur est survenue lors de l'invitation.",
    }
  }
}

type ResolvedInvite =
  | { ok: true; userId: string; verificationId: string }
  | { ok: false; result: UserActionResult }

const resolveInviteToken = async (email: string, token: string): Promise<ResolvedInvite> => {
  const invalid: UserActionResult = {
    success: false,
    message: "Lien d'invitation invalide ou expiré.",
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  })
  if (!user) return { ok: false, result: invalid }

  const verification = await prisma.verification.findFirst({
    where: { identifier: `invite-${user.id}`, value: token },
    select: { id: true, expiresAt: true },
  })
  if (!verification) return { ok: false, result: invalid }

  if (verification.expiresAt.getTime() < Date.now()) {
    await prisma.verification.delete({ where: { id: verification.id } })
    return { ok: false, result: { success: false, message: "Lien d'invitation expiré." } }
  }

  return { ok: true, userId: user.id, verificationId: verification.id }
}

const persistCredentialPassword = async (params: {
  userId: string
  verificationId: string
  hashedPassword: string
}) => {
  const { userId, verificationId, hashedPassword } = params

  await prisma.$transaction(async (tx) => {
    const existingAccount = await tx.account.findFirst({
      where: { userId, providerId: "credential" },
      select: { id: true },
    })

    if (existingAccount) {
      await tx.account.update({
        where: { id: existingAccount.id },
        data: { password: hashedPassword },
      })
    } else {
      await tx.account.create({
        data: {
          userId,
          accountId: userId,
          providerId: "credential",
          password: hashedPassword,
        },
      })
    }

    await tx.user.update({ where: { id: userId }, data: { emailVerified: true } })
    await tx.verification.delete({ where: { id: verificationId } })
  })
}

export const setupAccount = async (input: {
  token: string
  email: string
  password: string
}): Promise<UserActionResult> => {
  try {
    const result = setupAccountSchema.safeParse(input)
    if (!result.success) {
      return {
        success: false,
        message: "Lien invalide ou mot de passe trop court.",
        errors: result.error.flatten().fieldErrors as Record<string, string[]>,
      }
    }

    const { token, email, password } = result.data
    const invite = await resolveInviteToken(email, token)
    if (!invite.ok) return invite.result

    const hashedPassword = await hashPassword(password)
    await persistCredentialPassword({
      userId: invite.userId,
      verificationId: invite.verificationId,
      hashedPassword,
    })

    return { success: true, message: "Mot de passe défini. Vous pouvez vous connecter." }
  } catch (error) {
    console.error("Setup account error:", error)
    return {
      success: false,
      message: "Une erreur est survenue lors de la configuration du compte.",
    }
  }
}

export const updateUserRole = async (formData: FormData): Promise<UserActionResult> => {
  try {
    await requireRole("ADMIN")

    const raw = {
      userId: formData.get("userId") as string,
      role: formData.get("role") as string,
    }

    const result = updateRoleSchema.safeParse(raw)

    if (!result.success) {
      return {
        success: false,
        message: "Données invalides.",
        errors: result.error.flatten().fieldErrors as Record<string, string[]>,
      }
    }

    const data = result.data

    // Prevent demoting sole admin
    if (data.role === "EDITOR") {
      const adminCount = await prisma.user.count({
        where: { role: "ADMIN" },
      })

      const targetUser = await prisma.user.findUnique({
        where: { id: data.userId },
        select: { role: true },
      })

      if (targetUser?.role === "ADMIN" && adminCount === 1) {
        return {
          success: false,
          message: "Impossible de rétrograder le dernier administrateur.",
        }
      }
    }

    // An admin is always national: promoting someone drops their department scope.
    await prisma.user.update({
      where: { id: data.userId },
      data: data.role === "ADMIN" ? { role: "ADMIN", departments: [] } : { role: data.role },
    })

    revalidatePath("/admin/users")

    return {
      success: true,
      message: "Rôle mis à jour avec succès.",
    }
  } catch (error) {
    console.error("Update role error:", error)
    return {
      success: false,
      message: "Une erreur est survenue lors de la mise à jour du rôle.",
    }
  }
}

export const updateUserDepartments = async (formData: FormData): Promise<UserActionResult> => {
  try {
    await requireRole("ADMIN")
    const result = updateDepartmentsSchema.safeParse({
      userId: formData.get("userId"),
      departments: formData.getAll("departments"),
    })
    if (!result.success) {
      return { success: false, message: "Données invalides." }
    }
    const { userId, departments } = result.data
    const target = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } })
    if (!target) return { success: false, message: "Utilisateur introuvable." }
    if (target.role === "ADMIN") {
      return {
        success: false,
        message: "Un administrateur voit tous les départements : changez d'abord son rôle.",
      }
    }
    await prisma.user.update({
      where: { id: userId },
      data: { departments: [...new Set(departments)] },
    })
    revalidatePath("/admin/users")
    return {
      success: true,
      message: departments.length
        ? "Départements de l'éditeur mis à jour."
        : "L'éditeur voit désormais tous les départements.",
    }
  } catch {
    return { success: false, message: "Une erreur est survenue lors de la mise à jour." }
  }
}

export const deleteUser = async (id: string): Promise<UserActionResult> => {
  try {
    await requireRole("ADMIN")

    // Prevent deleting sole admin
    const user = await prisma.user.findUnique({
      where: { id },
      select: { role: true },
    })

    if (user?.role === "ADMIN") {
      const adminCount = await prisma.user.count({
        where: { role: "ADMIN" },
      })

      if (adminCount === 1) {
        return {
          success: false,
          message: "Impossible de supprimer le dernier administrateur.",
        }
      }
    }

    // Delete user (cascade will handle sessions/accounts)
    await prisma.user.delete({ where: { id } })

    revalidatePath("/admin/users")

    return {
      success: true,
      message: "Utilisateur supprimé avec succès.",
    }
  } catch (error) {
    console.error("Delete user error:", error)
    return {
      success: false,
      message: "Une erreur est survenue lors de la suppression.",
    }
  }
}
