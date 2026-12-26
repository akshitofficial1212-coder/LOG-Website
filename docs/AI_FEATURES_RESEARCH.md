# Why these two AI features — the evidence

The brief: make families closer **without** a messaging app, **without** making anyone
dumber (no feed, no streak, no doomscroll), and **without** a hierarchy (no admin, no
"head of the family"). Small to build, big in value.

This note records what the market already pays for, what the research says, and how the
two features were chosen. Sources are public pages (checked December 2026).

---

## 1. People already pay for "one question a week"

**StoryWorth** sells exactly one ritual: a weekly question, answered by voice or text, turned
into a keepsake book. Plans are $69 / $99 / $199 per year, the company says it has printed
over a million books since 2013, and every plan includes voice answers with automatic
transcription and family sharing.

- https://welcome.storyworth.com/storyworth-pricing
- https://help.storyworth.com/en_US/book-pricing
- https://welcome.storyworth.com/what-is-storyworth

That is the proof the *weekly question → answers → a book* loop is a product people pay
for, and that voice (not typing) is how older family members actually answer.

## 2. The parenting-app market pays for a "hook" + a "voice"

| App | What people pay | Price | The hook |
| --- | --- | --- | --- |
| Huckleberry | 5M+ families; SweetSpot nap prediction, Berry AI chat, custom sleep plans | $11.99/mo (Plus), $14.99/mo (Premium); $5.74–$9.99 billed yearly | "When should they sleep?" — a prediction nobody else had |
| Kinedu | 9M+ families; daily personalised activity plan, progress reports, AI assistant | $8.99–$19.99/mo, $39.99–$79.99/yr | "What do I do with my baby today?" |
| Joy | $14M Series A (Nov 2025); AI + human parenting experts | $12/mo | 24/7 "is this normal?" |
| Riley | $3.1M seed (Feb 2025) | $9.99–$14.99/mo | Track + ask, answered from your own data |
| bobo | Stanford Impact1 (Dec 2025); >95% retention; "digital health twin" | — | longitudinal data for the clinician |

- https://huckleberrycare.com/pricing
- https://apps.apple.com/us/app/kinedu-baby-development/id741277284
- https://www.businesswire.com/news/home/20251112410445/en/Joy-Secures-%2414-Million-Series-A-to-Scale-the-Most-Advanced-AI-Model-for-Parents
- https://techcrunch.com/2025/02/19/a-former-etsy-product-manager-built-a-app-to-create-better-family-management-for-parents/
- https://www.prnewswire.com/news-releases/bobo-joins-stanfords-impact1-portfolio-advancing-ai-driven-innovation-in-pediatric-healthcare-302636041.html

India pricing for parenting apps sits around ₹199–₹399 a month (₹1,999–₹3,999 a year), and
parents say local-language support is part of what makes the price worth it.

- https://hyderabad.business.in/parenting-apps-cost-in-india-price-guide/

The baby-tracker app market is ~27.6% Asia-Pacific revenue share, growing ~13.7% a year.

- https://dataintelo.com/report/baby-tracker-apps-market

**Read:** the winning hook is a *question the parent cannot answer alone*. LOG already owns
"what happened this week" (Jaya captures moments). The missing hook is the one that pulls
the **rest of the family** in — the thing no tracker does.

## 3. The research: family stories build resilient children

Emory's Family Narratives Project (Marshall Duke & Robyn Fivush) built the 20-item
"Do You Know" scale: children who know more about their family's history — where the
grandparents grew up, what happened the day they were born — show higher self-esteem and
more resilience. The mechanism they describe is the *intergenerational self*: the child feels
connected to people who lived before them. The stories that matter are the "oscillating"
ones — the hard days and how the family came through them, not only the highlights.

- https://prizmah.org/hayidion/families/and-you-shall-teach-them-your-children-family-history-and-resilience
- https://news.emory.edu/emory-report-archive/erarchive/2005/October/October%2031/S&Rfamily.htm
- https://magazine.emory.edu/2008/autumn/duke.html

That is what **Then & Now** is built on: the elder's own childhood, at the same age, beside
the child's moment — and one Family Page question ("What was hard this week, and how did
they come out of it?") that invites the oscillating story.

## 4. The ideation lens (YC / Thiel-style)

The idea was scored against the checks Paul Graham, Peter Thiel and YC partners keep
repeating (see the open-source idea tools below for the same checklist):

- **Do people want this badly?** StoryWorth's 1M+ books and Huckleberry's 5M families say
  yes: families pay for rituals that produce an artifact.
- **Is there a secret?** The consensus is "build another tracker / chat / feed". The secret:
  the artifact families keep is *the voices of the people who will not always be there* —
  and nobody is selling that in Indian languages, voice-first, on-device.
- **Why now?** Indian-language speech models (Sarvam) finally make a 70-year-old's Tamil
  answer usable without typing.
- **Monopoly / proprietary data:** every week of family voices is data no competitor can
  copy; it compounds and it is the child's own.
- **"Do things that don't scale" / the first 100 users:** one family, one phone, one Sunday —
  the demo is the product.
- **Distribution:** the woven page is shareable as text/image; grandparents become the
  evangelists ("my granddaughter's app has my voice in it").

Idea-validation references used: the YC-portfolio idea validator
(https://github.com/KonstantinMB/exploreyc), a Thiel Fellows semantic search
(https://github.com/whp-wessel/thiel-fellows-winners) and a daily "startup radar" that
scores ideas against Paul Graham's checks (https://github.com/rajryadav4/startup-radar).

## 5. What was rejected, and why

| Idea | Why not |
| --- | --- |
| Another chat / family group | The brief forbids messaging; a chat is also the most crowded, least defensible product |
| Feed, likes, streaks, badges | Makes the family perform for the algorithm; "dumbing down" |
| A "head of the family" dashboard | Hierarchy; the research says equal voices is what builds belonging |
| Vaccine / growth tracker | Useful, but every Indian baby app already has it (IAP Care, One Baby, BabyKavach) — it is a feature, not a hook |
| AI doctor's report | High value but needs medical caution, and it serves one parent, not the family |
| Weekly email newsletter (Cowork) | Exists already; it is one-way and needs an export |

## 6. The two features, in one line each

- **Family Page** — one question a week, every voice in the family, one page woven from all
  of them. No chat, no likes, no one in charge.
- **Then & Now** — one question to the elders about their own childhood, set beside the
  child's moment at the same age, with one thread joining them.

Both are documented in [`docs/FAMILY_CIRCLE.md`](FAMILY_CIRCLE.md), including which Sarvam
product does which job.
