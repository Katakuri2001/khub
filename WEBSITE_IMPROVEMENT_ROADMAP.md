# K-Hub Website Improvement Roadmap

## Purpose

This document proposes practical improvements to K-Hub's public website, learning experience, and admin/teacher tools. It is a product backlog for discussion, not a commitment or implementation schedule. Priorities reflect learner impact, trust, and operational risk.

## Implementation update — November 2026

The first stabilization items are implemented: the site has a branded not-found page and blog article routes; course discovery has level/price filters and sorting; support FAQs are searchable; course publishing supports drafts, readiness checks, and catalog visibility; payment review includes pending, approved, rejected, and resubmission states; and course details retain a designed title banner when a cover is absent or fails to load. Destructive demo-seed controls were removed, and the isolated local D1 setup now applies the current course metadata migration without accessing production.

The learner dashboard now identifies an accessible course to start or continue, opens the next unlocked incomplete lesson, and lists recent completed lessons for review. Completion timestamps remain persisted in D1 and the dashboard reads the authenticated progress API, so completion history remains available after refresh and across devices; playback position is not tracked.

Password-recovery request and confirmation screens are connected to the Worker endpoints, but sending recovery email is not active until the Cloudflare Email Service binding and sender address are configured. Course pages now support admin-managed outcomes, prerequisites, target learner, access duration, and refund terms; show curriculum and accessible free lesson previews; and display checkout-matched tax and installment totals. These optional details stay hidden until configured, and the unsupported blanket refund guarantee was removed. Purchase verification for reviews and the other roadmap items—such as support communication, teacher analytics, localization, and expanded accessibility/performance monitoring—remain open.

## Current foundation

K-Hub already has a public course catalog and course detail pages, manual QR payment submission with admin review, installment plans, lesson access and completion tracking, student and teacher portals, reviews, support, blog listings, and an admin console. The current deployment uses Cloudflare Pages, a Cloudflare Worker, D1, and R2.

Recent work has improved the responsive layout and aligned the shared visual palette with the logo. The production catalog now includes migrated legacy courses. Before investing in promotion, review course quality: two Revit entries have the same title, and only the demo course among the four imported entries had lessons in the current lesson table.

## Recommended priorities

### Priority 1 — Improve trust and remove broken paths

1. **Finish the password-reset journey**
   - Connect the existing “Forgot password?” control to the Worker’s password-reset request and confirmation endpoints.
   - Provide clear success and failure states without revealing whether an email address has an account.
   - Add expiry, one-time-use, and rate-limit checks to the end-to-end test plan.

2. **Make every visible link work**
   - Add a blog article detail route for the links already shown on blog cards.
   - Add a branded not-found page with clear links back to courses and home.
   - Audit buttons such as “Read” and “Save”; implement their intended behavior or remove them until supported.

3. **Add course publishing readiness**
   - Let administrators distinguish draft, ready, and published courses.
   - Before publication, require a useful description, price/access rules, cover image, and at least one lesson or an explicit “content coming soon” state.
   - Flag duplicate titles and courses without lessons. Keep unavailable or incomplete courses out of the public catalog until an admin chooses to publish them.
   - Add lesson content to the three imported legacy courses that currently have none, or leave them unpublished.

4. **Clarify payment and access status**
   - Show learners what happens after submitting proof, expected review steps, and the current approval status.
   - Keep pending, approved, rejected, and installment states consistent in checkout, My Courses, and admin review.
   - Provide a useful next action when proof is rejected or more information is needed.

### Priority 2 — Help learners discover and complete courses

5. **Improve course discovery**
   - Add level, price, duration, and availability filters alongside search and categories.
   - Support sorting by newest, price, and popularity, plus a clear-filters action.
   - Make course cards consistently show the outcome, level, price, lesson count, and whether enrollment is open.
   - Offer a comparison view for a small number of courses rather than adding more promotional carousels.

6. **Strengthen the course detail decision** *(course-fit content, free previews, and checkout totals implemented; review purchase verification remains open)*
   - Present configured learning outcomes, prerequisites, target learner, instructor, curriculum, total time, sample lesson, access duration, and refund/payment terms in a predictable order.
   - Make the total cost and installment amounts explicit before checkout.
   - Show a preview without requiring an account when the lesson is marked free and has accessible media.
   - Keep review counts and averages tied to actual review records; verify purchase eligibility before describing reviews as verified.

7. **Make My Courses a useful learning dashboard**
   - Add “continue where you left off,” recently completed lessons, and clear next steps.
   - Keep progress and lesson completion in sync across devices and refreshes.
   - Add downloadable completion certificates only after course completion criteria and certificate verification are defined.
   - Consider bookmarks/notes as a later enhancement, after reliable progress tracking.

8. **Improve help and communication**
   - Add searchable FAQs grouped by enrollment, payments, access, and technical issues.
   - Give support requests a reference number and show replies/status in the student dashboard.
   - Add in-app notifications for payment decisions, teacher replies, and important course updates; make email notifications opt-in and configurable.

### Priority 3 — Grow the platform sustainably

9. **Add a complete blog experience**
   - Build article detail pages with readable typography, related courses, share links, and accessible images.
   - Replace the currently hidden subscription concept with a real opt-in newsletter only when a delivery provider, consent wording, and unsubscribe flow are selected.
   - Add basic editorial fields such as slug, publication status, and publish date if the content workflow needs them.

10. **Support teacher operations**
    - Add a course/lesson preview before publishing, draft autosave, and clear upload progress/errors.
    - Show course-level learner and completion summaries, while exposing only the student information teachers need.
    - Add guided meeting scheduling with timezone, availability, cancellation, and reminders only if staff can reliably manage the resulting workload.

11. **Localize for the audience**
    - Evaluate Burmese/English language switching for navigation, checkout, help, and system messages.
    - Confirm supported payment providers and currencies with the business before displaying logos or promising availability.
    - Use clear time/date formatting and mobile-friendly payment instructions.

## Quality and operational improvements

- **Accessibility:** keyboard navigation, visible focus, semantic headings, form labels, contrast, screen-reader announcements, and reduced-motion behavior. Test real forms and dialogs, not just automated scores.
- **Responsive QA:** keep a route-by-route phone, tablet, and desktop checklist for public, student, teacher, and admin views. Test real content, long titles, empty states, tables, dialogs, and error states.
- **Reliable feedback:** standardize loading, empty, retry, success, and error states. Avoid controls that look active but do nothing.
- **Performance:** resize and compress course imagery, lazy-load below-the-fold media, and monitor page weight and Core Web Vitals on mobile.
- **Security and privacy:** rate-limit auth and upload endpoints, validate file types and sizes, keep secrets out of the frontend, review role checks, and define retention rules for payment screenshots and learner data.
- **Data quality:** use versioned D1 migrations, backups before production changes, and checks for duplicate courses, orphan lessons, and inconsistent enrollment/payment states.
- **Automated testing:** cover sign-up/login/password reset, course browsing, checkout submission, payment approval, role permissions, lesson gating, and migration behavior. Keep the local D1 test environment separate from production.
- **Search and sharing:** add page titles, descriptions, canonical URLs where applicable, social share metadata, and a sitemap. Ensure private student/admin routes are not indexed.
- **Monitoring:** track API errors, failed uploads, payment-review age, and key learner journeys. Alert staff on actionable failures without logging passwords, tokens, or payment-sensitive data.

## Suggested delivery sequence

1. **Stabilize:** audit current links and catalog quality; fix password reset, blog links, not-found handling, and publication readiness.
2. **Increase enrollment clarity:** improve course detail content and checkout/payment states; test the full journey on phones.
3. **Improve learning outcomes:** enhance learner progress and support communication; define completion and certificate rules.
4. **Scale deliberately:** add discovery filters, localization, newsletters, or teacher analytics based on learner and staff feedback.

## How to measure success

Agree on a baseline before changing flows. Useful measures include:

- Course page visits that proceed to checkout.
- Checkout completion and payment-proof rejection rates.
- Time from proof submission to admin decision.
- First lesson started after enrollment and course completion rate.
- Support requests per enrollment and time to resolution.
- Search/filter use and course discovery-to-enrollment rate.
- Mobile page performance, accessibility issues, and route-level error rates.

Avoid optimizing registrations or page views alone. The goal is that learners can choose a suitable course, understand the cost, get access reliably, and finish what they start.
