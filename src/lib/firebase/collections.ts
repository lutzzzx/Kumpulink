import type {
  CollectionReference,
  DocumentReference,
  Timestamp,
} from 'firebase-admin/firestore'
import { getAdminDb } from './admin'

export type HealthStatus = 'pending' | 'online' | 'dead'

export type UserDoc = {
  name: string | null
  email: string
  createdAt: Timestamp
  updatedAt: Timestamp
}

export type DomainDoc = {
  name: string
  displayName: string
  faviconUrl: string | null
  activeCount: number
  archivedCount: number
  createdAt: Timestamp
  updatedAt: Timestamp
}

export type TagDoc = {
  name: string
  nameLower: string
  color: string
  createdAt: Timestamp
  updatedAt: Timestamp
}

export type LinkDoc = {
  domainId: string
  domainName: string
  url: string
  urlHash: string
  title: string
  description?: string
  faviconUrl?: string
  tagIds: string[]
  isArchived: boolean
  isDead: boolean
  healthStatus: HealthStatus
  httpStatus: number | null
  lastChecked: Timestamp | null
  nextCheckAt: Timestamp
  redirectStatus?: number
  redirectUrl?: string
  urlUpdatedAt?: Timestamp
  createdAt: Timestamp
  updatedAt: Timestamp
}

export type SystemJobDoc = {
  jobType: 'dead_link_check'
  status: 'success' | 'partial' | 'error'
  checked: number
  dead: number
  durationMs: number
  createdAt: Timestamp
  expiresAt: Timestamp
  errorMessage?: string
}

export function usersCollection(): CollectionReference<UserDoc> {
  return getAdminDb().collection('users') as CollectionReference<UserDoc>
}

export function userDoc(userId: string): DocumentReference<UserDoc> {
  return usersCollection().doc(userId)
}

export function userDomainsCollection(userId: string): CollectionReference<DomainDoc> {
  return userDoc(userId).collection('domains') as CollectionReference<DomainDoc>
}

export function userDomainDoc(userId: string, domainId: string): DocumentReference<DomainDoc> {
  return userDomainsCollection(userId).doc(domainId)
}

export function userTagsCollection(userId: string): CollectionReference<TagDoc> {
  return userDoc(userId).collection('tags') as CollectionReference<TagDoc>
}

export function userTagDoc(userId: string, tagId: string): DocumentReference<TagDoc> {
  return userTagsCollection(userId).doc(tagId)
}

export function userLinksCollection(userId: string): CollectionReference<LinkDoc> {
  return userDoc(userId).collection('links') as CollectionReference<LinkDoc>
}

export function userLinkDoc(userId: string, linkId: string): DocumentReference<LinkDoc> {
  return userLinksCollection(userId).doc(linkId)
}

export function systemJobsCollection(): CollectionReference<SystemJobDoc> {
  return getAdminDb().collection('system_jobs') as CollectionReference<SystemJobDoc>
}
