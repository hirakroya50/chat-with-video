# Fix 500 Error & Improve UI Plan

## Root Cause
Invalid Gemini API key format + error state hidden in UI + no simpler auth method.

## Tasks

### Task 1: Fix UI error persistence
- Create ErrorMessage component for persistent error display
- Modify ChatView to keep error visible after generation fails

### Task 2: Add CredentialsProvider for simpler auth
- Add email/password credentials provider to NextAuth config
- Simple login form at /auth/signin
- Auto-create user on first login

### Task 3: Fix error logging in generate-video route
- Add request-level console.error with full error details

### Task 4: End-to-end verification
- Test with curl that auth + message + generate-video works
