# CarVista on Supabase

Everything now runs on Supabase. There is no Flask server and no alwaysdata.

| Old                          | Now                                              |
|------------------------------|--------------------------------------------------|
| /api/signup, /api/signin     | Supabase Auth                                    |
| /api/get_product_details     | `cars` table                                     |
| /api/add_car + static images | `cars` table + Storage bucket `car-photos`       |
| /api/mpesa_payment           | `orders` table + `place_order` function          |

## 1. Create the backend (5 minutes)
1. Supabase Dashboard > **SQL Editor** > New query. Paste all of `supabase/schema.sql` and click **Run**.
2. **Authentication > Sign In / Providers > Email**: turn OFF "Confirm email" while testing.
3. **Project Settings > API**: copy the **Project URL** and the **anon public** key.

## 2. Update the project
Copy these files into your project, keeping the same folders. They replace your old versions:

- `package.json`, `vercel.json`
- `.env.example`
- `public/_redirects`
- `src/supabaseClient.js`, `src/config.js`
- `src/components/`: Addcars, Getcars, MpesaPayment, Signin, Signup, Navbar, userdtails

Then in the project folder:
```bash
npm uninstall axios
npm install @supabase/supabase-js
```
Copy `.env.example` to `.env` and fill in your two values, then run `npm start`.
(If you installed from the old `package-lock.json`, `npm install` will refresh it.)

## 3. How payments work
Money goes straight to **0716219847** (set in `src/config.js`).

1. Customer clicks Purchase Now, then sends the amount to your number with M-Pesa Send Money.
2. They enter the number they paid from and the 10-character code from the M-Pesa SMS.
3. An order is saved as `pending`. The price is read from the database, so it can't be faked,
   and each M-Pesa code can be used only once.
4. You open Supabase > **Table Editor > orders**, match the code against your M-Pesa SMS,
   and change `status` to `confirmed` (or `rejected`).

Daraja or STK push is not used. It only pays into a Paybill or Till number, not a personal phone.

## 4. Put it online
1. Push the project to GitHub, then import it on **Vercel** (or Netlify).
2. Add `REACT_APP_SUPABASE_URL` and `REACT_APP_SUPABASE_ANON_KEY` in the host's Environment Variables, then deploy.
3. In Supabase > Authentication > URL Configuration, set **Site URL** to your live address.
   Do this before turning "Confirm email" back on.

## Notes
- Only signed-in users can add cars. Anyone can view them.
- The anon key is safe in the browser because Row Level Security in the SQL protects the data.
  Never put a `service_role` key in React code.
- Your old cars and users are gone with the old database, so add the cars again.
