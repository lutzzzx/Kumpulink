'use server'

import { revalidatePath } from 'next/cache'
import { auth } from '@/auth'
import {
  CreateLinkSchema,
  LoadMoreLinksSchema,
  UpdateLinkSchema,
} from '@/schemas/link.schema'
import { BulkArchiveSchema, BulkDeleteSchema, BulkTagSchema } from '@/schemas/tag.schema'
import { scrapeTitle } from '@/lib/utils'
import { toUserErrorMessage } from '@/lib/errors'
import {
  archiveLinkService,
  bulkArchiveLinksService,
  bulkDeleteLinksService,
  bulkTagLinksService,
  bulkUnarchiveLinksService,
  createLinkService,
  deleteLinkService,
  loadMoreLinksService,
  unarchiveLinkService,
  updateLinkService,
} from '@/services/link.service'
import { checkUserLinks } from '@/services/deadLink.service'
import { type LinkItem } from '@/components/links/LinkCard'

export type LinkActionResponse<T = unknown> = {
  success: boolean
  data?: T
  error?: string
}

export async function createLinkAction(input: unknown): Promise<LinkActionResponse<LinkItem>> {
  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: 'Unauthenticated' }
  }

  const parsed = CreateLinkSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues.map((e) => e.message).join(', ') }
  }

  try {
    const link = await createLinkService(session.user.id, parsed.data)
    revalidatePath('/dashboard')
    return { success: true, data: link }
  } catch (error) {
    console.error('Create link error:', error)
    return { success: false, error: toUserErrorMessage(error) }
  }
}

export async function updateLinkAction(input: unknown): Promise<LinkActionResponse<LinkItem>> {
  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: 'Unauthenticated' }
  }

  const parsed = UpdateLinkSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues.map((e) => e.message).join(', ') }
  }

  try {
    const updated = await updateLinkService(session.user.id, parsed.data)
    revalidatePath('/dashboard')
    revalidatePath('/archive')
    return { success: true, data: updated }
  } catch (error) {
    console.error('Update link error:', error)
    return { success: false, error: toUserErrorMessage(error) }
  }
}

export async function loadMoreLinksAction(
  input: unknown
): Promise<LinkActionResponse<{ links: LinkItem[]; nextCursor: string | null }>> {
  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: 'Unauthenticated' }
  }

  const parsed = LoadMoreLinksSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues.map((e) => e.message).join(', ') }
  }

  try {
    const page = await loadMoreLinksService(session.user.id, parsed.data)
    return { success: true, data: page }
  } catch (error) {
    console.error('Load more links error:', error)
    return { success: false, error: toUserErrorMessage(error) }
  }
}

export async function scrapeTitleAction(
  url: string
): Promise<LinkActionResponse<{ title: string }>> {
  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: 'Unauthenticated' }
  }

  if (!url || typeof url !== 'string' || (!url.startsWith('http://') && !url.startsWith('https://'))) {
    return { success: false, error: 'Invalid URL' }
  }

  try {
    const title = await scrapeTitle(url)
    return { success: true, data: { title } }
  } catch (error) {
    console.error('Scrape title error:', error)
    return { success: false, error: 'Failed to scrape title' }
  }
}

export async function deleteLinkAction(linkId: string): Promise<LinkActionResponse> {
  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: 'Unauthenticated' }
  }

  if (!linkId || typeof linkId !== 'string') {
    return { success: false, error: 'Invalid link ID.' }
  }

  try {
    await deleteLinkService(session.user.id, linkId)
    revalidatePath('/dashboard')
    revalidatePath('/archive')
    return { success: true }
  } catch (error) {
    console.error('Delete link error:', error)
    return { success: false, error: toUserErrorMessage(error) }
  }
}

export async function archiveLinkAction(linkId: string): Promise<LinkActionResponse> {
  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: 'Unauthenticated' }
  }

  if (!linkId || typeof linkId !== 'string') {
    return { success: false, error: 'Invalid link ID.' }
  }

  try {
    await archiveLinkService(session.user.id, linkId)
    revalidatePath('/dashboard')
    revalidatePath('/archive')
    return { success: true }
  } catch (error) {
    console.error('Archive link error:', error)
    return { success: false, error: toUserErrorMessage(error) }
  }
}

export async function unarchiveLinkAction(linkId: string): Promise<LinkActionResponse> {
  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: 'Unauthenticated' }
  }

  if (!linkId || typeof linkId !== 'string') {
    return { success: false, error: 'Invalid link ID.' }
  }

  try {
    await unarchiveLinkService(session.user.id, linkId)
    revalidatePath('/dashboard')
    revalidatePath('/archive')
    return { success: true }
  } catch (error) {
    console.error('Unarchive link error:', error)
    return { success: false, error: toUserErrorMessage(error) }
  }
}

export async function bulkDeleteAction(input: unknown): Promise<LinkActionResponse> {
  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: 'Unauthenticated' }
  }

  const parsed = BulkDeleteSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues.map((e) => e.message).join(', ') }
  }

  try {
    await bulkDeleteLinksService(session.user.id, parsed.data.linkIds)
    revalidatePath('/dashboard')
    revalidatePath('/archive')
    return { success: true }
  } catch (error) {
    console.error('Bulk delete error:', error)
    return { success: false, error: toUserErrorMessage(error) }
  }
}

export async function bulkArchiveAction(input: unknown): Promise<LinkActionResponse> {
  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: 'Unauthenticated' }
  }

  const parsed = BulkArchiveSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues.map((e) => e.message).join(', ') }
  }

  try {
    await bulkArchiveLinksService(session.user.id, parsed.data.linkIds)
    revalidatePath('/dashboard')
    revalidatePath('/archive')
    return { success: true }
  } catch (error) {
    console.error('Bulk archive error:', error)
    return { success: false, error: toUserErrorMessage(error) }
  }
}

export async function bulkUnarchiveAction(input: unknown): Promise<LinkActionResponse> {
  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: 'Unauthenticated' }
  }

  const parsed = BulkArchiveSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues.map((e) => e.message).join(', ') }
  }

  try {
    await bulkUnarchiveLinksService(session.user.id, parsed.data.linkIds)
    revalidatePath('/dashboard')
    revalidatePath('/archive')
    return { success: true }
  } catch (error) {
    console.error('Bulk unarchive error:', error)
    return { success: false, error: toUserErrorMessage(error) }
  }
}

export async function bulkTagAction(input: unknown): Promise<LinkActionResponse> {
  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: 'Unauthenticated' }
  }

  const parsed = BulkTagSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues.map((e) => e.message).join(', ') }
  }

  try {
    await bulkTagLinksService(session.user.id, parsed.data.linkIds, parsed.data.tagIds)
    revalidatePath('/dashboard')
    return { success: true }
  } catch (error) {
    console.error('Bulk tag error:', error)
    return { success: false, error: toUserErrorMessage(error) }
  }
}

export async function checkLinksAction(): Promise<
  LinkActionResponse<{ checked: number; dead: number }>
> {
  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: 'Unauthenticated' }
  }

  try {
    const result = await checkUserLinks(session.user.id)
    revalidatePath('/dashboard')
    revalidatePath('/archive')
    return { success: true, data: result }
  } catch (error) {
    console.error('Check links action error:', error)
    return {
      success: false,
      error: toUserErrorMessage(error, 'Failed to run link checks. Please try again.'),
    }
  }
}
