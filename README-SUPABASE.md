# CarVista on Supabase

CarVista uses Supabase Auth and Row Level Security (RLS). Customers can browse cars, create an account to submit an order, add cars to a browser-local cart, and contact the admin. Only an account explicitly assigned the admin role can add cars, change stock, manage orders, or read customer messages.

## Set up Supabase

1. In Supabase Dashboard > **SQL Editor**, run all of `supabase/schema.sql`. It creates or updates the tables and policies. Existing cars are given an initial stock count of `1`; review and correct those quantities in the admin dashboard. Existing cars are initially classified as `Other`; update their make and model in the dashboard.
   If you already set up Supabase using an older version of the schema, run `supabase/migrations/20261206_add_car_make_model.sql` to add the catalog columns.
2. In **Authentication > Users**, create the admin's account. Keep its password private; do not put a password or service-role key in the React app.
3. In the SQL Editor, replace the email in this query with the admin account's Auth email and run it:

   ```sql
   insert into public.admin_users (user_id)
   select id from auth.users where email = 'admin@example.com'
   on conflict (user_id) do nothing;
   ```

   The email must match an existing Auth user. To remove admin access, delete that user's row from `public.admin_users`.
4. In **Authentication > Sign In / Providers > Email**, configure email confirmation to suit your rollout. For local testing, confirmation may be disabled.
5. In **Project Settings > API**, copy the Project URL and anon public key. Put them in a local `.env` file:

   ```text
   REACT_APP_SUPABASE_URL=your-project-url
   REACT_APP_SUPABASE_ANON_KEY=your-anon-public-key
   ```

   Never use the Supabase `service_role` key in this frontend.

## Run the app

```bash
npm install
npm start
```

Admin signs in at `/signin` with the account created above, then opens **Admin dashboard**. The dashboard can add cars with a make and model, update existing listings and quantities, compare stock levels and order counts, confirm/reject pending orders, and review/update customer message status. Customers can search all cars saved in the CarVista catalog by make, model, name, or description, filter by available make, and add in-stock cars to their cart; checkout currently submits one car at a time.

The search covers every car record stored in this Supabase project. It is not a connection to an external worldwide vehicle database; adding cars not yet in the CarVista catalog requires adding them through the admin page.

RLS policies enforce these permissions in Supabase as well as in the UI. A signed-in customer is not allowed to add or edit cars by directly calling the database or Storage API.

## Orders and inventory

Orders are submitted through the `place_order` database function, which reads the stored car price and reserves one unit of stock in the same transaction. An order is counted toward popularity while pending or confirmed. If an admin rejects a pending order, the reserved unit is returned to stock. The M-Pesa payment details still need to be verified by the admin before confirming an order.

The payment phone number is configured in `src/config.js`. This app accepts the customer's M-Pesa code and does not integrate with Daraja or automatically verify payments.

## Deploy

Deploy to Vercel or Netlify and set `REACT_APP_SUPABASE_URL` and `REACT_APP_SUPABASE_ANON_KEY` as environment variables. Set the production URL in Supabase **Authentication > URL Configuration** before enabling email confirmation.
