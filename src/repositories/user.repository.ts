import { Timestamp } from 'firebase-admin/firestore'
import { userDoc, type UserDoc } from '@/lib/firebase/collections'

export type UserProfile = {
  id: string
  name: string | null
  email: string
  createdAt: string
  updatedAt: string
}

export async function createUserProfile(
  uid: string,
  input: { name: string | null; email: string }
): Promise<UserProfile> {
  const now = Timestamp.now()
  const docData: UserDoc = {
    name: input.name,
    email: input.email.trim().toLowerCase(),
    createdAt: now,
    updatedAt: now,
  }

  await userDoc(uid).set(docData)

  return {
    id: uid,
    name: docData.name,
    email: docData.email,
    createdAt: now.toDate().toISOString(),
    updatedAt: now.toDate().toISOString(),
  }
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const snapshot = await userDoc(uid).get()
  if (!snapshot.exists) {
    return null
  }

  const data = snapshot.data()
  if (!data) {
    return null
  }

  return {
    id: snapshot.id,
    name: data.name ?? null,
    email: data.email,
    createdAt: data.createdAt.toDate().toISOString(),
    updatedAt: data.updatedAt.toDate().toISOString(),
  }
}

export async function deleteUserProfile(uid: string): Promise<void> {
  await userDoc(uid).delete()
}
