# Ormoc Dormitory Feedback

Vanilla JavaScript feedback/rating site for the Ormoc dormitory, backed by **Supabase**.

- Public page shows average score, star breakdown, and resident reviews
- Users sign in with **Continue with Google** to submit/update one rating
- Admin dashboard to hide/show or delete reviews

> Browsers cannot silently use someone’s Gmail. Users click **Continue with Google** once; Supabase keeps them signed in afterward.

Google place reference: [Place Viewer](https://www.google.com/searchviewer/10?output=search&svid=CCYSGioYOhYweDA6MHhmMmU4MjgxNjA5YjExMGZkGAo&hl=en&gl=PH)

## Setup

### 1. API and Supabase

The browser calls `https://api2.ejeepdev.site` (or the local `api-dormfeed` folder when you open the site from XAMPP). Supabase keys stay in that API's `config.php`. See `api-dormfeed/README.md` for the GitHub FTP deploy and the login redirect URL.

1. Open [supabase.com](https://supabase.com) and create a project.
2. Put the project URL, anon key, and secret key in the API server config, not in this frontend.

### 2. Run the database schema

1. Open **SQL Editor** in Supabase.
2. In the `api-dormfeed` repo, paste and run these files one at a time, in order: `supabase/profiles.sql`, `supabase/ratings.sql`, `supabase/review_reactions.sql`, `supabase/review_comments.sql`. Re-run the same four files after pulling security updates. `schema.sql` is only the run order.

### 3. Enable Google sign-in

1. Supabase → **Authentication → Providers → Google** → enable.
2. Create OAuth credentials in [Google Cloud Console](https://console.cloud.google.com/apis/credentials):
   - Authorized redirect URI: `https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback`
3. Paste Client ID / Secret into the Supabase Google provider settings.
4. Under **Authentication → URL Configuration**, add your site URL and the API callback:
   - `http://localhost/oad_feedback/dormfeed/`
   - your production site URL
   - `https://api2.ejeepdev.site/auth/callback`
   - `http://localhost/oad_feedback/api-dormfeed/auth/callback`

### 4. Make yourself admin

1. Open the site and click **Continue with Google** once.
2. In Supabase SQL Editor:

```sql
update public.profiles
set role = 'admin'
where email = 'you@gmail.com';
```

3. Refresh → **Admin** appears in the nav.

### 5. Open the site

With XAMPP Apache running:

`http://localhost/oad_feedback/dormfeed/`

- Feedback page: `#/`
- Admin dashboard: `#/admin`

## Routes

| Path | Purpose |
|------|---------|
| `#/` | Public ratings + submit form (after Google login) |
| `#/admin` | Admin dashboard (role = `admin`) |

## Notes

- One review per Google account (upsert on save).
- Ratings include overall + cleanliness, safety, facilities, value for money.
- Admins can hide or permanently delete reviews.
