# Project memory

## Product intent & audience

- E-commerce mobile app for Daiso Mall Mongolia, built with Expo.
- Bilingual: Mongolian and English.
- Customers can shop and check out as guests or with an account.
- Single-operator store: one admin (the user) manages everything from one database.

## Brand personality & voice

- Retail/e-commerce tone; clear, trustworthy, customer-friendly.
- All user-facing text must support Mongolian and English.

## Visual design & UX direction

- Logo exists but is currently approved for development only; confirm before public launch.
- Screens planned: sign-up, login, forgot password, complete profile, phone verification, my orders, edit profile, my page, payment step, product search, order tracking, thank-you page, legal pages, admin dashboard/product manager/shipping fee manager/support inbox.
- Phone verification screen should include code entry, resend, and error states — functional UI only, no backend wiring.
- Payment selection UI: bank transfer and QPay active; card payment shown as "Coming soon."
- Footer and My Page should link legal and support pages.
- Responsive across phones and computers (Expo).

## Decisions, constraints & rationale

- Payment methods at launch: bank transfer and QPay. Card payment is deferred until ready ("Coming soon" placeholder).
- SMS verification UI is built now but is not required for initial sign-up; the user will connect the SMS service themselves later. Accounts can be created without a verified phone.
- Google sign-up requires a "Complete your profile" step to capture a phone number, since every order needs one.
- Guest checkout is allowed; logged-in users get pre-filled checkout info.
- Past guest orders should be linked to a new account when the phone number matches.
- Admin area is private and separate from the customer side; single admin only.
- Account deletion is required (app store and Mongolian consumer rules).
- Contact channels: KakaoTalk, email, Facebook, Instagram (real details to be confirmed).

## Open questions & assumptions

- Sign-up with phone: password vs. one-time code login once SMS is connected — undecided.
- Bank transfer and QPay details: fixed in app vs. editable from admin — undecided.
- Card payment: shown as "Coming soon" vs. hidden completely until ready — undecided.
- Build order assumed to start with accounts and payments since other pages depend on them.
- Mongolian legal compliance details for policies are assumed but not yet specified.