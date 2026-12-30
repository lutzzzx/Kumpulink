import dotenv from 'dotenv'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { cert, getApp, getApps, initializeApp } from 'firebase-admin/app'
import { getAuth, type UserImportRecord } from 'firebase-admin/auth'
import { getFirestore, Timestamp } from 'firebase-admin/firestore'
import { Client } from 'pg'

// Load .env.local first (Next.js convention), then fallback to .env
dotenv.config({ path: '.env.local' })
dotenv.config({ path: '.env' })

type SourceUser = {
  id: string
  name: string | null
  email: string
  password_hash: string
  created_at: string | Date
  updated_at: string | Date
}

type SourceDomain = {
  id: string
  user_id: string
  name: string
  display_name: string
  favicon_url: string | null
  created_at: string | Date
}

type SourceTag = {
  id: string
  user_id: string
  name: string
  color: string
  created_at: string | Date
}

type SourceLink = {
  id: string
  user_id: string
  domain_id: string
  url: string
  title: string
  description: string | null
  favicon_url: string | null
  is_dead: boolean
  is_archived: boolean
  last_checked: string | Date | null
  http_status: number | null
  redirect_status: number | null
  redirect_url: string | null
  url_updated_at: string | Date | null
  created_at: string | Date
  updated_at: string | Date
}

type SourceLinkTag = {
  link_id: string
  tag_id: string
  assigned_at: string | Date
}

type SourceDataset = {
  users: SourceUser[]
  domains: SourceDomain[]
  tags: SourceTag[]
  links: SourceLink[]
  linkTags: SourceLinkTag[]
}

type CliOptions = {
  dryRun: boolean
  skipAuth: boolean
  fromJsonPath: string | null
  showHelp: boolean
}

const FIRESTORE_BATCH_LIMIT = 400
const AUTH_IMPORT_BATCH_LIMIT = 1000
const MAX_TAGS_PER_LINK = 20

function parseCliArgs(argv: string[]): CliOptions {
  const dryRun = argv.includes('--dry-run')
  const skipAuth = argv.includes('--skip-auth')
  const showHelp = argv.includes('--help') || argv.includes('-h')
  const jsonArg = argv.find((arg) => arg.startsWith('--from-json='))
  const fromJsonPath = jsonArg ? jsonArg.slice('--from-json='.length).trim() : null

  return { dryRun, skipAuth, fromJsonPath, showHelp }
}

function printHelp(): void {
  console.log(`
Kumpulink Supabase/PostgreSQL -> Firebase Migration Script

Usage:
  npx tsx scripts/migrate-to-firebase.ts [options]

Options:
  --dry-run             Simulate migration and print counts/samples without writing to Firebase
  --from-json=<path>    Read source data from a JSON export file instead of SOURCE_DATABASE_URL
  --skip-auth           Skip Firebase Auth user import (Firestore sync only)
  --help, -h            Show this help message

Required Environment Variables:
  SOURCE_DATABASE_URL   PostgreSQL/Supabase connection string (unless --from-json is passed)
  FIREBASE_PROJECT_ID   Target Firebase project ID (required unless --dry-run)
  FIREBASE_CLIENT_EMAIL Service account email (required unless --dry-run or emulator active)
  FIREBASE_PRIVATE_KEY  Service account private key (required unless --dry-run or emulator active)
`)
}

function toTimestamp(value: string | Date | null | undefined, fallback?: Date): Timestamp {
  if (!value) {
    return Timestamp.fromDate(fallback ?? new Date())
  }
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) {
    return Timestamp.fromDate(fallback ?? new Date())
  }
  return Timestamp.fromDate(date)
}

function normalizeDomainId(domainName: string): string {
  return domainName.trim().toLowerCase().replace(/^www\./, '').replace(/\//g, '_')
}

function hashUrl(url: string): string {
  return createHash('sha256').update(url.trim()).digest('hex').slice(0, 32)
}

function initFirebaseAdmin(): void {
  if (getApps().length > 0) return

  const projectId = process.env.FIREBASE_PROJECT_ID
  if (!projectId) {
    throw new Error('FIREBASE_PROJECT_ID environment variable is required.')
  }

  const emulatorActive = Boolean(
    process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST
  )
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL
  const rawPrivateKey = process.env.FIREBASE_PRIVATE_KEY

  if (emulatorActive && (!clientEmail || !rawPrivateKey)) {
    initializeApp({ projectId })
    return
  }

  if (!clientEmail || !rawPrivateKey) {
    throw new Error(
      'FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY are required when not using emulators.'
    )
  }

  const unquoted =
    rawPrivateKey.startsWith('"') && rawPrivateKey.endsWith('"')
      ? rawPrivateKey.slice(1, -1)
      : rawPrivateKey
  const privateKey = unquoted.replace(/\\n/g, '\n')

  initializeApp({
    credential: cert({
      projectId,
      clientEmail,
      privateKey,
    }),
    projectId,
  })
}

async function loadSourceFromJson(filePath: string): Promise<SourceDataset> {
  console.log(`[Source] Reading dataset from JSON file: ${filePath}`)
  const content = await readFile(filePath, 'utf8')
  const parsed = JSON.parse(content) as Partial<SourceDataset>
  return {
    users: parsed.users ?? [],
    domains: parsed.domains ?? [],
    tags: parsed.tags ?? [],
    links: parsed.links ?? [],
    linkTags: parsed.linkTags ?? [],
  }
}

async function loadSourceFromPostgres(): Promise<SourceDataset> {
  const connectionString = process.env.SOURCE_DATABASE_URL || process.env.DATABASE_URL
  if (!connectionString) {
    throw new Error(
      'Missing SOURCE_DATABASE_URL (or DATABASE_URL). Provide it in .env or use --from-json=<path>.'
    )
  }

  const isLocal =
    connectionString.includes('localhost') || connectionString.includes('127.0.0.1')

  const client = new Client({
    connectionString,
    ssl: isLocal ? false : { rejectUnauthorized: false },
  })

  console.log(`[Source] Connecting to PostgreSQL (${isLocal ? 'local' : 'remote/SSL'})...`)
  await client.connect()

  try {
    const usersRes = await client.query<SourceUser>(
      'SELECT id, name, email, password_hash, created_at, updated_at FROM users ORDER BY created_at ASC'
    )
    const domainsRes = await client.query<SourceDomain>(
      'SELECT id, user_id, name, display_name, favicon_url, created_at FROM domains ORDER BY created_at ASC'
    )
    const tagsRes = await client.query<SourceTag>(
      'SELECT id, user_id, name, color, created_at FROM tags ORDER BY created_at ASC'
    )
    const linksRes = await client.query<SourceLink>(
      'SELECT id, user_id, domain_id, url, title, description, favicon_url, is_dead, is_archived, last_checked, http_status, redirect_status, redirect_url, url_updated_at, created_at, updated_at FROM links ORDER BY created_at ASC'
    )
    const linkTagsRes = await client.query<SourceLinkTag>(
      'SELECT link_id, tag_id, assigned_at FROM link_tags'
    )

    return {
      users: usersRes.rows,
      domains: domainsRes.rows,
      tags: tagsRes.rows,
      links: linksRes.rows,
      linkTags: linkTagsRes.rows,
    }
  } finally {
    await client.end()
  }
}

type WriteOperation = {
  ref: FirebaseFirestore.DocumentReference
  data: Record<string, unknown>
}

async function commitInBatches(
  db: FirebaseFirestore.Firestore,
  operations: WriteOperation[],
  label: string
): Promise<void> {
  if (operations.length === 0) {
    console.log(`[Firestore] ${label}: 0 writes needed.`)
    return
  }

  let committed = 0
  for (let i = 0; i < operations.length; i += FIRESTORE_BATCH_LIMIT) {
    const chunk = operations.slice(i, i + FIRESTORE_BATCH_LIMIT)
    const batch = db.batch()
    for (const op of chunk) {
      batch.set(op.ref, op.data, { merge: true })
    }
    await batch.commit()
    committed += chunk.length
    console.log(`[Firestore] ${label}: ${committed}/${operations.length} written`)
  }
}

async function migrateAuthUsers(users: SourceUser[], dryRun: boolean): Promise<{ imported: number; skipped: number; failed: number }> {
  if (users.length === 0) {
    console.log('[Auth] No users to import.')
    return { imported: 0, skipped: 0, failed: 0 }
  }

  if (dryRun) {
    console.log(`[Auth] [DRY-RUN] Would import ${users.length} users with bcrypt password hashes.`)
    return { imported: users.length, skipped: 0, failed: 0 }
  }

  const adminAuth = getAuth(getApp())
  const existingUids = new Set<string>()

  // Check existing UIDs in chunks of 100 (getUsers limit)
  for (let i = 0; i < users.length; i += 100) {
    const identifiers = users.slice(i, i + 100).map((u) => ({ uid: u.id }))
    const lookup = await adminAuth.getUsers(identifiers)
    for (const record of lookup.users) {
      existingUids.add(record.uid)
    }
  }

  const usersToImport = users.filter((u) => !existingUids.has(u.id))
  const skipped = users.length - usersToImport.length
  let imported = 0
  let failed = 0

  if (usersToImport.length === 0) {
    console.log(`[Auth] All ${skipped} users already exist in Firebase Auth. Skipping import.`)
    return { imported: 0, skipped, failed: 0 }
  }

  for (let i = 0; i < usersToImport.length; i += AUTH_IMPORT_BATCH_LIMIT) {
    const chunk = usersToImport.slice(i, i + AUTH_IMPORT_BATCH_LIMIT)
    const records: UserImportRecord[] = chunk.map((u) => ({
      uid: u.id,
      email: u.email.trim().toLowerCase(),
      displayName: u.name ?? undefined,
      emailVerified: false,
      passwordHash: Buffer.from(u.password_hash),
    }))

    const result = await adminAuth.importUsers(records, {
      hash: { algorithm: 'BCRYPT' },
    })

    imported += result.successCount
    failed += result.failureCount

    if (result.errors.length > 0) {
      for (const err of result.errors) {
        console.error(`[Auth] Failed to import user index=${err.index}: ${err.error.message}`)
      }
    }
  }

  console.log(`[Auth] Done. Imported: ${imported}, Skipped (existing): ${skipped}, Failed: ${failed}`)
  return { imported, skipped, failed }
}

async function run(): Promise<void> {
  const startedAt = Date.now()
  const options = parseCliArgs(process.argv.slice(2))

  if (options.showHelp) {
    printHelp()
    return
  }

  console.log(
    `=== Kumpulink Migration (${options.dryRun ? 'DRY-RUN' : 'LIVE'}) ===`
  )

  const dataset = options.fromJsonPath
    ? await loadSourceFromJson(options.fromJsonPath)
    : await loadSourceFromPostgres()

  console.log('[Source] Loaded counts:', {
    users: dataset.users.length,
    domains: dataset.domains.length,
    tags: dataset.tags.length,
    links: dataset.links.length,
    linkTags: dataset.linkTags.length,
  })

  // Index domains by source ID
  const domainById = new Map<string, SourceDomain>()
  for (const domain of dataset.domains) {
    domainById.set(domain.id, domain)
  }

  // Group tag IDs per link (deduplicated & capped to MAX_TAGS_PER_LINK)
  const tagIdsByLinkId = new Map<string, string[]>()
  let truncatedTagLinks = 0
  for (const rel of dataset.linkTags) {
    const existing = tagIdsByLinkId.get(rel.link_id) ?? []
    if (!existing.includes(rel.tag_id)) {
      if (existing.length < MAX_TAGS_PER_LINK) {
        existing.push(rel.tag_id)
      } else {
        truncatedTagLinks += 1
      }
      tagIdsByLinkId.set(rel.link_id, existing)
    }
  }

  if (truncatedTagLinks > 0) {
    console.warn(`[Transform] Truncated ${truncatedTagLinks} extra tag associations exceeding ${MAX_TAGS_PER_LINK}/link.`)
  }

  // Compute accurate activeCount / archivedCount per user+domain from actual links
  type DomainCountEntry = {
    userId: string
    domainId: string
    name: string
    displayName: string
    faviconUrl: string | null
    activeCount: number
    archivedCount: number
    createdAt: Timestamp
  }

  const domainCounts = new Map<string, DomainCountEntry>()
  const now = new Date()

  let skippedOrphanLinks = 0
  const transformedLinks: Array<{
    userId: string
    linkId: string
    data: Record<string, unknown>
  }> = []

  for (const link of dataset.links) {
    const sourceDomain = domainById.get(link.domain_id)
    if (!sourceDomain) {
      skippedOrphanLinks += 1
      continue
    }

    const normalizedDomainId = normalizeDomainId(sourceDomain.name)
    const domainKey = `${link.user_id}::${normalizedDomainId}`
    let countEntry = domainCounts.get(domainKey)
    if (!countEntry) {
      countEntry = {
        userId: link.user_id,
        domainId: normalizedDomainId,
        name: sourceDomain.name.trim().toLowerCase().replace(/^www\./, ''),
        displayName: sourceDomain.display_name,
        faviconUrl: sourceDomain.favicon_url,
        activeCount: 0,
        archivedCount: 0,
        createdAt: toTimestamp(sourceDomain.created_at, now),
      }
      domainCounts.set(domainKey, countEntry)
    }

    if (link.is_archived) {
      countEntry.archivedCount += 1
    } else {
      countEntry.activeCount += 1
    }

    const createdAtTs = toTimestamp(link.created_at, now)
    const updatedAtTs = toTimestamp(link.updated_at, now)
    const lastCheckedTs = link.last_checked ? toTimestamp(link.last_checked) : null
    const healthStatus = link.is_dead
      ? 'dead'
      : lastCheckedTs !== null
        ? 'online'
        : 'pending'

    const linkPayload: Record<string, unknown> = {
      domainId: normalizedDomainId,
      domainName: countEntry.name,
      url: link.url,
      urlHash: hashUrl(link.url),
      title: link.title,
      tagIds: tagIdsByLinkId.get(link.id) ?? [],
      isArchived: Boolean(link.is_archived),
      isDead: Boolean(link.is_dead),
      healthStatus,
      httpStatus: link.http_status ?? null,
      lastChecked: lastCheckedTs,
      nextCheckAt: lastCheckedTs
        ? Timestamp.fromMillis(lastCheckedTs.toMillis() + 24 * 60 * 60 * 1000)
        : Timestamp.fromDate(now),
      createdAt: createdAtTs,
      updatedAt: updatedAtTs,
    }

    if (link.description && link.description.trim().length > 0) {
      linkPayload.description = link.description.trim()
    }
    if (link.favicon_url && link.favicon_url.trim().length > 0) {
      linkPayload.faviconUrl = link.favicon_url.trim()
    }
    if (link.redirect_status !== null && link.redirect_status !== undefined) {
      linkPayload.redirectStatus = link.redirect_status
    }
    if (link.redirect_url && link.redirect_url.trim().length > 0) {
      linkPayload.redirectUrl = link.redirect_url.trim()
    }
    if (link.url_updated_at) {
      linkPayload.urlUpdatedAt = toTimestamp(link.url_updated_at)
    }

    transformedLinks.push({
      userId: link.user_id,
      linkId: link.id,
      data: linkPayload,
    })
  }

  const skippedOrphanDomains = dataset.domains.length - domainCounts.size
  console.log('[Transform] Summary:', {
    users: dataset.users.length,
    nonEmptyDomains: domainCounts.size,
    skippedOrphanDomains,
    tags: dataset.tags.length,
    links: transformedLinks.length,
    skippedOrphanLinks,
  })

  if (options.dryRun) {
    if (transformedLinks.length > 0) {
      console.log('[DRY-RUN] Sample transformed link:', transformedLinks[0])
    }
    if (domainCounts.size > 0) {
      console.log('[DRY-RUN] Sample transformed domain:', Array.from(domainCounts.values())[0])
    }
    if (!options.skipAuth) {
      await migrateAuthUsers(dataset.users, true)
    }
    console.log(`[DRY-RUN] Simulation completed in ${Date.now() - startedAt}ms. No writes performed.`)
    return
  }

  initFirebaseAdmin()
  const db = getFirestore(getApp())
  db.settings({ ignoreUndefinedProperties: true })

  // 1. Import Firebase Auth users (with bcrypt password hashes)
  if (!options.skipAuth) {
    await migrateAuthUsers(dataset.users, false)
  } else {
    console.log('[Auth] Skipped due to --skip-auth flag.')
  }

  // 2. Write Firestore user profiles
  const userOps: WriteOperation[] = dataset.users.map((user) => ({
    ref: db.collection('users').doc(user.id),
    data: {
      name: user.name ?? null,
      email: user.email.trim().toLowerCase(),
      createdAt: toTimestamp(user.created_at, now),
      updatedAt: toTimestamp(user.updated_at, now),
    },
  }))
  await commitInBatches(db, userOps, 'users')

  // 3. Write Firestore domain documents (with computed activeCount & archivedCount)
  const domainOps: WriteOperation[] = Array.from(domainCounts.values()).map((entry) => ({
    ref: db.collection('users').doc(entry.userId).collection('domains').doc(entry.domainId),
    data: {
      name: entry.name,
      displayName: entry.displayName,
      faviconUrl: entry.faviconUrl,
      activeCount: entry.activeCount,
      archivedCount: entry.archivedCount,
      createdAt: entry.createdAt,
      updatedAt: Timestamp.fromDate(now),
    },
  }))
  await commitInBatches(db, domainOps, 'domains')

  // 4. Write Firestore tag documents
  const tagOps: WriteOperation[] = dataset.tags.map((tag) => ({
    ref: db.collection('users').doc(tag.user_id).collection('tags').doc(tag.id),
    data: {
      name: tag.name,
      nameLower: tag.name.trim().toLowerCase(),
      color: tag.color,
      createdAt: toTimestamp(tag.created_at, now),
      updatedAt: Timestamp.fromDate(now),
    },
  }))
  await commitInBatches(db, tagOps, 'tags')

  // 5. Write Firestore link documents (with embedded bounded tagIds)
  const linkOps: WriteOperation[] = transformedLinks.map((item) => ({
    ref: db.collection('users').doc(item.userId).collection('links').doc(item.linkId),
    data: item.data,
  }))
  await commitInBatches(db, linkOps, 'links')

  console.log(`=== Migration completed successfully in ${Date.now() - startedAt}ms ===`)
}

run().catch((error) => {
  console.error('[Migration] Fatal error:', error)
  process.exit(1)
})
