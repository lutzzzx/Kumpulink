import {
  createUserTag,
  deleteUserTag,
  listUserTags,
  updateUserTag,
  type TagRecord,
} from '@/repositories/tag.repository'

export async function getUserTagsService(userId: string): Promise<TagRecord[]> {
  return listUserTags(userId)
}

export async function createTagService(
  userId: string,
  input: { name: string; color: string }
): Promise<TagRecord> {
  return createUserTag(userId, input)
}

export async function updateTagService(
  userId: string,
  input: { id: string; name: string; color: string }
): Promise<TagRecord> {
  return updateUserTag(userId, input)
}

export async function deleteTagService(userId: string, tagId: string): Promise<void> {
  return deleteUserTag(userId, tagId)
}
