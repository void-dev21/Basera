// Sign-in method.
//   false = email + password (no email is sent; needs "Confirm email" switched OFF in Supabase)
//   true  = emailed 6-digit code (needs working SMTP)
// Flip this to true once your email sending works.
export const EMAIL_CODES_ENABLED = false;
