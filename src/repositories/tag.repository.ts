import { FieldValue, Timestamp } from 'firebase-admin/firestore'
import { getAdminDb } from '@/lib/firebase/admin'
import {
  userLinksCollection,
  userTagDoc,
  userTagsCollection,
  type TagDoc,
} from '@/lib/firebase/collections'
import { AppError } from '@/lib/errors'

export type TagRecord = {
  id: string
  name: string
  color: string
}

const WRITE_BATCH_CHUNK_SIZE = 400

export async function listUserTags(userId: string): Promise<TagRecord[]> {
  const snapshot = await userTagsCollection(userId)
    .orderBy('nameLower', 'asc')
    .select('name', 'color')
    .get()

  return snapshot.docs.map((doc) => {
    const data = doc.data() as Pick<TagDoc, 'name' | 'color'>
    return {
      id: doc.id,
      name: data.name,
      color: data.color,
    }
  })
}

export async function verifyTagsExist(userId: string, tagIds: string[]): Promise<boolean> {
  const uniqueIds = Array.from(new Set(tagIds))
  if (uniqueIds.length === 0) return true

  const refs = uniqueIds.map((tagId) => userTagDoc(userId, tagId))
  const snapshots = await getAdminDb().getAll(...refs)
  return snapshots.every((snap) => snap.exists)
}

export async function createUserTag(
  userId: string,
  input: { name: string; color: string }
): Promise<TagRecord> {
  const trimmedName = input.name.trim()
  const nameLower = trimmedName.toLowerCase()

  const existing = await userTagsCollection(userId)
    .where('nameLower', '==', nameLower)
    .limit(1)
    .select()
    .get()

  if (!existing.empty) {
    throw new AppError('CONFLICT', 'A tag with this name already exists.')
  }

  const ref = userTagsCollection(userId).doc()
  const now = Timestamp.now()

  await ref.set({
    name: trimmedName,
    nameLower,
    color: input.color,
    createdAt: now,
    updatedAt: now,
  })

  return {
    id: ref.id,
    name: trimmedName,
    color: input.color,
  }
}

export async function updateUserTag(
  userId: string,
  input: { id: string; name: string; color: string }
): Promise<TagRecord> {
  const trimmedName = input.name.trim()
  const nameLower = trimmedName.toLowerCase()
  const ref = userTagDoc(userId, input.id)

  const existingDoc = await ref.get()
  if (!existingDoc.exists) {
    throw new AppError('NOT_FOUND', 'Tag not found.')
  }

  const collision = await userTagsCollection(userId)
    .where('nameLower', '==', nameLower)
    .limit(2)
    .select()
    .get()

  const hasOtherWithSameName = collision.docs.some((doc) => doc.id !== input.id)
  if (hasOtherWithSameName) {
    throw new AppError('CONFLICT', 'Another tag with this name already exists.')
  }

  await ref.update({
    name: trimmedName,
    nameLower,
    color: input.color,
    updatedAt: Timestamp.now(),
  })

  return {
    id: input.id,
    name: trimmedName,
    color: input.color,
  }
}

export async function deleteUserTag(userId: string, tagId: string): Promise<void> {
  const ref = userTagDoc(userId, tagId)
  const snapshot = await ref.get()
  if (!snapshot.exists) {
    throw new AppError('NOT_FOUND', 'Tag not found.')
  }

  const linkedSnapshot = await userLinksCollection(userId)
    .where('tagIds', 'array-contains', tagId)
    .select()
    .get()

  const db = getAdminDb()
  const now = Timestamp.now()

  if (linkedSnapshot.empty) {
    await ref.delete()
    return
  }

  const linkRefs = linkedSnapshot.docs.map((doc) => doc.ref)
  for (let i = 0; i < linkRefs.length; i += WRITE_BATCH_CHUNK_SIZE) {
    const chunk = linkRefs.slice(i, i + WRITE_BATCH_CHUNK_SIZE)
    const batch = db.batch()

    if (i === 0) {
      batch.delete(ref)
    }

    for (const linkRef of chunk) {
      batch.update(linkRef, {
        tagIds: FieldValue.arrayRemove(tagId),
        updatedAt: now,
      })
    }

    await batch.commit()
  }
}
