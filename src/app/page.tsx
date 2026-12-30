import React from 'react'
import { auth } from '@/auth'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { Button } from '@/components/ui/Button'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import styles from './page.module.css'

export const metadata = {
  title: 'Kumpulink — Personal Bookmarking, Automated',
  description: 'A private, self-hosted bookmarking workspace with automatic domain grouping, custom tags, and live dead-link detection.',
}

export default async function LandingPage(): Promise<React.JSX.Element> {
  const session = await auth()

  if (session?.user) {
    redirect('/dashboard')
  }

  return (
    <div className={styles.page}>
      <div className={styles.gridBackdrop} aria-hidden="true" />

      {/* Floating Glass Header */}
      <header className={styles.header}>
        <nav className={styles.nav} aria-label="Primary Navigation">
          <Link href="/" className={styles.logoContainer}>
            <span className={styles.logoFrame}>
              <Image src="/logo.png" alt="Kumpulink Logo" width={28} height={28} priority />
            </span>
            <span className={styles.logo}>Kumpulink</span>
            <span className={styles.versionTag}>OSS</span>
          </Link>

          <div className={styles.centerLinks}>
            <Link href="#how-it-works" className={styles.navLink}>How it Works</Link>
            <Link href="#features" className={styles.navLink}>Features</Link>
            <Link href="#faq" className={styles.navLink}>FAQ</Link>
          </div>

          <div className={styles.navActions}>
            <ThemeToggle />
            <Link href="/login" className={styles.linkWrapper}>
              <Button variant="ghost" size="sm">Sign In</Button>
            </Link>
            <Link href="/register" className={`${styles.linkWrapper} ${styles.desktopOnlyCta}`}>
              <Button variant="primary" size="sm">Get Started</Button>
            </Link>
          </div>
        </nav>
      </header>

      <main className={styles.main}>
        {/* Asymmetric Hero Section */}
        <section className={styles.heroSection}>
          <div className={styles.heroGrid}>
            <div className={styles.heroCopy}>
              <div className={styles.eyebrowPill}>
                <span className={styles.eyebrowDot} />
                <span>Self-hosted personal bookmark workspace</span>
              </div>

              <h1 className={`${styles.heroTitle} text-hero`}>
                Your Bookmarks,
                <br />
                <span className={styles.heroAccent}>Curated &amp; Alive.</span>
              </h1>

              <p className={styles.heroSubtitle}>
                Drop any URL and move on. Kumpulink scrapes titles and favicons, groups links by domain automatically, organizes with custom tags, and monitors every bookmark for link rot.
              </p>

              <div className={styles.heroCtas}>
                <Link href="/register" className={styles.linkWrapper}>
                  <Button variant="primary" size="lg">
                    Create Free Account
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="5" y1="12" x2="19" y2="12" />
                      <polyline points="12 5 19 12 12 19" />
                    </svg>
                  </Button>
                </Link>
                <a
                  href="https://github.com/lutzzzx/Kumpulink"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.linkWrapper}
                >
                  <Button variant="secondary" size="lg">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22" />
                    </svg>
                    View on GitHub
                  </Button>
                </a>
              </div>

              <div className={styles.proofBar}>
                <div className={styles.proofItem}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  <span>Auto domain grouping</span>
                </div>
                <div className={styles.proofItem}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  <span>Background dead-link radar</span>
                </div>
                <div className={styles.proofItem}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  <span>Isolated Firebase cloud data</span>
                </div>
              </div>
            </div>

            {/* Layered Live Preview Showcase */}
            <div className={styles.heroShowcase}>
              <div className={styles.showcaseGlow} aria-hidden="true" />

              <div className={styles.previewWindow}>
                <div className={styles.previewChrome}>
                  <div className={styles.chromeDots}>
                    <span className={styles.dotRed} />
                    <span className={styles.dotYellow} />
                    <span className={styles.dotGreen} />
                  </div>
                  <div className={styles.chromeAddress}>kumpulink.local/dashboard</div>
                  <span className={styles.chromeLivePill}>
                    <span className={styles.chromeLiveDot} />
                    Live
                  </span>
                </div>

                <div className={styles.previewContent}>
                  {/* Group 1: GitHub */}
                  <div className={styles.previewGroup}>
                    <div className={styles.previewGroupHeader}>
                      <span className={styles.previewDomainBadge}>GH</span>
                      <span className={styles.previewGroupTitle}>GitHub</span>
                      <span className={styles.previewGroupCount}>2</span>
                    </div>
                    <div className={styles.previewCards}>
                      <div className={styles.previewCard}>
                        <div className={styles.previewCardTop}>
                          <span className={styles.previewCardTitle}>Next.js App Router Architecture Guide</span>
                          <span className={`${styles.previewStatus} ${styles.statusOnline}`}>Online</span>
                        </div>
                        <div className={styles.previewCardMeta}>
                          <span className={styles.previewDomainMono}>github.com</span>
                          <span className={styles.previewTagPrimary}>Docs</span>
                          <span className={styles.previewTagSecondary}>Frontend</span>
                        </div>
                      </div>

                      <div className={styles.previewCard}>
                        <div className={styles.previewCardTop}>
                          <span className={styles.previewCardTitle}>Firestore Query Optimization &amp; Indexes</span>
                          <span className={`${styles.previewStatus} ${styles.statusOnline}`}>Online</span>
                        </div>
                        <div className={styles.previewCardMeta}>
                          <span className={styles.previewDomainMono}>github.com</span>
                          <span className={styles.previewTagSecondary}>Backend</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Group 2: Design */}
                  <div className={styles.previewGroup}>
                    <div className={styles.previewGroupHeader}>
                      <span className={`${styles.previewDomainBadge} ${styles.badgeBlue}`}>FG</span>
                      <span className={styles.previewGroupTitle}>Figma &amp; Design</span>
                      <span className={styles.previewGroupCount}>2</span>
                    </div>
                    <div className={styles.previewCards}>
                      <div className={styles.previewCard}>
                        <div className={styles.previewCardTop}>
                          <span className={styles.previewCardTitle}>CreateSpace UI Token Kit v2</span>
                          <span className={`${styles.previewStatus} ${styles.statusOnline}`}>Online</span>
                        </div>
                        <div className={styles.previewCardMeta}>
                          <span className={styles.previewDomainMono}>figma.com</span>
                          <span className={styles.previewTagPrimary}>Design</span>
                        </div>
                      </div>

                      <div className={`${styles.previewCard} ${styles.previewCardDead}`}>
                        <div className={styles.previewCardTop}>
                          <span className={styles.previewCardTitle}>Legacy Icon Pack Archive (2022)</span>
                          <span className={`${styles.previewStatus} ${styles.statusDead}`}>Dead · 404</span>
                        </div>
                        <div className={styles.previewCardMeta}>
                          <span className={styles.previewDomainMono}>old-assets.io</span>
                          <span className={styles.previewCheckedNote}>Flagged automatically</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Overlapping Floating Telemetry Pill */}
              <div className={styles.floatingStatCard}>
                <div className={styles.floatingStatIcon}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
                  </svg>
                </div>
                <div>
                  <div className={styles.floatingStatValue}>98.6% Healthy</div>
                  <div className={styles.floatingStatLabel}>Auto-checked every 6 hours</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Full-Bleed Editorial Workflow Band (DESIGN.md Bold Color Block) */}
        <section className={styles.workflowBand} id="how-it-works">
          <div className={styles.workflowInner}>
            <div className={styles.workflowHeader}>
              <span className={styles.bandEyebrow}>How Kumpulink Works</span>
              <h2 className={`${styles.bandTitle} text-h2`}>
                From cluttered browser tabs to a calm, structured library in 3 seconds.
              </h2>
            </div>

            <div className={styles.workflowSteps}>
              <article className={styles.workflowStep}>
                <span className={styles.stepIndex}>01</span>
                <h3 className={styles.stepTitle}>Drop Any Link</h3>
                <p className={styles.stepDesc}>
                  Paste a URL into the quick modal. No mandatory folders, no tedious title typing required.
                </p>
              </article>

              <article className={styles.workflowStep}>
                <span className={`${styles.stepIndex} ${styles.stepIndexSecondary}`}>02</span>
                <h3 className={styles.stepTitle}>Auto-Scraped &amp; Grouped</h3>
                <p className={styles.stepDesc}>
                  We parse the hostname, scrape the page title, pull a crisp favicon, and slot it under its domain automatically.
                </p>
              </article>

              <article className={styles.workflowStep}>
                <span className={`${styles.stepIndex} ${styles.stepIndexTertiary}`}>03</span>
                <h3 className={styles.stepTitle}>Monitored Continuously</h3>
                <p className={styles.stepDesc}>
                  Lightweight background HTTP HEAD checks keep tabs on your archive and flag broken links before you waste a click.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* Asymmetric Bento Features Grid */}
        <section className={styles.featuresSection} id="features">
          <div className={styles.sectionHeader}>
            <span className={styles.sectionEyebrow}>Built for Daily Speed</span>
            <h2 className={`${styles.sectionTitle} text-h1`}>
              Everything you need,
              <br />
              nothing in your way.
            </h2>
            <p className={styles.sectionSubtitle}>
              Designed for developers, researchers, and collectors who hate losing great links.
            </p>
          </div>

          <div className={styles.bentoGrid}>
            {/* Wide 7-col Card: Auto Domain Grouping */}
            <article className={`${styles.bentoCard} ${styles.span7}`}>
              <div className={styles.bentoTop}>
                <div className={styles.bentoIconPrimary}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                  </svg>
                </div>
                <span className={styles.bentoTag}>Zero-effort organization</span>
              </div>
              <h3 className={styles.bentoTitle}>Automatic Domain Grouping</h3>
              <p className={styles.bentoDesc}>
                Forget maintaining nested folders you&apos;ll abandon next week. Every saved link is automatically normalized and clustered by hostname with collapsible domain sections.
              </p>
              <div className={styles.miniDomainStrip}>
                <span className={styles.miniDomainPill}>github.com · 18</span>
                <span className={styles.miniDomainPill}>youtube.com · 12</span>
                <span className={styles.miniDomainPill}>figma.com · 9</span>
                <span className={styles.miniDomainPill}>vercel.com · 6</span>
              </div>
            </article>

            {/* Bold Primary Accent 5-col Card: Dead Link Checker */}
            <article className={`${styles.bentoCard} ${styles.bentoPrimaryBlock} ${styles.span5}`}>
              <div className={styles.bentoTop}>
                <div className={styles.bentoIconOnPrimary}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                    <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
                  </svg>
                </div>
                <span className={styles.bentoBadgeTertiary}>Scheduled Cloud Job</span>
              </div>
              <h3 className={styles.bentoTitleOnPrimary}>Dead Link Radar</h3>
              <p className={styles.bentoDescOnPrimary}>
                Links rot silently. Our concurrency-limited HEAD checker scans your library on a schedule and marks 4xx/5xx or unreachable bookmarks with clear status badges.
              </p>
            </article>

            {/* 5-col Card: Frictionless Scraping */}
            <article className={`${styles.bentoCard} ${styles.span5}`}>
              <div className={styles.bentoTop}>
                <div className={styles.bentoIconSecondary}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                  </svg>
                </div>
              </div>
              <h3 className={styles.bentoTitle}>Instant Title &amp; Favicon Scraping</h3>
              <p className={styles.bentoDesc}>
                Just paste a URL. Kumpulink fetches the page title server-side, resolves crisp favicons, and lets you re-scrape anytime while editing.
              </p>
            </article>

            {/* 7-col Card: Webview, Tags & Archive */}
            <article className={`${styles.bentoCard} ${styles.span7}`}>
              <div className={styles.bentoTop}>
                <div className={styles.bentoIconPrimary}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
                    <line x1="8" y1="21" x2="16" y2="21" />
                    <line x1="12" y1="17" x2="12" y2="21" />
                  </svg>
                </div>
                <span className={styles.bentoTag}>Power Tools Included</span>
              </div>
              <h3 className={styles.bentoTitle}>Built-in Webview, Custom Tags &amp; Archive</h3>
              <p className={styles.bentoDesc}>
                Preview saved pages without leaving your workspace, color-code bookmarks with custom tags, sort and bulk-select items, or tuck finished reads into your Archive.
              </p>
              <div className={styles.miniTagStrip}>
                <span className={styles.miniChipAccent}>#ReadLater</span>
                <span className={styles.miniChipBlue}>#DesignSystem</span>
                <span className={styles.miniChipNeutral}>Bulk Actions</span>
                <span className={styles.miniChipNeutral}>Archive Vault</span>
              </div>
            </article>

            {/* 6-col Card: Privacy */}
            <article className={`${styles.bentoCard} ${styles.span6}`}>
              <div className={styles.bentoTop}>
                <div className={styles.bentoIconSecondary}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                </div>
              </div>
              <h3 className={styles.bentoTitle}>Private &amp; Self-Hosted First</h3>
              <p className={styles.bentoDesc}>
                Every query is strictly scoped to your account with Firebase Authentication, HTTP-only session cookies, and isolated Firestore collections.
              </p>
            </article>

            {/* 6-col Card: PWA & Dark Mode */}
            <article className={`${styles.bentoCard} ${styles.span6}`}>
              <div className={styles.bentoTop}>
                <div className={styles.bentoIconPrimary}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <rect x="5" y="2" width="14" height="20" rx="2" ry="2" />
                    <line x1="12" y1="18" x2="12.01" y2="18" />
                  </svg>
                </div>
              </div>
              <h3 className={styles.bentoTitle}>Mobile-Ready PWA &amp; Dark Mode</h3>
              <p className={styles.bentoDesc}>
                Install Kumpulink straight to your phone or desktop with a dedicated mobile bottom dock, filter drawer, and crisp light &amp; dark themes.
              </p>
            </article>
          </div>
        </section>

        {/* Asymmetric Split FAQ Section */}
        <section className={styles.faqSection} id="faq">
          <div className={styles.faqGrid}>
            <div className={styles.faqIntro}>
              <span className={styles.sectionEyebrow}>FAQ</span>
              <h2 className={`${styles.faqHeadline} text-h2`}>Questions, answered.</h2>
              <p className={styles.faqLead}>
                Everything you need to know about running and using Kumpulink for your personal link collection.
              </p>
              <a
                href="https://github.com/lutzzzx/Kumpulink/issues"
                target="_blank"
                rel="noopener noreferrer"
                className={styles.faqHelpLink}
              >
                Ask a question on GitHub →
              </a>
            </div>

            <div className={styles.faqList}>
              <details className={styles.faqItem} open>
                <summary className={styles.faqSummary}>
                  <span>Is Kumpulink completely free to use?</span>
                  <span className={styles.faqIcon} aria-hidden="true">+</span>
                </summary>
                <div className={styles.faqContent}>
                  Yes. Kumpulink is 100% open-source under the MIT License and free to self-host on your own machine, Docker setup, or cloud provider.
                </div>
              </details>

              <details className={styles.faqItem}>
                <summary className={styles.faqSummary}>
                  <span>How does automatic domain grouping work?</span>
                  <span className={styles.faqIcon} aria-hidden="true">+</span>
                </summary>
                <div className={styles.faqContent}>
                  When you save any URL, Kumpulink extracts and normalizes its hostname (stripping <code>www.</code>) and automatically groups matching links together in your sidebar and dashboard.
                </div>
              </details>

              <details className={styles.faqItem}>
                <summary className={styles.faqSummary}>
                  <span>Will my saved bookmarks ever be visible to other users?</span>
                  <span className={styles.faqIcon} aria-hidden="true">+</span>
                </summary>
                <div className={styles.faqContent}>
                  Never. Every link, domain, and custom tag is strictly isolated to your authenticated user account with ownership verification on every action.
                </div>
              </details>

              <details className={styles.faqItem}>
                <summary className={styles.faqSummary}>
                  <span>How does the dead-link checker avoid slowing down the app?</span>
                  <span className={styles.faqIcon} aria-hidden="true">+</span>
                </summary>
                <div className={styles.faqContent}>
                  It runs asynchronously in batches using lightweight HTTP <code>HEAD</code> requests with strict timeouts and concurrency limits—never downloading full page bodies.
                </div>
              </details>
            </div>
          </div>
        </section>

        {/* Bold Full-Bleed CTA Banner */}
        <section className={styles.ctaSection}>
          <div className={styles.ctaBanner}>
            <div className={styles.ctaContent}>
              <h2 className={`${styles.ctaTitle} text-h1`}>
                Ready to reclaim your bookmarks?
              </h2>
              <p className={styles.ctaSubtitle}>
                Create your private workspace in seconds and never lose a great link to browser chaos again.
              </p>
            </div>
            <div className={styles.ctaActions}>
              <Link href="/register" className={styles.linkWrapper}>
                <button type="button" className={styles.ctaWhiteBtn}>
                  Start Organizing Free
                </button>
              </Link>
              <Link href="/login" className={styles.linkWrapper}>
                <button type="button" className={styles.ctaOutlineBtn}>
                  Sign In
                </button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className={styles.footer}>
        <div className={styles.footerContent}>
          <div className={styles.footerBrand}>
            <div className={styles.logoContainer}>
              <span className={styles.logoFrame}>
                <Image src="/logo.png" alt="Kumpulink Logo" width={24} height={24} />
              </span>
              <span className={styles.logo}>Kumpulink</span>
            </div>
            <p className={styles.footerDesc}>
              The private, frictionless personal bookmark manager with auto-grouping and dead-link awareness.
            </p>
          </div>

          <div className={styles.footerLinks}>
            <div className={styles.footerColumn}>
              <h4>Product</h4>
              <Link href="#how-it-works">How it Works</Link>
              <Link href="#features">Features</Link>
              <Link href="#faq">FAQ</Link>
            </div>
            <div className={styles.footerColumn}>
              <h4>Account</h4>
              <Link href="/login">Sign In</Link>
              <Link href="/register">Create Account</Link>
            </div>
            <div className={styles.footerColumn}>
              <h4>Open Source</h4>
              <a href="https://github.com/lutzzzx/Kumpulink" target="_blank" rel="noopener noreferrer">GitHub Repo</a>
              <a href="https://github.com/lutzzzx/Kumpulink/issues" target="_blank" rel="noopener noreferrer">Report an Issue</a>
            </div>
          </div>
        </div>

        <div className={styles.footerBottom}>
          <p>© {new Date().getFullYear()} Kumpulink. Open source under the MIT License.</p>
        </div>
      </footer>
    </div>
  )
}
