'use server'

import { redirect } from 'next/navigation'
import { LoginSchema, RegisterSchema } from '@/schemas/auth.schema'
import {
  loginUserService,
  logoutUserService,
  registerUserService,
} from '@/services/auth.service'
import { toUserErrorMessage } from '@/lib/errors'

export type ActionResponse = {
  success: boolean
  error?: string
}

export async function loginUser(input: unknown): Promise<ActionResponse> {
  const parsed = LoginSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: 'Invalid inputs.' }
  }

  try {
    await loginUserService(parsed.data)
    return { success: true }
  } catch (error) {
    console.error('Login error:', error)
    return {
      success: false,
      error: toUserErrorMessage(error, 'Authentication failed. Please try again.'),
    }
  }
}

export async function registerUser(input: unknown): Promise<ActionResponse> {
  const parsed = RegisterSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: 'Invalid inputs.' }
  }

  try {
    await registerUserService(parsed.data)
    return { success: true }
  } catch (error) {
    console.error('Registration error:', error)
    return {
      success: false,
      error: toUserErrorMessage(error, 'Failed to register. Please try again.'),
    }
  }
}

export async function logoutUser(): Promise<void> {
  await logoutUserService()
  redirect('/login')
}
