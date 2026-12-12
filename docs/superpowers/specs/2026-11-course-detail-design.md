# Course Detail Decision Design

## Intent

Help prospective learners assess course fit, preview available content, and understand the amount due before checkout, using verified course data and the existing payment rules.

## Goals

- Let course managers enter optional learning outcomes, prerequisites, target learner, access duration, and refund terms.
- Show those details only when configured; never invent outcomes or policy promises.
- Present instructor, level, total time, module/lesson counts, curriculum, and accessible free previews.
- Show the full checkout total and both installments using the same 5% tax and rounding rules as checkout.
- Keep review counts and rating behavior owned by the existing verified reviews component.

## Non-goals

- Changing payment, tax, enrollment, review, or course-access policies.
- Defining a refund policy or assuming lifetime access.
- Exposing locked lesson media or bypassing lesson access controls.
- Writing to production D1 or deploying.

## Approaches

1. **Add optional admin-managed fields and render only configured details (selected):** persists useful course-fit and policy information without generating copy from assumptions.
2. **Use only existing course metadata:** avoids a migration but cannot truthfully show the missing outcomes, prerequisites, target learner, access duration, or refund terms.
3. **Infer the missing information from descriptions and lesson titles:** risks presenting unverified claims as course facts.

The selected approach adds nullable text fields to courses, with UI labels that guide concise, learner-facing content. Checkout pricing will share a small tested utility with the detail page to prevent tax or installment drift.

## Constraints and behavior

- Keep absent metadata absent; do not show placeholder claims.
- Free previews must be explicitly marked free by the API and have playable media.
- A course with no free preview should not display a preview action.
- Full-payment and two-installment amounts must match checkout's existing rounding.
- Remove the unconditional refund guarantee; display refund terms only when configured.
- Keep the page responsive, keyboard-operable, and compatible with courses that have no cover.
