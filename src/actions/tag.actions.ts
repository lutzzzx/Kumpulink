'use server'

import { revalidatePath } from 'next/cache'
import { auth } from '@/auth'
import { AssignTagsSchema, CreateTagSchema, UpdateTagSchema } from '@/schemas/tag.schema'
import { toUserErrorMessage } from '@/lib/errors'
import {
  createTagService,
  deleteTagService,
  getUserTagsService,
  updateTagService,
} from '@/services/tag.service'
import { assignTagsToLinkService } from '@/services/link.service'

export type TagActionResponse<T = unknown> = {
  success: boolean
  data?: T
  error?: string
}

export type TagActionItem = {
  id: string
  name: string
  color: string
}

export async function getUserTagsAction(): Promise<TagActionResponse<TagActionItem[]>> {
  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: 'Unauthenticated' }
  }

  try {
    const tags = await getUserTagsService(session.user.id)
    return { success: true, data: tags }
  } catch (error) {
    console.error('Get user tags error:', error)
    return { success: false, error: toUserErrorMessage(error, 'Something went wrong.') }
  }
}

export async function createTagAction(input: unknown): Promise<TagActionResponse<TagActionItem>> {
  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: 'Unauthenticated' }
  }

  const parsed = CreateTagSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues.map((e) => e.message).join(', ') }
  }

  try {
    const tag = await createTagService(session.user.id, parsed.data)
    revalidatePath('/dashboard')
    revalidatePath('/archive')
    return { success: true, data: tag }
  } catch (error) {
    console.error('Create tag error:', error)
    return { success: false, error: toUserErrorMessage(error) }
  }
}

export async function updateTagAction(input: unknown): Promise<TagActionResponse<TagActionItem>> {
  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: 'Unauthenticated' }
  }

  const parsed = UpdateTagSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues.map((e) => e.message).join(', ') }
  }

  try {
    const updated = await updateTagService(session.user.id, parsed.data)
    revalidatePath('/dashboard')
    revalidatePath('/archive')
    return { success: true, data: updated }
  } catch (error) {
    console.error('Update tag error:', error)
    return { success: false, error: toUserErrorMessage(error) }
  }
}

export async function deleteTagAction(tagId: string): Promise<TagActionResponse> {
  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: 'Unauthenticated' }
  }

  if (!tagId || typeof tagId !== 'string') {
    return { success: false, error: 'Invalid tag ID.' }
  }

  try {
    await deleteTagService(session.user.id, tagId)
    revalidatePath('/dashboard')
    revalidatePath('/archive')
    return { success: true }
  } catch (error) {
    console.error('Delete tag error:', error)
    return { success: false, error: toUserErrorMessage(error) }
  }
}

export async function assignTagsToLinkAction(input: unknown): Promise<TagActionResponse> {
  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: 'Unauthenticated' }
  }

  const parsed = AssignTagsSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues.map((e) => e.message).join(', ') }
  }

  try {
    await assignTagsToLinkService(session.user.id, parsed.data.linkId, parsed.data.tagIds)
    revalidatePath('/dashboard')
    revalidatePath('/archive')
    return { success: true }
  } catch (error) {
    console.error('Assign tags error:', error)
    return { success: false, error: toUserErrorMessage(error) }
  }
}
