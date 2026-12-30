import { AppError } from '@/lib/errors'
import { extractDomain, scrapeTitle } from '@/lib/utils'
import {
  assignTagsToUserLink,
  bulkAddTagsToUserLinks,
  bulkDeleteUserLinks,
  bulkSetUserLinksArchived,
  createUserLink,
  deleteUserLink,
  getUserLinkStats,
  listUserLinksPage,
  setUserLinkArchived,
  updateUserLink,
  type LinkStats,
  type LinksPageResult,
} from '@/repositories/link.repository'
import { listUserTags } from '@/repositories/tag.repository'
import { listUserDomains } from '@/repositories/domain.repository'
import { type LinkItem } from '@/components/links/LinkCard'
import { type DomainFilterItem } from '@/components/dashboard/DomainFilter'
import { type TagRecord } from '@/repositories/tag.repository'

export type WorkspaceDataPayload = {
  links: LinkItem[]
  domains: DomainFilterItem[]
  tags: TagRecord[]
  nextCursor: string | null
  stats: LinkStats
}

export async function getWorkspaceDataService(
  userId: string,
  isArchived: boolean,
  limit?: number
): Promise<WorkspaceDataPayload> {
  const tags = await listUserTags(userId)
  const [pageResult, domains, stats] = await Promise.all([
    listUserLinksPage(userId, tags, { isArchived, limit }),
    listUserDomains(userId, isArchived ? 'archived' : 'active'),
    getUserLinkStats(userId, isArchived),
  ])

  return {
    links: pageResult.links,
    domains,
    tags,
    nextCursor: pageResult.nextCursor,
    stats,
  }
}

export async function loadMoreLinksService(
  userId: string,
  input: { isArchived: boolean; cursorId: string; limit?: number }
): Promise<LinksPageResult> {
  const tags = await listUserTags(userId)
  return listUserLinksPage(userId, tags, input)
}

export async function createLinkService(
  userId: string,
  input: {
    url: string
    title?: string
    description?: string
    tagIds?: string[]
  }
): Promise<LinkItem> {
  const domainName = extractDomain(input.url)
  if (!domainName) {
    throw new AppError('VALIDATION', 'Could not extract valid domain from URL.')
  }

  const finalTitle = input.title?.trim() || (await scrapeTitle(input.url))

  return createUserLink(userId, {
    url: input.url,
    domainName,
    title: finalTitle,
    description: input.description,
    tagIds: input.tagIds,
  })
}

export async function updateLinkService(
  userId: string,
  input: {
    id: string
    url: string
    title: string
    description?: string | null
    tagIds?: string[]
  }
): Promise<LinkItem> {
  const domainName = extractDomain(input.url)
  if (!domainName) {
    throw new AppError('VALIDATION', 'Could not extract valid domain from URL.')
  }

  return updateUserLink(userId, {
    id: input.id,
    url: input.url,
    domainName,
    title: input.title,
    description: input.description,
    tagIds: input.tagIds,
  })
}

export async function deleteLinkService(userId: string, linkId: string): Promise<void> {
  return deleteUserLink(userId, linkId)
}

export async function archiveLinkService(userId: string, linkId: string): Promise<void> {
  return setUserLinkArchived(userId, linkId, true)
}

export async function unarchiveLinkService(userId: string, linkId: string): Promise<void> {
  return setUserLinkArchived(userId, linkId, false)
}

export async function bulkDeleteLinksService(userId: string, linkIds: string[]): Promise<void> {
  return bulkDeleteUserLinks(userId, linkIds)
}

export async function bulkArchiveLinksService(userId: string, linkIds: string[]): Promise<void> {
  return bulkSetUserLinksArchived(userId, linkIds, true)
}

export async function bulkUnarchiveLinksService(userId: string, linkIds: string[]): Promise<void> {
  return bulkSetUserLinksArchived(userId, linkIds, false)
}

export async function bulkTagLinksService(
  userId: string,
  linkIds: string[],
  tagIds: string[]
): Promise<void> {
  return bulkAddTagsToUserLinks(userId, linkIds, tagIds)
}

export async function assignTagsToLinkService(
  userId: string,
  linkId: string,
  tagIds: string[]
): Promise<void> {
  return assignTagsToUserLink(userId, linkId, tagIds)
}
