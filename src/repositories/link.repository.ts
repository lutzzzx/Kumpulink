import { FieldValue, Timestamp, type DocumentSnapshot } from 'firebase-admin/firestore'
import { getAdminDb } from '@/lib/firebase/admin'
import {
  userDomainDoc,
  userLinkDoc,
  userLinksCollection,
  userTagDoc,
  type DomainDoc,
  type HealthStatus,
  type LinkDoc,
} from '@/lib/firebase/collections'
import { AppError } from '@/lib/errors'
import {
  buildFaviconUrl,
  formatDomainDisplayName,
  hashUrl,
  normalizeDomainId,
} from '@/lib/utils'
import { MAX_TAGS_PER_LINK } from '@/schemas/link.schema'
import { type LinkItem } from '@/components/links/LinkCard'
import { type TagRecord } from './tag.repository'

export const DEFAULT_LINKS_PAGE_SIZE = 50
const WRITE_BATCH_CHUNK_SIZE = 400
const NEXT_CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000

export type LinkStats = {
  totalCount: number
  onlineCount: number
  deadCount: number
}

export type LinksPageResult = {
  links: LinkItem[]
  nextCursor: string | null
}

export type LinkHealthCandidate = {
  id: string
  url: string
  isDead: boolean
  httpStatus: number | null
}

export type LinkHealthUpdate = {
  linkId: string
  isDead: boolean
  httpStatus: number | null
}

function mapDocToLinkItem(
  id: string,
  data: LinkDoc,
  tagMap: Map<string, TagRecord>
): LinkItem {
  const tags = (data.tagIds ?? [])
    .map((tagId) => tagMap.get(tagId))
    .filter((tag): tag is TagRecord => Boolean(tag))

  return {
    id,
    url: data.url,
    title: data.title,
    description: data.description ?? null,
    faviconUrl: data.faviconUrl ?? null,
    isDead: data.isDead,
    isArchived: data.isArchived,
    lastChecked: data.lastChecked ? data.lastChecked.toDate().toISOString() : null,
    httpStatus: data.httpStatus ?? null,
    createdAt: data.createdAt.toDate().toISOString(),
    updatedAt: data.updatedAt.toDate().toISOString(),
    domain: {
      name: data.domainName,
    },
    tags,
  }
}

function applyDomainDelta(
  activeCount: number,
  archivedCount: number,
  activeDelta: number,
  archivedDelta: number
): { nextActive: number; nextArchived: number; shouldDelete: boolean } {
  const nextActive = Math.max(0, activeCount + activeDelta)
  const nextArchived = Math.max(0, archivedCount + archivedDelta)
  return {
    nextActive,
    nextArchived,
    shouldDelete: nextActive === 0 && nextArchived === 0,
  }
}

export async function listUserLinksPage(
  userId: string,
  tagList: TagRecord[],
  options: { isArchived: boolean; limit?: number; cursorId?: string }
): Promise<LinksPageResult> {
  const pageSize = Math.min(Math.max(options.limit ?? DEFAULT_LINKS_PAGE_SIZE, 1), 100)
  const orderField = options.isArchived ? 'updatedAt' : 'createdAt'

  let query = userLinksCollection(userId)
    .where('isArchived', '==', options.isArchived)
    .orderBy(orderField, 'desc')

  if (options.cursorId) {
    const cursorSnap = await userLinkDoc(userId, options.cursorId).get()
    if (!cursorSnap.exists) {
      return { links: [], nextCursor: null }
    }
    query = query.startAfter(cursorSnap)
  }

  const snapshot = await query.limit(pageSize + 1).get()
  const hasMore = snapshot.docs.length > pageSize
  const pageDocs = hasMore ? snapshot.docs.slice(0, pageSize) : snapshot.docs

  const tagMap = new Map<string, TagRecord>(tagList.map((tag) => [tag.id, tag]))
  const links = pageDocs.map((doc) => mapDocToLinkItem(doc.id, doc.data(), tagMap))
  const nextCursor = hasMore && pageDocs.length > 0 ? pageDocs[pageDocs.length - 1].id : null

  return { links, nextCursor }
}

export async function getUserLinkStats(
  userId: string,
  isArchived: boolean
): Promise<LinkStats> {
  const linksRef = userLinksCollection(userId)

  if (isArchived) {
    const totalSnap = await linksRef.where('isArchived', '==', true).count().get()
    return {
      totalCount: totalSnap.data().count,
      onlineCount: 0,
      deadCount: 0,
    }
  }

  const [totalSnap, onlineSnap, deadSnap] = await Promise.all([
    linksRef.where('isArchived', '==', false).count().get(),
    linksRef
      .where('isArchived', '==', false)
      .where('healthStatus', '==', 'online')
      .count()
      .get(),
    linksRef
      .where('isArchived', '==', false)
      .where('healthStatus', '==', 'dead')
      .count()
      .get(),
  ])

  return {
    totalCount: totalSnap.data().count,
    onlineCount: onlineSnap.data().count,
    deadCount: deadSnap.data().count,
  }
}

export async function createUserLink(
  userId: string,
  input: {
    url: string
    domainName: string
    title: string
    description?: string
    tagIds?: string[]
  }
): Promise<LinkItem> {
  const db = getAdminDb()
  const domainId = normalizeDomainId(input.domainName)
  const faviconUrl = buildFaviconUrl(input.domainName)
  const urlHash = hashUrl(input.url)
  const uniqueTagIds = Array.from(new Set(input.tagIds ?? []))

  const domainRef = userDomainDoc(userId, domainId)
  const newLinkRef = userLinksCollection(userId).doc()
  const now = Timestamp.now()

  const createdTags = await db.runTransaction(async (tx) => {
    // 1. Check duplicate URL by hash
    const dupQuery = userLinksCollection(userId)
      .where('urlHash', '==', urlHash)
      .limit(1)
      .select()
    const dupSnap = await tx.get(dupQuery)
    if (!dupSnap.empty) {
      throw new AppError('CONFLICT', 'This exact link has already been saved.')
    }

    // 2. Verify all tags belong to user
    const resolvedTags: TagRecord[] = []
    if (uniqueTagIds.length > 0) {
      const tagRefs = uniqueTagIds.map((tagId) => userTagDoc(userId, tagId))
      const tagSnaps = await tx.getAll(...tagRefs)
      for (const snap of tagSnaps) {
        if (!snap.exists) {
          throw new AppError('VALIDATION', 'Invalid tags provided.')
        }
        const tagData = snap.data()
        if (tagData) {
          resolvedTags.push({
            id: snap.id,
            name: tagData.name,
            color: tagData.color,
          })
        }
      }
    }

    // 3. Read domain document
    const domainSnap = await tx.get(domainRef)

    // 4. Writes
    if (!domainSnap.exists) {
      tx.set(domainRef, {
        name: input.domainName,
        displayName: formatDomainDisplayName(input.domainName),
        faviconUrl,
        activeCount: 1,
        archivedCount: 0,
        createdAt: now,
        updatedAt: now,
      })
    } else {
      tx.update(domainRef, {
        activeCount: FieldValue.increment(1),
        updatedAt: now,
      })
    }

    const linkData: LinkDoc = {
      domainId,
      domainName: input.domainName,
      url: input.url,
      urlHash,
      title: input.title,
      faviconUrl,
      tagIds: uniqueTagIds,
      isArchived: false,
      isDead: false,
      healthStatus: 'pending',
      httpStatus: null,
      lastChecked: null,
      nextCheckAt: now,
      createdAt: now,
      updatedAt: now,
    }

    const trimmedDesc = input.description?.trim()
    if (trimmedDesc) {
      linkData.description = trimmedDesc
    }

    tx.set(newLinkRef, linkData)
    return resolvedTags
  })

  const isoNow = now.toDate().toISOString()
  return {
    id: newLinkRef.id,
    url: input.url,
    title: input.title,
    description: input.description?.trim() || null,
    faviconUrl,
    isDead: false,
    isArchived: false,
    lastChecked: null,
    httpStatus: null,
    createdAt: isoNow,
    updatedAt: isoNow,
    domain: { name: input.domainName },
    tags: createdTags,
  }
}

export async function updateUserLink(
  userId: string,
  input: {
    id: string
    url: string
    domainName: string
    title: string
    description?: string | null
    tagIds?: string[]
  }
): Promise<LinkItem> {
  const db = getAdminDb()
  const linkRef = userLinkDoc(userId, input.id)
  const now = Timestamp.now()
  const uniqueTagIds = input.tagIds !== undefined ? Array.from(new Set(input.tagIds)) : undefined

  const updatedState = await db.runTransaction(async (tx) => {
    // ALL reads first
    const linkSnap = await tx.get(linkRef)
    if (!linkSnap.exists) {
      throw new AppError('NOT_FOUND', 'Link not found.')
    }
    const current = linkSnap.data()
    if (!current) {
      throw new AppError('NOT_FOUND', 'Link not found.')
    }

    const isUrlChanged = input.url !== current.url
    const newDomainId = isUrlChanged ? normalizeDomainId(input.domainName) : current.domainId
    const newUrlHash = isUrlChanged ? hashUrl(input.url) : current.urlHash
    const isDomainChanged = isUrlChanged && newDomainId !== current.domainId

    if (isUrlChanged) {
      const dupSnap = await tx.get(
        userLinksCollection(userId)
          .where('urlHash', '==', newUrlHash)
          .limit(2)
          .select()
      )
      if (dupSnap.docs.some((doc) => doc.id !== input.id)) {
        throw new AppError('CONFLICT', 'This exact link has already been saved.')
      }
    }

    let resolvedTags: TagRecord[] | undefined
    if (uniqueTagIds !== undefined) {
      resolvedTags = []
      if (uniqueTagIds.length > 0) {
        const tagRefs = uniqueTagIds.map((tagId) => userTagDoc(userId, tagId))
        const tagSnaps = await tx.getAll(...tagRefs)
        for (const snap of tagSnaps) {
          if (!snap.exists) {
            throw new AppError('VALIDATION', 'Invalid tags provided.')
          }
          const tagData = snap.data()
          if (tagData) {
            resolvedTags.push({
              id: snap.id,
              name: tagData.name,
              color: tagData.color,
            })
          }
        }
      }
    }

    let oldDomainSnap: DocumentSnapshot<DomainDoc> | null = null
    let newDomainSnap: DocumentSnapshot<DomainDoc> | null = null
    const oldDomainRef = userDomainDoc(userId, current.domainId)
    const newDomainRef = userDomainDoc(userId, newDomainId)

    if (isDomainChanged) {
      const [oldSnap, newSnap] = await Promise.all([tx.get(oldDomainRef), tx.get(newDomainRef)])
      oldDomainSnap = oldSnap
      newDomainSnap = newSnap
    }

    // ALL writes after reads
    const faviconUrl = isUrlChanged ? buildFaviconUrl(input.domainName) : current.faviconUrl

    if (isDomainChanged) {
      if (oldDomainSnap?.exists) {
        const oldData = oldDomainSnap.data()!
        const { nextActive, nextArchived, shouldDelete } = applyDomainDelta(
          oldData.activeCount,
          oldData.archivedCount,
          current.isArchived ? 0 : -1,
          current.isArchived ? -1 : 0
        )
        if (shouldDelete) {
          tx.delete(oldDomainRef)
        } else {
          tx.update(oldDomainRef, {
            activeCount: nextActive,
            archivedCount: nextArchived,
            updatedAt: now,
          })
        }
      }

      if (!newDomainSnap?.exists) {
        tx.set(newDomainRef, {
          name: input.domainName,
          displayName: formatDomainDisplayName(input.domainName),
          faviconUrl: faviconUrl ?? buildFaviconUrl(input.domainName),
          activeCount: current.isArchived ? 0 : 1,
          archivedCount: current.isArchived ? 1 : 0,
          createdAt: now,
          updatedAt: now,
        })
      } else {
        tx.update(newDomainRef, {
          ...(current.isArchived
            ? { archivedCount: FieldValue.increment(1) }
            : { activeCount: FieldValue.increment(1) }),
          updatedAt: now,
        })
      }
    }

    const trimmedDesc = input.description?.trim()
    const updatePayload: Record<string, unknown> = {
      url: input.url,
      urlHash: newUrlHash,
      domainId: newDomainId,
      domainName: isUrlChanged ? input.domainName : current.domainName,
      title: input.title,
      description: trimmedDesc ? trimmedDesc : FieldValue.delete(),
      updatedAt: now,
    }

    if (uniqueTagIds !== undefined) {
      updatePayload.tagIds = uniqueTagIds
    }

    if (isUrlChanged) {
      updatePayload.faviconUrl = faviconUrl
      updatePayload.isDead = false
      updatePayload.healthStatus = 'pending' satisfies HealthStatus
      updatePayload.httpStatus = null
      updatePayload.lastChecked = null
      updatePayload.nextCheckAt = now
      updatePayload.urlUpdatedAt = now
    }

    tx.update(linkRef, updatePayload)

    return {
      domainName: isUrlChanged ? input.domainName : current.domainName,
      faviconUrl: faviconUrl ?? null,
      isDead: isUrlChanged ? false : current.isDead,
      isArchived: current.isArchived,
      lastChecked: isUrlChanged
        ? null
        : current.lastChecked
          ? current.lastChecked.toDate().toISOString()
          : null,
      httpStatus: isUrlChanged ? null : current.httpStatus ?? null,
      createdAt: current.createdAt.toDate().toISOString(),
      tags: resolvedTags ?? [],
    }
  })

  return {
    id: input.id,
    url: input.url,
    title: input.title,
    description: input.description?.trim() || null,
    faviconUrl: updatedState.faviconUrl,
    isDead: updatedState.isDead,
    isArchived: updatedState.isArchived,
    lastChecked: updatedState.lastChecked,
    httpStatus: updatedState.httpStatus,
    createdAt: updatedState.createdAt,
    updatedAt: now.toDate().toISOString(),
    domain: { name: updatedState.domainName },
    tags: updatedState.tags,
  }
}

export async function deleteUserLink(userId: string, linkId: string): Promise<void> {
  const db = getAdminDb()
  const linkRef = userLinkDoc(userId, linkId)
  const now = Timestamp.now()

  await db.runTransaction(async (tx) => {
    const linkSnap = await tx.get(linkRef)
    if (!linkSnap.exists) {
      throw new AppError('NOT_FOUND', 'Link not found.')
    }
    const linkData = linkSnap.data()
    if (!linkData) {
      throw new AppError('NOT_FOUND', 'Link not found.')
    }

    const domainRef = userDomainDoc(userId, linkData.domainId)
    const domainSnap = await tx.get(domainRef)

    tx.delete(linkRef)

    if (domainSnap.exists) {
      const domainData = domainSnap.data()!
      const { nextActive, nextArchived, shouldDelete } = applyDomainDelta(
        domainData.activeCount,
        domainData.archivedCount,
        linkData.isArchived ? 0 : -1,
        linkData.isArchived ? -1 : 0
      )
      if (shouldDelete) {
        tx.delete(domainRef)
      } else {
        tx.update(domainRef, {
          activeCount: nextActive,
          archivedCount: nextArchived,
          updatedAt: now,
        })
      }
    }
  })
}

export async function setUserLinkArchived(
  userId: string,
  linkId: string,
  isArchived: boolean
): Promise<void> {
  const db = getAdminDb()
  const linkRef = userLinkDoc(userId, linkId)
  const now = Timestamp.now()

  await db.runTransaction(async (tx) => {
    const linkSnap = await tx.get(linkRef)
    if (!linkSnap.exists) {
      throw new AppError('NOT_FOUND', 'Link not found.')
    }
    const linkData = linkSnap.data()
    if (!linkData) {
      throw new AppError('NOT_FOUND', 'Link not found.')
    }

    if (linkData.isArchived === isArchived) {
      return
    }

    const domainRef = userDomainDoc(userId, linkData.domainId)
    const domainSnap = await tx.get(domainRef)

    tx.update(linkRef, {
      isArchived,
      updatedAt: now,
    })

    if (domainSnap.exists) {
      const domainData = domainSnap.data()!
      const { nextActive, nextArchived } = applyDomainDelta(
        domainData.activeCount,
        domainData.archivedCount,
        isArchived ? -1 : 1,
        isArchived ? 1 : -1
      )
      tx.update(domainRef, {
        activeCount: nextActive,
        archivedCount: nextArchived,
        updatedAt: now,
      })
    }
  })
}

export async function bulkDeleteUserLinks(
  userId: string,
  linkIds: string[]
): Promise<void> {
  const uniqueIds = Array.from(new Set(linkIds))
  if (uniqueIds.length === 0) return

  const db = getAdminDb()
  const now = Timestamp.now()

  await db.runTransaction(async (tx) => {
    const linkRefs = uniqueIds.map((id) => userLinkDoc(userId, id))
    const linkSnaps = await tx.getAll(...linkRefs)

    if (linkSnaps.some((snap) => !snap.exists)) {
      throw new AppError('NOT_FOUND', 'Some links were not found or access is forbidden.')
    }

    const domainDeltas = new Map<string, { activeDelta: number; archivedDelta: number }>()
    for (const snap of linkSnaps) {
      const data = snap.data()!
      const currentDelta = domainDeltas.get(data.domainId) ?? {
        activeDelta: 0,
        archivedDelta: 0,
      }
      if (data.isArchived) {
        currentDelta.archivedDelta -= 1
      } else {
        currentDelta.activeDelta -= 1
      }
      domainDeltas.set(data.domainId, currentDelta)
    }

    const domainIds = Array.from(domainDeltas.keys())
    const domainRefs = domainIds.map((id) => userDomainDoc(userId, id))
    const domainSnaps = domainRefs.length > 0 ? await tx.getAll(...domainRefs) : []

    for (const linkRef of linkRefs) {
      tx.delete(linkRef)
    }

    for (let i = 0; i < domainSnaps.length; i++) {
      const domainSnap = domainSnaps[i]
      if (!domainSnap.exists) continue
      const delta = domainDeltas.get(domainIds[i])!
      const domainData = domainSnap.data()!
      const { nextActive, nextArchived, shouldDelete } = applyDomainDelta(
        domainData.activeCount,
        domainData.archivedCount,
        delta.activeDelta,
        delta.archivedDelta
      )
      if (shouldDelete) {
        tx.delete(domainSnap.ref)
      } else {
        tx.update(domainSnap.ref, {
          activeCount: nextActive,
          archivedCount: nextArchived,
          updatedAt: now,
        })
      }
    }
  })
}

export async function bulkSetUserLinksArchived(
  userId: string,
  linkIds: string[],
  isArchived: boolean
): Promise<void> {
  const uniqueIds = Array.from(new Set(linkIds))
  if (uniqueIds.length === 0) return

  const db = getAdminDb()
  const now = Timestamp.now()

  await db.runTransaction(async (tx) => {
    const linkRefs = uniqueIds.map((id) => userLinkDoc(userId, id))
    const linkSnaps = await tx.getAll(...linkRefs)

    if (linkSnaps.some((snap) => !snap.exists)) {
      throw new AppError('NOT_FOUND', 'Some links were not found or access is forbidden.')
    }

    const linksToUpdate = linkSnaps.filter((snap) => snap.data()?.isArchived !== isArchived)
    if (linksToUpdate.length === 0) {
      return
    }

    const domainDeltas = new Map<string, { activeDelta: number; archivedDelta: number }>()
    for (const snap of linksToUpdate) {
      const data = snap.data()!
      const currentDelta = domainDeltas.get(data.domainId) ?? {
        activeDelta: 0,
        archivedDelta: 0,
      }
      if (isArchived) {
        currentDelta.activeDelta -= 1
        currentDelta.archivedDelta += 1
      } else {
        currentDelta.activeDelta += 1
        currentDelta.archivedDelta -= 1
      }
      domainDeltas.set(data.domainId, currentDelta)
    }

    const domainIds = Array.from(domainDeltas.keys())
    const domainRefs = domainIds.map((id) => userDomainDoc(userId, id))
    const domainSnaps = domainRefs.length > 0 ? await tx.getAll(...domainRefs) : []

    for (const snap of linksToUpdate) {
      tx.update(snap.ref, {
        isArchived,
        updatedAt: now,
      })
    }

    for (let i = 0; i < domainSnaps.length; i++) {
      const domainSnap = domainSnaps[i]
      if (!domainSnap.exists) continue
      const delta = domainDeltas.get(domainIds[i])!
      const domainData = domainSnap.data()!
      const { nextActive, nextArchived } = applyDomainDelta(
        domainData.activeCount,
        domainData.archivedCount,
        delta.activeDelta,
        delta.archivedDelta
      )
      tx.update(domainSnap.ref, {
        activeCount: nextActive,
        archivedCount: nextArchived,
        updatedAt: now,
      })
    }
  })
}

export async function bulkAddTagsToUserLinks(
  userId: string,
  linkIds: string[],
  tagIds: string[]
): Promise<void> {
  const uniqueLinkIds = Array.from(new Set(linkIds))
  const uniqueTagIds = Array.from(new Set(tagIds))
  if (uniqueLinkIds.length === 0 || uniqueTagIds.length === 0) return

  const db = getAdminDb()
  const linkRefs = uniqueLinkIds.map((id) => userLinkDoc(userId, id))
  const tagRefs = uniqueTagIds.map((id) => userTagDoc(userId, id))

  const [linkSnaps, tagSnaps] = await Promise.all([
    db.getAll(...linkRefs),
    db.getAll(...tagRefs),
  ])

  if (linkSnaps.some((snap) => !snap.exists)) {
    throw new AppError('NOT_FOUND', 'Some links were not found or access is forbidden.')
  }
  if (tagSnaps.some((snap) => !snap.exists)) {
    throw new AppError('VALIDATION', 'Some tags were not found or access is forbidden.')
  }

  for (const snap of linkSnaps) {
    const existingTagIds = snap.data()?.tagIds ?? []
    const mergedCount = new Set([...existingTagIds, ...uniqueTagIds]).size
    if (mergedCount > MAX_TAGS_PER_LINK) {
      throw new AppError(
        'VALIDATION',
        `A link cannot have more than ${MAX_TAGS_PER_LINK} tags.`
      )
    }
  }

  const now = Timestamp.now()
  for (let i = 0; i < linkRefs.length; i += WRITE_BATCH_CHUNK_SIZE) {
    const chunk = linkRefs.slice(i, i + WRITE_BATCH_CHUNK_SIZE)
    const batch = db.batch()
    for (const ref of chunk) {
      batch.update(ref, {
        tagIds: FieldValue.arrayUnion(...uniqueTagIds),
        updatedAt: now,
      })
    }
    await batch.commit()
  }
}

export async function assignTagsToUserLink(
  userId: string,
  linkId: string,
  tagIds: string[]
): Promise<void> {
  const uniqueTagIds = Array.from(new Set(tagIds))
  const db = getAdminDb()
  const linkRef = userLinkDoc(userId, linkId)

  const linkSnap = await linkRef.get()
  if (!linkSnap.exists) {
    throw new AppError('NOT_FOUND', 'Link not found.')
  }

  if (uniqueTagIds.length > 0) {
    const tagRefs = uniqueTagIds.map((id) => userTagDoc(userId, id))
    const tagSnaps = await db.getAll(...tagRefs)
    if (tagSnaps.some((snap) => !snap.exists)) {
      throw new AppError('VALIDATION', 'Invalid tags provided.')
    }
  }

  await linkRef.update({
    tagIds: uniqueTagIds,
    updatedAt: Timestamp.now(),
  })
}

export async function getUserLinksForHealthCheck(
  userId: string,
  maxLinks = 200
): Promise<LinkHealthCandidate[]> {
  const snapshot = await userLinksCollection(userId)
    .where('isArchived', '==', false)
    .select('url', 'isDead', 'httpStatus')
    .limit(maxLinks)
    .get()

  return snapshot.docs.map((doc) => {
    const data = doc.data() as Pick<LinkDoc, 'url' | 'isDead' | 'httpStatus'>
    return {
      id: doc.id,
      url: data.url,
      isDead: Boolean(data.isDead),
      httpStatus: data.httpStatus ?? null,
    }
  })
}

export async function applyHealthCheckResults(
  userId: string,
  results: LinkHealthUpdate[]
): Promise<void> {
  if (results.length === 0) return

  const db = getAdminDb()
  const nowMs = Date.now()
  const now = Timestamp.fromMillis(nowMs)
  const nextCheckAt = Timestamp.fromMillis(nowMs + NEXT_CHECK_INTERVAL_MS)

  for (let i = 0; i < results.length; i += WRITE_BATCH_CHUNK_SIZE) {
    const chunk = results.slice(i, i + WRITE_BATCH_CHUNK_SIZE)
    const batch = db.batch()
    for (const item of chunk) {
      const healthStatus: HealthStatus = item.isDead ? 'dead' : 'online'
      batch.update(userLinkDoc(userId, item.linkId), {
        isDead: item.isDead,
        healthStatus,
        httpStatus: item.httpStatus,
        lastChecked: now,
        nextCheckAt,
        updatedAt: now,
      })
    }
    await batch.commit()
  }
}
