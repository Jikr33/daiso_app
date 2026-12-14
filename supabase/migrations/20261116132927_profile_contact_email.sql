/*
# Add optional contact email to customer profiles

Plain-English summary
Customers who sign up with a phone number can optionally add an email address. It is stored on their profile as a contact detail only. It does not change how they sign in.

1. Modified Tables
- `profiles`: adds `contact_email` (optional text, up to 254 characters).

2. Security
- No new policies are needed. The existing profile policies already limit each customer to their own row, and the new column is covered by those policies.

3. Important notes
- Existing profiles keep an empty contact email until the customer adds one.
*/

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS contact_email text CHECK (contact_email IS NULL OR length(contact_email) <= 254);
